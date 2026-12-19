import fs from "node:fs";
import path from "node:path";

export function report(work, out, {movie,player}) {
  const log = fs.readFileSync(path.join(work,"Exercise.log"),"utf8");
  const frame = name => {
    const line=log.split(/\r?\n/).find(l=>l.startsWith("[Review] "+name+" ground="));
    const m=line?.match(/ground=(\d+\/\d+\/\d+\/\d+) (\d+) tris; instances=(\d+\/\d+\/\d+) (\d+) tris (\d+) batches/);
    if (!m) throw Error("未找到相机实测记录 "+name);
    return m;
  };
  const format=n=>Number(n).toLocaleString("zh-CN");
  const mode=(label,f)=>{
    const [,ground,tris,instances,plantTris,batches]=frame(f);
    return `| ${label} | ${ground} | ${format(tris)} | ${instances} | ${format(plantTris)} | ${batches} |`;
  };
  const stills=path.join(out,"实测截图");
  fs.mkdirSync(stills);
  const stamp=[["01-spring","林间 · 春"],["02-summer","林间 · 夏"],["03-autumn","林间 · 秋"],
    ["04-winter","林间 · 冬"],["05-thaw","融雪"],["08-Creek","溪流"],["08-Reef","海床"],
    ["08-Lake","大陆湖岸"],["08-Atlas","全境"],["10-grid","LOD 网格"],["11-specimen-18","标本 · 樱树"],
    ["11-specimen-21","标本 · 垂柳"],["11-specimen-37","标本 · 白水晶"]];
  for (const [key] of stamp)
    fs.copyFileSync(path.join(work,key+".png"),path.join(stills,key+".png"),fs.constants.COPYFILE_EXCL);
  const images=stamp.map(([key,label])=>`[${label}](实测截图/${key}.png)`).join(" · ");
  const lines=[
    "# 晴空纪 · 地形验收记录",
    "",
    "## 打开项目",
    "",
    "Unity Hub 添加 [EmpyreanTerrain](EmpyreanTerrain/)，选择 Unity 2022.3.62f2。打开 [TerrainReview.unity](EmpyreanTerrain/Assets/Scenes/TerrainReview.unity) 后按 Play，在 Game 内按 F1 查看操作。详见[项目说明](EmpyreanTerrain/README.md)。",
    ...(player?["","Windows 可直接运行 [TerrainReview.exe](Standalone/TerrainReview.exe)，请保留同目录的数据和运行库。"]:[]),
    ...(movie?["","[同机位四季实录](Unity-四季巡览.mp4)由 Unity 在 Play 模式逐帧录制，1280 × 720，24 fps，14 秒。"]:[]),
    "",
    "## 实测范围",
    "",
    "使用 Windows、Direct3D 11 与内置渲染管线。通过网页导出数据生成工程，再由一份不带 Library 的干净副本进入 Play 模式。核对 12 块林地、96 块大陆、每块四档地形、42 种实例各三档模型，以及树木风动、地表四季和草坪开关。"+(player?"另对 64 位 Windows 构建启动无窗口渲染，检查七个机位和材质输出。":""),
    "",
    "## 同机位切换及巡航",
    "",
    "| 机位与档位 | 地块 L0/1/2/3 | 地形三角形 | 实例 L0/1/2 | 实例三角形 | 实例批次 |",
    "| --- | ---: | ---: | ---: | ---: | ---: |",
    mode("林地 · 自动","01-spring"),
    ...[0,1,2].map(i=>mode("林地 · L"+i,"07-grove-lod"+i)),
    ...[0,1,2,3].map(i=>mode("大陆 · L"+i,"09-atlas-lod"+i)),
    ...[0,8,16,24,32].map(i=>mode("巡航 · "+i*100/32+"%","10-flight-"+i)),
    mode("巡航 · F9 网格","10-grid"),
    "",
    "地形只统计当前验收镜头绘制的分块网格。水面与碰撞体独立。实例按视锥和距离筛选后的提交量统计，包含自动草坪。上述值来自固定测试机位与 16∶9 画幅，移动镜头、调整画幅或修改密度会改变统计。项目在目标机器上的帧率需单独测量。",
    "",
    images,
    ""
  ];
  fs.writeFileSync(path.join(out,"验收记录.md"),lines.join("\n"),{encoding:"utf8",flag:"wx"});
}
