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
  scene.clearColor = new Color4(0.98, 0.62, 0.55, 1);
  scene.fogMode = Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.00055;
  scene.fogColor = new Color3(0.95, 0.65, 0.6);

  const hemi = new HemisphericLight('sky', new Vector3(0.2, 1, 0.1), scene);
  hemi.intensity = 0.95;
  hemi.groundColor = new Color3(0.35, 0.42, 0.3);

  const sun = new DirectionalLight('sun', new Vector3(-0.55, -1, 0.35), scene);
  sun.position = new Vector3(90, 130, -60);
  sun.intensity = 2.9;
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
    r.meshes.forEach((m) => { m.receiveShadows = true; m.freezeWorldMatrix(); if (!m.name.startsWith('Terrain')) shadow.addShadowCaster(m); });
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

  // driveable car (F to enter/exit) + traffic
  const car = { x: 86, z: 2, ry: 2.4, speed: 0, root: null as null | import('@babylonjs/core').AbstractMesh, baseY: 0, driving: false };
  void SceneLoader.ImportMeshAsync('', 'models/', 'veh-car.glb', scene).then((r) => {
    const root = r.meshes[0];
    const bb = root.getHierarchyBoundingVectors();
    const s = 4.5 / Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z, 0.1);
    root.scaling.setAll(s); car.baseY = -bb.min.y * s; car.root = root;
    r.meshes.forEach((m) => shadow.addShadowCaster(m));
  }).catch(() => undefined);
  const traffic: { root: import('@babylonjs/core').AbstractMesh | null; pts: number[][]; i: number; t: number; speed: number; baseY: number }[] = [];
  const mainRoads = (townData as { roads: { cls: string; pts: number[][] }[] }).roads.filter((r) => ['trunk', 'primary'].includes(r.cls) && r.pts.length > 6);
  ['veh-van.glb', 'veh-tuk.glb', 'veh-bus.glb', 'veh-motorbike.glb', 'veh-pickup.glb'].forEach((file, idx) => {
    const road = mainRoads[idx % Math.max(mainRoads.length, 1)];
    if (!road) return;
    const entry = { root: null as null | import('@babylonjs/core').AbstractMesh, pts: road.pts, i: idx * 2, t: 0, speed: 7 + idx, baseY: 0 };
    traffic.push(entry);
    void SceneLoader.ImportMeshAsync('', 'models/', file, scene).then((r) => {
      const root = r.meshes[0];
      const bb = root.getHierarchyBoundingVectors();
      const s = (file.includes('bus') ? 10.5 : 4.4) / Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z, 0.1);
      root.scaling.setAll(s); entry.baseY = -bb.min.y * s; entry.root = root;
      r.meshes.forEach((m) => shadow.addShadowCaster(m));
    }).catch(() => undefined);
  });
  // NPC pedestrians walking pavements/roadsides
  const npcs: { root: import('@babylonjs/core').AbstractMesh | null; pts: number[][]; i: number; t: number; speed: number; baseY: number; phase: number }[] = [];
  const npcFiles = ['player.glb'];
  for (let k = 0; k < 14; k++) {
    const road = mainRoads[k % Math.max(mainRoads.length, 1)];
    if (!road) break;
    const entry = { root: null as null | import('@babylonjs/core').AbstractMesh, pts: road.pts, i: k * 3, t: (k % 5) / 5, speed: 1.1 + (k % 4) * 0.25, baseY: 0, phase: k * 1.7 };
    npcs.push(entry);
    void SceneLoader.ImportMeshAsync('', 'models/', npcFiles[0], scene).then((r) => {
      const walk = r.animationGroups.find((g) => g.name === 'Walk');
      if (walk) { walk.speedRatio = 0.9 + (k % 4) * 0.12; walk.play(true); }
      const root = r.meshes[0];
      const bb = root.getHierarchyBoundingVectors();
      const s = 1.72 / ((bb.max.y - bb.min.y) || 1);
      root.scaling.setAll(s); entry.baseY = -bb.min.y * s; entry.root = root;
      r.meshes.forEach((m) => shadow.addShadowCaster(m));
    }).catch(() => undefined);
  }
  // HUD: speed + hint + minimap
  const hud = document.createElement('div');
  hud.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:20;color:#fff;font:700 15px system-ui;text-shadow:0 1px 4px #000;text-align:right;pointer-events:none';
  document.body.appendChild(hud);
  const mmap = document.createElement('canvas');
  mmap.width = 150; mmap.height = 150;
  mmap.style.cssText = 'position:fixed;left:14px;bottom:14px;z-index:20;border:2px solid rgba(255,255,255,.7);border-radius:50%;background:rgba(20,40,25,.75);pointer-events:none';
  document.body.appendChild(mmap);
  // GTA-style third-person player character
  const player = { x: 81, z: -4, ry: 1.9, vy: 0, jumpY: 0, root: null as null | import('@babylonjs/core').AbstractMesh, baseY: 0, anims: {} as Record<string, import('@babylonjs/core').AnimationGroup>, state: '' };
  void SceneLoader.ImportMeshAsync('', 'models/', 'player.glb', scene).then((r) => {
    r.animationGroups.forEach((g) => { player.anims[g.name] = g; g.stop(); });
    const root = r.meshes[0];
    const bb = root.getHierarchyBoundingVectors();
    const s = 1.78 / ((bb.max.y - bb.min.y) || 1);
    root.scaling.setAll(s);
    player.baseY = -bb.min.y * s;
    player.root = root;
    r.meshes.forEach((m) => shadow.addShadowCaster(m));
  }).catch(() => undefined);
  const camera = new ArcRotateCamera('playerCam', -2.2, 1.28, 9, new Vector3(player.x, 2, player.z), scene);
  camera.minZ = 0.1; camera.maxZ = 1200; camera.fov = 1.0;
  camera.lowerRadiusLimit = 3.5; camera.upperRadiusLimit = 22;
  camera.lowerBetaLimit = 0.25; camera.upperBetaLimit = 1.52;
  camera.panningSensibility = 0;
  camera.lowerBetaLimit=0.35; camera.upperBetaLimit=1.45; camera.attachControl(canvas, true);
  camera.keysUp = []; camera.keysDown = []; camera.keysLeft = []; camera.keysRight = [];
  camera.angularSensibilityX = 900; camera.angularSensibilityY = 900;

  // map (aerial) camera: top-down, drag to orbit/pan, wheel zoom, WASD pan
  const mapCam = new ArcRotateCamera('mapCam', -Math.PI / 2, 0.12, 900, new Vector3(0, 0, 0), scene);
  mapCam.minZ = 1; mapCam.maxZ = 3000; mapCam.lowerRadiusLimit = 40; mapCam.upperRadiusLimit = 2600;
  mapCam.upperBetaLimit = 1.35; mapCam.panningSensibility = 18; mapCam.wheelDeltaPercentage = 0.02;
  const applyMapMode = (on: boolean) => {
    scene.activeCamera = on ? mapCam : camera;
    scene.fogDensity = on ? 0.0002 : 0.00055;
    if (on) { mapCam.target.set(player.x, 0, player.z); mapCam.attachControl(canvas, true); camera.detachControl(); document.exitPointerLock?.(); }
    else { mapCam.detachControl(); camera.lowerBetaLimit=0.35; camera.upperBetaLimit=1.45; camera.attachControl(canvas, true); }
  };

  // ACES tone mapping + bloom + FXAA
  scene.imageProcessingConfiguration.toneMappingEnabled = true;
  scene.imageProcessingConfiguration.toneMappingType = ImageProcessingConfiguration.TONEMAPPING_ACES;
  scene.imageProcessingConfiguration.exposure = 1.08;
  scene.imageProcessingConfiguration.contrast = 1.15;
  const pipe = new DefaultRenderingPipeline('pipe', true, scene, [camera]);
  pipe.bloomEnabled = true; pipe.bloomThreshold = 0.82; pipe.bloomWeight = 0.32; pipe.bloomKernel = 48;
  pipe.fxaaEnabled = true;
  pipe.samples = 8;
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
    shadow.mapSize = q === 'ultra' ? 4096 : 2048;
  };
  applyQuality(useGame.getState().quality);
  const unsub = useGame.subscribe((s, prev) => {
    if (s.quality !== prev.quality) applyQuality(s.quality);
    if (s.mapMode !== prev.mapMode) applyMapMode(s.mapMode);
  });

  // movement (WASD / arrows / touch joystick via window.__joy)
  const keys = new Set<string>();
  const kd = (e: KeyboardEvent) => {
    if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code)) e.preventDefault();
    keys.add(e.code);
    if (e.code === 'KeyM') useGame.getState().set({ mapMode: !useGame.getState().mapMode });
    if (e.code === 'KeyF') {
      if (car.driving) { car.driving = false; player.x = car.x + Math.cos(car.ry) * 2.4; player.z = car.z - Math.sin(car.ry) * 2.4; }
      else if (Math.hypot(player.x - car.x, player.z - car.z) < 9) car.driving = true;
    }
  };
  const ku = (e: KeyboardEvent) => keys.delete(e.code);
  window.addEventListener('keydown', kd);
  window.addEventListener('keyup', ku);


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
      const running = keys.has('ShiftLeft') || keys.has('ShiftRight');
      if (len > 0.01) {
        fwd /= Math.max(len, 1); side /= Math.max(len, 1);
        const speed = running ? 9.5 : 4.4;
        // camera-relative movement (GTA style)
        const a = camera.alpha;
        const fx = -Math.cos(a), fz = -Math.sin(a);
        const rx = -fz, rz = fx;
        const mx = (fx * fwd + rx * side) * speed * dt;
        const mz = (fz * fwd + rz * side) * speed * dt;
        const nx = player.x + mx, nz = player.z + mz;
        const inside = colliders.some((c) => player.x > c.minX - 0.45 && player.x < c.maxX + 0.45 && player.z > c.minZ - 0.45 && player.z < c.maxZ + 0.45);
        const blocked = !inside && colliders.some((c) => nx > c.minX - 0.45 && nx < c.maxX + 0.45 && nz > c.minZ - 0.45 && nz < c.maxZ + 0.45);
        if (!blocked && Math.hypot(nx, nz) < 1600) { player.x = nx; player.z = nz; }
        const targetRy = Math.atan2(mx, mz);
        let d = targetRy - player.ry;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        player.ry += d * Math.min(1, dt * 12);
      }
      // driving physics (Forza-style arcade)
      if (car.driving) {
        const accel = (keys.has('KeyW') || keys.has('ArrowUp') ? 14 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 10 : 0);
        car.speed += accel * dt;
        car.speed -= car.speed * 0.55 * dt;
        car.speed = Math.max(-9, Math.min(38, car.speed));
        const steer = ((keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0) - (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0));
        car.ry += steer * dt * Math.min(Math.abs(car.speed) / 6, 1.6) * Math.sign(car.speed || 1);
        const nx = car.x + Math.sin(car.ry) * car.speed * dt;
        const nz = car.z + Math.cos(car.ry) * car.speed * dt;
        const blocked = colliders.some((c) => nx > c.minX - 1.1 && nx < c.maxX + 1.1 && nz > c.minZ - 1.1 && nz < c.maxZ + 1.1);
        if (!blocked && Math.hypot(nx, nz) < 1600) { car.x = nx; car.z = nz; } else car.speed *= -0.25;
        player.x = car.x; player.z = car.z; player.ry = car.ry;
        if (keys.has('Space')) car.speed -= car.speed * 3.2 * dt; // handbrake
      }
      if (car.root) {
        car.root.position.set(car.x, terrainHeight(car.x, car.z) + car.baseY, car.z);
        car.root.rotation.y = car.ry;
      }
      if (player.root) player.root.setEnabled(!car.driving);
      // traffic along main roads
      traffic.forEach((v) => {
        if (!v.root) return;
        const a = v.pts[v.i % v.pts.length], b = v.pts[(v.i + 1) % v.pts.length];
        const seg = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        v.t += (v.speed * dt) / seg;
        if (v.t >= 1) { v.t = 0; v.i = (v.i + 1) % (v.pts.length - 1); }
        const x = a[0] + (b[0] - a[0]) * v.t, z = a[1] + (b[1] - a[1]) * v.t;
        v.root.position.set(x, terrainHeight(x, z) + v.baseY, z);
        v.root.rotation.y = Math.atan2(b[0] - a[0], b[1] - a[1]);
      });
      // NPC walk update
      npcs.forEach((v) => {
        if (!v.root) return;
        const a = v.pts[v.i % v.pts.length], b = v.pts[(v.i + 1) % v.pts.length];
        const seg = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        v.t += (v.speed * dt) / seg;
        if (v.t >= 1) { v.t = 0; v.i = (v.i + 1) % (v.pts.length - 1); }
        const dx = b[0] - a[0], dz = b[1] - a[1];
        const x = a[0] + dx * v.t + (dz / seg) * 4.6;
        const z = a[1] + dz * v.t - (dx / seg) * 4.6;
        const bob = Math.abs(Math.sin(performance.now() / 210 + v.phase)) * 0.07;
        v.root.position.set(x, terrainHeight(x, z) + v.baseY + bob, z);
        v.root.rotation.y = Math.atan2(dx, dz);
      });
      // HUD + minimap
      hud.textContent = car.driving ? `${Math.abs(Math.round(car.speed * 3.6))} km/h · F බහින්න · Space handbrake` : (Math.hypot(player.x - car.x, player.z - car.z) < 9 ? '🚗 F ඔබලා වාහනේට නගින්න' : '');
      const ctx = mmap.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, 150, 150);
        ctx.strokeStyle = 'rgba(255,255,255,.55)'; ctx.lineWidth = 1.4;
        (townData as { roads: { pts: number[][] }[] }).roads.forEach((r) => {
          ctx.beginPath();
          r.pts.forEach((pt, i) => {
            const mx = 75 + (pt[0] - player.x) * 0.16, my = 75 + (pt[1] - player.z) * 0.16;
            if (i === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
          });
          ctx.stroke();
        });
        ctx.fillStyle = '#ffd23f';
        ctx.beginPath(); ctx.arc(75, 75, 4.5, 0, 7); ctx.fill();
        ctx.fillStyle = '#4dd0ff';
        ctx.beginPath(); ctx.arc(75 + (car.x - player.x) * 0.16, 75 + (car.z - player.z) * 0.16, 3.5, 0, 7); ctx.fill();
      }
      // jump
      if (keys.has('Space') && player.jumpY === 0) player.vy = 5.2;
      if (player.vy !== 0 || player.jumpY > 0) {
        player.jumpY += player.vy * dt;
        player.vy -= 14 * dt;
        if (player.jumpY <= 0) { player.jumpY = 0; player.vy = 0; }
      }
      // realistic animation state: idle / walk / run
      const want = car.driving ? '' : len > 0.01 ? (running ? 'Run' : 'Walk') : 'Idle';
      if (want !== player.state) {
        Object.values(player.anims).forEach((g) => g.stop());
        if (want && player.anims[want] || player.anims['Idle']) player.anims[want].play(true);
        player.state = want;
      }
      const gy = terrainHeight(player.x, player.z);
      if (player.root) {
        const bob = 0;
        player.root.position.set(player.x, gy + player.baseY + player.jumpY + bob, player.z);
        player.root.rotation.y = player.ry;
      }
      camera.target.set(player.x, gy + (car.driving ? 2.4 : 1.75) + player.jumpY, player.z);
      if (car.driving && camera.radius < 11) camera.radius = Math.min(11, camera.radius + dt * 6);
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
    sun.position.set(player.x + 90, terrainHeight(player.x, player.z) + 130, player.z - 60);
    sun.setDirectionToTarget(new Vector3(player.x, terrainHeight(player.x, player.z), player.z));
    scene.render();
  });

  const onResize = () => engine.resize();
  window.addEventListener('resize', onResize);
  return () => {
    unsub();
    window.removeEventListener('keydown', kd);
    window.removeEventListener('keyup', ku);
    window.removeEventListener('resize', onResize);
    hud.remove(); mmap.remove(); engine.dispose();
  };
}
