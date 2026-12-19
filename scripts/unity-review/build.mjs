// 用网站导出的两份真实 world.json 在独立目录构建，不改动已交付工程。
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { parseArgs } from "node:util";
import { report } from "./report.mjs";
import "../../terrain/catalog.js";

const {values} = parseArgs({
  options: {
    world: {type:"string"}, forest: {type:"string"}, unity: {type:"string"}, out: {type:"string"},
    player: {type:"boolean"}, movie: {type:"boolean"}, test: {type:"boolean"}
  }
});
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "../..");
const editor = path.resolve(values.unity || "C:/Program Files/Unity/Hub/Editor/2022.3.62f2/Editor/Unity.exe");
const out = path.resolve(values.out || path.join(root, "UnityReview"));
const work = path.join(root, ".temp", "unity-review", new Date().toISOString().replace(/[.:]/g, "-"));
const project = path.join(work, "Project");
const accepted = path.join(out, "EmpyreanTerrain");
const archive = path.join(out, "晴空纪-地形验收.zip");
const player = path.join(out, "Standalone");
const preview = path.join(out, "Unity-四季巡览.mp4");
const dirs = ["Assets", "Packages", "ProjectSettings"];
const options = {encoding:"utf8",flag:"wx"};
const catalog = globalThis.TerrainCatalog.items;
function checkWorld(file,w,h) {
  const source = path.resolve(file);
  const m = JSON.parse(fs.readFileSync(source,"utf8"));
  if (m.format !== "EmpyreanTerrain" || m.width!==w || m.height!==h ||
      JSON.stringify(m.species)!==JSON.stringify(catalog.map(i=>i.key)))
    throw Error(`验收机位按 ${w}×${h} 米示例布置，请使用含完整模型目录的当前默认示例。`);
  return source;
}
if (!values.world || !values.forest)
  throw Error("请用 --world 和 --forest 分别指向晴空大陆和四季林地示例的 world.json。");
const world=checkWorld(values.world,12288,8192);
const forest=checkWorld(values.forest,160,120);
if (!fs.existsSync(editor)) throw Error("未找到 Unity，请用 --unity 指向 2022.3.62f2 编辑器。");
if (!values.test)
  for (const dest of [accepted,archive,values.player&&player,values.movie&&preview,
    path.join(out,"实测截图"),path.join(out,"验收记录.md")].filter(Boolean))
    if (fs.existsSync(dest)) throw Error(`已有 ${dest}，请用 --out 选择新目录以保留原工程。`);
for (const folder of dirs) fs.mkdirSync(path.join(project, folder), {recursive:true});
console.log("验收工作区",work);
fs.cpSync(path.join(root,"terrain","unity"),path.join(project,"Assets","Empyrean"),{recursive:true});
fs.cpSync(path.join(here,"Review"),path.join(project,"Assets","Review"),{recursive:true});
fs.writeFileSync(path.join(project,"Assets","Review","Catalog.json"),JSON.stringify({items:catalog},null,2),options);
const packages=["animation","audio","imageconversion","imgui","jsonserialize","physics","screencapture","ui","uielements","wind"];
const dependencies=Object.fromEntries(packages.map(p=>["com.unity.modules."+p,"1.0.0"]));
fs.writeFileSync(path.join(project,"Packages","manifest.json"), JSON.stringify({dependencies},null,2),options);
fs.writeFileSync(path.join(project,"ProjectSettings","ProjectVersion.txt"),
    "m_EditorVersion: 2022.3.62f2\nm_EditorVersionWithRevision: 2022.3.62f2 (7670c08855a9)\n",options);

async function run(exe,args,dir,timeout=15*60*1000) {
  await new Promise((resolve,reject)=>{
    const child=spawn(exe,args,{cwd:dir,windowsHide:true,stdio:"inherit",timeout});
    child.on("error",reject);
    child.on("exit",(code,signal)=>code===0 ? resolve() : reject(Error(`${path.basename(exe)} 退出码 ${code??signal}`)));
  });
}
async function unity(method,folder=project,extra=[]) {
  const log=path.join(work,method+".log");
  console.log(method,log);
  try {
    await run(editor,["-batchmode","-force-d3d11","-projectPath",folder,"-logFile",log,
      "-executeMethod","Empyrean.Review.Editor.ReviewBuild."+method,
      ...(method === "Exercise" ? [] : ["-quit"]),...extra],work);
    const lines=fs.readFileSync(log,"utf8").split(/\r?\n/);
    console.log(lines.filter(l=>l.startsWith("[Review]")).join("\n"));
    if (!lines.some(l=>l.startsWith("[Review] "+method+" OK")) ||
        lines.some(l=>/error CS\d+|Shader error in|^NullReferenceException|^MissingReferenceException|^ArgumentException/i.test(l)))
      throw Error("Unity 未完成验收步骤，请检查 "+log);
  } catch(error) {
    if (fs.existsSync(log)) console.error(fs.readFileSync(log,"utf8").split(/\r?\n/).filter(l=>/error|exception|\[Review\]/i.test(l)).slice(-18).join("\n"));
    throw error;
  }
}
await unity("Create",project,["-reviewWorld",world,"-reviewForest",forest]);
// 从不带 Library 缓存的干净副本验证首次打开。
const clean=path.join(work,"Clean","EmpyreanTerrain");
for (const d of dirs) fs.cpSync(path.join(project,d),path.join(clean,d),{recursive:true});
fs.copyFileSync(path.join(here,"README.md"),path.join(clean,"README.md"));
await unity("Exercise",clean,["-reviewProof",work,...(values.movie?["-reviewMovie"]:[])]);
if (values.player) {
  await unity("Standalone",clean,["-reviewProof",work]);
  const log = path.join(work,"Player.log");
  const exe = path.join(work,"Standalone","TerrainReview.exe");
  await run(exe,["-batchmode","-force-d3d11","-screen-width","1440","-screen-height","900","-logFile",log,"-reviewCheck"],work,180000);
  const report = fs.readFileSync(log,"utf8");
  if (!report.includes("[Review] Player OK") || /^(?:NullReferenceException|MissingReferenceException|ArgumentException|Shader error)/m.test(report))
    throw Error("Windows 播放器没有完成验收，请检查 "+log);
  console.log(report.split(/\r?\n/).filter(l=>l.startsWith("[Review] Player")).join("\n"));
}
if (!values.test) {
  fs.mkdirSync(out,{recursive:true});
  fs.mkdirSync(accepted);
  for (const d of [...dirs,"README.md"]) fs.cpSync(path.join(clean,d),path.join(accepted,d),{recursive:true,errorOnExist:true,force:false});
  if (values.player) fs.cpSync(path.join(work,"Standalone"),player,{recursive:true,
    filter:src=>!src.includes("_BurstDebugInformation_DoNotShip")&&!src.includes("_BackUpThisFolder_ButDontShipItWithYourGame")});
  if (values.movie) fs.copyFileSync(path.join(work,"Seasons.mp4"),preview,fs.constants.COPYFILE_EXCL);
  report(work,out,values);
  // 固定命令只压缩新建目录，保留顶层工程名。
  await run("powershell.exe",["-NoProfile","-NonInteractive","-Command",
    "Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::CreateFromDirectory((Join-Path $PWD 'EmpyreanTerrain'),(Join-Path $PWD '晴空纪-地形验收.zip'),[IO.Compression.CompressionLevel]::Optimal,$true,[Text.Encoding]::UTF8)"],out);
  console.log("已交付",archive,fs.statSync(archive).size,"bytes");
}
