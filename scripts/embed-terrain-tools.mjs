// file:// 页面不能依赖跨文件 fetch。把两套可维护源码和说明嵌入一份可直接读取的脚本。
import { readdirSync, readFileSync, writeFileSync, lstatSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { join } from "node:path";
const dir = fileURLToPath(new URL("../terrain/", import.meta.url));
const script = join(dir,"bridges.js");
const read = path => readFileSync(path,"utf8").replace(/\r\n/g,"\n");

export function embeddedTools() {
  const sources = {};
  function include(folder, dest) {
    const path = join(dir,folder);
    const stat = lstatSync(path);
    if (stat.isFile()) {
      if (/\.(?:py|md|cs|shader)$/.test(folder)) sources[dest] = read(path);
    } else if (stat.isDirectory()) {
      for (const item of readdirSync(path).sort()) {
        if (!item.startsWith(".") && item !== "__pycache__") include(folder+"/"+item,dest+"/"+item);
      }
    }
  }
  include("README.md","README.md");
  include("blender","blender");
  include("unity","Unity");
  for (const name of ["blender/empyrean_terrain.py","Unity/Editor/EmpyreanImport.cs","Unity/EmpyreanWind.shader"]) {
    if (!sources[name]) throw Error("缺少 "+name);
  }
  return "// 由 node scripts/embed-terrain-tools.mjs 从 terrain/ 下的导入器与说明生成。\n" +
    "globalThis.TerrainBridges = "+JSON.stringify(sources,null,2)+";\n";
}

export function checkEmbeddedTools() {
  if (read(script) !== embeddedTools()) throw Error("导入器或说明有变动，请运行 node scripts/embed-terrain-tools.mjs 再打包。");
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  writeFileSync(script,embeddedTools());
  console.log("已嵌入 Blender 与 Unity 工具和随包说明。");
}
