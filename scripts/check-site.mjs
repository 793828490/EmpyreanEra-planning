// 在项目根目录执行 node scripts/check-site.mjs [pakage]。只读取网页数据和正式资源。
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { runInNewContext, Script } from "node:vm";
import { crc32, inflateSync } from "node:zlib";
import { sceneIds } from "./studies.mjs";

const root = resolve(process.argv[2] ?? ".");
const read = file => readFileSync(join(root, file));
const text = file => read(file).toString("utf8");
const validId = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const requiredNames = "晴空大陆 永冻之土 星野大森林 苍冕山脉 曙辉原野 晨风丘陵 曜烬沙海 苍雪河 晴空平原 晴空森林 映雪湖 银弧湾 断日大峡谷 传说之岛 恶魔岛 星落瀑布 暴风山 曜庭帝国 神圣教廷 日珀王国 苍冕王国 亚特兰提斯".split(" ");
const retired = /逐浪巨[瑶鳐]|金鬃海龙|赤潮巨章|流光鳐|云髯峰羊|大羽妖|[莹萤]苔龟|铃苔灵|金叶团雀/;
const oldNames = /亚特兰蒂斯|星落瀑(?!布)|青陇|晨隘公国|双塔埠|奥尔涅(?!村)|林镜外林|赤冕黑岸|石肩小部/;

function fields(row, keys, label) {
  for (const key of keys.split(" ")) {
    assert(typeof row?.[key] === "string" && row[key].trim(), label + " 缺少 " + key);
  }
}

function unique(values, label) {
  const seen = new Set();
  for (const value of values) {
    assert(!seen.has(value), label + " 重复 " + value);
    seen.add(value);
  }
  return seen;
}

function exact(actual, expected, label) {
  const missing = [...expected].filter(key => !actual.has(key));
  const extra = [...actual].filter(key => !expected.has(key));
  assert(!missing.length && !extra.length,
    `${label} 不匹配。缺少 ${missing.join("、") || "无"}，多出 ${extra.join("、") || "无"}`);
}

function pngSize(bytes, path) {
  assert(bytes.length >= 45 && bytes.toString("hex", 0, 8) === "89504e470d0a1a0a" &&
    bytes.readUInt32BE(8) === 13 && bytes.toString("ascii", 12, 16) === "IHDR" &&
    bytes.toString("ascii", bytes.length - 8, bytes.length - 4) === "IEND", path + " PNG 格式不完整");
  return [bytes.readUInt32BE(16), bytes.readUInt32BE(20)];
}

function webpSize(bytes, path, transparent = false) {
  assert(bytes.length >= 30 && bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.readUInt32LE(4) + 8 === bytes.length && bytes.toString("ascii", 8, 12) === "WEBP", path + " WebP 格式不完整");
  const kind = bytes.toString("ascii", 12, 16);
  if (kind === "VP8X") {
    assert(!transparent || (bytes[20] & 16), path + " 缺少透明通道");
    return [bytes.readUIntLE(24, 3) + 1, bytes.readUIntLE(27, 3) + 1];
  }
  if (kind === "VP8L") {
    const bits = bytes.readUInt32LE(21);
    assert(!transparent || (bits & (1 << 28)), path + " 缺少透明通道");
    return [(bits & 16383) + 1, ((bits >>> 14) & 16383) + 1];
  }
  assert(kind === "VP8 " && !transparent, path + " WebP 编码或透明通道错误");
  return [bytes.readUInt16LE(26) & 16383, bytes.readUInt16LE(28) & 16383];
}

// 还原 PNG 每行的 alpha 字节，排除全不透明的背景和整张空白图。
function paeth(left, up, corner) {
  const a = Math.abs(up - corner), b = Math.abs(left - corner);
  const c = Math.abs(left + up - 2 * corner);
  return a <= b && a <= c ? left : b <= c ? up : corner;
}

