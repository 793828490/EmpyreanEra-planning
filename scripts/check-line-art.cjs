"use strict";

// 美术验收时按需运行。日常打开网页与构建不依赖 sharp。
const assert = require("node:assert/strict");
const path = require("node:path");
const sharp = require("sharp");

async function verify() {
  const { libraryAssets } = await import("./check-library.mjs");
  const files = [...libraryAssets].filter(name =>
    /^(bestiary|settlements)\/.+\.webp$/.test(name));
  let originals = 0;
  for (const name of files) {
    const file = path.resolve(__dirname, "../assets", name);
    const { data, info } = await sharp(file).removeAlpha().toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
    const [folder, size, preview] = name.split("/");
    if (!preview) {
      const [width, height] = folder === "bestiary" ? [800, 800] : [1600, 1200];
      assert.equal(info.width, width, `${name} 原图宽度应为 ${width} 像素`);
      assert.equal(info.height, height, `${name} 原图高度应为 ${height} 像素`);
      originals++;
    } else {
      const width = size === "index" ? 100 : 544;
      assert.equal(info.width, width, `${name} 缩览宽度不符`);
      assert.equal(info.height, width * 3 / 4, `${name} 缩览应为横幅 4:3`);
      // 文件名相同也可能残留上一版缩览。按原图重新采样，核对解码后的像素。
      const expected = await sharp(path.resolve(__dirname, "../assets", folder, preview))
        .resize({ width }).greyscale().raw().toBuffer();
      assert(expected.equals(await sharp(file).greyscale().raw().toBuffer()),
        `${name} 与当前场景不一致，请运行 node scripts/scene-thumbnails.cjs`);
    }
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
  }
  console.log(`线稿验收通过 · ${originals} 张原图、${files.length-originals} 张缩览和索引图，尺寸、灰度与缩览内容一致`);
}
verify().catch(error => { console.error(error); process.exitCode = 1; });
