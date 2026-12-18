# 《晴空纪》开发资料库

这是策划、编剧、美术和程序共用的静态设计资料。唯一维护入口是仓库根目录的 [index.html](index.html)。可直接用浏览器打开，无需安装依赖或启动服务。正文、图像、搜索和试算都能离线运行。

初次打开会显示[起始页](index.html#home)。点击暴风龙可查阅个体档案，底部四个入口直达各栏目。查阅资料时点击左上角的《晴空纪》可随时返回。已有的页面和小节链接仍直接打开目标内容。

## 查阅

| 栏目 | 从这里开始 |
| --- | --- |
| [世界设定](index.html#geography) | 在邦域行旅图点击据点，查看归属、居民、出入口和相邻路线，切换全景与各处近景。[国家与城镇](index.html#institutions)可按归属和据点类型筛选，[建筑与地标](index.html#landmarks)可按地点和图种筛选，也可从[地域志](index.html#regions)查找 |
| [子种族图鉴](index.html#bestiary) | 按类别、外观、地点或个体名筛选。[魔物图鉴](index.html#family-7)可按地域查找 18 种魔物。[冒险委托](index.html#encounters)收录 5 项遭遇与攻略提案。[龙族](index.html#species-dragon)与[暴风龙个体](index.html#species-storm-dragon)共用暴风龙展翼线稿 |
| [规则设定](index.html#systems) | 查阅[战斗力阶级与属性成长](index.html#combat-ranks)、[牙狼算例](index.html#fang-wolf-example)和[同伴形态与皮肤](index.html#companion-forms)。可试算[击杀经验与能力点](index.html#experience-preview)、[单次伤害](index.html#damage-preview)、[首期地税](index.html#first-tax)和[土地没收](index.html#land-preview) |
| [技术方案](index.html#technology) | 查阅[圈地与家园建设](index.html#homestead-grid)、地形与渲染方案。[家园演示](index.html#homestead-demo)可试选地块、开垦和放置多格建筑 |

- 按 `Ctrl K`、`⌘ K` 或 `/` 搜索。空格分隔的词会同时匹配，例如「天使 命名」。回车打开首条结果，方向键切换，Esc 关闭。
- 放大图像后可拖动、滚轮缩放或使用工具栏。点左上角返回、图外留白或按 Esc 退出。全屏下的城镇图标可以直接进入档案。
- 书签只在当前浏览器和站点保存条目编号。页面链接可定位小节。发给同事时应使用同一部署站点的链接，或只分享 `#` 后的编号。
- 任务构想与场景图用于讨论。世界设定中的传闻、未标定的地标坐标、标记为「待定」的条件、建议公式及试算示例值都不应直接写入正式配置。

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

先看[聚落与地标选页](docs/places-preview.png)、[种族图鉴总览](docs/bestiary-preview.png)或[设计线稿选页](docs/line-art-preview.png)。[种族与个体](docs/ink-species.md)收录 38 个子种族与 1 个独有个体，共 38 幅线稿。[聚落与地标](docs/ink-places.md)按地域收录 184 幅线稿，包括 37 幅聚落全景、101 幅建筑近景、43 幅场地近景及 3 幅魔素源，均为 1600 × 1200 像素。点击缩览查看原图，展开各条目可查看绘制提示词。

图鉴采用 800 × 800 像素的白底黑线方稿，主体等比缩放，四周留白，以绘制对象的编号命名为 `<id>.webp`，存放在 [assets/bestiary/](assets/bestiary/)。换图时同步更新 `species.js` 中的图注与内容版本。列表、详情和放大查看共用一份原图。[首页](index.html#home)单独保留[暴风龙彩色概念原画](assets/storm-dragon-concept.jpg)，点击龙身可查看个体线稿。

### 城镇与地图

1. 在 [atlas.json](assets/map/atlas.json) 维护疆域、据点和陆路。坐标以 1344 × 889 手标稿的左上角为原点。道路端点引用据点或路口编号，拐点放入 `via`。路口不计入城镇。`realm` 为 0 表示独立据点，null 表示归属待定。
2. 用 Python 3.10 或更高版本和 Pillow 运行 `python scripts/render-atlas.py --data-only` 导出 [网页坐标数据](assets/map/journey-atlas.js)。改动道路、题字或疆域时，在有中文字体的环境运行 `python scripts/render-atlas.py` 同步更新邦域行旅图。两张原始地图保留在 [assets/map](assets/map/)。
3. 增加据点时同步更新 `world.siteProfiles`、所属地域的 `sites`、`PLACE_NOTES` 与相应子种族的 `sites`。在 `PLACE_NOTES[id]` 填写全景图注 `sceneAlt`，按当地功能把各处重点列入 `landmarks` 数组。每项包含 `id`、`title`、`kind`（建筑或场地）、`alt` 和 `description`。`id` 同时用作 WebP 文件名和地标书签后缀，换图时保留。魔素源在 `world.manaSites` 登记。详见[场景设定图规范](docs/scene-art.md)。
4. 新增或调整场景图后，在可加载 `sharp` 的 Node.js 环境运行 `node scripts/scene-thumbnails.cjs`。在 [assets/settlements/](assets/settlements/) 存放 1600 × 1200 的无损 WebP 原图，在其子目录 `thumbs/` 和 `index/` 分别生成 544 × 408 卡片缩览和 100 × 75 城镇索引图。日常查阅与打包无需安装 sharp。

### 校验与部署

建议使用 Node.js 22 或更高版本。在仓库根目录执行以下命令。

```sh
node scripts/check-library.mjs
node scripts/build-site.mjs
```

第一条命令检查子种族必填字段、个体归属、原图版本、地点与道路、规则索引和图像文件。第二条命令会再次校验，再完整替换部署目录 [pakage/](pakage/)。打包会给脚本和样式加内容版本号。该目录由 Git 忽略，避免手工维护第二份网页。

交付线稿时可另运行 `node scripts/check-line-art.cjs`，用 `sharp` 检查有无彩色像素、图鉴是否满足 800 × 800 标准，以及场景是否满足 1600 × 1200 标准、缩览尺寸和内容是否与原图一致。透视、轮廓辨识度、地理与通行关系仍需逐图审阅。

静态托管时将 `pakage/` 的内容作为发布根目录。若使用 GitHub Pages 的构建流程，上传的目录也是 `pakage/`。目录中只有运行所需的页面、代码、字体许可和资源。参考资料、源稿、文档及构建脚本不会随包发布。
