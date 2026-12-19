(() => {
  "use strict";
  const { clamp, grid, species, surfaces } = TerrainModel;
  const paths = {
    back:"M15 5l-7 7 7 7", next:"m9 5 7 7-7 7", down:"m5 9 7 7 7-7",
    profile:"M3 3v17h18M4 15l5-6 3 4 5-8 4 6",
    close:"M5 5l14 14M5 19 19 5", minus:"M4 12h16", plus:"M4 12h16M12 4v16",
    edit:"m4 16 12-12q2-2 4 0t0 4L8 20l-5 1Zm10-10 4 4M4 16l4 4",
    help:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM9.5 9a2.6 2.6 0 1 1 4.2 2c-1.1.9-1.7 1-1.7 2.6M12 17v.1",
    info:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM11 11h1v6m-1 0h2M12 7.5v.1",
    focus:"M8 3H3v5m18 0V3h-5M3 16v5h5m8 0h5v-5M12 7a5 5 0 1 0 0 10 5 5 0 1 0 0-10",
    gallery:"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
    import:"M12 3v13m-5-5 5 5 5-5M4 16v5h16v-5",
    play:"M7 4v16l13-8z", pause:"M8 4v16M16 4v16",
    wind:"M2 8h11a3 3 0 1 0-3-3M2 12h17a2.5 2.5 0 1 0-2.5-2.5M3 16h10a3 3 0 1 1-3 3",
    save:"M4 4h13l4 4v12H4ZM8 4v6h8V4M8 20v-6h9v6",
    export:"M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5",
    mountain:"M2 19 10 4l4.5 8 2.2-4L22 19ZM7 10l3 2 2.5-3M14.5 12l2 4",
    paint:"m2 7 10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5",
    leaf:"M5 18C2 10 6 6 14 5q4 0 6-3 2 18-12 17M3 22l12-12m-5 5v-4m0 4h4",
    water:"M2 11q3-3 6 0t6 0 8 0M2 16q3-3 6 0t6 0 8 0M2 6q3-3 6 0t6 0 8 0",
    settings:"M3 6h9m5 0h4M3 12h4m5 0h9M3 18h9m5 0h4M16 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM11 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM16 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z",
    undo:"m9 5-6 6 6 6m-6-6h10q8 0 8 8",redo:"m15 5 6 6-6 6m6-6h-10q-8 0-8 8",
    brush:"M8 13 18 3q4-2 3 3L11 16M9 14c-5-1-4 5-7 6 5 2 11 0 9-4Z",
    hand:"M6 13V6a1.75 1.75 0 0 1 3.5 0v5-7a1.75 1.75 0 0 1 3.5 0v7-6a1.75 1.75 0 0 1 3.5 0v7-4a1.75 1.75 0 0 1 3.5 0v7q0 7-7 7H11c-3 0-6-5-8-8-1.5-2 0-4 3-1Z",
    dropper:"m14 5 2.5-2.5a3.5 3.5 0 0 1 5 5L19 10m-7-6 8 8m-6-6L4 16l-1 5 5-1L18 10",
    cube:"m12 2 9 5v10l-9 5-9-5V7Zm0 20V12l9-5M3 7l9 5",
    layers:"m2 7 10-5 10 5-10 5ZM2 12l10 5 10-5M2 17l10 5 10-5",
    erase:"M4 16a2 2 0 0 1 0-3L14 3l7 7L11 20H8ZM8 9l7 7M9 20h12",
    river:"M5 21c-4-7 18-6 11-11S6 6 13 2M13 21c-2-5 14-6 6-12s-8-3-3-7",
    trash:"M3 6h18M6 6l1 15h10l1-15M10 10v7m4-7v7M9 6V3h6v3",
    copy:"M8 8h12v13H8ZM4 16V3h11v2"
  };
  function icon(name) { return `<i data-i="${name}"></i>`; }
  function decorate(el) {
    for (const i of el.querySelectorAll("i[data-i]:empty")) {
      i.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[i.dataset.i]}"/></svg>`;
    }
  }
  const escape = s => String(s).replace(/[&<>"']/g, t=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[t]);
  const num = n => n.toLocaleString("zh-CN",{maximumFractionDigits:2});
  const art = {
    raise:["M3 29Q14 29 19 21Q30 2 41 21Q46 29 57 29","M24 9l6-6 6 6M30 3v13"],
    lower:["M3 14q11 0 15 8t12 8 12-8 15-8","M30 3v17m-6-6 6 6 6-6"],
    flatten:["M3 29q8 0 14-11l3-5h20l3 5q6 11 14 11","M15 6h30M3 13h7m40 0h7"],
    smooth:["M3 26q6-1 15-9 12-10 24 0 9 8 15 9","M5 15l7-8 8 6 9-10 10 6 6-5 11 12"]
  };
  const landscape = mode => `<svg viewBox="0 0 60 36" stroke-linejoin="round" stroke-linecap="round" stroke-width="2" fill="none" aria-hidden="true">
    <path d="${art[mode][0]}V34H3Z" fill="currentColor" opacity=".11"/>
    <path d="${art[mode][0]}" stroke="currentColor"/><path d="${art[mode][1]}" stroke="#b58a46"/></svg>`;
  const textures = [
    ["#8ca954","#cbd273","#365a32"],["#ebf3f4","#fff","#9bb6c9"],["#e7bf7d","#f9de9d","#b07b4c"],
    ["#aa764c","#e4af74","#764832"],["#898880","#c4c5b1","#46494a"],["#ec987b","#ffd5a9","#aa5051"]
  ];
  function swatch(k) {
    const [base,hi,lo] = textures[k];
    let d = "";
    for(let j = 0; j < 52; j++) {
      const x = j*47%73-3, y = j*37%41-3;
      d += `<path d="M${x} ${y}${["l2-4 1 3 3-2-3 5Z","q5-5 9-1l-7 2Z","q6-3 13 0l-2 1Z","l4-1 3 3-6-1Z","l4-4 8 2-4 6-7-1Z","l1-4 2 3 4-2-2 4-4 1Z"][k]}" fill="${j%2 ? hi:lo}" opacity=".${j%4+1}"/>`;
    }
    return `<span><svg style="width:100%;height:100%;background:${base}" viewBox="0 0 68 35" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${d}</svg></span>`;
  }

  const modes = {raise:"抬升", lower:"下沉", flatten:"整平", smooth:"平滑", river:"开挖河道", eraseWater:"擦除水系"};
  const tool = { mode:"raise", radius:256, delta:24, target:32, strength:75, softness:70, surface:0, species:4,
    density:8, scale:1, single:false, yaw:0, variation:24, onlySpecies:false, onlyGroup:true, level:8, depth:8, autoLevel:true, slope:2, fill:true };
  const descriptions = {
    raise:"拖动抬高地形。按住 Shift 临时改为下沉。",lower:"下沉到海平面以下会露出海水。按住 Shift 临时抬升。",
    smooth:"在接缝处轻扫，让相邻采样点的海拔平缓过渡。",
    flatten:"按住 Alt 点击地形取样，再将周围地面刷至同一海拔。边缘柔和度决定过渡范围。",
    paint:"强度控制每次覆盖的比例，六种地表可混合。按住 Alt 点击可吸取主材质。",
    plant:"首个实例放在笔心，其余随机分布。按相同品种复用模型。植物自动避开水面，石头可以放入河床和海底。",
    erasePlant:"擦除圆形范围内的物件，撤销可恢复。",
    river:"从上游向下游拖动。河床只向下开挖，低于设定水位的洼地可能更深。关闭水面图层可检查河床。",
    eraseWater:"擦除河湖水位，勾选回填可还原记录的地面。海平面以下的区域仍有海水。"
  };
  function range(key, label, min, max, step, unit, obj=tool) {
    const v = obj[key] = clamp(obj[key], min, max);
    return `<div class="control"><div class="line"><label for="r-${key}">${label}</label><span class="number"><input aria-label="${label}数值" type="number" min="${min}" max="${max}" step="${step}" value="${v}" data-number="${key}">${unit}</span></div>
      <input type="range" min="${min}" max="${max}" step="${step}" value="${v}" id="r-${key}" data-range="${key}"></div>`;
  }
  function check(key,label) { return `<label class="check"><input type="checkbox" data-check="${key}" ${tool[key]?"checked":""}>${label}</label>`; }
  function fill(el) { el.style.setProperty("--fill",100*(+el.value-el.min)/(el.max-el.min)+"%"); }
  function specimenSize() {
    const h = TerrainCatalog.items[tool.species].height * tool.scale;
    const offset = tool.single ? 0 : h*tool.variation/100;
    return (offset ? num(h-offset)+" ～ "+num(h+offset) : num(h))+" m";
  }
  function controls(tab,m) {
    const min = tab==="plant" ? 1 : Math.max(1, Math.ceil(grid(m)*0.72));
    const max = Math.max(min + 1, Math.ceil(Math.max(m.width,m.height)/4));
    const mode = tool.mode, single = mode==="plant" && tool.single;
    const info = tab === "plant" ? num(m.plants.length)+" 件" : "";
    let html = `<h3>${({land:"雕刻地形",surface:"地表材质",plant:"花草树石",water:"河流与湖泊"})[tab]}<small id="detail">${info}</small></h3>`;
    if (tab === "land" || tab === "water") {
      const items = tab === "land" ? Object.keys(art) : ["river","eraseWater"];
      html += `<div class="choices ${tab}">${items.map(k=>`<button data-mode="${k}" aria-pressed="${mode===k}">${art[k]?landscape(k):icon(k==="river"?"river":"erase")}${modes[k]}</button>`).join("")}</div>`;
    } else if (tab==="surface") {
      html += `<div class="choices catalog">${surfaces.map((name,k)=>`<button data-option="${k}" aria-pressed="${tool.surface===k}">${swatch(k)}${name}</button>`).join("")}</div>`;
    } else {
      const { items, groups } = TerrainCatalog;
      const picked = items[tool.species];
      const group = picked.group;
      const size = item => num(item.height)+" m";
      html += `<div class="categories" role="group" aria-label="布景分类">${Object.entries(groups).map(([key,label])=>
        `<button data-group="${key}" aria-label="${label}" aria-pressed="${group===key}">${label}<small>${items.filter(t=>t.group===key).length}</small></button>`).join("")}</div>
        <div class="choices paint-action" role="group" aria-label="布景方式">
          <button data-mode="single" aria-pressed="${single}">单个</button>
          <button data-mode="plant" aria-pressed="${mode==="plant"&&!single}">散布</button>
          <button data-mode="erasePlant" aria-pressed="${mode==="erasePlant"}">擦除</button></div>
        <div class="choices catalog varieties" data-sprites="${Math.round(m.season)%4}">${items.filter(t=>t.group===group).map(t=>
          `<button data-option="${t.id}" aria-pressed="${picked===t}" title="${t.name} · ${t.material} · 原型高度 ${size(t)}"><span class="symbol" aria-hidden="true" style="--u:${(t.id%6)*20}%;--v:${Math.floor(t.id/6)*100/6}%"></span>${t.name}</button>`).join("")}</div>
        <div class="specimen"><span>${picked.material} · 原高 ${size(picked)}</span>
          <button data-look title="回到地图上选择地点查看三维近景">${icon("focus")}选点近看</button></div>`;
    }
    html += `<section><h3>${single?"单个放置":"画笔参数"}</h3>`;
    if (!single) html += range("radius",mode==="river"?"河道半宽":"画笔半径",min,max,1,"m");
    if (mode === "raise" || mode === "lower") html += range("delta","单次高差",1,300,1,"m");
    if (mode === "flatten") html += range("target","目标海拔",-12000,12000,0.1,"m");
    if (mode === "smooth" || mode === "paint") html += range("strength","强度",1,100,1,"%");
    if (tab === "surface" || tab === "land") html += range("softness","边缘柔和度",0,100,1,"%");
    if (mode === "plant") {
      if (!single) html += range("density","每次放置",1,60,1,"件");
      html += range("scale","模型倍率",0.3,4,0.05,"×");
      html += single ? range("yaw","朝向",0,359,1,"°") : range("variation","随机缩放 ±",0,65,1,"%");
      html += `<small class="nominal-size">预计高度 <b id="modelSize">${specimenSize()}</b></small>`;
    }
    if (mode === "erasePlant") {
      const group = TerrainCatalog.groups[TerrainCatalog.items[tool.species].group];
      html += `<label class="line erase-scope">擦除范围<select id="eraseScope">
        <option value="species" ${tool.onlySpecies?"selected":""}>仅${species[tool.species]}</option>
        <option value="group" ${tool.onlyGroup?"selected":""}>同类 · ${group}</option>
        <option value="all" ${!tool.onlyGroup&&!tool.onlySpecies?"selected":""}>全部物件</option>
      </select></label>`;
    }
    if (tab === "plant") html += `<label class="check grass"><input type="checkbox" id="autoGrass" ${m.autoGrass?"checked":""}>Unity 自动生成近景草坪</label>`;
    if (mode === "river") html += range("depth","开挖深度",0.5,200,0.5,"m") + check("autoLevel","起点取高，沿笔迹下降") +
      (tool.autoLevel ? range("slope","水面坡降",0,50,0.5,"‰") : range("level","固定水位",m.seaLevel,12000,0.1,"m"));
    if (mode === "eraseWater") html += check("fill","回填河床至开挖前高度");
    const note = tab === "plant" && m.autoGrass ? " 自动草坪根据平缓草地生成，独立于手绘物件。" :
      ["raise","lower","paint","smooth","river"].includes(mode) ? ` 当前采样间距为 ${num(m.width/m.nx)} × ${num(m.height/m.nz)} m。` : "";
    return html + `</section><p class="tip">${icon("info")}<span>${single?"点击一次放置一件，拖动不会连续放置。石头可置于水下。":descriptions[mode]}${note}</span></p>`;
  }

  const input = (name,value,label,min,max) => `<label>${label}<input name="${name}" type="number" value="${value}" required min="${min}" max="${max}" step="${name==="seaLevel"?"any":"1"}"></label>`;
  const nameInput = value => `<label class="group">方案名称<input name="name" type="text" value="${escape(value)}" maxlength="60" required autocomplete="off"></label>`;
  function configForm(m, create) {
    return `<form id="settings">${nameInput(m.name)}
    ${create ? '<label>初始地形<select name="template"><option value="atlas">晴空大陆 · 按原图拟制</option><option value="flat" selected>平坦草原</option><option value="sea">空白海域</option></select></label>' : ""}
    <div class="pair">${input("width",m.width,"世界宽 · 东西 (m)",64,1000000)}${input("height",m.height,"世界高 · 南北 (m)",64,1000000)}</div>
    <div class="pair">${input("tileWidth",m.tileWidth,"分块宽 (m)",1,1000000)}${input("tileHeight",m.tileHeight,"分块高 (m)",1,1000000)}</div>
    <div class="pair">${input("nx",m.nx,"东西采样格数",16,1536)}${input("nz",m.nz,"南北采样格数",16,1536)}</div>
    <div class="pair">${input("seaLevel",m.seaLevel,"海平面海拔 (m)",-10000,10000)}
    <label>采样预设<select name="resolution"><option value="">自定义</option><option value="192">192 × 128</option><option value="384">384 × 256</option><option value="768">768 × 512</option><option value="1536">1536 × 1024</option></select></label></div>
    <div class="summary" id="summary"></div>
    <small>${create?"尺寸与高度均为编辑样例，尚待团队标定。":"修改世界尺寸将等比定位地貌和布景，海拔保持原值。改变格数会重采样，降低精度可能丢失窄河等细节。"} 边缘余量单独成块。</small>
    <button hidden type="submit"></button></form>`;
  }
  globalThis.TerrainControls = { tool, controls, configForm, nameInput, icon, decorate, escape, num, fill, range, specimenSize };
})();
