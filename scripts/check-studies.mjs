// 检查试排路线的支撑面与人体净空。仅作几何预检，运行时碰撞仍需在游戏里验收。
import { readFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { loadStudy, makeGlb, sceneIds } from "./studies.mjs";

const radius = .36, step = .21, stature = 1.8, spacing = .18;
const dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const lerp = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const vec = a => a.length === 3 && a.every(Number.isFinite);

// 将三角面投影到 XZ；在直立的三角面上改查有限高度范围内的边缘。
function elevation({ a, b, c, n }, x, z) {
  if (Math.abs(n[1]) < 1e-7) return;
  const dx = x - a[0], dz = z - a[2];
  const ux = b[0] - a[0], uz = b[2] - a[2], vx = c[0] - a[0], vz = c[2] - a[2];
  const det = ux*vz - uz*vx;
  const u = (dx*vz - dz*vx) / det, v = (dz*ux - dx*uz) / det;
  if (u < -1e-7 || v < -1e-7 || u + v > 1.0000001) return;
  return a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]);
}

function touchesSide(tri, x, y, z) {
  let poly = [tri.a, tri.b, tri.c];
  for (const h of [y + step, y + stature]) {
    const result = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i+1)%poly.length];
      if (h < y + 1 ? a[1] >= h : a[1] <= h) result.push(a);
      if ((h-a[1])*(h-b[1]) < 0) result.push(lerp(a, b, (h-a[1])/(b[1]-a[1])));
    }
    poly = result;
  }
  return poly.some((a, i) => {
    const b = poly[(i+1)%poly.length], dx = b[0]-a[0], dz = b[2]-a[2];
    const t = Math.max(0, Math.min(1, ((x-a[0])*dx + (z-a[2])*dz)/(dx*dx + dz*dz || 1)));
    return Math.hypot(x-a[0]-t*dx, z-a[2]-t*dz) < radius;
  });
}

function spatialIndex(model) {
  const key = (x, z) => x + "," + z;
  const cell = v => Math.floor(v / 4);
  const grid = new Map();
  for (const { name, faces } of model.groups) for (const t of faces) {
    assert([t.a,t.b,t.c,t.n].every(vec) && Math.abs(Math.hypot(...t.n)-1) < 1e-6, "坐标或法线异常 " + name);
    const min = t.a.map((v,i) => Math.min(v,t.b[i],t.c[i]));
    const max = t.a.map((v,i) => Math.max(v,t.b[i],t.c[i]));
    const entry = { ...t, name, min, max };
    for (let i = cell(min[0]-radius); i <= cell(max[0]+radius); i++) {
      for (let j = cell(min[2]-radius); j <= cell(max[2]+radius); j++) {
        const k = key(i,j);
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(entry);
      }
    }
  }
  return (x, z) => grid.get(key(cell(x),cell(z))) ?? [];
}

function check(model) {
  const lookup = spatialIndex(model);
  let samples = 0, total = 0;
  const failures = new Map();
  function probe([x, y, z], dx, dz, route) {
    const issue = reason => {
      const label = route + " " + reason;
      const at = [x,y,z].map(v => v.toFixed(2)).join(", ");
      if (!failures.has(label)) failures.set(label, { first: at, count: 0 });
      const item = failures.get(label);
      item.last = at;
      item.count++;
    };
    const support = [false, false, false];
    for (const tri of lookup(x,z)) {
      const { min, max, name } = tri;
      if (min[0] > x+radius || max[0] < x-radius || min[2] > z+radius || max[2] < z-radius ||
          min[1] > y+stature || max[1] < y-step) continue;
      const h = elevation(tri,x,z);
      if (max[1] > y+step && (h > y+step && h <= y+stature || touchesSide(tri,x,y,z))) {
        issue("净空不足 · " + name);
        break;
      }
      if (tri.n[1] < .5 || tri.mat === "water") continue;
      for (let j = -1; j <= 1; j++) {
        if (support[j+1]) continue;
        const hit = j ? elevation(tri,x+j*dx,z+j*dz) : h;
        if (Math.abs(hit-y) <= step) support[j+1] = true;
      }
    }
    if (!support.every(Boolean)) issue("底面缺失或落差过大");
    samples++;
  }
  assert(model.routes?.length && model.views?.length && vec(model.overview.eye) && vec(model.overview.target));
  for (const view of model.views) assert(vec(view.eye) && vec(view.target) && dist(view.eye,view.target) > .1);
  for (const { name, points } of model.routes) {
    assert(name && points.length > 1 && points.every(vec));
    for (let i = 1; i < points.length; i++) {
      const a = points[i-1], b = points[i];
      const len = dist(a,b), n = Math.ceil(len/spacing);
      const vx = b[0]-a[0], vz = b[2]-a[2];
      const ratio = radius / Math.hypot(vx,vz);
      assert(Number.isFinite(ratio), name + " 相邻节点水平距离为零");
      for (let j = 0; j <= n; j++) probe(lerp(a,b,j/n), vz*ratio, -vx*ratio, name);
      total += len;
    }
  }
  const faces = model.groups.reduce((n, g) => n+g.faces.length,0);
  console.log(model.title, model.groups.length, "组", faces, "面", model.routes.length, "条路线",
    total.toFixed(1), "米", samples, "个截面");
  for (const [reason, f] of failures) console.error("  " + reason, f.count, "处", f.first, "→", f.last);
  return { passed: failures.size === 0, routes: model.routes.length, meters: total, samples };
}