function checkUnit(bytes, path, human) {
  const [width, height] = pngSize(bytes, path);
  assert(width && height && bytes[24] === 8 && bytes[25] === 6 && bytes[28] <= 1, path + " 应为 8 位 RGBA");
  assert(!human || (width === 1080 && height === 1440), path + " 人物应为 1080 × 1440");
  const chunks = [];
  for (let pos = 8; pos < bytes.length;) {
    const type = bytes.toString("ascii", pos + 4, pos + 8);
    const end = pos + 8 + bytes.readUInt32BE(pos);
    assert(end + 4 <= bytes.length && bytes.readUInt32BE(end) === crc32(bytes.subarray(pos + 4, end)),
      path + " PNG 数据块损坏 " + type);
    assert(type !== "acTL", path + " 必须为单帧 PNG");
    if (type === "IDAT") chunks.push(bytes.subarray(pos + 8, end));
    pos = end + 4;
  }
  // 非隔行图只有一组行，Adam7 的七组行各自独立过滤。
  const passes = bytes[28] === 0 ? [[0, 0, 1, 1]] :
    [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]];
  const raw = inflateSync(Buffer.concat(chunks), { maxOutputLength: (width * 4 + 7) * height });
  let pos = 0, visible = false, clear = false, touchesEdge = false;
  for (const [x0, y0, dx, dy] of passes) {
    if (x0 >= width || y0 >= height) continue;
    const line = new Uint8Array(Math.ceil((width - x0) / dx));
    for (let y = y0; y < height; y += dy) {
      const filter = raw[pos++];
      assert(filter <= 4, path + " 扫描行损坏");
      let left = 0, corner = 0;
      for (let x = 0; x < line.length; x++, pos += 4) {
        const up = line[x];
        let alpha = raw[pos + 3];
        if (filter === 1) alpha += left;
        if (filter === 2) alpha += up;
        if (filter === 3) alpha += (left + up) >> 1;
        if (filter === 4) alpha += paeth(left, up, corner);
        line[x] = alpha;
        corner = up;
        left = line[x];
        visible ||= left > 0;
        clear ||= left === 0;
        if (left && (y === 0 || y === height-1 || x0+dx*x === 0 || x0+dx*x === width-1)) touchesEdge = true;
      }
    }
  }
  assert(pos === raw.length && visible && clear, path + " 缺少透明或有效像素，或扫描行长度不符");
  assert(!touchesEdge, path + " 立绘触及画布边缘，请核对完整轮廓和安全边");
}

function checkArt(entries) {
  const expected = { scenes: new Set(), thumbs: new Set(), units: new Set(), portraits: new Set() };
  const hashes = new Map();
  function image(dir, file, human = false) {
    const path = `assets/atlas/${dir}/${file}`;
    expected[dir].add(file);
    const bytes = read(path);
    const hash = createHash("sha256").update(bytes).digest("hex");
    assert(!hashes.has(hash), path + " 与 " + hashes.get(hash) + " 重复使用同一幅图");
    hashes.set(hash, path);
    if (dir === "units") checkUnit(bytes, path, human);
    else {
      const size = webpSize(bytes, path, dir === "portraits");
      assert(size.every(Boolean), path + " 图片宽高无效");
      if (dir === "scenes") assert.deepEqual(size, [1254,1254], path + " 栖地插图规格不符");
      if (dir === "thumbs") assert.deepEqual(size, [530,530], path + " 栖地缩略图规格不符");
    }
  }
  for (const entry of entries) {
    const { id, name, units } = entry;
    fields(entry, "id name race habitat role traits behavior use", id);
    assert(validId.test(id), name + " 的子种族 ID 无效 " + id);
    assert(Array.isArray(units) && units.length, name + " 未收录个体");
    unique(units.map(unit => unit.name), name + " 的个体名");
    image("scenes", id + ".webp");
    image("thumbs", id + ".webp");
    units.forEach((unit, i) => {
      const stem = id + "-" + String(i + 1).padStart(2, "0");
      fields(unit, "name note", stem);
      // 雪女虽列在野外图鉴，仍按人形立绘规格校验。
      image("units", stem + ".png", !entry.regions || id === "snow");
      image("portraits", stem + ".webp");
    });
  }
  for (const [dir, names] of Object.entries(expected)) {
    const folder = "assets/atlas/" + dir;
    const files = readdirSync(join(root, folder)).filter(name => /\.(png|webp|jpe?g|avif)$/i.test(name));
    exact(new Set(files), names, folder);
  }
  return { units: expected.units.size, files: hashes.size };
}

