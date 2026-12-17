import { cpSync, mkdtempSync, realpathSync, renameSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { writeCharacterCatalog } from "./character-catalog.mjs";

// 网页源码所在的仓库根目录。
const root = realpathSync(fileURLToPath(new URL("../", import.meta.url)));
// pakage 存放由根目录生成的静态部署副本。
const output = join(root, "pakage");
// 仅将运行主页所需的文件和资源纳入部署包。
const siteEntries = ["index.html", "styles.css", "data.js", "wildlife.js", "peoples.js", "world.js", "app.js", "assets"];
// 旧图和地图标注底稿保留在仓库，避免下架图在部署目录中仍可直接访问。
const localOnly = new Set([
  join(root, "assets", "species"),
  join(root, "assets", "map", "晴空纪-世界地图.png")
]);
// 在仓库内暂存新产物，复制齐全后再替换原有部署目录。
const staging = mkdtempSync(join(root, ".site-build-"));

try {
  for (const entry of siteEntries) {
    cpSync(join(root, entry), join(staging, entry), {
      recursive: true, filter: path => !localOnly.has(path)
    });
  }
  // 从即将部署的历版图片生成技术资料中的参考图索引。
  writeCharacterCatalog(staging);
  rmSync(output, { recursive: true, force: true });
  renameSync(staging, output);
} finally {
  rmSync(staging, { recursive: true, force: true });
}
