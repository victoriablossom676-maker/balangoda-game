import {
  Scene, MeshBuilder, StandardMaterial, PBRMaterial, Color3, Vector3, Mesh,
  Texture, CreateGreasedLine, ShadowGenerator,
} from '@babylonjs/core';
import { asphaltTex, grassTex, dirtTex, concreteTex, roofTex, signTex, billboardTex, archTex, roadPaintTex } from './textures';

// Local axes: road runs along Z.  -Z = NW (Balangoda town), +Z = SE (Kaltota).
// +X = NE side (shops), -X = SW side (college gate / grounds). Units = metres.
// Origin = Amishka's point 6.6437726877917544, 80.70792311570277.

export interface Collider { minX: number; maxX: number; minZ: number; maxZ: number }
export const colliders: Collider[] = [];

let S: Scene;
let shadow: ShadowGenerator;

function pbr(name: string, color: string, rough = 0.85, tex?: Texture, uScale = 1, vScale = 1) {
  const m = new PBRMaterial(name, S);
  m.albedoColor = Color3.FromHexString(color);
  m.roughness = rough; m.metallic = 0;
  if (tex) { tex.uScale = uScale; tex.vScale = vScale; m.albedoTexture = tex; m.albedoColor = Color3.White(); }
  return m;
}
function box(name: string, w: number, h: number, d: number, x: number, y: number, z: number,
  mat: PBRMaterial | StandardMaterial, ry = 0, collide = false) {
  const b = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d }, S);
  b.position.set(x, y, z); b.rotation.y = ry; b.material = mat;
  b.receiveShadows = true; shadow.addShadowCaster(b);
  if (collide) colliders.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 });
  return b;
}
function plane(name: string, w: number, d: number, x: number, y: number, z: number,
  mat: PBRMaterial | StandardMaterial, rx = Math.PI / 2) {
  const p = MeshBuilder.CreatePlane(name, { width: w, height: d }, S);
  p.position.set(x, y, z); p.rotation.x = rx; p.material = mat; p.receiveShadows = true;
  return p;
}
const rand = (a: number, b: number) => a + Math.random() * (b - a);

