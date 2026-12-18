import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createContext, runInContext } from "node:vm";

function verifyLibrary(){
  // 限定为本工程的数据与正文脚本。校验不依赖浏览器，也不需要联网。
  const root=fileURLToPath(new URL("../", import.meta.url));
  const path=name=>join(root,name);
  const context=createContext({window:{}});
  for (const file of ["data.js","assets/map/journey-atlas.js","places.js","species.js","rules.js","library.js"]) {
    runInContext(readFileSync(path(file),"utf8"),context,{filename:file});
  }
  const {ReferenceBook:book,SPECIES:species}=context.window;
  const {world,atlas,sites,people,parents,realms,notes,landmarks,rules}=book;
  const source=JSON.parse(readFileSync(path("assets/map/atlas.json"),"utf8").replace(/^\uFEFF/,""));
  const art=new Set();
  function asset(name) {
    assert(!name.includes("..") && !name.includes("\\") && !name.startsWith("/"),`非法资源名 ${name}`);
    const file=path("assets/"+name);
    const info=lstatSync(file);
    assert(info.isFile() && info.size>0,`缺少有效文件 ${name}`);
    art.add(name);
    return file;
  }
  function fields(entry,keys,label) {
    for (const key of keys.split(" ")) {
      assert(typeof entry?.[key]==="string" && entry[key].trim(),`${label} 缺少 ${key}`);
    }
  }
  function unique(ids,label) {
    assert.equal(new Set(ids).size,ids.length,`${label} 编号重复`);
  }
  function slug(id){
    assert.match(id,/^[a-z0-9]+(?:-[a-z0-9]+)*$/,`资料编号格式错误 ${id}`);
  }

  // 子种族与个体使用同一个字段标准，个体只从所属子种族进入。
  const entries=species.flatMap(entry=>[entry,...(entry.individuals||[])]);
  unique(entries.map(entry=>entry.id),"图鉴");
  unique(species.map(entry=>entry.name),"子种族名称");
  // 以个体为形象代表的子种族与该个体共用原图，其他条目仍各有独立线稿。
  const originals=entries.filter(entry=>!entry.representative);
  unique(originals.map(entry=>entry.image),"图鉴线稿");
  unique(originals.map(entry=>entry.version),"图鉴线稿内容");
  unique(entries.filter(entry=>entry.quest).map(entry=>entry.quest.title),"委托名称");
  for(const entry of entries) {
    fields(entry,"id name family summary habitat traits behavior use image version alt",entry.id);
    slug(entry.id);
    assert(Array.isArray(entry.sites),`${entry.name} 缺少据点列表`);
    unique(entry.sites,entry.name);
    for(const site of entry.sites) assert(sites.has(site),`${entry.name} 引用了未知地点 ${site}`);
    for(const note of entry.notes||[]) fields(note,"title description",entry.name);
    if(entry.quest) fields(entry.quest,"title tactic",entry.name);
    for(const id of entry.related||[]) assert(id!==entry.id && people.has(id),`${entry.name} 关联图鉴有误 ${id}`);
    if(parents.has(entry.id)) assert.equal(entry.family,parents.get(entry.id).family,`${entry.name} 的图鉴分类有误`);
    if(entry.representative) {
      assert.equal(parents.get(entry.representative),entry,`${entry.name} 的形象代表须属于该子种族`);
      const portrait=people.get(entry.representative);
      for(const field of ["image","version","alt"]) {
        assert.equal(entry[field],portrait[field],`${entry.name} 与形象代表 ${portrait.name} 应共用同一份线稿和图注`);
      }
      continue;
    }
    assert.equal(entry.image,entry.id+".webp",`${entry.name} 需要独立的图鉴线稿`);
    const file=asset("bestiary/"+entry.image);
    const version=createHash("sha256").update(readFileSync(file)).digest("hex").slice(0,12);
    assert.equal(entry.version,version,`${entry.name} 原图已变化，请先核对来源和形态，再同步 species.js 中的 version`);
  }
  const storm=people.get("storm-dragon");
  assert.equal(parents.get(storm?.id)?.id,"dragon","暴风龙须登记为龙族个体");
  assert.equal(people.get("dragon").representative,storm.id,"龙族应以暴风龙为形象代表");
  // 首页概念原画独立于图鉴，按原始字节校验。
  const cover="storm-dragon-concept.jpg";
  const hash=createHash("sha256").update(readFileSync(asset(cover))).digest("hex");
  assert.equal(hash,"e9f15e05420a52b998f376a1b6c3e9acd744c4cd292de7ea8ce8e5b926a4efeb","暴风龙概念原画已变化");
  assert(readFileSync(path("index.html"),"utf8").includes(`src="./assets/${cover}?v=${hash.slice(0,12)}"`),"首页需引用原版暴风龙概念图");
  const plates=new Set(originals.map(entry=>entry.image));
  for(const name of readdirSync(path("assets/bestiary"))) {
    if(!name.startsWith(".")) assert(plates.has(name),`图鉴目录有未收录的文件 ${name}`);
  }

  // 对照制图数据，避免只改 atlas.json 却未更新网页路网。
  for (const [key,records] of [["sites",source.sites],["realms",source.realms],["junctions",source.junctions],["routes",source.roads]]) {
    assert.equal(atlas[key].length,records.length,`行旅图 ${key} 数量变化，请重新导出`);
    atlas[key].forEach((entry,index)=>{
      for(const [field,value] of Object.entries(entry)) {
        if(field==="x" || field==="y") assert(value>=0 && value<=100,`${entry.name} 超出地图边界`);
        else assert.equal(value,records[index][field],`行旅图 ${key} 的 ${entry.name} 需重新导出 ${field}`);
      }
    });
  }
  unique(atlas.realms.map(entry=>entry.id),"国家");
  const stops=[...atlas.sites,...atlas.junctions].map(x=>x.id);
  unique(stops,"城镇与路口");
  for (const road of atlas.routes) {
    assert(stops.includes(road.from) && stops.includes(road.to) && road.from!==road.to,`${road.name} 的起止点有误`);
    assert(Object.hasOwn(atlas.roads,road.kind),`${road.name} 缺少道路图例`);
  }
  for (const realm of realms.values()) {
    assert(world.realmProfiles[realm.id],`${realm.name} 缺少文化设定`);
    assert.equal(atlas.sites.filter(s=>s.realm===realm.id && s.kind==="capital").length,1,`${realm.name} 需指定一处首府`);
  }
  unique(world.regions.map(entry=>entry.id),"地域");
  const habitats=new Set();
  const occupied=world.regions.flatMap(area=>area.sites);
  unique(occupied,"所属地域中的城镇");
  for(const area of world.regions) {
    fields(area,"id name zone overview",area.id);
    for(const id of area.sites) assert(sites.has(id),`${area.name} 引用了未知据点 ${id}`);
    const sightings=[...area.species,...(area.reports||[])];
    unique(sightings,area.name+" 的分布与目击记录");
    for(const id of sightings) {
      assert(people.has(id),`${area.name} 引用了未知图鉴 ${id}`);
      habitats.add(id);
    }
  }
  const monsters=species.filter(entry=>entry.family==="魔物");
  for(const entry of species.filter(entry=>entry.family==="魔物" || entry.quest)) {
    assert(habitats.has(entry.id),`${entry.name} 缺少分布地域或目击记录`);
  }
  for(const source of world.manaSites) {
    const ids=source.species||[];
    unique(ids,source.title+" 的相关图鉴");
    for(const id of ids) {
      assert(people.get(id)?.sites.includes(source.site),`${source.title} 的图鉴 ${id} 未关联对应据点`);
    }
  }
  for(const site of sites.values()) {
    slug(site.id);
    assert(site.realm===0 || site.realm===null || realms.has(site.realm),`${site.name} 的归属有误`);
    assert(occupied.includes(site.id) && world.siteProfiles[site.id],`${site.name} 缺少地域或文化资料`);
    const note=notes[site.id];
    fields(note,"function layout approach sceneAlt",site.name);
    assert(Array.isArray(note.landmarks) && note.landmarks.length,`${site.name} 缺少独立重点设计图`);
    const views=landmarks.filter(art=>art.site===site.id);
    unique(views.map(art=>art.title),site.name+" 的地标名称");
    for(const point of note.landmarks){
      assert(["建筑","场地"].includes(point.kind),`${site.name} 的 ${point.title} 地标类型无效`);
      assert(views.some(view=>view.id===point.id),`${site.name} 的 ${point.title} 未加入图册`);
    }
    asset(`settlements/index/${site.id}.webp`);
  }
  for(const art of landmarks) {
    fields(art,"id title description alt kind",art.id);
    assert.equal(book.resolve("art-"+art.id)?.art,art,`${art.title} 缺少独立页面`);
    assert(sites.has(art.site),`${art.title} 缺少关联据点`);
  }
  const scenes=[...atlas.sites,...landmarks].map(record=>record.id);
  unique(scenes,"场景设定图");
  const sceneHashes=[];
  for(const id of scenes) {
    slug(id);
    const file=asset(`settlements/${id}.webp`);
    sceneHashes.push(createHash("sha256").update(readFileSync(file)).digest("hex"));
    asset(`settlements/thumbs/${id}.webp`);
  }
  unique(sceneHashes,"场景线稿内容");
  for(const map of world.maps) asset("map/"+map.image);
  asset("map/settlement-stickers.svg");
  unique(book.meta.map(entry=>entry.id),"目录");
  for(const [section,page] of Object.entries(rules.aliases)) assert(book.pages.has(page),`${section} 缺少正文 ${page}`);
  for(const entry of [...world.currencies,...world.medicines,...world.crops,...world.trees,...world.farmTools,...world.weaponTypes]) {
    const [name,id]=entry.pictures[0].src.replace("./assets/","").split("#");
    assert(readFileSync(asset(name),"utf8").includes(`id="${id}"`),`${entry.name} 的图标缺失`);
  }
  console.log(`校验通过 · ${species.length} 个子种族（其中 ${monsters.length} 种魔物）、${parents.size} 个独立个体、${sites.size} 处聚落、${landmarks.length} 张地标图、${rules.pages.length} 篇规则与技术文档`);
  return art;
}

export const libraryAssets = verifyLibrary();
