# 晴空纪

《晴空纪》官网与游戏开发资料库。直接在浏览器中打开 [index.html](index.html) 即可离线查阅，无需安装网页依赖。首页通往「世界」「图鉴」「企划」「系统」和「技术」。按 `/` 或 `Ctrl+K`（macOS 用 `⌘K`）可搜索全站。

- [世界地图](index.html#geography)可切换地形、地域和邦域行旅图，按[国家](index.html#realm-6)、[据点](index.html#site-towers)和[地域](index.html#region-storm-mountain)定位。
- [生灵图鉴](index.html#bestiary)只有子种族和所属个体两层。可按族群、出没地域或关键词筛选，也可直接打开[暴风龙](index.html#species-storm)和[个体立绘](index.html#unit-storm-01)。
- [企划](index.html#planning)连接世界、同伴、战斗与家园的设计目标。[系统](index.html#systems)收录判定规则、参数和试算。[技术方案](index.html#technology)收录画风、建模、场景白模和历版素材。
- 美术和关卡制作可直接查阅[图鉴与场景索引](参考资料/图鉴与场景索引.md)及[原画提示词](参考资料/图鉴绘制提示词.md)。索引按中文名称列出插图、透明 PNG 和可导入建模软件的 GLB。

## 维护世界与规则

`index.html` 存放栏目和策划正文。`app.js` 负责导航、搜索、图鉴、图片查看和首页交互。`world.js` 负责地图、世界资料、系统表格与试算。`styles.css` 维护桌面及移动布局。图标和许可位于 `assets/ui/`。

- 世界设定集中在 `data.js` 的 `world`。国家与据点的资料分别放在 `realmProfiles`、`siteProfiles`，按地图编号关联。独立据点用 `realm: 0`，归属未定用 `realm: null`。未证实的身份、传闻和待定规则在正文中单独标明。
- 族群关系、命名与进阶、召唤、魔王身份和品质见 `world.loreSections`。用 `systemChapter` 关联系统章节、`profiles` 关联子种族。内部判定见 `world.hiddenRules`。野外个体的别称不代表已完成受名进阶。
- 货币、魔素、药品、装备和家园资料归到「世界」与「系统」。`manaEcology` 与 `manaSites` 分别记录魔素生态和成因未定的地点。`medicines` 按白、绿、蓝、紫、橙、红、暗金排列药效。各国 `pharmacy` 须与药名一致，区分研制、品质和量产情况。
- `weaponTypes`、`crops`、`trees`、`farmTools`、`miningYields` 是相关表格的数据源。作物 `days` 为首熟天数，`amount` 为单次产量，`repeat.limit` 包含首次收获。日程按每日浇水、成熟当天采收推算。
- 战斗公式改动须同步核对 [伤害结算](index.html#damage-resolution)与 `world.js` 的 `bindDamagePreview`。[晴空历](index.html#calendar)与[地税](index.html#land-tax)共用 `world.calendar`。征税、没收与收税日改动须同步核对 `renderCalendar`、`bindLandPreview` 和世界法则。

### 地图

图件放在 `assets/map/`，原图尺寸与专题说明见 `world.maps`。疆界、地名、聚落和陆路以 `assets/map/atlas.json` 为准。坐标参照 1344 × 889 的手标稿。相邻国家反向复用界线节点，道路两端引用聚落或路口 ID，中间拐点填入 `via`。改名时同时检查正文、图鉴栖地和场景说明。

在邦域行旅图中选择道路，或搜索[万叶林径](index.html#road-crown-relay)等路名，可高亮全程、查阅沿途据点和 `travel` 记录。同名路段使用相同的道路类别，按首尾相接的顺序填写。图上的顺序用于串联据点，不能据此推算单行限制、通行时间或实际里程。

安装 Python 3.10 或更新版本、Pillow 和中文字体后运行以下命令，同步生成地域图、邦域行旅图及 `assets/map/journey-atlas.js`。

```sh
python scripts/render-atlas.py
```

### 子种族与个体

族群资料放在 `peoples.js`，通过 `world.regions[].species` 关联地域。野外资料放在 `wildlife.js`，在条目的 `regions` 填写地域 ID。沿用现有条目结构，写明栖地、体貌、习性、能力限制和当地人的相处方式。每个子种族至少有一个 `units` 个体，写清名字或别称及可辨认的个体经历。

子种族 ID 和个体在 `units` 中的顺序决定文件名与链接。请保留已有顺序，新个体追加在末尾。以暴风龙为例，文件放在 `assets/atlas/`。

| 用途 | 文件 | 要求 |
| --- | --- | --- |
| 子种族插画 | `scenes/storm.webp` | 1254 × 1254，表现栖地和共同行为 |
| 列表缩略图 | `thumbs/storm.webp` | 530 × 530 |
| 个体立绘 | `units/storm-01.png` | 单帧 8 位 RGBA，透明背景，无道具，完整单体，留出透明边 |
| 个体缩略图 | `portraits/storm-01.webp` | 保持透明，等比缩小 |

画风参考资料空间的[日系动漫风](page://page_532f5fe590608191ab6da1041266eadc)。人物使用 1080 × 1440 画布、成束发型和简洁服装。非人形保留自然比例。在个体大图中切换浅色底、深色底和透明格，可检查发梢、翼缘和半透明部分。下载的 PNG 始终保留原始透明通道。

插图和立绘都要按设定逐一检查肢体、角根、翼和尾巴的数量与连接关系。暴风龙有两条前腿、两条后腿、独立双翼、左右各一支头角和一条尾巴。图像格式检查无法代替造型复核。

### 场景原画和通行白模

横幅、移动端竖图、九国首府和企划插图在 `assets/key-art/`。从[场景与建筑](index.html#scene-design)或国家详情打开白模，可旋转总览、切换视点、按路线行走并下载 GLB。白模仅覆盖说明列出的街区和建筑。尺寸为试排值，开放范围以各场景说明为准。

在 `assets/studies/<场景 ID>.js` 中维护建筑、地形、路线、视点与说明。共用几何和查看器分别在 `mesh.js`、`render.js`、`viewer.js`。新增场景时同步 `scripts/studies.mjs` 的 `sceneIds`、原画及网页入口。GLB 以米为单位，Y 轴朝上，按部件分组，场景 `extras` 保存路径折点、视点和备注。变更后重新导出并更新索引。

```sh
node scripts/studies.mjs
node scripts/reference-index.mjs
```

路线预检按身高 1.8 米、半径 0.36 米、步高容差 0.21 米，以不大于 0.18 米的间隔检查支撑面和净空。路线上方的查看视点高 1.65 米。正式制作仍须在游戏内复测碰撞、寻路、镜头、坐骑和不同体型的通过性。

### 历版角色素材

[技术栏目的历史图稿](index.html#character-references)保留原有衣装与姿态。仅在更新这批资料时执行以下同步。当前图鉴的立绘单独维护在 `assets/atlas/`。

- 源文件按 `参考资料/素材/标准化角色素材/大种族/子种族XX/skinXX/XX.png` 存放，角色、衣装和姿态各自从 `01` 连续编号。立绘为 1080 × 1440 单帧 8 位 RGBA PNG。一般站姿鞋底在 y=1340，尾尖和衣摆可越线。
- 运行 `python scripts/sync-character-portraits.py` 将全身立绘转换为无损 WebP 大图、缩略图和 `assets/character-references/catalog.js`。仅需按已有 WebP 刷新目录时可运行 `node scripts/character-catalog.mjs`。索引只收录编号立绘。

## 检查与静态打包

在仓库根目录运行，建议使用 Node.js 24，无需安装 npm 依赖。检查覆盖地名、资料关联、站内链接、图片规格和透明边、场景路线以及 GLB 是否与源码一致。

```sh
node scripts/check-site.mjs
node scripts/check-studies.mjs
node scripts/reference-index.mjs --check
node scripts/build-site.mjs
node scripts/check-site.mjs pakage
node scripts/check-studies.mjs --all pakage
```

打包脚本会重建 Git 忽略的 `pakage/`，按其中的历版图片刷新索引。旧版 `assets/species/` 和地图标注底稿只留在仓库。静态托管时上传 `pakage/` 的内容，保留目录结构，GLB 的媒体类型为 `model/gltf-binary`。