/* main build */
export function buildWorld(scene: Scene, shadowGen: ShadowGenerator) {
  S = scene; shadow = shadowGen;
  const ROAD_LEN = 460; void ROAD_LEN;

  const paint = pbr('paint', '#e9eae4', 0.8);
  // zebra crossing ~20 m SE of point
  for (let i = 0; i < 6; i++) plane('zebra', 0.85, 4.6, -3.1 + i * 1.25, 0.04, 21, paint);
  // zig-zag markings approaching zebra
  for (const sx of [-2.6, 2.6]) for (let i = 0; i < 4; i++) {
    const zz = plane('zigzag', 0.16, 2.4, sx + (i % 2 ? 0.45 : -0.45), 0.035, 7 + i * 2.6, paint);
    zz.rotation.z = i % 2 ? 0.5 : -0.5;
  }
  // B38 painted on road NW of point
  const b38 = plane('B38', 2.6, 2.6, 1.8, 0.045, -16,
    (() => { const m = new StandardMaterial('b38m', S); const t = roadPaintTex(S, 'B38'); m.diffuseTexture = t; m.opacityTexture = t; m.emissiveColor = new Color3(0.4, 0.4, 0.4); return m; })());
  b38.rotation.z = Math.PI;
  // shoulders
  for (const sx of [-4.55, 4.55]) plane('shoulder', 1.5, ROAD_LEN, sx, 0.012, 0, pbr('shoulder', '#ffffff', 1, concreteTex(S), 0.5, 90));

  /* SW grass embankment SE of gate + marker posts */
  const bank = plane('bank', 13, 150, -11.5, 1.5, 88, pbr('bank', '#ffffff', 1, grassTex(S), 5, 50));
  bank.rotation.z = -0.24;
  const postB = pbr('postB', '#15161a', 0.8), postW = pbr('postW', '#eceee9', 0.8);
  for (let z = 14; z < 150; z += 9) {
    box('marker', 0.16, 0.55, 0.16, -5.15, 0.28, z, postW);
    box('markerTop', 0.17, 0.2, 0.17, -5.15, 0.62, z, postB);
  }
  // concrete drain SW edge NW
  box('drain', 0.7, 0.28, 130, -5.3, 0.05, -75, pbr('drain', '#8f8c84', 1));

  /* college gate (SW, at point) */
  const white = pbr('gateWhite', '#f2efe6', 0.85);
  const redTrim = pbr('redTrim', '#b02a20', 0.8);
  for (const pz of [-4.6, 4.6]) {
    box('gatePillar', 0.85, 4.6, 0.85, -6.4, 2.3, pz, white, 0, true);
    box('pillarCap', 1.1, 0.32, 1.1, -6.4, 4.75, pz, redTrim);
    box('pillarBase', 1.05, 0.7, 1.05, -6.4, 0.35, pz, redTrim);
  }
  const arch = box('arch', 0.7, 1.5, 10.6, -6.4, 5.55, 0, white);
  const archFace = plane('archFace', 10.6, 1.5, -6.02, 5.55, 0,
    (() => { const m = new StandardMaterial('archM', S); m.diffuseTexture = archTex(S); m.emissiveColor = new Color3(0.5, 0.5, 0.5); return m; })(), 0);
  archFace.rotation.y = Math.PI / 2;
  box('archTrim', 0.78, 0.22, 10.7, -6.4, 6.4, 0, redTrim);
  void arch;
  // black metal gates, open inward
  const gateMat = pbr('gateIron', '#14171b', 0.5); gateMat.metallic = 0.6;
  for (const side of [-1, 1]) {
    const g = new Mesh('gate', S);
    g.position.set(-6.4, 0, side * 4.2); g.rotation.y = side * 1.15;
    for (let i = 0; i < 9; i++) {
      const bar = box('gateBar', 0.05, 2.5, 0.05, 0, 1.35, side * -i * 0.46, gateMat);
      bar.parent = g;
    }
    for (const hy of [0.35, 1.4, 2.45]) {
      const rail = box('gateRail', 0.06, 0.08, 4.0, 0, hy, side * -1.85, gateMat);
      rail.parent = g;
    }
  }
  // paved apron + drive into grounds
  plane('apron', 5.5, 11, -6.2, 0.03, 0, pbr('apron', '#ffffff', 1, concreteTex(S), 2, 3));
  plane('drive', 26, 7, -20, 0.025, 0, pbr('drive', '#ffffff', 1, dirtTex(S), 8, 2));

  /* boundary wall NW + billboards */
  const wallMat = pbr('wall', '#ffffff', 0.95, concreteTex(S), 40, 1);
  box('boundaryWall', 0.35, 2.6, 125, -6.4, 1.3, -68, wallMat, 0, true);
  box('boundaryWallSE', 0.35, 2.2, 26, -6.4, 1.1, 19, wallMat, 0, true);
  for (let z = -128; z < -6; z += 4) { // barbed wire posts + strands
    box('wirePost', 0.06, 0.55, 0.06, -6.4, 2.85, z, gateMat);
  }
  for (const wy of [2.75, 2.95, 3.12]) {
    CreateGreasedLine('barbed', { points: [new Vector3(-6.4, wy, -130), new Vector3(-6.4, wy, -6)] },
      { width: 0.02, color: Color3.FromHexString('#3a3d40') }, S);
  }
  const bb = (z: number, title: string, sub: string, bg: string, y = 3.4, w = 9) => {
    const p = plane('billboard', w, w / 2, -6.1, y, z,
      (() => { const m = new StandardMaterial('bbM', S); m.diffuseTexture = billboardTex(S, title, sub, bg); m.emissiveColor = new Color3(0.45, 0.45, 0.45); return m; })(), 0);
    p.rotation.y = Math.PI / 2;
    box('bbPost', 0.18, y, 0.18, -6.5, y / 2, z - w / 3, gateMat);
    box('bbPost', 0.18, y, 0.18, -6.5, y / 2, z + w / 3, gateMat);
  };
  bb(-13, 'COMMERCE 2026', 'ACCOUNTING • ECONOMICS', '#14532d');
  bb(-34, 'A/L 2026', 'PHYSICS • CHEMISTRY • BIO', '#1e3a6e', 3.6, 10);
  bb(38, 'COMMERCE', 'ACCOUNTING • ECON', '#14532d', 3.2, 8);
  // small poster boards on bank
  for (const [z, c] of [[30, '#c0392b'], [44, '#2456a6'], [58, '#e67e22']] as const) {
    const p = plane('poster', 1.6, 2.1, -7.6, 1.5, z, pbr('poster', c, 0.9), 0);
    p.rotation.y = Math.PI / 2 - 0.25;
    box('posterStake', 0.07, 1.1, 0.07, -7.7, 0.55, z, gateMat);
  }

  // building behind gate with brown tiled roof + flag
  const flagPole = MeshBuilder.CreateCylinder('flagPole', { diameter: 0.09, height: 9, tessellation: 6 }, S);
  flagPole.position.set(-16, 4.5, 0); flagPole.material = pbr('pole', '#cfd4d6', 0.4);
  const flag = plane('flag', 2.4, 1.3, -16, 8.2, 1.25, pbr('flag', '#f5f3ea', 0.9), 0);
  flag.rotation.y = Math.PI / 2;
  // brick stacks in Lanka Tiles yard
  const brick = pbr('brick', '#a0402c', 0.95);
  for (let sIdx = 0; sIdx < 7; sIdx++) {
    const bx = rand(4.6, 5.6), bz = -58 + sIdx * 3.4;
    for (let layer = 0; layer < 5; layer++)
      box('bricks', 0.9, 0.16, 1.6, bx, 0.1 + layer * 0.17, bz, brick);
  }
  // Buddhist flag pole NE near white shop
  const bfPole = MeshBuilder.CreateCylinder('bfPole', { diameter: 0.06, height: 5.5, tessellation: 6 }, S);
  bfPole.position.set(5.2, 2.75, 15); bfPole.material = pbr('pole', '#8a8f94', 0.5);
  const stripes = ['#2456a6', '#f2c230', '#c0392b', '#f5f3ea', '#e67e22'];
  stripes.forEach((c, i) => plane('bfStripe', 0.32, 1.15, 5.2, 4.85, 15.35 + i * 0.33, pbr('bf', c, 0.9), 0).rotation.y = Math.PI / 2);

  /* power poles + wires, street lights */
  const poleMat = pbr('pole', '#9a968c', 0.95, concreteTex(S), 1, 4);
  const poleTops: Vector3[] = [];
  for (let z = -160; z <= 170; z += 33) {
    poleTops.push(new Vector3(-5.6, 9.0, z));
    colliders.push({ minX: -5.9, maxX: -5.3, minZ: z - 0.3, maxZ: z + 0.3 });
  }
  const wireMat = { width: 0.025, color: Color3.FromHexString('#22252a') };
  for (const off of [-0.85, 0, 0.85]) {
    const pts: Vector3[] = [];
    poleTops.forEach((p, i) => {
      pts.push(new Vector3(p.x + off, p.y, p.z));
      const n = poleTops[i + 1];
      if (n) pts.push(new Vector3(p.x + off, p.y - 0.85, (p.z + n.z) / 2));
    });
    CreateGreasedLine('wire', { points: pts }, wireMat, S);
  }
  // wires crossing road at point
  for (const dz of [-2, 0, 2]) {
    CreateGreasedLine('crossWire', {
      points: [new Vector3(-5.6, 8.9, dz), new Vector3(0, 7.9, dz + 3), new Vector3(7, 8.6, dz + 7)],
    }, wireMat, S);
  }
  // pedestrian crossing sign NE of zebra
  const signPole = MeshBuilder.CreateCylinder('signPole', { diameter: 0.07, height: 2.6, tessellation: 6 }, S);
  signPole.position.set(4.9, 1.3, 14.5); signPole.material = poleMat;
  const ped = plane('pedSign', 0.85, 0.85, 4.9, 2.9, 14.5, pbr('ped', '#1456c8', 0.6), 0);
  ped.rotation.y = -Math.PI / 2;
  plane('pedTri', 0.6, 0.55, 4.88, 2.9, 14.5, pbr('pedW', '#f2f3ef', 0.6), 0).rotation.y = -Math.PI / 2;

}