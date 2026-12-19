# 《晴空纪》开发资料库

这是策划、编剧、美术和程序共用的静态设计资料。唯一维护入口是仓库根目录的 [index.html](index.html)。可直接用浏览器打开，无需安装依赖或启动服务。正文、图像、搜索和试算都能离线运行。

初次打开会显示[起始页](index.html#home)。点击暴风龙可查阅个体档案，底部四个入口直达各栏目。查阅资料时点击左上角的《晴空纪》可随时返回。已有的页面和小节链接仍直接打开目标内容。

## 查阅

| 栏目 | 从这里开始 |
| --- | --- |
| [世界设定](index.html#geography) | 在邦域行旅图点击据点，查看归属、居民、出入口和相邻路线，切换全景与各处近景。[国家与城镇](index.html#institutions)可按归属和据点类型筛选，[建筑与地标](index.html#landmarks)可按地点和图种筛选，也可从[地域志](index.html#regions)查找 |
| [地图方案库与地形编辑器](index.html#world-editor) | 点缩略图打开本机地图，编辑海拔、地表、河海与花草树石，预览四季或[导出分块建模包](terrain/README.md) |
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
| [terrain/](terrain/) | 主站内的地形绘制、方案库、三维预览和分块导出。[旧入口](terrain.html)跳转至同一页面。[Blender](terrain/blender/README.md) 和 [Unity](terrain/unity/README.md) 工具随建模包离线交付 |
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

### 世界地形方案

从封面右上角或「世界设定 → 地形编辑器」进入[地图方案库](index.html#world-editor)。点击「晴空大陆」打开按原图拟制的全图，点击「四季林地」直接查看有樱树、垂柳和溪流的样地。两份样图均可绘制和另存。地形比例、海拔、水道、地表和布景均为可编辑草案。选择「图层」可叠印原始地形图与行旅图据点。原图、据点和已确认的设定不会随绘制改变。

- 「方案库 → 新建方案」可选择晴空大陆、平坦草原或空白海域。点击标题或「世界与分块」设置世界尺寸、采样格数、海平面和块宽高。采样间距决定可表达的地貌细节。默认每格 32 m，适合整体布局。建议对精细局部单独建模。
- 左键或单指绘制。滚轮缩放，右键、空格拖动或双指平移。按住 Alt 点击吸取高度或主材质。按 P 拖线查看沿途海拔、高差和水深，Esc 退出。河流从上游往下游画，关闭水面检查海床和河床。
- 「布景」含 8 种花、8 种草、14 种树及 12 种石头。选择品种后，用「单个」控制位置、朝向和大小，或用「散布」调整密度和随机缩放。点击「选点近看」可在地图上指定近景位置。擦除可限定当前品种或分类。植物避开水下，可把卵石等放在河床上。底部可开关 Unity 自动近景草坪。
- 画布下方可点选四季。3D 预览按 F 查看林间近景，可调风力或播放全年变化。暂停会定格并记录季节。季节只改变外观，不改地形、地表权重或物种坐标。系统开启减少动态效果或浏览器不支持 WebGL 2 时，风摆为静态预览，保存及导出仍保留风力设置。
- 「保存」将方案和预览写入当前浏览器的 IndexedDB。点击「方案库」的缩略图可继续绘制，列表支持查找、排序、复制、备份或删除。切换到主站其他资料时保留本页的未保存编辑，刷新或关闭前请先保存。不同浏览器、隐私窗口、浏览器配置文件及部署地址的存储可能不互通。需要共享或归档时下载 .terrain.json，再使用「方案库 → 恢复备份」。
- 「导出 ZIP」可得到原始网页方案、16 位高度图、分块网格、花草树石实例、导入器及着色器。世界尺寸按米设置，最大 1536 × 1024 格或等量采样（每轴最多 1536 格）。最多 4096 块、10 万个手绘实例。导出时每块至多 65,536 格，若超出请减小块宽高。高精度建议在桌面浏览器操作。
- [atlas.js](terrain/atlas.js) 和 [scenes.js](terrain/scenes.js) 维护两份样图，[catalog.js](terrain/catalog.js) 维护品种及原型编号。画笔和采样逻辑在 [model.js](terrain/model.js)。[mesh.js](terrain/mesh.js) 生成地形、河海和各级网格。修改导入器或随包文档后，运行 `node scripts/embed-terrain-tools.mjs` 同步生成 `terrain/bridges.js`，本地文件打开时不需要网络请求。

### Unity 工程验收

在地图方案库右上角点击「Unity 验收」。本地验收版提供[Unity 实拍](UnityReview/Unity-四季巡览.mp4)、三张对照图和[工程包](UnityReview/晴空纪-地形验收.zip)。已有 [EmpyreanTerrain 工程目录](UnityReview/EmpyreanTerrain/) 时，在 Unity Hub 直接添加该目录。使用 Unity 2022.3.62f2 打开 `Assets/Scenes/TerrainReview.unity`，点 Play，单击 Game 视图取得焦点。

F2 检查林地四季和风，F3、F5 查看溪床与海底。F6 查看大陆，F7 巡航观察地形四档 LOD，F9 叠加三角网格与选级颜色。F8 分类查看原型三档 LOD。按 L 恢复自动切换。详见[验收指南](scripts/unity-review/README.md)。

验证自己绘制的地图时，在验收工程中新建空场景，选择「Tools → 晴空纪 → 导入世界地形」并选取解压后的 `world.json`。选中导入的世界或任一地块，选择「预览自定义地图」，即可在 Scene 视图定位品种、检查地块、试调季节和风力或强制切换 LOD。无需重复复制 Unity 脚本。Blender 细化后的清单也可按此流程导入。

工程和播放器为本地生成产物，独立于静态网站。仓库保留[生成脚本与场景源码](scripts/unity-review/)。如需从源码重建，请在已安装并激活 Unity 编辑器的机器上使用一个空输出目录，按本机位置传入 `--unity` 可指定编辑器路径。

```sh
node scripts/export-terrain-examples.mjs
node scripts/unity-review/build.mjs --world .temp/world-season/atlas/world.json --forest .temp/world-season/forest/world.json --movie --player
```

默认输出到 `UnityReview/`。该目录中已有交付文件时，可用 `--out .temp/UnityReview` 在其他空目录验证构建。`--movie` 使用 Unity 的 MediaEncoder 录制。普通站点构建仅含验收操作说明。要把已生成的工程 ZIP、录屏和三张截图一同打入离线站点，请在默认输出目录就绪后运行 `node scripts/build-site.mjs --with-unity-review`。该选项只复制指定文件，播放器和临时工程不随站点发布。

安装 Playwright 并具备可用的浏览器后，可运行 `node scripts/check-terrain-ui.cjs pakage` 复查离线界面。可选的第二个参数为自绘样图的输出 ZIP 路径，供 Blender 和 Unity 接续验收。

### 校验与部署

建议使用 Node.js 22 或更高版本。在仓库根目录执行以下命令。

```sh
node scripts/check-library.mjs
node scripts/check-terrain.mjs
node scripts/build-site.mjs
```

第一条命令检查子种族必填字段、个体归属、原图版本、地点与道路、规则索引和图像文件。第二条检查地形画笔、分块接缝、LOD、方案往返与 ZIP。最后一条重新检查资料和离线工具，再完整替换部署目录 [pakage/](pakage/)。打包会给脚本和样式加内容版本号。该目录由 Git 忽略，避免手工维护第二份网页。

交付线稿时可另运行 `node scripts/check-line-art.cjs`，用 `sharp` 检查有无彩色像素、图鉴是否满足 800 × 800 标准，以及场景是否满足 1600 × 1200 标准、缩览尺寸和内容是否与原图一致。透视、轮廓辨识度、地理与通行关系仍需逐图审阅。

静态托管时将 `pakage/` 的内容作为发布根目录。若使用 GitHub Pages 的构建流程，上传的目录也是 `pakage/`。目录中只有运行所需的页面、代码、字体许可和资源。参考资料、源稿、文档及构建脚本不会随包发布。