function checkTrails({ realms, sites, roads, junctions, trails }, map) {
  const source = text("assets/map/atlas.json");
  checkCopy("assets/map/atlas.json", source);
  const data = JSON.parse(source.replace(/^\uFEFF/, ""));
  const update = "，请用 scripts/render-atlas.py 重新生成图件和坐标";
  for (const [name, list] of [["realms",realms],["sites",sites]]) {
    assert.equal(data[name].length, list.length, name + " 数量有变" + update);
    for (const row of list) {
      const orig = data[name].find(s => s.id === row.id);
      for (const key of Object.keys(row)) {
        if (key !== "x" && key !== "y") assert.equal(row[key], orig?.[key], row.name + " 的 " + key + " 有变" + update);
      }
    }
  }
  for (const node of data.junctions) assert.equal(junctions[node.id], node.name, node.name + update);
  const ids = unique([...sites.map(s => s.id), ...Object.keys(junctions)], "陆路节点");
  unique(trails.map(t => t.id), "陆路锚点");
  exact(unique(trails.map(t => t.name), "陆路名"), new Set(data.roads.map(r => r.name)), "地图陆路");
  for (const t of trails) {
    const edges = data.roads.filter(r => r.name === t.name);
    const check = t.name + " 的路段或标注与底稿不一致" + update;
    assert(validId.test(t.id) && roads[t.kind]?.color && t.stops.every(id => ids.has(id)), check);
    assert(edges.length + 1 === t.stops.length && edges.every((r, i) => r.kind === t.kind &&
      r.from === t.stops[i] && r.to === t.stops[i+1]), check);
    assert.equal(t.notes.join(""), edges.map(r => r.travel || "").join(""), check);
    const path = t.points.split(" ").map(p => p.split(",").map(Number));
    assert(path.length === t.stops.length + edges.reduce((n, e) => n+e.via.length,0), check);
    assert(path.every(([x,y]) => x >= 0 && y >= 0 && x <= map.width && y <= map.height), check);
    let pos = 0;
    for (const [i, id] of t.stops.entries()) {
      const site = sites.find(s => s.id === id);
      if (site) assert(Math.abs(path[pos][0] - site.x*map.width/100) < .02 &&
        Math.abs(path[pos][1] - site.y*map.height/100) < .02, check);
      if (edges[i]) pos += edges[i].via.length + 1;
    }
  }
  console.log(data.roads.length + " 段陆路，" + trails.length + " 条具名道路，" + trails.flatMap(t => t.notes).length + " 段行旅记录");
}

