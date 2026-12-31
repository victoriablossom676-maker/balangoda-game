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

/* buildings */
function roofPrism(w: number, h: number, d: number, x: number, y: number, z: number, mat: PBRMaterial) {
  // triangular prism via cylinder with 3 tessellations, rotated
  const r = MeshBuilder.CreateCylinder('roof', { diameterTop: 0, diameterBottom: 1, height: 1, tessellation: 4 }, S);
  r.scaling.set(w * 0.72, h, d * 0.72);
  r.rotation.y = Math.PI / 4;
  r.position.set(x, y + h / 2, z);
  r.material = mat; shadow.addShadowCaster(r);
  return r;
}
interface ShopOpts { name: string; sub?: string; bg: string; wall: string; roof: string; storeys: number; w: number; sign?: boolean }
function shop(z: number, o: ShopOpts) {
  const depth = rand(9, 13), x = 6.2 + depth / 2, h = o.storeys * 3.3;
  const wall = pbr('wall', o.wall, 0.9);
  box(o.name, depth, h, o.w, x, h / 2, z, wall, 0, true);
  roofPrism(depth + 1.2, 1.9, o.w + 1.2, x, h, z, pbr('roof', '#ffffff', 0.95, roofTex(S, o.roof), 3, 3));
  // shopfront glass + door facing road (-X face)
  const glass = pbr('glass', '#1c2b33', 0.15); glass.metallic = 0.4;
  plane('shopGlass', o.w * 0.72, 2.4, 6.14, 1.35, z, glass, 0).rotation.y = -Math.PI / 2;
  // awning canopy
  const awn = box('awning', 1.9, 0.09, o.w * 0.9, 5.35, 2.85, z, pbr('awn', '#37474f', 0.8));
  awn.rotation.z = 0.18;
  // windows upstairs
  if (o.storeys > 1) for (let i = 0; i < Math.floor(o.w / 3); i++) {
    plane('win', 1.5, 1.5, 6.14, 4.9, z - o.w / 2 + 2 + i * 3, glass, 0).rotation.y = -Math.PI / 2;
  }
  if (o.sign !== false) {
    const sign = plane('sign', o.w * 0.94, 1.25, 6.1, h - 0.75, z,
      (() => { const m = new StandardMaterial('signM', S); m.diffuseTexture = signTex(S, o.name, o.sub ?? '', o.bg); m.emissiveColor = new Color3(0.55, 0.55, 0.55); return m; })(), 0);
    sign.rotation.y = -Math.PI / 2;
  }
  // dirt/concrete forecourt
  plane('forecourt', 2.6, o.w, 4.9, 0.015, z, pbr('fore', '#ffffff', 1, dirtTex(S), 1, 3));
}

