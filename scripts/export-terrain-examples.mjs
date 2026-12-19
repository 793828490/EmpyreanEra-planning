// 生成可直接交给 Unity 的两份世界清单，与网页样图共享数据源和网格导出器。
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import "../terrain/catalog.js";
import "../terrain/model.js";
import "../terrain/atlas.js";
import "../terrain/scenes.js";
import "../terrain/plans.js";
import "../terrain/mesh.js";

const root = fileURLToPath(new URL("../.temp/world-season/", import.meta.url));
for (const key of ["forest","atlas"]) {
  const target = join(root,key);
  const model = key==="forest" ? TerrainScenes.forest() : TerrainModel.create(TerrainModel.defaults,"atlas");
  TerrainPlans.check(model);
  const world = TerrainMesh.manifest(model);
  mkdirSync(join(target,"tiles"), {recursive:true});
  const faces = [0,0,0,0];
  let instances = 0;
  for (const entry of world.tiles) {
    const data = TerrainMesh.tile(model,entry);
    writeFileSync(join(target,entry.file), JSON.stringify(data));
    instances += data.plants.length;
    data.lods.forEach((m,lod)=>{faces[lod] += m.triangles.length / 3;});
  }
  if (instances!==model.plants.length) throw Error("样图中有水下植物或丢失的实例");
  writeFileSync(join(target,"world.json"),JSON.stringify(world,null,2));
  console.log(key, world.tiles.length, instances, faces, TerrainAtlas.grove(model));
}
