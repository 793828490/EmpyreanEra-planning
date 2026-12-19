# 重建地形验收工程

从仓库根目录运行。Windows 需安装 Node.js、Unity 2022.3.62f2 和 Windows Build Support（Mono），并有可用的本机 Unity 许可。项目仅依赖随编辑器提供的内置模块。

```powershell
node scripts/export-terrain-examples.mjs
node scripts/unity-review/build.mjs --world .temp/world-season/atlas/world.json --forest .temp/world-season/forest/world.json --player --movie
```

- 默认编辑器路径为 `C:/Program Files/Unity/Hub/Editor/2022.3.62f2/Editor/Unity.exe`，其他路径用 `--unity` 指定。
- 输出到 `UnityReview/`。已有同名交付物时保留原件，可用 `--out 新目录` 输出新版本。
- `--player` 构建并以无窗口模式启动 64 位 Windows 版本，检查七个机位的相机输出。`--movie` 由 Play 模式摄像机逐帧录制一圈四季变化。去掉这两个参数可只生成 Unity 工程和测量记录。
- `--test` 运行相同检查，仅在 `.temp/unity-review/时间戳/` 留下构建目录、日志和实际效果图。每次会从独立的 `Project` 生成一份不带缓存的 `Clean/EmpyreanTerrain`，然后进入 Play，减少本机旧资源对测试的影响。
- 标准构建的 `实测截图/` 来自编辑器相机，不含交互面板。若要另存 Windows 控制面板截图，在有可用图形桌面的环境中运行 `UnityReview/Standalone/TerrainReview.exe -reviewCheck`。播放器会切换七个机位并自动退出，截图保存在 `UnityReview/StandaloneProof/`。该目录已存在时检查会退出并保留之前的截图。
- 使用 `Assets/Review/Editor/ReviewCheck.cs` 测量相机可见地块和绘制提交。默认校验 96 块大陆、12 块林地、42 种共享原型的三档网格、四级地形切换、自动拉远、树冠风动、自动草坪、四季和转场。最初机位与两份默认样图绑定。需要修改尺寸和样图内容时同步校验镜头坐标和断言。
- `README.md` 随工程交付。`Review/` 是验收场景专用代码，通用导入器及运行时维护在 `terrain/unity/`。地形分块与标本编号来自网页源文件，构建时不读上一个 Unity 工程的资产。