/* main build */
export function buildWorld(scene: Scene, shadowGen: ShadowGenerator) {
  S = scene; shadow = shadowGen;
  const ROAD_LEN = 460;

  // ground base (grass everywhere, road/shops on top)
  plane('ground', 700, 700, -40, -0.05, 0, pbr('ground', '#ffffff', 1, grassTex(S), 90, 90));

  /* road */
  const road = plane('road', 7.6, ROAD_LEN, 0, 0.02, 0, pbr('asphalt', '#ffffff', 0.96, asphaltTex(S), 1.6, 90));
  road.receiveShadows = true;
  const paint = pbr('paint', '#e9eae4', 0.8);
  for (const sx of [-3.55, 3.55]) plane('edgeLine', 0.16, ROAD_LEN, sx, 0.035, 0, paint);
  for (let z = -ROAD_LEN / 2 + 3; z < ROAD_LEN / 2; z += 7) {
    if (z > 12 && z < 30) continue; // zebra area
    plane('dash', 0.15, 3, 0, 0.035, z, paint);
  }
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

  /* college grounds + buildings behind wall */
  plane('field', 190, 260, -105, 0.01, 45, pbr('field', '#ffffff', 1, grassTex(S), 45, 60));
  // olive-green building behind wall NW
  box('collegeBldg', 16, 4.2, 30, -22, 2.1, -55, pbr('olive', '#7d8461', 0.9), 0, true);
  roofPrism(17.5, 2.4, 31.5, -22, 4.2, -55, pbr('roof', '#ffffff', 0.95, roofTex(S, '#5d4037'), 5, 8));
  // building behind gate with brown tiled roof + flag
  box('gateBldg', 14, 4.6, 20, -30, 2.3, 6, pbr('cream', '#e8e0c8', 0.9), 0, true);
  roofPrism(15.5, 2.8, 21.5, -30, 4.6, 6, pbr('roof', '#ffffff', 0.95, roofTex(S, '#6d3b2a'), 5, 6));
  const flagPole = MeshBuilder.CreateCylinder('flagPole', { diameter: 0.09, height: 9, tessellation: 6 }, S);
  flagPole.position.set(-16, 4.5, 0); flagPole.material = pbr('pole', '#cfd4d6', 0.4);
  const flag = plane('flag', 2.4, 1.3, -16, 8.2, 1.25, pbr('flag', '#f5f3ea', 0.9), 0);
  flag.rotation.y = Math.PI / 2;
  // far school blocks S edge of grounds
  for (const [x, z, w] of [[-70, 150, 46], [-45, 168, 34], [-95, 132, 30]] as const) {
    box('schoolBlock', 13, 7.5, w, x, 3.75, z, pbr('school', '#e6ddc4', 0.9), 0, true);
    roofPrism(14.5, 2.6, w + 1.5, x, 7.5, z, pbr('roof', '#ffffff', 0.95, roofTex(S, '#7a3b2e'), 4, 10));
  }

  /* NE shop frontage (from Street View + current map labels) */
  shop(-46, { name: 'LANKA TILES', sub: 'SHOWROOM • WAREHOUSE', bg: '#8c1d18', wall: '#d9d4c7', roof: '#6b6f72', storeys: 1, w: 26 });
  shop(-24, { name: 'HARDWARE', sub: 'බලංගොඩ', bg: '#b34700', wall: '#e07b39', roof: '#7a3b2e', storeys: 2, w: 15 });
  shop(-9, { name: 'CITY STORES', sub: '', bg: '#a61c1c', wall: '#e8913f', roof: '#6d3b2a', storeys: 2, w: 14 });
  shop(9, { name: 'නව කඩය', sub: 'BALANGODA', bg: '#20242a', wall: '#f0ede4', roof: '#4a3a30', storeys: 2, w: 15 });
  shop(27, { name: 'JUICE', sub: 'FRESH • COOL', bg: '#1e7a4c', wall: '#f3ead2', roof: '#7a3b2e', storeys: 2, w: 13 });
  shop(42, { name: 'NEW JC HARDWARE', sub: '', bg: '#14406e', wall: '#e8e2d2', roof: '#5d4037', storeys: 2, w: 15 });
  shop(58, { name: 'STUDIO THARANGA', sub: '', bg: '#4a235a', wall: '#efe9dc', roof: '#6d3b2a', storeys: 2, w: 14 });
  shop(73, { name: 'HEALTHWAY', sub: 'PHARMACY', bg: '#0e6e5c', wall: '#f4f6f2', roof: '#546e7a', storeys: 2, w: 14 });
  shop(92, { name: 'AUTO FUNCTION', sub: '', bg: '#263238', wall: '#dcd6c4', roof: '#6b6f72', storeys: 2, w: 18 });
  shop(-66, { name: 'CAFE LAVENDER', sub: '', bg: '#5e35b1', wall: '#ede7f6', roof: '#4a3a30', storeys: 2, w: 15 });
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
  for (const z of [-70, -35, 35, 70, 115]) {
    const lp = MeshBuilder.CreateCylinder('lampPole', { diameter: 0.16, height: 7.5, tessellation: 8 }, S);
    lp.position.set(5.1, 3.75, z); lp.material = pbr('lamp', '#6e7478', 0.6);
    box('lampArm', 1.7, 0.09, 0.09, 4.35, 7.45, z, pbr('lamp', '#6e7478', 0.6));
    box('lampHead', 0.55, 0.12, 0.28, 3.6, 7.4, z, pbr('lampHead', '#2c3136', 0.5));
  }
  // pedestrian crossing sign NE of zebra
  const signPole = MeshBuilder.CreateCylinder('signPole', { diameter: 0.07, height: 2.6, tessellation: 6 }, S);
  signPole.position.set(4.9, 1.3, 14.5); signPole.material = poleMat;
  const ped = plane('pedSign', 0.85, 0.85, 4.9, 2.9, 14.5, pbr('ped', '#1456c8', 0.6), 0);
  ped.rotation.y = -Math.PI / 2;
  plane('pedTri', 0.6, 0.55, 4.88, 2.9, 14.5, pbr('pedW', '#f2f3ef', 0.6), 0).rotation.y = -Math.PI / 2;

  /* distant hills NW + SE */
  const hillMat = pbr('hill', '#3d6440', 1, grassTex(S), 24, 8);
  for (const [x, z, r, h] of [[-190, -330, 260, 95], [150, -360, 300, 110], [-160, 350, 280, 90],
    [190, 330, 320, 105], [-330, 40, 300, 120], [330, -60, 300, 100]] as const) {
    const hill = MeshBuilder.CreateSphere('hill', { diameter: r * 2, segments: 20 }, S);
    hill.position.set(x, -r + h, z); hill.material = hillMat;
  }
}
