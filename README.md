# 晴空纪

《晴空纪》项目资料库。首页默认进入「世界」，主导航可切换至「企划」与「系统策划方案」。

## 本地预览

用浏览器打开仓库根目录的 `index.html` 即可访问主页。整理图鉴图片时，用 Node.js 22 或更新版本在仓库根目录运行以下命令。终端保持运行时，放入、删除或移动图片后刷新页面，即可看到更新。

```sh
node scripts/character-catalog.mjs --watch
```

也可用 `node scripts/character-catalog.mjs` 单次更新本地图鉴索引。

## 补充资料

- 世界背景、地域和种族规则收录在 `data.js` 的 `world` 中。设定页的国家与城镇说明分别收录在 `world.realmProfiles` 和 `world.siteProfiles`，以地图中的国家编号和据点 ID 对应。暂缺地图点位的聚落收录在 `world.unmappedSites`。
- 图鉴的资料条目编入 `data.js` 的 `groups`，用 `type` 标明「怪物」「人物」或「道具」。条目可通过 `pictures` 收录设定附图，通过 `facts` 填写自定义字段。角色立绘按下方目录规则管理。
- 地图图件放在 `assets/map/`，对应专题和原图尺寸填写在 `world.maps`。网页缩览与大图共用百分比坐标和建筑贴纸。
- 邦域行旅图的疆域、聚落和陆路共用 `assets/map/atlas.json`。坐标参照 1344 × 889 的手标稿，相邻国家反向复用同一串界线节点。道路两端引用聚落或路口的 ID，中间拐点写在 `via`。修改后，用装有 Pillow 和中文字体的 Python 3.10 或更新版本运行 `python scripts/render-atlas.py`，同步生成邦域行旅图和网页坐标数据 `assets/map/journey-atlas.js`。
- 信仰与机构、企划和系统策划方案可以在 `index.html` 的相应栏目中补充。

## 角色图鉴图片

将网站立绘放在 `assets/character-references/images/种族/子种类/角色/构图/`。例如，魅魔01的全身图放在 `assets/character-references/images/恶魔/魅魔/魅魔01/全身/`。恶魔的其他子种类可放在同级的「纯恶魔」「魔人」目录。

- 角色目录下按「全身」「半身」「四分之三」「插画」存放图片。四分之三用于存放 3/4 构图。同一角色目录下的图都会归入一张角色卡。支持 WebP、PNG、JPG、JPEG、AVIF、GIF 和 BMP。
- 没有子种类的种族沿用设定中的正式种族名作为第二级目录，例如 `龙族/龙族/龙族01`。已有的种族散图放入「散图」组。子种类尚未确认的恶魔散图放在 `恶魔/未细分/散图`，显示在恶魔种族图鉴内。
- 可将较小的图片放进构图目录内的「缩略图」子目录，文件名和扩展名须与大图一致。只有大图时，页面会用大图作为预览。删除大图后，对应缩略图会从图鉴中移除。

`assets/character-references/catalog.js` 由脚本自动生成。增删立绘只需操作图片文件。参考资料中的原始截图和标准化 PNG 保留作素材归档。

## 静态部署

在仓库根目录运行以下命令，将网页和静态资源打包到 `pakage/`。

```sh
node scripts/build-site.mjs
```

日常修改在仓库根目录进行。打包时自动扫描角色图片并生成部署用图鉴索引。`pakage/` 每次打包重新生成，并由 Git 忽略。

使用 GitHub Pages 时，在 **Settings → Pages → Source** 选 **GitHub Actions**。工作流运行上述命令，再将 `pakage/` 上传为 Pages 部署产物。 [GitHub Pages 发布设置](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
