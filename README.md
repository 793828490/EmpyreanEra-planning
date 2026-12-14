# 晴空纪

《晴空纪》项目资料库。首页默认进入「世界」，主导航可切换至「企划」「系统策划方案」与「技术方案」。

## 本地预览

用浏览器打开仓库根目录的 `index.html` 即可访问主页。角色立绘更新后，按下文生成正式资源并刷新页面。

## 补充资料

- 世界背景、地域和种族规则收录在 `data.js` 的 `world` 中。国家与城镇说明分别收录在 `world.realmProfiles` 和 `world.siteProfiles`，以地图中的国家编号和据点 ID 对应。名录和地图共用据点，点击名录中的地名可打开大图定位。独立据点用 `realm: 0`，归属待定用 `realm: null`。
- 图鉴的资料条目编入 `data.js` 的 `groups`，用 `type` 标明「魔物」「人物」或「道具」。条目可通过 `pictures` 收录设定附图，通过 `facts` 填写自定义字段。角色立绘按下方目录规则管理。
- 药品图鉴和系统策划的 `#medicines` 对照表共用 `data.js` 中的 `medicines`，药效按白、绿、蓝、紫、橙、红、暗金排列。属性、装备性能和伤害结算分别见 `index.html` 的 `#status-effects`、`#equipment-performance`、`#damage-resolution`，修改伤害或消耗公式时同步核对 `app.js` 的 `bindDamagePreview`。
- 地图图件放在 `assets/map/`，对应专题和原图尺寸填写在 `world.maps`。网页缩览与大图共用百分比坐标和建筑贴纸。
- 邦域行旅图的疆域、聚落和陆路共用 `assets/map/atlas.json`。坐标参照 1344 × 889 的手标稿，相邻国家反向复用同一串界线节点。道路两端引用聚落或路口的 ID，中间拐点写在 `via`。修改后，用装有 Pillow 和中文字体的 Python 3.10 或更新版本运行 `python scripts/render-atlas.py`，同步生成邦域行旅图和网页坐标数据 `assets/map/journey-atlas.js`。
- 信仰与机构、企划、系统策划方案和技术方案可以在 `index.html` 的相应栏目中补充。种族好感度、魔物进阶、恶魔召唤、魔王身份和族内品质条目由 `world.loreSections` 维护，通过 `systemChapter` 关联对应章节。特技和魔王种的内部判定收录在 `world.hiddenRules`。公会职称、任务难度与七档品质色的对照表在 `index.html` 的 `#quality-ranks` 中。

## 角色图鉴图片

标准立绘在 `参考资料/素材/标准化角色素材/大种族/子种族XX/skinXX/XX.png`。例如，`恶魔/魅魔01/skin01/01.png` 是魅魔01的第一套皮肤的第一张全身立绘。

- 每种子种族、每个角色下的皮肤、每套皮肤下的图片各自从 `01` 连续编号。没有细分名称的种族沿用大种族名，如 `龙族/龙族01`。
- 同一角色卡可切换不同皮肤。同套衣装的各个角度或姿势放在同一个 `skinXX`。全身立绘统一采用 1080 × 1440 的单帧 8 位 RGBA PNG，背景透明。一般站姿的承重鞋底距底边 100 像素（y=1340），尾尖与衣摆可越线。坐姿、跳跃等按原画定位。
- 正式大图和缩略图由标准化目录统一生成，分别放入 `assets/character-references/images` 和 `assets/character-references/thumbs`。两处都镜像原目录结构，使用无损 WebP。大图保留原始尺寸，缩略图按图鉴卡片比例对称收窄两侧的全透明留白，保留完整人物。

增删或调整标准化图片后，用 Node.js 22 或更新版本以及装有 Pillow 的 Python 3.10 或更新版本，在根目录运行以下命令。脚本会同步官网大图、缩略图和 `catalog.js`。

```sh
python scripts/sync-character-portraits.py
```

## 静态部署

在仓库根目录运行以下命令，将网页和静态资源打包到 `pakage/`。

```sh
node scripts/build-site.mjs
```

日常修改在仓库根目录进行。打包时自动扫描角色图片并生成部署用图鉴索引。`pakage/` 每次打包重新生成，并由 Git 忽略。

使用 GitHub Pages 时，在 **Settings → Pages → Source** 选 **GitHub Actions**。工作流运行上述命令，再将 `pakage/` 上传为 Pages 部署产物。 [GitHub Pages 发布设置](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
