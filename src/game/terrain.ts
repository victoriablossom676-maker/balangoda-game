import {
  Scene, Mesh, VertexData, Vector3, Vector2, PBRMaterial, StandardMaterial, Color3,
  PolygonMeshBuilder, MeshBuilder, ShadowGenerator,
} from '@babylonjs/core';
import data from './data500.json';
import { grassTex, asphaltTex, roofTex, signTex, facadeTex, concreteTex } from './textures';
import { colliders } from './colliders';

interface Road { name: string; cls: string; w: number; pts: number[][] }
interface Building { name: string; pts: number[][]; h: number; area: number }
const D = data as unknown as {
  ext: number; n: number; grid: number[][]; roads: Road[]; buildings: Building[];
  trees: number[][]; pois: { name: string; x: number; z: number; ry: number }[];
  named: { name: string; x: number; z: number }[];
};
export const treesData = D.trees;
export const primaryRoad = D.roads.find((r) => r.cls === 'primary') ?? D.roads[0];

export function terrainHeight(x: number, z: number): number {
  const { ext, n, grid } = D;
  const step = (2 * ext) / (n - 1);
  const fx = Math.max(0, Math.min(n - 1.001, (x + ext) / step));
  const fz = Math.max(0, Math.min(n - 1.001, (z + ext) / step));
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j;
  return grid[j][i] * (1 - u) * (1 - v) + grid[j][i + 1] * u * (1 - v) +
    grid[j + 1][i] * (1 - u) * v + grid[j + 1][i + 1] * u * v;
}

/** Point at distance s along primary road from origin projection, offset sideways (+NE). */
export function roadPoint(s: number, offset: number): { x: number; z: number; y: number; ry: number } {
  const pts = primaryRoad.pts;
  // find segment nearest origin, walk s metres from there
  let best = 0, bestD = 1e9;
  pts.forEach((p, i) => { const d = p[0] * p[0] + p[1] * p[1]; if (d < bestD) { bestD = d; best = i; } });
  let i = best, remaining = s;
  const dir = s >= 0 ? 1 : -1;
  while (remaining !== 0) {
    const next = i + dir;
    if (next < 0 || next >= pts.length) break;
    const segLen = Math.hypot(pts[next][0] - pts[i][0], pts[next][1] - pts[i][1]);
    if (Math.abs(remaining) <= segLen) {
      const t = Math.abs(remaining) / segLen;
      const x = pts[i][0] + (pts[next][0] - pts[i][0]) * t;
      const z = pts[i][1] + (pts[next][1] - pts[i][1]) * t;
      const dx = (pts[next][0] - pts[i][0]) / segLen * dir, dz = (pts[next][1] - pts[i][1]) / segLen * dir;
      const px = x + dz * offset, pz = z - dx * offset;
      return { x: px, z: pz, y: terrainHeight(px, pz), ry: Math.atan2(dx, dz) };
    }
    remaining -= dir * segLen; i = next;
  }
  const p = pts[i];
  return { x: p[0] + offset, z: p[1], y: terrainHeight(p[0] + offset, p[1]), ry: 0 };
}

function pbr(scene: Scene, name: string, color: string, rough = 0.9) {
  const m = new PBRMaterial(name, scene);
  m.albedoColor = Color3.FromHexString(color); m.roughness = rough; m.metallic = 0;
  return m;
}