function checkWorld(world, atlas, peoples, wildlife) {
  const { realms, sites } = atlas;
  const { regions, maps, realmProfiles, siteProfiles } = world;
  const countries = unique(realms.map(r => r.id), "国家编号");
  const places = unique(sites.map(s => s.name), "据点名称");
  const areas = unique(regions.map(r => r.id), "地域编号");
  const realmNames = unique(realms.map(r => r.name), "国名");
  for (const name of ["曜庭帝国", "神圣教廷", "日珀王国", "苍冕王国"]) {
    assert(realmNames.has(name), "地图缺少指定国家 " + name);
  }
  assert(places.has("亚特兰提斯"), "地图缺少海族旧都亚特兰提斯");
  unique(regions.map(r => r.name), "地域名称");
  exact(new Set(Object.keys(realmProfiles)), new Set(realms.map(r => String(r.id))), "国家名录");
  exact(new Set(Object.keys(siteProfiles)), unique(sites.map(s => s.id), "据点编号"), "据点名录");
  exact(unique(regions.flatMap(r => r.settlements), "地域聚落"), places, "地图与地域的聚落");
  for (const { id, name } of realms) {
    assert(Number.isInteger(id) && id > 0 && name?.trim(), "国家编号或名称无效 " + id);
    fields(realmProfiles[id], "theme overview local approach postcard", name);
    assert(sites.filter(s => s.realm === id && s.kind === "capital").length === 1, name + " 的首府应有且仅有一处");
    for (const supply of realmProfiles[id].pharmacy ?? []) {
      for (const drug of supply.items) assert(world.medicines.some(m => m.name === drug), name + " 药品名错误 " + drug);
    }
  }
  for (const s of sites) {
    fields(s, "id name location kind people", s.id);
    assert(siteProfiles[s.id]?.trim() && [s.x, s.y].every(n => Number.isFinite(n) && n >= 0 && n <= 100), s.name + " 据点描述或坐标无效");
    assert(s.realm === 0 || s.realm === null || countries.has(s.realm), s.name + " 归属无效 " + s.realm);
  }
  for (const site of world.manaSites) assert(countries.has(site.realm), site.title + " 归属无效 " + site.realm);
  const names = new Set(peoples.map(entry => entry.name));
  for (const r of regions) {
    fields(r, "id name overview", r.id);
    assert(validId.test(r.id), r.name + " 的地域编号无效 " + r.id);
    for (const name of unique(r.species, r.name + " 族群")) assert(names.has(name), r.name + " 族群未收录 " + name);
  }
  for (const wild of wildlife) {
    assert(Array.isArray(wild.regions) && wild.regions.length, wild.name + " 缺少出没地域");
    for (const id of unique(wild.regions, wild.name + " 栖地")) assert(areas.has(id), wild.name + " 栖地未收录 " + id);
  }
  unique(maps.map(m => m.image), "地图文件");
  assert(maps.some(m => m.showSettlements), "没有可定位据点的地图");
  checkTrails(atlas, maps.find(m => m.showSettlements));
  for (const { image, width, height } of maps) {
    assert(!/[\\/]/.test(image), "地图路径无效 " + image);
    const bytes = read("assets/map/" + image);
    const size = image.endsWith(".png") ? pngSize(bytes, image) : webpSize(bytes, image);
    assert.deepEqual(size, [width, height], image + " 实际尺寸与资料不符");
  }
  for (const key of ["medicines", "currencies", "weaponTypes", "crops", "trees", "farmTools"]) {
    for (const item of world[key]) {
      const src = item.pictures[0].src;
      const [file, icon] = src.split("#");
      assert(/^\.\/assets\/[\w-]+\.svg$/.test(file) && text(file).includes('id="' + icon + '"'), item.name + " 图标无效 " + src);
    }
  }
}

function checkCopy(file, content) {
  for (const pattern of [retired, oldNames]) {
    const hit = content.match(pattern);
    if (hit) {
      const line = content.slice(0, hit.index).split("\n").length;
      assert.fail(`${file}:${line} 出现已下架条目或旧名「${hit[0]}」`);
    }
  }
}

