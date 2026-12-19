import { createHash } from "node:crypto";
import {
  copyFileSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync,
  realpathSync, renameSync, rmSync, writeFileSync
} from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { libraryAssets } from "./check-library.mjs";
import { checkEmbeddedTools } from "./embed-terrain-tools.mjs";

// 仓库是唯一源码入口，构建位置与执行命令时的工作目录无关。
const root = realpathSync(fileURLToPath(new URL("../", import.meta.url)));
const output = join(root, "pakage");
// 显式选择本地验收版时才附带工程与实拍。常规发布保留操作说明。
const includeReview = process.argv.includes("--with-unity-review");
const reviewFiles = [
  "晴空纪-地形验收.zip", "Unity-四季巡览.mp4", "实测截图/08-Creek.png",
  "实测截图/10-grid.png", "实测截图/11-specimen-21.png"
];
// 只发布当前资料库使用的图片、字体和许可。地图网页数据由首页的脚本引用单独纳入。
const assetFolders = new Set(["map", "bestiary", "settlements", "settlements/thumbs", "settlements/index", "fonts", "terrain"]);
const interfaceFiles = new Set(["crest.svg", "margin.webp", "storm-range.webp", "title-ink.webp", "fonts/display.woff2", "fonts/zcoolxiaowei-OFL.txt"]);

for (const season of [0, 1, 2, 3]) {
  interfaceFiles.add(`terrain/catalog-${season}.png`);
  interfaceFiles.add(`terrain/forest-${season}.jpg`);
}

/** 拒绝文件链接、目录联接和越界路径，避免从其他工程引入文件或替换外部目录。 */
function verifyPath(path) {
  const stat = lstatSync(path);
  if (stat.isSymbolicLink() || relative(path, realpathSync(path)) !== ""
      || relative(root, path).startsWith("..") || !(stat.isFile() || stat.isDirectory())) {
    throw new Error(`不支持的发布路径：${path}`);
  }
  return stat;
}

/** 逐层检查旧包，遇到链接立即停止，不进入链接目标。 */
function verifyTree(path) {
  if (!verifyPath(path).isDirectory()) return;
  for (const name of readdirSync(path)) verifyTree(join(path, name));
}

/** 按资源根目录的相对路径筛选，临时目录、源稿和已经退役的图鉴不会被递归带入。 */
function copyAssets(target, folder = "") {
  const source = join(root, "assets", folder);
  verifyPath(source);
  mkdirSync(join(target, "assets", folder), { recursive: true });
  for (const entry of readdirSync(source, { withFileTypes: true })) {
    if (entry.name.startsWith(".")) continue;
    const path = join(source, entry.name);
    const key = folder ? `${folder}/${entry.name}` : entry.name;
    if (assetFolders.has(key)) {
      copyAssets(target, key);
    } else if (libraryAssets.has(key) || interfaceFiles.has(key)) {
      if (!verifyPath(path).isFile()) throw new Error(`预期为资源文件：${path}`);
      copyFileSync(path, join(target, "assets", key));
    }
  }
}

/** 仅解析本站使用的带引号的脚本和样式标签。按原始文件字节生成版本，保留其他参数和锚点。 */
function buildIndex(target, page = "index.html") {
  const index = join(root, page);
  verifyPath(index);
  const html = readFileSync(index, "utf8").replace(/<!--[\s\S]*?-->|<(?:script|link)\b[^>]*>/gi, tag => {
    if (tag.startsWith("<!--")) return tag;
    const script = /^<script\b/i.test(tag);
    if (!script && !/\srel\s*=\s*["']stylesheet["']/i.test(tag)) return tag;
    const attribute = script ? /(\ssrc\s*=\s*)(["'])(.*?)\2/i : /(\shref\s*=\s*)(["'])(.*?)\2/i;
    return tag.replace(attribute, (_, prefix, quote, url) => {
      const [, base, query = "", fragment = ""] = url.match(/^([^?#]*)(\?[^#]*)?(#.*)?$/);
      const name = decodeURIComponent(base).replace(/^\.\//, "");
      const editor = /^terrain\/[a-z-]+\.(?:js|css)$/.test(name);
      if (!editor && name !== "assets/map/journey-atlas.js" && !/^[\p{L}\p{N}_-][\p{L}\p{N}_.-]*\.(?:m?js|css)$/u.test(name)) {
        throw new Error(`${page} 引用了不支持的脚本或样式路径：${url}`);
      }
      const path = join(root, name);
      verifyPath(path);
      const bytes = readFileSync(path);
      const version = createHash("sha256").update(bytes).digest("hex").slice(0, 12);
      writeFileSync(join(target, name), bytes);
      const params = new URLSearchParams(query.replaceAll("&amp;", "&"));
      params.set("v", version);
      return prefix + quote + base + "?" + params.toString().replaceAll("&", "&amp;") + fragment + quote;
    });
  });
  const mode = includeReview ? "bundle" : "guide";
  writeFileSync(join(target, page), html.replace('data-unity-review="local"', `data-unity-review="${mode}"`));
}

function copyReview(target) {
  const folder = join(root, "UnityReview");
  verifyPath(folder);
  verifyPath(join(folder, "实测截图"));
  for (const key of reviewFiles) {
    const from = join(folder, key);
    if (!verifyPath(from).isFile()) throw new Error(`缺少验收文件 ${key}`);
    const to = join(target, "UnityReview", key);
    mkdirSync(dirname(to), {recursive:true});
    copyFileSync(from, to);
  }
}

// 先在同一磁盘准备完整的新包，旧包只在全部写入成功后才会移走。
const staging = mkdtempSync(join(root, ".site-build-"));
const next = join(staging, "next");
const previous = join(staging, "previous");
let keepBackup = false;
try {
  copyAssets(next);
  for (const key of [...interfaceFiles, ...libraryAssets]) verifyPath(join(next, "assets", key));
  verifyPath(join(root,"terrain"));
  checkEmbeddedTools();
  mkdirSync(join(next,"terrain"));
  buildIndex(next);
  buildIndex(next,"terrain.html");
  if (includeReview) copyReview(next);
  if (lstatSync(output, { throwIfNoEntry: false })) {
    if (!verifyPath(output).isDirectory()) throw new Error("pakage 必须是普通目录。");
    verifyTree(output);
    renameSync(output, previous);
    keepBackup = true;
  }
  try {
    renameSync(next, output);
  } catch (error) {
    // 如果恢复也失败，保留备份并在控制台明确告知位置。
    if (keepBackup) {
      renameSync(previous, output);
      keepBackup = false;
    }
    throw error;
  }
  keepBackup = false;
  console.log(`已生成静态资料库：${output}`);
} finally {
  if (keepBackup) {
    console.error(`旧包保留在：${previous}`);
  } else if (dirname(staging) === root && verifyPath(staging).isDirectory()) {
    rmSync(staging, { recursive: true, force: true, maxRetries: 3 });
  }
}
