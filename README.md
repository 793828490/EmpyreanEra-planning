# 《晴空纪》开发资料库

这是策划、编剧、美术和程序共用的静态设计资料。唯一维护入口是仓库根目录的 [index.html](index.html)。可直接用浏览器打开，无需安装依赖或启动服务。正文、图像、搜索和试算都能离线运行。

初次打开会显示[起始页](index.html#home)。点击暴风龙可查阅个体档案，底部四个入口直达各栏目。查阅资料时点击左上角的《晴空纪》可随时返回。已有的页面和小节链接仍直接打开目标内容。

## 查阅

| 栏目 | 从这里开始 |
| --- | --- |
| [世界设定](index.html#geography) | 在邦域行旅图点击据点，查看归属、居民、出入口和相邻路线，切换全景与地标近景。也可在[国家与城镇](index.html#institutions)按归属和据点类型筛选，或从[地域志](index.html#regions)、[建筑与地标](index.html#landmarks)查找 |
| [子种族图鉴](index.html#bestiary) | 按类别、外观、地点或个体名筛选。[魔物图鉴](index.html#family-7)支持地域筛选。[冒险委托](index.html#encounters)汇集新增的八种攻略对象。[龙族](index.html#species-dragon)与[暴风龙个体](index.html#species-storm-dragon)各有独立线稿，首页与[企划](index.html#planning)保留原始概念图 |
| [规则设定](index.html#systems) | 按主题查找适用条件、数值、公式、例外与待定项。可直接查阅 [单次伤害](index.html#damage-preview)、[首期地税](index.html#first-tax) 和 [土地没收](index.html#land-preview) |
| [技术方案](index.html#technology) | 查阅[圈地与家园建设](index.html#homestead-grid)、地形与渲染方案。[家园演示](index.html#homestead-demo)可试选地块、开垦和放置多格建筑 |

- 按 `Ctrl K`、`⌘ K` 或 `/` 搜索。空格分隔的词会同时匹配，例如「天使 命名」。回车打开首条结果，方向键切换，Esc 关闭。
- 放大图像后可拖动、滚轮缩放或使用工具栏。点左上角返回、图外留白或按 Esc 退出。全屏下的城镇图标可以直接进入档案。
- 书签只在当前浏览器和站点保存条目编号。页面链接可定位小节。发给同事时应使用同一部署站点的链接，或只分享 `#` 后的编号。
- 任务构想与场景图用于讨论。世界设定中的传闻、未标定的地标坐标及规则中标记为「待定」的条件都不应直接写入正式配置。

## 编辑位置

| 文件 | 内容 |
| --- | --- |
| [index.html](index.html)、[cover.css](cover.css) | 起始页结构、响应式排版与[封面素材](docs/cover-art.md) |
| [data.js](data.js) | 地域、国家、聚落背景、货币、魔素、历法、物资和数值表 |
| [places.js](places.js) | 按据点编号记录城镇功能、空间布局、主要地标、细部与抵达路线 |
| [species.js](species.js) | 子种族、个体、图注与据点关联。新增前请看[图鉴收录规范](docs/species-art.md)和[魔物设定图](docs/monster-art.md) |
| [rules.js](rules.js) | 规则目录、小节编号、试算、待定条件与技术方案 |
| [homestead.js](homestead.js) | 圈地、开垦与建筑占地的交互演示。演示值仅供验证，刷新网页后复原 |
| [library.js](library.js) | 世界起源、信仰与组织、企划概览，以及交叉链接、目录和搜索索引 |
| [maps.js](maps.js)、[app.js](app.js)、[styles.css](styles.css) | 地图与查看器、浏览历史与收藏、版面与打印 |

### 设计线稿

先看[设计线稿选页](docs/line-art-preview.png)，或从[种族与个体](docs/ink-species.md)和[聚落与地标](docs/ink-places.md)对照 45 张图鉴线稿、37 张聚落全景、37 张建筑近景和 3 张魔素源线稿。点击缩览查看原图，展开各条目可查看绘制提示词。

图鉴按 `<id>-ink.webp` 命名，更新 `species.js` 中的图注与内容版本后，在可加载 `sharp` 的 Node.js 环境执行 `node scripts/scene-thumbnails.cjs --species` 更新[缩览图](assets/species/thumbs/)。原始暴风龙概念图 [25.jpg](assets/species/25.jpg) 单独保留。

### 城镇与地图

1. 在 [atlas.json](assets/map/atlas.json) 维护疆域、据点和陆路。坐标以 1344 × 889 手标稿的左上角为原点。道路端点引用据点或路口编号，拐点放入 `via`。路口不计入城镇。`realm` 为 0 表示独立据点，null 表示归属待定。
2. 用 Python 3.10 或更高版本和 Pillow 运行 `python scripts/render-atlas.py --data-only` 导出 [网页坐标数据](assets/map/journey-atlas.js)。改动道路、题字或疆域时，在有中文字体的环境运行 `python scripts/render-atlas.py` 同步更新邦域行旅图。两张原始地图保留在 [assets/map](assets/map/)。
3. 增加据点时同步更新 `world.siteProfiles`、所属地域的 `sites`、`PLACE_NOTES` 与相应子种族的 `sites`。在 `PLACE_NOTES` 填写 `sceneAlt` 与 `focusAlt`，建筑近景默认使用 `<id>-landmark.webp`，有同名旧书签时另设 `artId`。魔素源在 `world.manaSites` 登记。详见[场景设定图规范](docs/scene-art.md)。
4. 新增或调整场景图后，在可加载 `sharp` 的 Node.js 环境运行 `node scripts/scene-thumbnails.cjs`。完整原图、卡片缩览和索引小图分别在 `assets/settlements/`、`thumbs/` 和 `index/`。日常查阅与打包无需安装 sharp。

### 校验与部署

建议使用 Node.js 22 或更高版本。在仓库根目录执行以下命令。

```sh
node scripts/check-library.mjs
node scripts/build-site.mjs
```

第一条命令检查子种族必填字段、个体归属、原图版本、地点与道路、规则索引和图像文件。第二条命令会再次校验，再完整替换部署目录 [pakage/](pakage/)。打包会给脚本和样式加内容版本号。该目录由 Git 忽略，避免手工维护第二份网页。

交付线稿时可另运行 `node scripts/check-line-art.cjs`，用 `sharp` 检查在用的全尺寸图与缩览图有无彩色像素，以及缩览尺寸和比例是否正确。透视、轮廓辨识度、地理与通行关系仍需逐图审阅。

静态托管时将 `pakage/` 的内容作为发布根目录。若使用 GitHub Pages 的构建流程，上传的目录也是 `pakage/`。目录中只有运行所需的页面、代码、字体许可和资源。参考资料、源稿、文档及构建脚本不会随包发布。