export function buildTerrain(scene: Scene, shadow: ShadowGenerator) {
  const { ext, n, grid } = D;
  const step = (2 * ext) / (n - 1);
  const positions: number[] = [], indices: number[] = [], uvs: number[] = [], colors: number[] = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = -ext + i * step, z = -ext + j * step, y = grid[j][i];
    positions.push(x, y, z); uvs.push(i / 4, j / 4);
    const t = Math.max(0, Math.min(1, (y + 45) / 80));
    colors.push(0.72 + t * 0.4, 0.95 + t * 0.25, 0.62 + t * 0.3, 1);
  }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i, b = a + 1, c = a + n, d = c + 1;
    indices.push(a, c, b, b, c, d);
  }
  const normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  const vd = new VertexData();
  vd.positions = positions; vd.indices = indices; vd.normals = normals; vd.uvs = uvs; vd.colors = colors;
  const terrain = new Mesh('terrain500', scene);
  vd.applyToMesh(terrain);
  const mat = new PBRMaterial('terrainMat', scene);
  const gt = grassTex(scene); gt.uScale = 1; gt.vScale = 1;
  mat.albedoTexture = gt; mat.roughness = 1; terrain.useVertexColors = true;
  terrain.material = mat; terrain.receiveShadows = true;
  terrain.freezeWorldMatrix();

  /* road ribbons following terrain */
  const roadMat = new PBRMaterial('roadMat', scene);
  roadMat.albedoTexture = asphaltTex(scene); roadMat.roughness = 0.96;
  const laneMat = pbr(scene, 'laneMat', '#8d8a80', 1);
  for (const road of D.roads) {
    const pos: number[] = [], idx: number[] = [], uv: number[] = [];
    let dist = 0;
    road.pts.forEach((p, i) => {
      const q = road.pts[Math.min(i + 1, road.pts.length - 1)];
      const o = road.pts[Math.max(i - 1, 0)];
      let dx = q[0] - o[0], dz = q[1] - o[1];
      const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
      if (i > 0) dist += Math.hypot(p[0] - road.pts[i - 1][0], p[1] - road.pts[i - 1][1]);
      const hw = road.w / 2;
      const lx = p[0] + dz * hw, lz = p[1] - dx * hw, rx = p[0] - dz * hw, rz = p[1] + dx * hw;
      pos.push(lx, terrainHeight(lx, lz) + 0.07, lz, rx, terrainHeight(rx, rz) + 0.07, rz);
      uv.push(0, dist / 6, 1, dist / 6);
      if (i > 0) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    });
    const nrm: number[] = []; VertexData.ComputeNormals(pos, idx, nrm);
    const rvd = new VertexData(); rvd.positions = pos; rvd.indices = idx; rvd.normals = nrm; rvd.uvs = uv;
    const mesh = new Mesh(`road-${road.cls}`, scene); rvd.applyToMesh(mesh);
    mesh.material = road.cls === 'primary' || road.cls === 'residential' ? roadMat : laneMat;
    mesh.receiveShadows = true; mesh.freezeWorldMatrix();
  }
  // centre dashes + edge lines on primary road
  const paint = pbr(scene, 'paint', '#e9eae4', 0.8);
  for (let s = -480; s < 480; s += 7) {
    if (s > 10 && s < 32) continue;
    const p = roadPoint(s, 0);
    const dash = MeshBuilder.CreatePlane('dash', { width: 0.15, height: 3 }, scene);
    dash.position.set(p.x, p.y + 0.1, p.z); dash.rotation.x = Math.PI / 2; dash.rotation.z = -p.ry;
    dash.material = paint; dash.freezeWorldMatrix();
  }
  for (const off of [-3.55, 3.55]) for (let s = -480; s < 480; s += 10) {
    const p = roadPoint(s, off);
    const line = MeshBuilder.CreatePlane('edge', { width: 0.16, height: 10.2 }, scene);
    line.position.set(p.x, p.y + 0.1, p.z); line.rotation.x = Math.PI / 2; line.rotation.z = -p.ry;
    line.material = paint; line.freezeWorldMatrix();
  }

  /* curbs + NE sidewalk along primary road */
  const curbMat = new PBRMaterial('curbMat', scene);
  curbMat.albedoTexture = concreteTex(scene); curbMat.roughness = 1;
  for (const off of [-4.15, 4.15]) for (let s = -480; s < 480; s += 10) {
    const p = roadPoint(s + 5, off);
    const curb = MeshBuilder.CreateBox('curb', { width: 0.35, height: 0.22, depth: 10.2 }, scene);
    curb.position.set(p.x, p.y + 0.1, p.z); curb.rotation.y = p.ry;
    curb.material = curbMat; curb.receiveShadows = true; curb.freezeWorldMatrix();
  }
  for (let s = -480; s < 480; s += 10) {
    const p = roadPoint(s + 5, 5.15);
    const walk = MeshBuilder.CreateBox('sidewalk', { width: 1.7, height: 0.14, depth: 10.2 }, scene);
    walk.position.set(p.x, p.y + 0.05, p.z); walk.rotation.y = p.ry;
    walk.material = curbMat; walk.receiveShadows = true; walk.freezeWorldMatrix();
  }
  /* junction aprons where side roads meet */
  for (const road of D.roads) {
    if (road.cls === 'primary') continue;
    for (const end of [road.pts[0], road.pts[road.pts.length - 1]]) {
      let bestD = 1e9;
      for (const pp of primaryRoad.pts) bestD = Math.min(bestD, Math.hypot(pp[0] - end[0], pp[1] - end[1]));
      if (bestD < 14) {
        const apron = MeshBuilder.CreateDisc('junctionApron', { radius: Math.max(road.w, 6), tessellation: 24 }, scene);
        apron.position.set(end[0], terrainHeight(end[0], end[1]) + 0.055, end[1]);
        apron.rotation.x = Math.PI / 2; apron.material = roadMat;
        apron.receiveShadows = true; apron.freezeWorldMatrix();
      }
    }
  }

  /* buildings: real OSM footprints extruded */
  const wallPalette = ['#e8e0c8', '#f0ede4', '#e6d7b8', '#dcd6c4', '#efe9dc', '#e2cfae', '#d9d4c7', '#f3ead2']
    .map((c, i) => { const m = new PBRMaterial(`wall${i}`, scene); const ft = facadeTex(scene, c); ft.uScale = 0.14; ft.vScale = 0.14; m.albedoTexture = ft; m.roughness = 0.92; return m; });
  const roofPalette = ['#7a3b2e', '#6d3b2a', '#5d4037', '#546e7a', '#8a4a38']
    .map((c, i) => { const m = new PBRMaterial(`roof${i}`, scene); m.albedoTexture = roofTex(scene, c); m.roughness = 0.95; return m; });
  D.buildings.forEach((b, bi) => {
    try {
      const shape = b.pts.map((p) => new Vector2(p[0], p[1]));
      const cx = b.pts.reduce((a, p) => a + p[0], 0) / b.pts.length;
      const cz = b.pts.reduce((a, p) => a + p[1], 0) / b.pts.length;
      const baseY = terrainHeight(cx, cz) - 0.4;
      const builder = new PolygonMeshBuilder(`bldg${bi}`, shape, scene);
      const mesh = builder.build(false, b.h);
      mesh.position.y = baseY + b.h; // extrude goes downward in Babylon polygon builder
      mesh.material = wallPalette[bi % wallPalette.length];
      mesh.receiveShadows = true; shadow.addShadowCaster(mesh); mesh.freezeWorldMatrix();
      const roofB = new PolygonMeshBuilder(`roof${bi}`, shape, scene);
      const roof = roofB.build(false, 0.35);
      roof.position.y = baseY + b.h + 0.35;
      roof.material = roofPalette[bi % roofPalette.length];
      roof.receiveShadows = true; shadow.addShadowCaster(roof); roof.freezeWorldMatrix();
      const xs = b.pts.map((p) => p[0]), zs = b.pts.map((p) => p[1]);
      colliders.push({ minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) });
    } catch { /* skip degenerate footprint */ }
  });

  /* name boards at relevant places */
  const board = (name: string, x: number, z: number, ry: number, big = false) => {
    const y = terrainHeight(x, z);
    const postMat = pbr(scene, 'boardPost', '#3a3f44', 0.6);
    for (const off of [-1.4, 1.4]) {
      const post = MeshBuilder.CreateCylinder('boardPost', { diameter: 0.12, height: 2.6, tessellation: 6 }, scene);
      post.position.set(x + Math.cos(ry) * off, y + 1.3, z - Math.sin(ry) * off);
      post.material = postMat;
    }
    const w = big ? 8.5 : 6.2;
    const face = MeshBuilder.CreatePlane('nameBoard', { width: w, height: w / 4 }, scene);
    face.position.set(x, y + 3.4, z); face.rotation.y = ry;
    const m = new StandardMaterial('boardMat', scene);
    m.diffuseTexture = signTex(scene, name, '', '#14532d');
    m.emissiveColor = new Color3(0.5, 0.5, 0.5);
    m.backFaceCulling = false;
    face.material = m; shadow.addShadowCaster(face);
  };
  D.pois.forEach((p) => board(p.name, p.x, p.z, p.ry, p.name.length > 22));
  D.named.forEach((p) => board(p.name, p.x, p.z, Math.PI / 4, true));
  // road name boards
  D.roads.filter((r) => r.name).forEach((r) => {
    const mid = r.pts[Math.floor(r.pts.length / 2)];
    board(r.name, mid[0] + 5, mid[1], Math.PI / 4);
  });
  void Vector3;
}
