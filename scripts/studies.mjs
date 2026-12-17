// 运行 node scripts/studies.mjs 将路线白模写为可在建模软件中打开的 GLB。
import { readFileSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { runInNewContext } from "node:vm";
import { pathToFileURL } from "node:url";

export const sceneIds = ["lakeside", "grove", "thunder-ridge", "homestead",
  ...Array.from({ length: 9 }, (_, i) => "realm-" + (i + 1))];

export function loadStudy(id, root = ".") {
  const window = {};
  for (const file of ["mesh", id]) {
    const filename = join(root, "assets", "studies", file + ".js");
    runInNewContext(readFileSync(filename, "utf8"), { window }, { filename });
  }
  const api = window.empyreanMeshes;
  return { model: api.compile(id), api };
}

export function makeGlb({ model, api }) {
  const { title, routes, views, overview, notes, groups } = model;
  const json = {
    asset: { version: "2.0", generator: "晴空纪 · 场景路线白模" }, scene: 0,
    scenes: [{ name: title, nodes: groups.map((_, i) => i), extras: { notes, overview, views, routes } }],
    nodes: [], meshes: [], materials: [], buffers: [], bufferViews: [], accessors: []
  };
  const binary = [];
  const surfaces = new Map();
  let length = 0;
  function material(key) {
    if (!surfaces.has(key)) {
      const color = api.rgb(api.palette[key]).map(c => c <= .04045 ? c/12.92 : ((c + .055) / 1.055)**2.4);
      const material = { name: key, pbrMetallicRoughness: {
        baseColorFactor: [...color, 1], metallicFactor: 0, roughnessFactor: .87
      }};
      surfaces.set(key, json.materials.push(material) - 1);
    }
    return surfaces.get(key);
  }
  // 顶点保留硬边法线。坐标和法线同一缓冲，按材质分批，按建筑部件分物体。
  for (const { name, faces } of groups) {
    const primitives = [];
    for (const [key, triangles] of Map.groupBy(faces, f => f.mat)) {
      const count = triangles.length * 3;
      const bytes = Buffer.alloc(count * 24);
      const min = [Infinity, Infinity, Infinity], max = min.map(v => -v);
      let pos = 0;
      for (const { a, b, c, n } of triangles) for (const v of [a, b, c]) {
        for (let i = 0; i < 3; i++) {
          const val = Math.fround(v[i]);
          min[i] = Math.min(min[i], val);
          max[i] = Math.max(max[i], val);
          bytes.writeFloatLE(val, pos + i*4);
          bytes.writeFloatLE(n[i], pos + 12 + i*4);
        }
        pos += 24;
      }
      const bufferView = json.bufferViews.length;
      json.bufferViews.push({ buffer: 0, byteOffset: length, byteLength: bytes.length, byteStride: 24, target: 34962 });
      const common = { bufferView, componentType: 5126, type: "VEC3", count };
      const POSITION = json.accessors.push({ ...common, byteOffset: 0, min, max }) - 1;
      const NORMAL = json.accessors.push({ ...common, byteOffset: 12 }) - 1;
      primitives.push({ attributes: { POSITION, NORMAL }, material: material(key) });
      binary.push(bytes);
      length += bytes.length;
    }
    json.nodes.push({ name, mesh: json.meshes.push({ name, primitives }) - 1 });
  }
  json.buffers.push({ byteLength: length });
  const encoded = Buffer.from(JSON.stringify(json));
  const jsonChunk = Buffer.alloc(Math.ceil(encoded.length / 4) * 4, 32);
  encoded.copy(jsonChunk);
  const header = Buffer.alloc(20), binHeader = Buffer.alloc(8);
  header.write("glTF");
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(28 + jsonChunk.length + length, 8);
  header.writeUInt32LE(jsonChunk.length, 12);
  header.write("JSON", 16);
  binHeader.writeUInt32LE(length, 0);
  binHeader.write("BIN", 4);
  return Buffer.concat([header, jsonChunk, binHeader, ...binary]);
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  for (const id of sceneIds) {
    const glb = makeGlb(loadStudy(id));
    const file = "assets/studies/" + id + ".glb";
    writeFileSync(file, glb);
    console.log(file, glb.length, "bytes");
  }
}
