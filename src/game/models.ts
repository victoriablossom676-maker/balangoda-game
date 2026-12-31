import { Scene, SceneLoader, ShadowGenerator, AssetContainer, TransformNode } from '@babylonjs/core';
import '@babylonjs/loaders/glTF';
import { colliders } from './world';

// Third-party free models (see docs/MODELS.md for sources + licences).
// Mint CC0 realistic vehicles/trees, Polyfork CC BY bench/sign.
const BASE = `${import.meta.env.BASE_URL}models/`;
const cache = new Map<string, Promise<AssetContainer>>();

function load(scene: Scene, file: string): Promise<AssetContainer> {
  if (!cache.has(file)) cache.set(file, SceneLoader.LoadAssetContainerAsync(BASE, file, scene));
  return cache.get(file)!;
}

interface PlaceOpts {
  x: number; z: number; y?: number; ry?: number;
  height?: number; length?: number; collide?: boolean;
}

async function place(scene: Scene, shadow: ShadowGenerator, file: string, o: PlaceOpts) {
  const container = await load(scene, file);
  const inst = container.instantiateModelsToScene((n) => `${file}-${n}`);
  const root = inst.rootNodes[0] as TransformNode;
  const { min, max } = root.getHierarchyBoundingVectors(true);
  const size = max.subtract(min);
  let scale = 1;
  if (o.height) scale = o.height / Math.max(size.y, 0.001);
  if (o.length) scale = o.length / Math.max(size.x, size.z, 0.001);
  root.scaling.setAll(scale);
  // align longest horizontal axis to Z (road direction) for vehicles
  const alignZ = o.length && size.x > size.z ? Math.PI / 2 : 0;
  root.rotation.y = alignZ + (o.ry ?? 0);
  root.position.set(o.x, (o.y ?? 0) - min.y * scale, o.z);
  root.getChildMeshes().forEach((m) => { m.receiveShadows = true; shadow.addShadowCaster(m); });
  if (o.collide) {
    const w = Math.max(size.x, size.z) * scale;
    colliders.push({ minX: o.x - w / 3, maxX: o.x + w / 3, minZ: o.z - w / 2, maxZ: o.z + w / 2 });
  }
  return root;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);

export async function loadModels(scene: Scene, shadow: ShadowGenerator) {
  const jobs: Promise<unknown>[] = [];
  const P = (file: string, o: PlaceOpts) => jobs.push(place(scene, shadow, file, o).catch((e) => console.warn('model failed', file, e)));

  // coconut palms on SW bank + behind wall / shops
  for (let z = 18; z < 145; z += rand(9, 15)) P('coconut-palm-tree.glb', { x: rand(-13.5, -8.5), z, y: rand(0.5, 1.4), height: rand(8, 12), ry: rand(0, 6.3) });
  P('coconut-palm-tree.glb', { x: -8.6, z: -11, y: 0.3, height: 10.5 });
  P('coconut-palm-tree.glb', { x: -8.8, z: 13, y: 0.4, height: 11 });
  for (let i = 0; i < 8; i++) P('coconut-palm-tree.glb', { x: rand(22, 48), z: rand(-110, 130), height: rand(8, 12), ry: rand(0, 6.3) });

  // broadleaf trees: behind SW wall, college grounds belts, behind shops
  for (let z = -125; z < -16; z += rand(11, 18)) P('realistic-green-tree.glb', { x: rand(-17, -10), z, height: rand(8, 12), ry: rand(0, 6.3) });
  for (let i = 0; i < 16; i++) P('realistic-green-tree.glb', { x: rand(-150, -35), z: rand(-80, 185), height: rand(8, 13), ry: rand(0, 6.3) });
  for (let i = 0; i < 9; i++) P('realistic-green-tree.glb', { x: rand(24, 55), z: rand(-115, 135), height: rand(8, 12), ry: rand(0, 6.3) });
  P('realistic-green-tree.glb', { x: -10, z: -6, height: 11 });
  P('banyan-tree.glb', { x: -26, z: -34, height: 13 });
  P('banyan-tree.glb', { x: -40, z: 60, height: 14 });
  P('banyan-tree.glb', { x: 30, z: -80, height: 12 });

  // parked vehicles (NE forecourt / shoulder, SW wall) — as in Street View
  P('veh-van.glb', { x: 4.9, z: -18, length: 5.2, collide: true });
  P('veh-van.glb', { x: 4.9, z: 34, length: 5.2, ry: Math.PI, collide: true });
  P('veh-car.glb', { x: 4.9, z: 2, length: 4.5, collide: true });
  P('veh-pickup.glb', { x: 4.9, z: -38, length: 5.1, ry: Math.PI, collide: true });
  P('veh-tuk.glb', { x: -4.9, z: -9, length: 2.7, collide: true });
  P('veh-tuk.glb', { x: 4.9, z: 64, length: 2.7, ry: Math.PI, collide: true });
  P('veh-motorbike.glb', { x: 4.7, z: 18, length: 2.1, ry: 0.4 });
  P('veh-bicycle.glb', { x: -5.1, z: 6.5, length: 1.8, ry: -0.3 });
  P('veh-lorry.glb', { x: 2.2, z: -95, length: 8.5, collide: true });
  // 3 old red buses on SW bank (Jun 2022 Street View)
  P('veh-bus.glb', { x: -11.5, z: 52, y: 1.0, length: 10.8, collide: true });
  P('veh-bus.glb', { x: -14.4, z: 53, y: 1.35, length: 10.8, ry: 0.05, collide: true });
  P('veh-bus.glb', { x: -17.3, z: 54, y: 1.7, length: 10.8, ry: -0.04, collide: true });

  // utility poles along SW side
  for (let z = -160; z <= 170; z += 33) P('utility-pole.glb', { x: -5.6, z, height: 9.5, ry: Math.PI / 2 });

  // bench + road sign near gate / zebra
  P('bench-wooden.glb', { x: -5.2, z: -14, length: 1.9, ry: Math.PI / 2 });
  P('road-sign.glb', { x: 5.0, z: 26, height: 2.9, ry: -Math.PI / 2 });

  await Promise.all(jobs);
}
