import { Scene, SceneLoader, ShadowGenerator, AssetContainer, TransformNode } from '@babylonjs/core';
import '@babylonjs/loaders/glTF';
import { colliders } from './world';
import { terrainHeight, roadPoint, treesData } from './terrain';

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
  const cx = (min.x + max.x) / 2 * scale, cz = (min.z + max.z) / 2 * scale;
  const cos = Math.cos(root.rotation.y), sin = Math.sin(root.rotation.y);
  root.position.set(o.x - (cx * cos + cz * sin), (o.y ?? terrainHeight(o.x, o.z)) - min.y * scale, o.z - (-cx * sin + cz * cos));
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

  // trees across the 500 m radius (positions precomputed avoiding roads/buildings)
  treesData.forEach(([x, z, h], i) => {
    const nearRoad = Math.abs(x) < 26;
    if (nearRoad && i % 2 === 0) P('coconut-palm-tree.glb', { x, z, height: h + 1.5, ry: rand(0, 6.3) });
    else if (i % 17 === 0) P('banyan-tree.glb', { x, z, height: h + 2, ry: rand(0, 6.3) });
    else P('realistic-green-tree.glb', { x, z, height: h, ry: rand(0, 6.3) });
  });
  // hero palms flanking the college gate
  P('coconut-palm-tree.glb', { x: -8.6, z: -11, height: 10.5 });
  P('coconut-palm-tree.glb', { x: -8.8, z: 13, height: 11 });

  // parked vehicles offset from the real road centreline (never in carriageway)
  const veh = (file: string, s: number, off: number, len: number, flip = false) => {
    const p = roadPoint(s, off);
    P(file, { x: p.x, z: p.z, y: p.y, length: len, ry: p.ry + (flip ? Math.PI : 0), collide: true });
  };
  veh('veh-van.glb', -18, 5.1, 5.2); veh('veh-van.glb', 34, 5.1, 5.2, true);
  veh('veh-car.glb', 2, 5.1, 4.5); veh('veh-pickup.glb', -38, 5.1, 5.1, true);
  veh('veh-tuk.glb', -9, -5.1, 2.7); veh('veh-tuk.glb', 64, 5.1, 2.7, true);
  veh('veh-motorbike.glb', 18, 4.9, 2.1); veh('veh-bicycle.glb', 6.5, -5.3, 1.8);
  veh('veh-lorry.glb', -95, 2.4, 8.5);
  veh('veh-ambulance.glb', 130, 5.1, 5.6, true); veh('veh-police.glb', -150, 5.1, 5.0);
  // 3 old red buses on SW bank (Jun 2022 Street View)
  P('veh-bus.glb', { x: -11.5, z: 52, length: 10.8, collide: true });
  P('veh-bus.glb', { x: -14.4, z: 53, length: 10.8, ry: 0.05, collide: true });
  P('veh-bus.glb', { x: -17.3, z: 54, length: 10.8, ry: -0.04, collide: true });

  // utility poles SW shoulder + street lamps NE shoulder, following road curve
  for (let s = -460; s <= 460; s += 33) {
    const p = roadPoint(s, -5.9);
    P('utility-pole.glb', { x: p.x, z: p.z, y: p.y, height: 9.5, ry: p.ry + Math.PI / 2 });
  }
  for (let s = -440; s <= 440; s += 44) {
    const p = roadPoint(s, 5.4);
    P('street-lamp.glb', { x: p.x, z: p.z, y: p.y, height: 7.5, ry: p.ry - Math.PI / 2 });
  }

  P('bench-wooden.glb', { x: -5.2, z: -14, length: 1.9, ry: Math.PI / 2 });
  P('road-sign.glb', { x: 5.0, z: 26, height: 2.9, ry: -Math.PI / 2 });

  await Promise.all(jobs);
}
