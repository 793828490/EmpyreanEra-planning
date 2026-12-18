"use strict";

// 仅在设定图更新时运行。网页直接读取缩览图，查阅原图时才载入全尺寸文件。
const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");

// 只缩放线稿。封面与企划共用的暴风龙概念图保持原样。
const species = process.argv.includes("--species");
const folder = path.resolve(__dirname, species ? "../assets/species" : "../assets/settlements");
const target = path.join(folder, "thumbs");

// 只为图鉴在用的原图生成缩览，备用图可以继续留在素材目录。
function speciesImages() {
  const { runInNewContext } = require("node:vm");
  const window = {};
  const file = path.resolve(__dirname, "../species.js");
  runInNewContext(fs.readFileSync(file, "utf8"), { window }, { filename: file });
  const cards = window.SPECIES.flatMap(item => [item, ...(item.individuals || [])]);
  return [...new Set(cards.map(item => item.image))];
}

/** 每张缩览保留全部画面。少量并行任务可限制批量转换时的内存使用。 */
async function makeThumbnails() {
  fs.mkdirSync(target, { recursive: true });
  const sources = species ? speciesImages() : fs.readdirSync(folder);
  const files = sources.filter(name => /^[a-z0-9-]+\.webp$/i.test(name));
  for (let i = 0; i < files.length; i += 4) {
    await Promise.all(files.slice(i, i + 4).map(name => sharp(path.join(folder, name))
      .resize({ width: species ? 512 : 544, withoutEnlargement: true })
      .greyscale().webp({ lossless: true, effort: 5 }).toFile(path.join(target, name))));
  }
  if (species) {
    console.log(`已导出 ${files.length} 张图鉴缩览图。`);
    return;
  }
  // 目录图片宽度只有 37 至 80 像素，直接缩放大图会使屋顶与枝叶出现密集锯齿。
  const list = path.join(folder, "index");
  const { sites } = JSON.parse(fs.readFileSync(path.resolve(folder, "../map/atlas.json"), "utf8"));
  fs.mkdirSync(list, { recursive: true });
  for (const { id } of sites) {
    const name = id + ".webp";
    await sharp(path.join(folder, name)).resize({ width: 100 })
      .greyscale().webp({ lossless: true }).toFile(path.join(list, name));
  }
  console.log(`已导出 ${files.length} 张场景缩览图及 ${sites.length} 张城镇索引小图。`);
}

makeThumbnails().catch(error => { console.error(error); process.exitCode = 1; });
