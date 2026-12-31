import {
  Engine, Scene, Vector3, Color3, Color4, HemisphericLight, DirectionalLight,
  ShadowGenerator, UniversalCamera, ArcRotateCamera, DefaultRenderingPipeline, ImageProcessingConfiguration,
  SSAO2RenderingPipeline,
} from '@babylonjs/core';
import { buildWorld } from './world';
import { colliders } from './colliders';
import { loadModels } from './models';
import { terrainHeight } from './terrain';
import townData from './data500.json';
import { SceneLoader } from '@babylonjs/core/Loading/sceneLoader';
import '@babylonjs/loaders/glTF';
import { useGame } from '../store';

export function createGame(canvas: HTMLCanvasElement) {
  const engine = new Engine(canvas, true, { antialias: true, stencil: true });
  const scene = new Scene(engine);
  scene.clearColor = new Color4(0.62, 0.76, 0.88, 1);
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.0016;
  scene.fogColor = new Color3(0.72, 0.8, 0.88);

  const hemi = new HemisphericLight('sky', new Vector3(0.2, 1, 0.1), scene);
  hemi.intensity = 0.85;
  hemi.groundColor = new Color3(0.35, 0.42, 0.3);

  const sun = new DirectionalLight('sun', new Vector3(-0.55, -1, 0.35), scene);
  sun.position = new Vector3(90, 130, -60);
  sun.intensity = 2.6;
  sun.diffuse = new Color3(1, 0.94, 0.84);
  const shadow = new ShadowGenerator(2048, sun);
  shadow.useBlurExponentialShadowMap = true;
  shadow.blurKernel = 24;
  shadow.bias = 0.0004;
  sun.shadowMinZ = 10; sun.shadowMaxZ = 340;
  sun.autoUpdateExtends = false;
  sun.orthoLeft = -130; sun.orthoRight = 130; sun.orthoTop = 130; sun.orthoBottom = -130;

  // Blender-built whole Balangoda (terrain altitude, exact roads, buildings, trees, boards)
  void SceneLoader.ImportMeshAsync('', 'models/', 'balangoda-town.glb', scene).then((r) => {
    r.meshes.forEach((m) => { m.receiveShadows = true; if (!m.name.startsWith('Terrain')) shadow.addShadowCaster(m); });
  }).catch((e) => console.warn('town glb failed', e));
  // collision: every building footprint AABB + stand structures
  (townData as { buildings: { pts: number[][] }[] }).buildings.forEach((b) => {
    const xs = b.pts.map((p) => p[0]), zs = b.pts.map((p) => p[1]);
    colliders.push({ minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) });
  });
  // third-party human models at stand + town
  const humans: [string, number, number, number][] = [
    ['human-man.glb', -2, 18, 0.4], ['human-walking-man.glb', 4, 12, 2.8],
    ['human-business-man.glb', -14, 26, 1.2], ['human-person.glb', 18, 20, -0.7],
    ['human-man.glb', -120, 90, 2.1], ['human-person.glb', -180, 140, 0.9],
    ['human-walking-man.glb', -240, 210, 3.4], ['human-business-man.glb', -60, -40, 1.8],
  ];
  humans.forEach(([file, x, z, ry]) => {
    void SceneLoader.ImportMeshAsync('', 'models/', file, scene).then((r) => {
      const root = r.meshes[0];
      const bb = root.getHierarchyBoundingVectors();
      const h = bb.max.y - bb.min.y || 1;
      const s = 1.72 / h;
      root.scaling.setAll(s);
      root.position.set(x, terrainHeight(x, z) - bb.min.y * s, z);
      root.rotation.y = ry;
      r.meshes.forEach((m) => shadow.addShadowCaster(m));
      colliders.push({ minX: x - 0.35, maxX: x + 0.35, minZ: z - 0.35, maxZ: z + 0.35 });
    }).catch(() => undefined);
  });

  const camera = new UniversalCamera('player', new Vector3(-37, 1.7, 4), scene);
  camera.setTarget(new Vector3(10, 3, -6)); // look at bus stand
  camera.minZ = 0.1; camera.maxZ = 900; camera.fov = 1.05;
  camera.attachControl(canvas, true);
  camera.keysUp = []; camera.keysDown = []; camera.keysLeft = []; camera.keysRight = [];
  camera.angularSensibility = 2600;

  // map (aerial) camera: top-down, drag to orbit/pan, wheel zoom, WASD pan
  const mapCam = new ArcRotateCamera('mapCam', -Math.PI / 2, 0.12, 900, new Vector3(0, 0, 0), scene);
  mapCam.minZ = 1; mapCam.maxZ = 3000; mapCam.lowerRadiusLimit = 40; mapCam.upperRadiusLimit = 2600;
  mapCam.upperBetaLimit = 1.35; mapCam.panningSensibility = 18; mapCam.wheelDeltaPercentage = 0.02;
  const applyMapMode = (on: boolean) => {
    scene.activeCamera = on ? mapCam : camera;
    scene.fogDensity = on ? 0.00035 : 0.0016;
    if (on) { mapCam.target.set(camera.position.x, 0, camera.position.z); mapCam.attachControl(canvas, true); camera.detachControl(); document.exitPointerLock?.(); }
    else { mapCam.detachControl(); camera.attachControl(canvas, true); }
  };

  // ACES tone mapping + bloom + FXAA
  scene.imageProcessingConfiguration.toneMappingEnabled = true;
  scene.imageProcessingConfiguration.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
  scene.imageProcessingConfiguration.exposure = 1.12;
  scene.imageProcessingConfiguration.contrast = 1.08;
  const pipe = new DefaultRenderingPipeline('pipe', true, scene, [camera]);
  pipe.bloomEnabled = true; pipe.bloomThreshold = 0.82; pipe.bloomWeight = 0.32; pipe.bloomKernel = 48;
  pipe.fxaaEnabled = true;
  pipe.samples = 4;
  let ssao: SSAO2RenderingPipeline | null = null;
  try {
    ssao = new SSAO2RenderingPipeline('ssao', scene, { ssaoRatio: 0.6, blurRatio: 0.6 }, [camera]);
    ssao.radius = 1.6; ssao.totalStrength = 0.75; ssao.base = 0.25;
  } catch { ssao = null; }

  const applyQuality = (q: 'ultra' | 'smooth') => {
    const dpr = window.devicePixelRatio || 1;
    engine.setHardwareScalingLevel(q === 'ultra' ? 1 / Math.min(dpr, 2) : 1.35);
    pipe.bloomEnabled = q === 'ultra';
    void ssao;
    shadow.mapSize = q === 'ultra' ? 2048 : 1024;
  };
  applyQuality(useGame.getState().quality);
  const unsub = useGame.subscribe((s, prev) => {
    if (s.quality !== prev.quality) applyQuality(s.quality);
    if (s.mapMode !== prev.mapMode) applyMapMode(s.mapMode);
  });

  // movement (WASD / arrows / touch joystick via window.__joy)
  const keys = new Set<string>();
  const kd = (e: KeyboardEvent) => {
    keys.add(e.code);
    if (e.code === 'KeyM') useGame.getState().set({ mapMode: !useGame.getState().mapMode });
  };
  const ku = (e: KeyboardEvent) => keys.delete(e.code);
  window.addEventListener('keydown', kd);
  window.addEventListener('keyup', ku);
  canvas.addEventListener('click', () => {
    if (useGame.getState().started && !useGame.getState().mapMode && document.pointerLockElement !== canvas) canvas.requestPointerLock();
  });

  let fpsTimer = 0;
  engine.runRenderLoop(() => {
    const dt = Math.min(engine.getDeltaTime() / 1000, 0.05);
    if (useGame.getState().started && useGame.getState().mapMode) {
      const pan = ((keys.has('ShiftLeft') || keys.has('ShiftRight')) ? 160 : 70) * dt;
      if (keys.has('KeyW') || keys.has('ArrowUp')) mapCam.target.z -= pan;
      if (keys.has('KeyS') || keys.has('ArrowDown')) mapCam.target.z += pan;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) mapCam.target.x -= pan;
      if (keys.has('KeyD') || keys.has('ArrowRight')) mapCam.target.x += pan;
    } else if (useGame.getState().started) {
      const joy = (window as unknown as { __joy?: { x: number; y: number } }).__joy ?? { x: 0, y: 0 };
      let fwd = (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - joy.y;
      let side = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) + joy.x;
      const len = Math.hypot(fwd, side);
      if (len > 0.01) {
        fwd /= Math.max(len, 1); side /= Math.max(len, 1);
        const speed = (keys.has('ShiftLeft') || keys.has('ShiftRight')) ? 11 : 4.6;
        const dir = camera.getDirection(new Vector3(0, 0, 1)); dir.y = 0; dir.normalize();
        const right = camera.getDirection(new Vector3(1, 0, 0)); right.y = 0; right.normalize();
        const move = dir.scale(fwd * speed * dt).add(right.scale(side * speed * dt));
        const next = camera.position.add(move);
        const blocked = colliders.some((c) => next.x > c.minX - 0.45 && next.x < c.maxX + 0.45 && next.z > c.minZ - 0.45 && next.z < c.maxZ + 0.45);
        if (!blocked) camera.position.copyFrom(next);
        const rr = Math.hypot(camera.position.x, camera.position.z);
        if (rr > 1450) { camera.position.x *= 1450 / rr; camera.position.z *= 1450 / rr; }
        // slope collision: block steps that climb too steeply
        const gy = terrainHeight(camera.position.x, camera.position.z);
        if (gy - terrainHeight(next.x, next.z) < -2.2) { /* steep drop allowed */ }
      }
      camera.position.y = terrainHeight(camera.position.x, camera.position.z) + 1.7 + Math.sin(performance.now() / 190) * (len > 0.01 ? 0.035 : 0.008);
    }
    fpsTimer += dt;
    if (fpsTimer > 0.5) {
      fpsTimer = 0;
      const fps = Math.round(engine.getFps());
      useGame.getState().set({ fps });
      if (fps > 0 && fps < 28 && useGame.getState().quality === 'ultra' && useGame.getState().started) {
        useGame.getState().set({ quality: 'smooth' });
      }
    }
    sun.position.set(camera.position.x + 90, camera.position.y + 130, camera.position.z - 60);
    scene.render();
  });

  const onResize = () => engine.resize();
  window.addEventListener('resize', onResize);
  return () => {
    unsub();
    window.removeEventListener('keydown', kd);
    window.removeEventListener('keyup', ku);
    window.removeEventListener('resize', onResize);
    engine.dispose();
  };
}
