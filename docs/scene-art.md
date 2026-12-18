# 《晴空纪》场景设定图

[聚落与地标线稿](ink-places.md)按地域列出全景、重点建筑近景和绘制提示词。官网可从[邦域行旅图](../index.html#geography)进入地点，在[国家与城镇](../index.html#institutions)对照聚落类型，或从[建筑与地标](../index.html#landmarks)直达单幅设计图。

## 构图与尺度

- **地理**　以 [atlas.json](../assets/map/atlas.json)、[地域志](../data.js)和[聚落资料](../places.js)交叉核对。洛瑟兰城围绕星野大森林的古树根台展开，听风城的主路在内陆山口分岔，海崖和登塔石阶留给岬灯镇。未经确认的湖岸与海岸不入画。
- **体量**　天晷城主街接入斗兽场广场，侧街分别通往公会、市棚、议事厅与王宫。暮钟堡只画一座宅堡和相连的夜钟楼。砂鳞营靠低篷、水棚与盐包交代补给规模。
- **功能**　用屋顶、开间和出入口区分建筑。粮栈预留卸货场，炉坊接换驮坡道，教堂留出集会前庭。主路有来处和去向，支路能到达门口、装卸点或回转场。
- **线条**　白底黑线，近处轮廓明确，远处只给出必要地形。全景用斜俯视交代高差、街巷和道路，近景转到入口或承重侧，交代台阶、梁柱、悬挑与支撑。窗格、檐口和栏杆从简。

建筑造型、道路走向和未确认的落点均作为设计提案。近景细节可用于下一步建模，构件数量、净高、车道转弯半径与坡度须在三维场景中复核。苍穗城的魔导学院和大图书馆选址待定。地图坐标及原有道路关系保持不变。

## 文件与引用

采用内置图像生成工具独立绘制 37 张全景、37 张建筑近景和 3 张魔素源线稿。保留原始构图，以无损 WebP 保存。夜钟楼为 1024 × 1536 竖幅，其余场景为 1536 × 1024 横幅。

| 图种 | 图源 | 网页资料 |
| --- | --- | --- |
| 聚落全景 | `assets/settlements/<id>.webp` | `PLACE_NOTES[id].sceneAlt` |
| 重点建筑 | 默认 `<id>-landmark.webp` | 名称与设定用 `landmark` 和 `detail`，画面图注用 `focusAlt`，指定其他图号时填 `artId` |
| 魔素源 | `world.manaSites` 的 `image` 字段指定图号 | `site` 指向邻近据点，`alt` 描述画面，`description` 说明记载 |

三处另附魔素源的据点沿用原书签。天砧堡有[矿谷王门](../index.html#art-anvil-landmark)和[地底矿脉](../index.html#art-anvil-vein)，日珀城有[绿洲井庭](../index.html#art-amber-well)和[沙海巨塔](../index.html#art-amber-landmark)，岬灯镇有[海岬灯塔](../index.html#art-cape-light)和[巨坑遗迹](../index.html#art-cape-landmark)。

运行 `node scripts/scene-thumbnails.cjs` 导出 544 像素宽的场景缩览和 100 像素宽的城镇索引图。运行 `node scripts/check-line-art.cjs` 核对无彩色像素、缩览尺寸和比例。两步均需要 `sharp`。

## 旧版彩色场景记录

以下保留上一版画面的构图过程。旧稿中的配色、建筑数量及地貌设想仅供追溯，现行设定与图像见[线稿图录](ink-places.md)。目录页边插图为独立装饰素材。

| 提示词与构图记录 | 对应地点 |
| --- | --- |
| [本页](#城镇外观公共提示) | 天晷城全景、苍冕地底矿脉与目录页边插图 |
| [星野大森林与苍冕山脉](scene-north.md) | 洛瑟兰城、希露卡镇、天砧堡、鸣铁镇 |
| [平原与晨风丘陵](scene-plains.md) | 帝国斗兽场、曦桥镇、映雪埠、金穗镇、晨关城、谷烽镇 |
| [教廷与青陇](scene-lakes.md) | 悬钟城、灯誓镇、苍穗城、芦堤镇 |
| [沙海与绿洲](scene-oasis.md) | 日珀城、双塔埠、沙弦堡、砂鳞营、沙海巨塔 |
| [沿岸港镇](scene-coast.md) | 听风城、岬灯镇、艾维斯城、风冕岬渔村、巨坑遗迹 |
| [林地与南岸](scene-south.md) | 银螺村、贝尔纳港、苔冠寨、伊洛汀村 |
| [山道与火山](scene-outposts.md) | 鹿涧村、飞栈驿、暮钟堡、巡日台、赤炉镇、赤钻工坊 |
| [外岛](scene-islands.md) | 奥尔涅、云贝港、织风巢、烬角窟、亚特兰蒂斯 |

### 城镇外观公共提示

Original professional environment concept painting for a medieval European fantasy reincarnation light novel game design reference, wide landscape 3:2 composition. High 45-degree bird’s-eye view from the southeast looking down diagonally, showing the whole settlement clearly integrated into its terrain, zero horizon. Beautiful, expert Japanese RPG background, crisp fine hand-inked edges, luminous cel-painted shadows with subtle watercolor texture, bright natural colors and atmospheric depth, carefully readable roof plans, near and far scale, recognizable streets, walkable entrances, bridges and handmade architectural details. The main landmark should retain a uniquely recognizable silhouette even at thumbnail size. No modern objects, no text, no annotations, no frame, no overlays, no diagram, no cutout, no UI, no watermark.

### 地标建筑公共提示

An original architectural concept painting for a Japanese fantasy reincarnation light novel set in a European medieval world. Wide 3:2 landscape. A single, close three-quarter study of the named landmark and its immediately surrounding landscape. Readable structure, roof joinery, stairs and entrances, human scale, convincing construction and local materials. Strong silhouette and beautiful light. Clean fine-ink edges, luminous cel-painted shadow shapes with restrained watercolor texture. Bright natural colors with cool and warm light separation. No text, signage, layout panels, border, UI, watermark, no modern objects. Show the distinctive structure in context, not a full distant city panorama.

### 曜庭帝国 · 天晷城

`dial.webp`

Depict the capital of the sun empire, Tian Gui City, a walled medieval trade city growing densely over a broad gentle green hill southeast of a sapphire-blue lake (lake visible only at top left). Distinctively imposing warm honey-stone oval amphitheatre with THREE nested tiers of open round arches, sun-gold standards with no writing and an open sandy oval ring, on the hill just above center. A ring plaza around it feeds irregular curving streets of red clay tile roofs, pale half-timbered townhouses, blue slate civic spires, artisan stalls. A great gatehouse below with a road for laden grain carts, golden wheat fields, orchards and low stone walls outside. Arrange the city believably, not geometric spokes. Bright late morning warm sunshine from upper left, cool long blue shadows, tiny believable carts and dots of travelers to express scale. Strong readable forms, impeccable draftsmanship, beautifully painted, no monsters or giant people.

### 苍冕地底矿脉

`anvil-vein.webp`

An original Japanese fantasy light novel game environment concept painting, 3:2 wide landscape, middle ages, painterly cel-shaded with crisp fine ink lines, warm/cool lighting. A broad interior chamber beneath a high snowy mountain inside a vast dwarven mining complex. Great underground monumental arched stone buttresses and terraced stone hewn galleries on the near cliff, wooden tackle and pulley hoist platforms with waist-high handrails, a rugged timber bridge between platforms. In the center a large continuous seam of irregular luminous blue-green magic ore runs through a cracked dark slate rock face from ceiling to lower right, the glow naturally reflects in pools while small fiery orange lamps show the work paths and architecture. A pair of very small heavily clothed stout miners for scale. Believable pre-industrial workmanship, readable structure and clamps, beautifully detailed natural cave rock and sleeping depths free of development. This is an illustration of a mysterious source of magic ores still being explored, not a city or a cathedral. No modern machinery, no trains, no anachronism, no characters close up, no labels no words no UI no border no signature.

## 目录页边插图

`assets/margin.webp`

A single elegant 4:5 vertical book-margin landscape vignette for an archival reference atlas, fine etched line engraving in desaturated deep sage-green ink on a perfectly plain white paper sheet. Bottom-weighted composition. A small medieval European hillside citadel with slender gothic spires and a winding walled causeway rises from fir trees, with very distant angular Alpine peaks and a marshaling of fine contour strokes behind it. Around the middle, a few whisper-thin horizontal wavy cloud lines weave among pale distant peaks. No upper frame, no border. TOP 32 PERCENT entirely empty pure white negative space. Thin precise ink hatching and organic softly tapering drypoint details, vintage engraved naturalist field manual quality, scenic silhouette clearly legible at small sizes. Edge-to-edge on lower edge, corners and sides, mountains and forest trail out at lower sides, no vignette outline. Monochrome illustration on white only. No typography, no text, no labels, no letters, no map, no interface, no banners, no emblem, no figures, no canvas texture.
