import assert from "node:assert/strict";
import "../terrain/catalog.js";
import "../terrain/mesh.js";

const { manifest, tile, maxTileCells } = globalThis.TerrainMesh;
const close = (a, b, tolerance = 1e-8) => assert(Math.abs(a - b) <= tolerance, `${a} ≠ ${b}`);

function create(nx, nz, options = {}) {
  const count = (nx + 1) * (nz + 1);
  const model = {
    name: "晴空大陆 · 测试", nx, nz, width: nx, height: nz, tileWidth: nx, tileHeight: nz, seaLevel: 0,
    heights: new Float32Array(count).fill(10), weights: new Float32Array(count * 6),
    water: new Float32Array(count).fill(NaN), plants: [], ...options
  };
  for (let i = 0; i < count; i++) model.weights[6 * i] = 1;
  return model;
}

function sample(mesh, x, z) {
  const p = mesh.positions, t = mesh.triangles;
  for (let i = 0; i < t.length; i += 3) {
    const a = 3 * t[i], b = 3 * t[i + 1], c = 3 * t[i + 2];
    const bx = p[b] - p[a], bz = p[b + 2] - p[a + 2], cx = p[c] - p[a], cz = p[c + 2] - p[a + 2];
    const dx = x - p[a], dz = z - p[a + 2], det = bx * cz - bz * cx;
    const u = (dx * cz - dz * cx) / det, v = (dz * bx - dx * bz) / det;
    if (u >= -1e-8 && v >= -1e-8 && u + v <= 1.00000001) {
      return (1 - u - v) * p[a + 1] + u * p[b + 1] + v * p[c + 1];
    }
  }
  assert.fail(`地表空洞 (${x}, ${z})`);
}

function checkMesh(mesh, width, height, wet = false) {
  const { positions: p, triangles: t, depths, weights, normals } = mesh;
  for (const values of Object.values(mesh)) assert(values.every(Number.isFinite));
  assert.equal(p.length, depths.length * 3);
  assert.equal(t.length % 3, 0);
  if (!wet) {
    assert.equal(weights.length, depths.length * 6);
    assert.equal(normals.length, p.length);
  }
  for (let i = 0; i < depths.length; i++) {
    assert(p[i * 3] >= 0 && p[i * 3] <= width && p[i * 3 + 2] >= 0 && p[i * 3 + 2] <= height);
    assert(depths[i] >= 0);
    if (!wet) {
      close(Math.hypot(...normals.slice(3 * i, 3 * i + 3)), 1, 0.00001);
      const layers = weights.slice(i * 6, i * 6 + 6);
      assert(layers.every(x => x >= 0 && x <= 1));
      close(layers.reduce((sum, n) => sum + n, 0), 1);
    }
  }
  // 内部边应恰好反向出现两次；漏边、额外细点、翻面和退化三角形都不能通过。
  const edges = new Set();
  const f = Float32Array.from(p);
  let area = 0;
  for (let i = 0; i < t.length; i += 3) {
    const a = t[i] * 3, b = t[i + 1] * 3, c = t[i + 2] * 3;
    const cross = (p[b + 2] - p[a + 2]) * (p[c] - p[a]) - (p[b] - p[a]) * (p[c + 2] - p[a + 2]);
    assert(cross > 0, `面法线必须朝上，投影面积为 ${cross / 2}`);
    assert((f[b + 2] - f[a + 2]) * (f[c] - f[a]) > (f[b] - f[a]) * (f[c + 2] - f[a + 2]),
      "转换为单精度后有退化或翻转的三角面");
    area += cross / 2;
    for (const [from, to] of [[a, b], [b, c], [c, a]]) {
      assert(!edges.has(from * p.length + to));
      edges.add(from * p.length + to);
    }
  }
  assert.equal(new Set(t).size, depths.length, "存在孤立顶点");
  for (const key of edges) {
    const a = Math.floor(key / p.length), b = key % p.length;
    if (edges.has(b * p.length + a)) continue;
    if (wet && !depths[a / 3] && !depths[b / 3]) continue;
    assert((p[a] === p[b] && [0, width].includes(p[a])) ||
      (p[a + 2] === p[b + 2] && [0, height].includes(p[a + 2])), "块内有未缝合边");
  }
  if (!wet) close(area, width * height, width * height * 1e-9);
  return area;
}

