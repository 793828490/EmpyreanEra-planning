# 晴空纪

《晴空纪》项目资料库。首页默认进入「世界」，主导航可切换至「企划」与「系统策划方案」。

## 本地预览

用浏览器打开仓库根目录的 `index.html` 即可访问主页。

## 补充资料

- 世界背景与地域资料收录在 `data.js` 的 `world` 中。种族文字设定编入 `world.loreSections`，插画条目按类别编入 `groups`。
- 地图图件放在 `assets/map/`，并在 `world.maps` 中填写对应专题。没有独立图件的专题共用首项底图，注记坐标按图像宽、高的百分比填写。
- 疆域、聚落和陆路共用 `assets/map/atlas.json`。坐标参照 1344 × 889 的手标稿；相邻国家反向复用同一串界线节点。道路两端引用聚落或路口的 ID，中间拐点写在 `via`。修改后，用装有 Pillow 和中文字体的 Python 3.10 或更新版本运行 `python scripts/render-atlas.py`，即可更新两张专题图。
- 势力与机构、企划和系统策划方案可在 `index.html` 的同名栏目中补充。

## 静态部署

在仓库根目录运行以下命令，将网页和静态资源打包到 `pakage/`。

```sh
node scripts/build-site.mjs
```

日常修改在仓库根目录进行。`pakage/` 每次打包重新生成，并由 Git 忽略。

使用 GitHub Pages 时，在 **Settings → Pages → Source** 选 **GitHub Actions**。工作流运行上述命令，再将 `pakage/` 上传为 Pages 部署产物。 [GitHub Pages 发布设置](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
