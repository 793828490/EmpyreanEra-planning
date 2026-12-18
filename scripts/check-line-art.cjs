"use strict";

// 美术验收时按需运行。日常打开网页与构建不依赖 sharp。
const assert = require("node:assert/strict");
const path = require("node:path");
const sharp = require("sharp");

async function verify() {
  const { libraryAssets } = await import("./check-library.mjs");
  const files = [...libraryAssets].filter(name =>
    /^(species|settlements)\/.+\.webp$/.test(name));
  const originals = new Map();
  for (const name of files) {
    const file = path.resolve(__dirname, "../assets", name);
    const { data, info } = await sharp(file).removeAlpha().toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
    let light = 0, dark = 255;
    for (let i = 0; i < data.length; i += 3) {
      const value = data[i];
      if (value !== data[i+1] || value !== data[i+2]) {
        throw Error(`${name} 含彩色像素，位置 ${(i/3)%info.width}, ${Math.floor(i/3/info.width)}`);
      }
      if (value > light) light = value;
      if (value < dark) dark = value;
    }
    assert(light === 255 && dark < 200, `${name} 缺少白底或未检出线条`);
    if (name.split("/").length === 2) originals.set(name, info);
  }

  // 完整保留构图，竖幅钟楼与横幅场景分别按原比例缩小。
  for (const name of files) {
    const [folder, size, file] = name.split("/");
    if (!file) continue;
    const original = originals.get(`${folder}/${file}`);
    const width = size === "index" ? 100 : folder === "species" ? 512 : 544;
    const meta = await sharp(path.resolve(__dirname, "../assets", name)).metadata();
    assert.equal(meta.width, Math.min(width,original.width), `${name} 缩览宽度不符`);
    assert(Math.abs(meta.height - meta.width * original.height / original.width) <= 1, `${name} 缩览比例不符`);
  }
  console.log(`线稿验收通过 · ${originals.size} 张原图、${files.length-originals.size} 张缩览和索引图，所有像素的 RGB 通道值相等`);
}
verify().catch(error => { console.error(error); process.exitCode = 1; });