function attributes(mesh, i) {
  return [mesh.positions[i * 3 + 1], mesh.depths[i],
    ...(mesh.normals?.slice(3 * i, 3 * i + 3) ?? []), ...(mesh.weights?.slice(6 * i, 6 * i + 6) ?? [])];
}

function border(mesh, axis, pos) {
  const items = [];
  mesh.depths.forEach((_, i) => {
    if (mesh.positions[3 * i + axis] === pos) items.push([mesh.positions[3 * i + 2 - axis], ...attributes(mesh, i)]);
  });
  return items.sort((a, b) => a[0] - b[0]);
}

function checkTile(t) {
  assert.equal(t.lods.length, 4);
  let previous = Infinity;
  const original = new Map();
  for (const mesh of t.lods) {
    checkMesh(mesh, t.width, t.height);
    assert(mesh.triangles.length <= previous, "远处网格比近处更复杂");
    previous = mesh.triangles.length;
    mesh.depths.forEach((_, i) => {
      const key = [mesh.positions[3 * i], mesh.positions[3 * i + 2]].join();
      if (mesh === t.lods[0]) original.set(key, attributes(mesh, i));
      else assert.deepEqual(attributes(mesh, i), original.get(key));
    });
    for (const [axis, pos] of [[0, 0], [0, t.width], [2, 0], [2, t.height]]) {
      assert.deepEqual(border(mesh, axis, pos), border(t.lods[0], axis, pos));
    }
  }
  const { positions: p, depths, triangles } = t.water;
  for (let i = 0; i < depths.length; i++) {
    close(p[i * 3 + 1] - sample(t.lods[0], p[i * 3], p[i * 3 + 2]), depths[i], 0.0001);
  }
  // 每个水面的三角形中心都要在各级地形之上。
  for (let i = 0; i < triangles.length; i += 3) {
    const [a, b, c] = triangles.slice(i, i + 3);
    const center = k => (p[3 * a + k] + p[3 * b + k] + p[3 * c + k]) / 3;
    for (const lod of t.lods) assert(sample(lod, center(0), center(2)) <= center(1) + 0.0001);
  }
  return checkMesh(t.water, t.width, t.height, true);
}

// 非整数采样间距、不能整除的分块尺寸、末块不足一格、穿过多块的河流与海岸。
const scene = create(47, 33, { width: 1313, height: 811, tileWidth: 427, tileHeight: 400 });
scene.weights.fill(0);
for (let i = 0; i < scene.heights.length; i++) {
  const x = i % 48, z = Math.floor(i / 48);
  scene.weights[6 * i + i % 6] = 0.72;
  scene.weights[6 * i + (i + 1) % 6] = 0.28;
  scene.heights[i] = x - 10 + Math.cos(z) * 1.8;
  if (Math.abs(z - 15) <= 2) scene.water[i] = x - 10;
  if (Math.abs(z - 15) <= 1) scene.heights[i] -= 3;
}
const plan = manifest(scene);
assert.deepEqual([plan.format, plan.version, plan.cols, plan.rows], ["EmpyreanTerrain", 1, 4, 3]);
assert.deepEqual(plan.tiles.at(-1), { file: "tiles/t_3_2.json", col: 3, row: 2, x: 1281, z: 800, width: 32, height: 11 });
const chunks = plan.tiles.map(entry => tile(scene, entry));
assert.equal(maxTileCells(scene), Math.max(...chunks.map(t => t.lods[0].triangles.length / 6)));
for (const [i, t] of chunks.entries()) {
  checkTile(t);
  for (const axis of [0, 2]) {
    const neighbor = axis === 0 ? t.col && chunks[i - 1] : t.row && chunks[i - plan.cols];
    if (!neighbor) continue;
    const pos = axis === 0 ? neighbor.width : neighbor.height;
    assert.deepEqual(border(neighbor.lods[3], axis, pos), border(t.lods[0], axis, 0));
    assert.deepEqual(border(neighbor.water, axis, pos), border(t.water, axis, 0));
  }
}

