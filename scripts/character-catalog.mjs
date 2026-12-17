import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, readdirSync, renameSync, rmSync, watch, writeFileSync } from "node:fs";
import { basename, extname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

// 历版角色素材相对于网页根目录的存放位置。
const catalogDirectory = "assets/character-references";
// 浏览器可直接显示的图片扩展名，扫描时忽略大小写。
const imageExtensions = new Set([".avif", ".bmp", ".gif", ".jpeg", ".jpg", ".png", ".webp"]);
// 种族目录下的子种族名称与编号，例如「魅魔01」。
const groupPattern = /^(.+?)\d{2,}$/u;
// 皮肤目录和全身立绘文件的编号格式。
const skinPattern = /^skin\d{2,}$/u;
const numberPattern = /^\d{2,}$/u;
// 按自然数字顺序排列，例如 09 在 100 前。
const sortByName = new Intl.Collator("zh-CN", { numeric: true });
// 将资源管理器一次批量增删产生的多个事件合并成一次扫描。
const watchDelay = 120;

/**
 * 将图片相对路径转换为浏览器可直接请求的地址。
 * @param {string} directory 大图或缩略图目录名。
 * @param {string} imagePath 图片相对于该目录的本地路径。
 * @returns {string} 相对于历版素材目录的 URL，保留路径分隔符并编码文件名中的特殊字符。
 */
function imageUrl(directory, imagePath) {
  return directory + "/" + imagePath.split(sep).map(encodeURIComponent).join("/");
}

/**
 * 一次扫描目录读取所有可展示的图片路径。
 * @param {string} root 大图或缩略图所在的目录。
 * @returns {Set<string>} 以目录为起点的图片路径。
 */
function imagePaths(root) {
  if (!existsSync(root)) return new Set();
  return new Set(readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && imageExtensions.has(extname(entry.name).toLowerCase()))
    .map((entry) => relative(root, join(entry.parentPath, entry.name))));
}

/**
 * 从镜像目录识别大种族、子种族编号和皮肤版本。
 * @param {string} directory 历版角色素材根目录，包含 images 和 thumbs。
 * @returns {Array<{race:string,subtype:string,group:string,skin:string,label:string,thumb:string,image:string}>} 已排序的立绘条目。
 */
function scanCharacterImages(directory) {
  const files = imagePaths(join(directory, "images"));
  const thumbnails = imagePaths(join(directory, "thumbs"));
  const entries = [];
  for (const path of files) {
    const [race, group, skin, file, ...nested] = path.split(sep);
    if (!file || nested.length) continue;
    const groupMatch = group.match(groupPattern);
    const label = basename(file, extname(file));
    if (!groupMatch || !skinPattern.test(skin) || !numberPattern.test(label)) continue;
    const image = imageUrl("images", path);
    const thumb = thumbnails.has(path) ? imageUrl("thumbs", path) : image;
    entries.push({ race, subtype: groupMatch[1], group, skin, label, thumb, image });
  }

  entries.sort((a, b) =>
    sortByName.compare(a.race, b.race) || sortByName.compare(a.group, b.group) ||
    sortByName.compare(a.skin, b.skin) || sortByName.compare(a.label, b.label));
  return entries;
}

/**
 * 扫描图片并写入网页使用的静态索引，供本地或静态部署读取。
 * @param {string} siteRoot 要生成索引的网页根目录，可指向仓库根目录或打包暂存目录。
 * @returns {number} 当前收录的图片数量。
 */
export function writeCharacterCatalog(siteRoot) {
  const directory = join(siteRoot, catalogDirectory);
  const entries = scanCharacterImages(directory);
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
 * 监听历版素材目录，在图片或子目录变动后合并刷新静态索引。
 * @param {string} siteRoot 本地预览的网页根目录。
 */
function watchCharacterImages(siteRoot) {
  // 保存待执行的扫描计时器，用于合并连续的文件系统事件。
  let pendingScan;
  const watcher = watch(join(siteRoot, catalogDirectory), { recursive: true }, (_event, filename) => {
    // 仅跟踪大图与缩略图，跳过索引自身的替换事件。
    if (filename && !["images", "thumbs"].includes(filename.split(sep)[0])) return;
    clearTimeout(pendingScan);
    pendingScan = setTimeout(() => {
      try {
        console.log(`已同步历版角色素材 ${writeCharacterCatalog(siteRoot)} 张。`);
      } catch (error) {
        console.error("历版素材索引更新失败，", error.message);
      }
    }, watchDelay);
  });
  try {
    // 先开始监听再生成一次索引，覆盖刚启动期间的目录变动。
    console.log(`已同步历版角色素材 ${writeCharacterCatalog(siteRoot)} 张，正在监听目录。`);
  } catch (error) {
    watcher.close();
    throw error;
  }
}

// 直接执行时服务本地预览，打包脚本导入时只复用上面的生成方法。
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const siteRoot = fileURLToPath(new URL("../", import.meta.url));
  if (process.argv.includes("--watch")) watchCharacterImages(siteRoot);
  else console.log(`已同步历版角色素材 ${writeCharacterCatalog(siteRoot)} 张。`);
}