function checkWebsite(html, world, atlas, entries) {
  const anchors = unique([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]), "页面锚点");
  const validProfiles = new Set(entries.map(e => e.id));
  for (const region of world.regions) anchors.add("region-" + region.id);
  for (const country of atlas.realms) anchors.add("realm-" + country.id);
  for (const ref of html.matchAll(/href="#([^"]+)"/g)) assert(anchors.has(ref[1]), "失效锚点 " + ref[1]);
  for (const chapter of world.loreSections) {
    if (chapter.systemChapter) assert(anchors.has(chapter.systemChapter), "未找到系统章节 " + chapter.systemChapter);
    for (const item of chapter.entries) for (const id of item.profiles ?? []) {
      assert(validProfiles.has(id), "种族设定中的图鉴关联无效 " + id);
    }
  }
  function resource(file) {
    assert(!file.includes("..") && statSync(join(root,file)).size, "页面资源缺失 " + file);
  }
  for (const [, file] of html.matchAll(/(?:src(?:set)?|href)="\.\/([\w\u4e00-\u9fff./-]+)"/g)) resource(file);
  const css = text("styles.css");
  for (const [, path] of css.matchAll(/url\(["']?\.\/([^"')#]+)/g)) resource(path);
  for (const file of ["app.js", "world.js", "assets/ui/icons.js", "assets/studies/mesh.js",
    "assets/studies/render.js", "assets/studies/viewer.js", ...sceneIds.map(id => "assets/studies/" + id + ".js")]) {
    const script = text(file);
    checkCopy(file, script);
    new Script(script, { filename: file });
  }
  const art = new Set(["title", "lakeside-mobile", "forest-mobile", "storm-mobile"]);
  for (const id of [...sceneIds,"companionship"]) {
    art.add(id);
    art.add(id + "-small");
  }
  for (const id of art) {
    const f = "assets/key-art/" + id + ".webp";
    const [w,h] = webpSize(read(f),f,id === "title");
    if (id.endsWith("-mobile")) assert(h > w, "主视觉竖图异常 " + id);
    else if (id !== "title") assert(Math.abs(w/h - 2.25) < .01 && w >= 1040, "主视觉横图异常 " + id);
  }
  const archive = {};
  const catalog = text("assets/character-references/catalog.js");
  checkCopy("历版参考",catalog);
  runInNewContext(catalog, { window: archive });
  for (const row of archive.empyreanCharacterCatalog) {
    for (const path of [row.thumb, row.image]) resource("assets/character-references/" + decodeURI(path));
  }
}

function main() {
  const window = {};
  const sources = ["data.js", "peoples.js", "wildlife.js", "assets/map/journey-atlas.js"];
  for (const filename of sources) {
    const source = text(filename);
    checkCopy(filename, source);
    runInNewContext(source, { window }, { filename, timeout: 2000 });
  }
  const html = text("index.html");
  checkCopy("index.html", html);
  const { empyreanAtlasData: data, empyreanPeoples: peoples, empyreanWildlife: wildlife, JOURNEY_ATLAS: atlas } = window;
  assert(data?.world && !data.groups && peoples?.length && wildlife?.length && atlas?.sites?.length, "网页资料缺失或仍在使用旧版平铺图鉴");
  const content = JSON.stringify([data.world, atlas]);
  for (const name of requiredNames) assert(content.includes(name), "缺少指定地名 " + name);
  assert(peoples.every(e => !e.regions), "族群的地域关联应记录在 world.regions 中");
  const entries = [...peoples, ...wildlife];
  unique(entries.map(e => e.id), "子种族 ID");
  unique(entries.map(e => e.name), "子种族名称");
  checkWebsite(html, data.world, atlas, entries);
  checkWorld(data.world, atlas, peoples, wildlife);
  const { units, files } = checkArt(entries);
  console.log(`通过 · ${root}\n${data.world.maps.length} 幅地图，${atlas.realms.length} 国，${atlas.sites.length} 处据点，${data.world.regions.length} 个地域`);
  console.log(`${entries.length} 个子种族（族群 ${peoples.length}，野外 ${wildlife.length}），${units} 个个体，${files} 份图鉴资源`);
}

try {
  main();
} catch (error) {
  console.error("站点自检未通过 · " + error.message);
  process.exitCode = 1;
}
