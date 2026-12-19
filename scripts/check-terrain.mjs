import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { inflateRawSync, crc32 } from "node:zlib";
import { createContext, runInContext } from "node:vm";
import { checkEmbeddedTools } from "./embed-terrain-tools.mjs";
import "../terrain/catalog.js";
import "../terrain/model.js";
import "../terrain/atlas.js";
import "../terrain/scenes.js";
import "../terrain/plans.js";
import "../terrain/mesh.js";
import "../terrain/bridges.js";
import "../terrain/export.js";
import "../terrain/controls.js";
import "../terrain/profile.js";
import "./check-terrain-mesh.mjs";

const { create, sample, resize, defaults, validate, stroke } = globalThis.TerrainModel;
const { check, parse, serialize } = globalThis.TerrainPlans;
const tool = (mode,props) => ({ ...TerrainControls.tool, mode, radius:16, ...props });
const mid = {x:160,z:80};
const at = m => sample(m,mid.x,mid.z);
const settings = { ...defaults, width:320, height:160, nx:80, nz:40, tileWidth:130, tileHeight:83 };
const m = create(settings);

assert.throws(()=>validate({...m,nx:1536,nz:1536}), /总格数/);
assert.throws(()=>validate({...m,seaLevel:Infinity}), /海平面/);
assert.throws(()=>validate({...m,tileWidth:1,tileHeight:1}), /4096/);
assert.throws(()=>validate({...m,autoGrass:"false"}), /草坪/);
assert.throws(()=>validate({...m,name:"  "}), /方案名/);