const first = m => tile(m, manifest(m).tiles[0]);
for (const [nx, nz] of [[1, 1], [1, 23], [17, 1], [3, 5], [7, 9], [13, 12], [32, 32]]) {
  const m = create(nx, nz);
  const dry = first(m);
  close(checkTile(dry), 0);
  if (nx === 32) assert(dry.lods[3].triangles.length < dry.lods[0].triangles.length * 0.1);
  for (let i = 0; i < m.heights.length; i++) m.heights[i] = i % (nx + 1) - nx / 2;
  close(checkTile(first(m)), nx * nz / 2);
  m.heights.fill(-5);
  close(checkTile(first(m)), nx * nz);
}

const deep = create(32, 32);
deep.heights.fill(-85);
const ocean = first(deep);
close(checkTile(ocean), 32 * 32);
assert(ocean.water.triangles.length < ocean.lods[0].triangles.length / 10);
const road = create(32, 32);
for (let x = 0; x <= 32; x++) {
  const k = 6 * (13 * 33 + x);
  road.weights[k] = 0;
  road.weights[k + 3] = 1;
}
for (const lod of first(road).lods) {
  assert.equal(lod.weights.filter((value, i) => i % 6 === 3 && value === 1).length, 33, "远景泥路出现中断");
}
const flood = create(13, 17);
for (let i = 0; i < flood.heights.length; i++) flood.heights[i] = (i * 13) % 9 - 4;
checkTile(first(flood));

// 块尾不足一个单精度坐标间隔，以及悬崖前几乎干涸的水洼。
checkTile(first(create(1024, 1, { width: 999999, tileWidth: 126953 })));
const puddle = create(128, 1, { width: 64, tileWidth: 64 });
puddle.heights.fill(12000);
puddle.heights[64] = -0.0001;
const tiny = first(puddle);
checkMesh(tiny.water, tiny.width, tiny.height, true);
assert(tiny.water.positions.every((coord, i) => i % 3 !== 1 || coord === 0), "几乎干涸的水边不应随陡岸翘起");

const peak = create(24, 27);
peak.heights[17 * 25 + 5] = 5300;
peak.heights[19 * 25 + 7] = -180;
const mountains = first(peak);
checkTile(mountains);
for (const lod of mountains.lods) {
  assert(lod.positions.includes(5300));
  assert(lod.positions.includes(-180));
}

// 精确落到 LOD0 的三角面上，过滤水下实例；块角和世界东北角不漏放、不重复。
const flora = create(16, 16, { tileWidth: 8, tileHeight: 8 });
flora.heights[1 * 17 + 1] = 30;
flora.heights[4 * 17 + 4] = -1;
flora.plants = [[0.25, 0.75], [4, 4], [8, 8], [16, 16], [7.999999, 1], [0, 0]].map(([x, z], species) =>
  ({ species, x, z, scale: 1, yaw: 15, phase: 0.5 }));
const plants = manifest(flora).tiles.map(entry => {
  const t = tile(flora, entry);
  assert.deepEqual(t, tile(flora, JSON.parse(JSON.stringify(entry))));
  for (const p of t.plants) for (const lod of t.lods) close(sample(lod, p.x, p.z), p.y);
  return t.plants;
});
assert.deepEqual(plants.map(group => group.map(p => p.species)), [[0, 4, 5], [], [], [2, 3]]);
assert.equal(plants[0][0].y, 15);
const lawn = create(32, 32);
for (let z = 0; z < 32; z++) {
  for (let x = 0; x < 32; x++) lawn.plants.push({ species: 0, x: x + 0.2, z: z + 0.8, scale: 1, yaw: 0, phase: 0 });
}
const meadow = first(lawn);
assert.equal(meadow.plants.length, 1024);
assert(meadow.lods[3].triangles.length < meadow.lods[0].triangles.length / 10, "平坦草地应保留减面能力");

assert.equal(maxTileCells({ nx: 1536, nz: 1024, width: 1536, height: 1024, tileWidth: 256, tileHeight: 256 }), 65536);
console.log("地形网格通过校验。已检查块边、法线、四级 LOD、地表混合、河海裁切与植被归属。");
