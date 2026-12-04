import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, readdirSync, renameSync, rmSync, watch, writeFileSync } from "node:fs";
import { basename, extname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

// 角色图鉴资源相对于网页根目录的存放位置。
const catalogDirectory = "assets/character-references";
// 浏览器可直接显示的图片扩展名，扫描时忽略大小写。
const imageExtensions = new Set([".avif", ".bmp", ".gif", ".jpeg", ".jpg", ".png", ".webp"]);
// 构图目录名及详情中从立绘到插画的展示顺序。
const kindOrder = new Map([["全身", 0], ["四分之三", 1], ["半身", 2], ["插画", 3]]);
// 同构图下按自然数字顺序排列，例如 2 在 10 前。
const sortByName = new Intl.Collator("zh-CN", { numeric: true });
// 将资源管理器一次批量增删产生的多个事件合并成一次扫描。
const watchDelay = 120;

/**
 * 将图片相对路径转换为浏览器可直接请求的地址。
 * @param {string} imagePath 图片相对于 images 目录的本地路径。
 * @returns {string} 相对于图鉴资源目录的 URL，保留路径分隔符并编码文件名中的特殊字符。
 */
function imageUrl(imagePath) {
  return "images/" + imagePath.split(sep).map(encodeURIComponent).join("/");
}

/**
 * 按目录识别种族、子种类、角色和构图，为网页生成图片条目。
 * @param {string} imageRoot 已按角色分层的 images 目录绝对路径。
 * @returns {Array<{race:string,subtype:string,group:string,kind:string,label:string,thumb:string,image:string}>} 已排序的图鉴图片条目。
 */
function scanCharacterImages(imageRoot) {
  // 一次读取图片目录，用路径集合查找缩略图，避免逐张访问磁盘。
  const files = new Set(readdirSync(imageRoot, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && imageExtensions.has(extname(entry.name).toLowerCase()))
    .map((entry) => relative(imageRoot, join(entry.parentPath, entry.name))));
  // 扫描期间保留图名供排序，写入索引时只输出页面所需的字段。
  const entries = [];
  for (const path of files) {
    const [race, subtype, group, kind, file, ...nested] = path.split(sep);
    // 仅收录直接放在构图目录下的图片，缩略图通过同名文件关联。
    if (!kindOrder.has(kind) || !file || nested.length) continue;
    const stem = basename(file, extname(file));
    // 旧素材保留原有图序，新素材直接使用文件名，无需遵循旧的命名格式。
    const prefix = `${race}_${group}_${kind}_`;
    const name = stem.startsWith(prefix) ? stem.slice(prefix.length) : stem;
    const label = `${kind === "四分之三" ? "3/4" : kind} · ${name}`;
    const thumbnail = join(race, subtype, group, kind, "缩略图", file);
    const image = imageUrl(path);
    const thumb = files.has(thumbnail) ? imageUrl(thumbnail) : image;
    entries.push({ file, picture: { race, subtype, group, kind, label, thumb, image } });
  }

  entries.sort(({ file: aFile, picture: a }, { file: bFile, picture: b }) =>
    sortByName.compare(a.race, b.race) || sortByName.compare(a.subtype, b.subtype) ||
    sortByName.compare(a.group, b.group) || kindOrder.get(a.kind) - kindOrder.get(b.kind) ||
    sortByName.compare(aFile, bFile) || aFile.localeCompare(bFile, "zh-CN"));
  return entries.map(({ picture }) => picture);
}

/**
 * 扫描图片并写入网页使用的静态索引，供本地或静态部署读取。
 * @param {string} siteRoot 要生成索引的网页根目录，可指向仓库根目录或打包暂存目录。
 * @returns {number} 当前收录的图片数量。
 */
export function writeCharacterCatalog(siteRoot) {
  const directory = join(siteRoot, catalogDirectory);
  const entries = scanCharacterImages(join(directory, "images"));
  const output = join(directory, "catalog.js");
  const lines = entries.map((entry) => "  " + JSON.stringify(entry));
  const script = "// 由 scripts/character-catalog.mjs 根据角色图片目录生成。\n" +
    `window.empyreanCharacterCatalog = [\n${lines.join(",\n")}\n];\n`;
  if (existsSync(output) && readFileSync(output, "utf8") === script) return entries.length;

  // 在资源目录之外写完暂存文件再替换索引，避免页面读取半份数据或打包复制到暂存文件。
  const pending = join(siteRoot, `.catalog-${randomUUID()}.tmp`);
  try {
    writeFileSync(pending, script, { encoding: "utf8", flag: "wx" });
    renameSync(pending, output);
  } finally {
    rmSync(pending, { force: true });
  }
  return entries.length;
}

/**
 * 监听图鉴目录，在图片或子目录变动后合并刷新静态索引。
 * @param {string} siteRoot 本地预览的网页根目录。
 */
function watchCharacterImages(siteRoot) {
  // 保存待执行的扫描计时器，用于合并连续的文件系统事件。
  let pendingScan;
  const watcher = watch(join(siteRoot, catalogDirectory, "images"), { recursive: true }, () => {
    clearTimeout(pendingScan);
    pendingScan = setTimeout(() => {
      try {
        console.log(`已同步角色图鉴图片 ${writeCharacterCatalog(siteRoot)} 张。`);
      } catch (error) {
        console.error("图鉴索引更新失败：", error.message);
      }
    }, watchDelay);
  });
  try {
    // 先开始监听再生成一次索引，覆盖刚启动期间的目录变动。
    console.log(`已同步角色图鉴图片 ${writeCharacterCatalog(siteRoot)} 张，正在监听目录。`);
  } catch (error) {
    watcher.close();
    throw error;
  }
}

// 直接执行时服务本地预览，打包脚本导入时只复用上面的生成方法。
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const siteRoot = fileURLToPath(new URL("../", import.meta.url));
  if (process.argv.includes("--watch")) watchCharacterImages(siteRoot);
  else console.log(`已同步角色图鉴图片 ${writeCharacterCatalog(siteRoot)} 张。`);
}