// 各工具独立安装，按编号对照三端真实原型表，防止旧地图中物种被调换。
const items = TerrainCatalog.items;
assert.equal(items.length,42);
assert.equal(new Set(items.map(i=>i.key)).size,42);
assert.deepEqual(items.slice(0,6).map(i=>i.key),["meadow","reed","daisy","lavender","oak","pine"]);
assert.deepEqual(Object.keys(TerrainCatalog.groups).map(group=>items.filter(i=>i.group===group).length),[8,8,14,12]);
const blender = readFileSync(new URL("../terrain/blender/empyrean_terrain.py",import.meta.url),"utf8");
const rows = [...blender.matchAll(/^\s*\("([a-z]+)", "([^"]+)", "(\w+)", ([.\d]+), "([a-f0-9]{6})"\),/gm)];
assert.deepEqual(rows.map(([,key,name,group,h,color])=>[key,name,group,+h,"#"+color]),
  items.map(({key,name,group,height,color})=>[key,name,group,height,color]));
const unity = readFileSync(new URL("../terrain/unity/Editor/EmpyreanPrototypes.cs",import.meta.url),"utf8");
const keys = [...unity.match(/Names\s*=\s*\{([^}]+)\}/)[1].matchAll(/"([a-z]+)"/g)].map(row=>row[1]);
const sizes = unity.match(/Heights\s*=\s*\{([^}]+)\}/)[1].replace(/[f\s]/g,"").split(",").filter(Boolean).map(Number);
assert.deepEqual(keys,items.map(i=>i.key));
assert.deepEqual(sizes,items.map(i=>i.height));
for (const season of [null, -1, 4.1, "1", Infinity]) assert.throws(()=>validate({...m,season}),/季节/);
for (const wind of [null, -1, 2.1, "1", NaN]) assert.throws(()=>validate({...m,wind}),/风力/);
const original = serialize(m);
const legacy = JSON.parse(original);
delete legacy.season; delete legacy.wind;
assert.deepEqual(parse(JSON.stringify(legacy)),m);
assert.throws(()=>parse(JSON.stringify({...legacy,plants:[{species:items.length}]})),/花草树石/);
const action = stroke(m,tool("raise"),mid);
action.move({x:230,z:130});
const high = serialize(m);
assert.equal(at(m).y>12,true);
action.swap();
assert.equal(serialize(m)===original,true);
action.swap();
assert.equal(serialize(m)===high,true);
const lower = stroke(m,tool("lower",{delta:300}),mid);
assert(at(m).depth>0);
lower.swap();
const value = at(m).y;
const soften = stroke(m,tool("smooth",{strength:100}),mid);
assert(at(m).y!==value);
soften.swap();
stroke(m,tool("flatten",{target:32}),mid);
assert.equal(at(m).y,32);
for(let i=0;i<6;i++) {
  stroke(m,tool("paint",{surface:i,strength:100}),mid);
  assert.equal(at(m).surface,i);
  assert.equal(at(m).weights[i],1);
}
const line = stroke(m,tool("river",{autoLevel:false,level:9,depth:6}),mid);
line.move({x:300,z:80});
assert.equal(at(m).y,3);
assert.equal(at(m).depth,6);
assert(sample(m,265,80).depth>0);
const profile = TerrainProfile.section(m,{x:240,z:45},{x:240,z:115});
assert.equal(profile.length,70);
assert(profile.deep>5.5 && profile.deep<=6);
assert(profile.points.some(p=>p.depth===0 && p.y===9));
const erase = stroke(m,tool("eraseWater"),mid);
assert.equal(at(m).y,32);
assert.equal(at(m).depth,0);
erase.swap();
assert.equal(at(m).depth,6);
assert(!stroke(m,tool("plant",{density:1}),mid).changed);
const rock = stroke(m,tool("plant",{density:1,species:34}),mid);
assert(rock.changed);
const under = TerrainMesh.manifest(m).tiles.flatMap(t=>TerrainMesh.tile(m,t).plants);
assert.equal(under.length,1);
assert.equal(under[0].species,34);
assert.equal(under[0].depth,6);
rock.swap();
const dry = {x:20,z:20};
const one = stroke(m,tool("plant",{species:30,single:true,scale:1.85,yaw:73}),dry);
one.move({x:230,z:120});
assert.equal(m.plants.length,1);
assert.equal(m.plants[0].scale,1.85);
assert.equal(m.plants[0].yaw,73);
one.swap();
assert.equal(m.plants.length,0);
const catalogue = create({...settings,season:3.71,wind:0});
for (const item of items) stroke(catalogue,tool("plant",{density:1,species:item.id,variation:0}),dry);
assert.deepEqual(parse(serialize(catalogue)),catalogue);
const erased=stroke(catalogue,tool("erasePlant",{species:34,onlyGroup:true,onlySpecies:false}),dry);
assert.equal(catalogue.plants.length,30);
assert(catalogue.plants.every(p=>items[p.species].group!=="stone"));
erased.swap();
assert.equal(catalogue.plants.length,42);
const data = TerrainMesh.manifest(catalogue);
assert.equal(data.wind,0);
assert.equal(data.season,3.71);
assert.deepEqual(data.species,keys);
assert(data.tiles.flatMap(t=>TerrainMesh.tile(catalogue,t).plants).every(p=>!("depth" in p)));
for (let species=0;species<6;++species) stroke(m,tool("plant",{density:1,species}),dry);
const remove = stroke(m,tool("erasePlant",{species:3,onlySpecies:true}),dry);
assert.deepEqual(m.plants.map(p=>p.species),[0,1,2,4,5]);
remove.swap();
assert.equal(m.plants.length,6);
const wide = resize(m,{...settings,width:640,nx:160,nz:80,autoGrass:false});
assert.equal(wide.plants[0].x,40);
assert.equal(sample(wide,320,80).depth,6);
assert.equal(wide.autoGrass,false);
assert.deepEqual(check(wide),wide);
assert.deepEqual(parse(serialize(m)),m);
assert.throws(()=>parse('{"format":"EmpyreanTerrain"}'),/方案文件/);
assert.throws(()=>parse(JSON.stringify({...JSON.parse(original),heights:""})),/格点/);
assert.throws(()=>check({...m,plants:[{...m.plants[0],species:-1}]}),/花草树石/);
assert.throws(()=>check({...m,weights:m.weights.map(()=>0)}),/权重/);