// 从文件反读交错顶点和法线，独立检查分块偏移、包围盒与导出材质。
function checkGlb(bytes, model) {
  const u32 = pos => bytes.readUInt32LE(pos);
  assert(bytes.toString("ascii",0,4) === "glTF" && u32(4) === 2 && u32(8) === bytes.length);
  const end = 20 + u32(12), start = end + 8;
  assert(end % 4 === 0 && bytes.toString("ascii",16,20) === "JSON");
  assert(u32(end+4) === 0x004e4942 && start + u32(end) === bytes.length);
  const doc = JSON.parse(bytes.toString("utf8",20,end));
  const scene = doc.scenes[doc.scene];
  assert(doc.asset.version === "2.0" && doc.buffers[0].byteLength === u32(end));
  assert(scene.name === model.title && scene.nodes.length === model.groups.length);
  assert(scene.extras.routes.length === model.routes.length && scene.extras.views.length === model.views.length);
  let total = 0;
  for (const index of scene.nodes) {
    const node = doc.nodes[index], group = doc.meshes[node.mesh];
    assert(node.name === group.name && group.primitives.length > 0);
    let faces = 0;
    for (const { attributes, material } of group.primitives) {
      assert(doc.materials[material]?.name);
      const pos = doc.accessors[attributes.POSITION], normal = doc.accessors[attributes.NORMAL];
      const view = doc.bufferViews[pos.bufferView];
      assert(pos.bufferView === normal.bufferView && pos.count === normal.count && pos.count % 3 === 0);
      assert([pos,normal].every(a => a.componentType === 5126 && a.type === "VEC3"));
      assert(pos.byteOffset === 0 && normal.byteOffset === 12 && view.byteStride === 24);
      assert(view.buffer === 0 && view.byteOffset === total && view.byteLength === 24 * pos.count);
      const min = [Infinity,Infinity,Infinity], max = [-Infinity,-Infinity,-Infinity];
      for (let i = 0; i < pos.count; i++) {
        const p = start + view.byteOffset + i * view.byteStride;
        let norm2 = 0;
        for (let k = 0; k < 3; k++) {
          const value = bytes.readFloatLE(p + 4*k);
          assert(Number.isFinite(value));
          min[k] = Math.min(min[k], value);
          max[k] = Math.max(max[k], value);
          norm2 += bytes.readFloatLE(p + normal.byteOffset + 4*k) ** 2;
        }
        assert(Math.abs(norm2 - 1) < 1e-5, group.name + " 法线长度异常");
      }
      assert(min.every((v,i) => v === pos.min[i] && max[i] === pos.max[i]), group.name + " 包围盒异常");
      faces += pos.count / 3;
      total += view.byteLength;
    }
    assert(faces === model.groups[index].faces.length);
  }
  assert(start + total === bytes.length);
}

const id = process.argv[2], root = process.argv[3] || ".";
const tests = id && id !== "--all" ? [id] : sceneIds;
let routes = 0, meters = 0, samples = 0;
for (const name of tests) {
  assert(sceneIds.includes(name));
  const study = loadStudy(name, root);
  const result = check(study.model);
  if (!result.passed) process.exitCode = 1;
  routes += result.routes;
  meters += result.meters;
  samples += result.samples;
  if (tests.length > 1) {
    const bytes = readFileSync(join(root,"assets","studies",name+".glb"));
    assert(makeGlb(study).equals(bytes), name + " GLB 已过期，请先运行 node scripts/studies.mjs");
    checkGlb(bytes, study.model);
  }
}
if (tests.length > 1) {
  console.log(process.exitCode ? "存在异常" : "通过", "·", tests.length, "处白模", routes, "条路线",
    meters.toFixed(1), "米", samples, "个截面");
}
