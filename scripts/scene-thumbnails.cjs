"use strict";

// 仅在设定图更新时运行。网页直接读取缩览图，查阅原图时才载入全尺寸文件。
const fs = require("node:fs");
const path = require("node:path");
const sharp = require("sharp");

// 图鉴各处共用 800 × 800 原图，只有场景需要另存缩览。
if (process.argv.includes("--species")) {
  console.log("图鉴共用 800 × 800 原图，无需另存缩览。");
  process.exit(0);
}
const folder = path.resolve(__dirname, "../assets/settlements");
const target = path.join(folder, "thumbs");

/** 每张缩览保留全部画面。少量并行任务可限制批量转换时的内存使用。 */
async function makeThumbnails() {
  fs.mkdirSync(target, { recursive: true });
  const files = fs.readdirSync(folder).filter(name => /^[a-z0-9-]+\.webp$/i.test(name));
  for (let i = 0; i < files.length; i += 4) {
    await Promise.all(files.slice(i, i + 4).map(name => sharp(path.join(folder, name))
      .resize({ width: 544, withoutEnlargement: true })
      .greyscale().webp({ lossless: true, effort: 5 }).toFile(path.join(target, name))));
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