// 原图中的 37 处落点不得误落水中。每个导出块都能单独生成，不能重复计入边缘植株。
const context = createContext({window:{}});
runInContext(readFileSync(new URL("../assets/map/journey-atlas.js",import.meta.url),"utf8"),context);
const atlas = create(defaults,"atlas");
check(atlas);
for (const site of context.window.JOURNEY_ATLAS.sites) {
  assert.equal(sample(atlas,site.x/100*atlas.width,(1-site.y/100)*atlas.height).depth,0,site.name);
}
assert.deepEqual(new Set(atlas.plants.map(p=>p.species)),new Set(TerrainCatalog.items.map(item=>item.id)));
const woods=TerrainScenes.forest();
const grove=TerrainAtlas.grove(woods);
assert.deepEqual(grove,{x:80,z:60});
assert.equal(woods.season,0);
assert.equal(TerrainMesh.manifest(woods).tiles.length,12);
assert.deepEqual(parse(serialize(woods)),woods);
for (const model of [atlas,woods]) {
  const drowned = model.plants.filter(p=>sample(model,p.x,p.z).depth>0);
  assert(drowned.length>0);
  assert(drowned.every(p=>items[p.species].group==="stone"));
}
const world = TerrainMesh.manifest(atlas);
assert.equal(world.tiles.length,96);
const faces = [0,0,0,0];
let plants = 0;
for (const entry of world.tiles) {
  const block = TerrainMesh.tile(atlas,entry);
  plants += block.plants.length;
  block.lods.forEach((mesh,k)=>{faces[k]+=mesh.triangles.length/3;});
}
assert.equal(plants,atlas.plants.length);
assert(faces.every((n,i)=>i===0 || n<faces[i-1]));

// 用 Node 自带解压器读回浏览器实际生成的本地文件头、中央目录和数据。
function unpack(data) {
  const end = data.length-22;
  assert.equal(data.readUInt32LE(end),0x06054b50);
  const count = data.readUInt16LE(end+10);
  const out = new Map();
  let dir = data.readUInt32LE(end+16);
  for(let i=0;i<count;i++) {
    assert.equal(data.readUInt32LE(dir),0x02014b50);
    const pos = data.readUInt32LE(dir+42);
    assert.equal(data.readUInt32LE(pos),0x04034b50);
    const method=data.readUInt16LE(pos+8);
    const length=data.readUInt32LE(pos+18);
    const nameLength=data.readUInt16LE(pos+26);
    const offset=pos+30+nameLength;
    const name=data.toString("utf8",pos+30,offset);
    assert.equal(name,data.toString("utf8",dir+46,dir+46+nameLength));
    const source=data.subarray(offset,offset+length);
    const raw=method===8?inflateRawSync(source):source;
    assert.equal(raw.length,data.readUInt32LE(pos+22));
    assert.equal(crc32(raw),data.readUInt32LE(pos+14));
    assert(!out.has(name) && !name.includes(".."));
    out.set(name,raw);
    dir+=46+nameLength;
  }
  assert.equal(dir,end);
  return out;
}
checkEmbeddedTools();
for (const compress of [true,false]) {
  const originalCompression=globalThis.CompressionStream;
  try {
    if(!compress) globalThis.CompressionStream=undefined;
    const controller=new AbortController();
    let files;
    const report=await TerrainExport.archive(wide,controller.signal,()=>{},async blob=>{
      files=unpack(Buffer.from(await blob.arrayBuffer()));
    });
    assert.equal(report.tiles,10);
    const manifest=JSON.parse(files.get("world.json"));
    assert.equal(manifest.autoGrass,false);
    assert.equal(manifest.season,wide.season);
    assert.equal(manifest.wind,wide.wind);
    assert.deepEqual(manifest.species,keys);
    assert.deepEqual(parse(files.get("world.terrain.json").toString()),wide);
    assert.equal(files.get("height.r16").length,wide.heights.length*2);
    for(const tile of manifest.tiles) assert.equal(JSON.parse(files.get(tile.file)).lods.length,4);
    for(const [name,source] of Object.entries(TerrainBridges)) assert.equal(files.get(name)?.toString(),source);
    controller.abort();
    await assert.rejects(TerrainExport.archive(wide,controller.signal,()=>{},()=>assert.fail("取消后不应下载")), {name:"AbortError"});
  } finally { globalThis.CompressionStream=originalCompression; }
}
console.log(`地形校验通过 · ${world.tiles.length} 块 · ${plants} 个实例 · 四级三角面 ${faces.join(" / ")} · 画笔、备份、导出和离线工具均通过`);
