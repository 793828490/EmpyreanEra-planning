// 将图鉴和白模的稳定 ID 映射到中文名，供美术与关卡同事直接查找素材。
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { loadStudy, sceneIds } from "./studies.mjs";

const window = {};
for (const filename of ["data.js","wildlife.js","peoples.js","assets/map/journey-atlas.js"]) {
  runInNewContext(readFileSync(filename, "utf8"), { window }, { filename });
}
const { empyreanWildlife, empyreanPeoples, JOURNEY_ATLAS } = window;
const studies = sceneIds.map(id => loadStudy(id).model);
const lines = [
  "# 《晴空纪》图鉴与场景索引", "",
  "从中文名称打开网页条目，或直接取用对应的插图、透明立绘与场景白模。修改资料后可用 `node scripts/reference-index.mjs` 重新生成这份清单。绘制过程另见[原画提示词](图鉴绘制提示词.md)。", "",
  "## 场景制作参考", "",
  "白模按米搭建，Y 轴朝上。试排尺寸不代表最终关卡数据。GLB 按建筑或地形部件分组，场景 extras 内有路径折点、预设机位和说明。在线查看器还可从 1.65 米高的视点沿路线移动。", "",
  "| 场景 | 宽幅原画 | 白模 | 可检查路线 |", "| --- | --- | --- | --- |"
];

function file(title, path) {
  if (!existsSync(path)) throw Error("资料文件缺失 " + path);
  return "[" + title + "](../" + path + ")";
}

for (const { id, title, routes } of studies) {
  const realm = id.startsWith("realm-");
  if (realm && !JOURNEY_ATLAS.sites.some(s => s.kind === "capital" && s.name === title && "realm-" + s.realm === id)) {
    throw Error(title + " 与地图编号不一致");
  }
  const hash = realm ? id : "study-" + id;
  const entry = "[" + title + "](../index.html#" + hash + ")";
  const art = file("街景与地形", "assets/key-art/" + id + ".webp");
  const glb = file("GLB", "assets/studies/" + id + ".glb");
  lines.push("| " + [entry,art,glb,routes.map(r => r.name).join("、")].join(" | ") + " |");
}
lines.push("", "其余构图可单独查阅。", "",
  "- 竖构图　" + [["湖畔城镇","lakeside-mobile"],["林中聚落","forest-mobile"],["暴风山","storm-mobile"]]
    .map(([n,id]) => file(n,"assets/key-art/" + id + ".webp")).join("、"),
  "- 企划插画　" + file("精灵与牙狼","assets/key-art/companionship.webp"),
  "", "## 生灵图鉴", "",
  "左列对应子种族。右列按该子种族内的固定编号排列，每个链接对应一张单体、透明、无道具的 PNG。个体编号与叙事中的称呼分开，野外见闻中的别称也不能用来判定是否完成过命名进阶。", "",
  "暴风龙的骨架按四足、独立双翼、一对头角和一尾校对。霜翼飞龙的前肢构成翼，仅后肢为足。月角兔和流沙地龙各在额心长一只角。单图用于外形和色彩参考，画布大小不能用来推断体长。");
for (const [title, entries] of [["野外生灵",empyreanWildlife],["各地族群",empyreanPeoples]]) {
  lines.push("", "### " + title, "", "| 子种族 | 栖地插图 | 个体立绘 |","| --- | --- | --- |");
  for (const e of entries) {
    const title = e.id === "dragonkin" ? "人形龙族" : e.name;
    const label = "[" + title + "](../index.html#species-" + e.id + ")";
    const scene = file("WebP", "assets/atlas/scenes/" + e.id + ".webp");
    const units = e.units.map((unit,i) => {
      const n = String(i+1).padStart(2,"0");
      return file(n+" "+unit.name, "assets/atlas/units/" + e.id + "-" + n + ".png");
    });
    lines.push("| " + [label,scene,units.join("、")].join(" | ") + " |");
  }
}
lines.push("", "## 各处试排尺寸和开放范围");
for (const scene of studies) {
  lines.push("", "### " + scene.title, "", ...scene.notes.map(note => "- " + note));
}
const out = "参考资料/图鉴与场景索引.md";
const source = lines.join("\n") + "\n";
if (process.argv.includes("--check")) {
  if (readFileSync(out,"utf8").replace(/\r\n/g,"\n") !== source) throw Error("请重新生成图鉴与场景索引");
} else writeFileSync(out,source);
console.log(out, studies.length, "处场景", empyreanWildlife.length + empyreanPeoples.length, "个子种族");
