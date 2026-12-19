globalThis.TerrainEditor = function initEditor(root,go) {
  "use strict";
  const { create, resize, settings, defaults, validate, sample, surfaces, stroke, clamp } = TerrainModel;
  const { controls, tool, configForm, icon, decorate, num, nameInput, escape, fill, range } = TerrainControls;
  const $ = s => root.querySelector(s);
  const all = s => [...root.querySelectorAll(s)];
  const studio = $("#studio");
  const canvas = $("#map"), inspector = $("#inspector"), panel = $("#panel"), body = $("#body");
  let model = create({...defaults,nx:16,nz:16}), card = null, tab = "land", cursor = "draw", preview;
  let revision = 0, savedRevision = 0, counter = 0, undo = [], redo = [], timer;
  let active, space = false, gesture = false, exportJob, busy = false;
  let opened=false, activePage=false, resumeView, resumeGrove=false, nearPoint, hoverPoint;
  const pointers = new Map();
  const chosen = Object.fromEntries(Object.keys(TerrainCatalog.groups).map(group =>
    [group, TerrainCatalog.items.find(item=>item.group===group).id]));
  const options = { mode:"map", water:true, plants:true, reference:false, opacity:55,
    contours:false, interval:50, sites:false, grid:false, exaggeration:1,
    onGroveChange: active=>{resumeGrove=active; windNotice();}, onMotionChange:windNotice };
  const map = new TerrainMap(canvas,model,options);
  const profile = TerrainProfile.bind(map,root);
  const dirty = () => revision !== savedRevision;
  const tileInfo = m => [Math.ceil(m.width/m.tileWidth),Math.ceil(m.height/m.tileHeight)];
  const marks = (attr, key) => all("button[data-"+attr+"]").forEach(b=>b.setAttribute("aria-pressed",b.dataset[attr]===key));
  function tell(text, duration=3200) {
    clearTimeout(timer);
    $("#notice").textContent = text;
    $("#notice").hidden = false;
    timer = setTimeout(() => { $("#notice").hidden = true; },duration);
  }
  function documentInfo() {
    $("#name").textContent = model.name;
    $("#state").textContent = dirty() ? "未保存" : card ? "已保存到本机" : "示例草案";
    $("#state").classList.toggle("changed",dirty());
    $("#undo").disabled = !undo.length || !!preview;
    $("#redo").disabled = !redo.length || !!preview;
    const [cols,rows] = tileInfo(model);
    $("#tileCount").textContent = cols*rows+" 块";
    $("#dimensions").innerHTML = `${num(model.width)} × ${num(model.height)} m　·　${model.nx} × ${model.nz} 格<br>每块 ${num(model.tileWidth)} × ${num(model.tileHeight)} m　·　海面 ${num(model.seaLevel)} m`;
    if (tab==="plant" && $("#detail")) $("#detail").textContent = num(model.plants.length)+" 件";
    if (options.mode==="height") {
      const {lowScale,highScale} = map.relief;
      $("#legend span").innerHTML = [-600*lowScale,0,200*highScale,900*highScale].map(h=>`<b>${num(model.seaLevel+h)} m</b>`).join("");
    }
  }
  function overview() {
    let low=Infinity,high=-Infinity,depth=0;
    const totals=[0,0,0,0,0,0];
    for (let i=0; i<model.heights.length; i++) {
      const y=model.heights[i];
      low=Math.min(low,y); high=Math.max(high,y);
      depth=Math.max(depth,TerrainModel.wet(model,i));
      for(let k=0;k<6;k++) totals[k]+=model.weights[i*6+k];
    }
    const percent = totals.map(t=>t/model.heights.length*100);
    return `<section class="overview"><h3>全图采样</h3>
      <p class="line">海拔范围<b>${num(low)} ～ ${num(high)} m</b></p>
      <p class="line">最大水深<b>${num(depth)} m</b></p>
      <p class="line">手绘布景<b>${num(model.plants.length)} 件</b></p>
      <div class="coverage">${percent.map((v,k)=>`<span style="width:${v}%;background:var(--c${k})"></span>`).join("")}</div>
      <div class="shares">${surfaces.map((name,k)=>`<span><i style="background:var(--c${k})"></i>${name} <b>${percent[k].toFixed(1)}%</b></span>`).join("")}</div>
      <small>按格点统计地表平均权重，包含水下地形。</small></section>`;
  }
  function params() {
    if (preview) {
      inspector.innerHTML = `<h3>三维预览</h3>
        <div class="camera"><button id="grove" class="primary">${icon("leaf")}林间近景</button>
        <button id="full" class="outline">${icon("mountain")}全图</button></div>
        <button class="look" data-look>${icon("focus")}在地图上选点近看</button>
        <div class="climate">
          <div class="line"><label for="seasonValue">四季进度</label><b id="seasonLabel"></b></div>
          <input id="seasonValue" type="range" min="0" max="4" step="0.01" value="${model.season}">
          <div class="line"><label for="windValue">风力</label><b id="windLabel"></b></div>
          <input id="windValue" type="range" min="0" max="2" step="0.05" value="${model.wind}">
          <small id="windNotice" hidden></small>
        </div>
        ${range("exaggeration","高度倍率",0.25,4,0.05,"×",options)}
        <button id="return" class="outline">${icon("back")}返回绘制</button>
        <p class="tip">${icon("info")}<span>拖动旋转，右键平移，滚轮缩放。按 F 查看林间近景。四季轮播时按暂停可定格并保存当前季节。高度倍率仅影响预览。</span></p>${overview()}`;
    } else inspector.innerHTML = controls(tab,model);
    updateClimateUI();
    decorate(inspector);
    inspector.querySelectorAll("[type=range]").forEach(fill);
    marks("tab",preview ? "" : tab);
  }
  function setCursor(v) {
    if (v!=="profile" || preview) profile.clear();
    cursor = v;
    marks("cursor",v);
    $("[data-look]")?.setAttribute("aria-pressed",String(v==="look"));
    canvas.dataset.cursor = space ? "pan" : v;
    $("#brush").hidden = true;
    $("#hint").textContent = preview ? "拖动旋转 · 双指或右键平移 · 滚轮缩放" : v==="sample" ?
      "点击取样 · 记录海拔、地表和水位" : v==="look" ? "在地图上点选近看位置 · Esc 退出" : v==="profile" ? "拖线查看海拔剖面 · Esc 退出" :
      v==="pan" ? "拖动平移 · 滚轮缩放 · 0 复位" : "拖动绘制 · 空格平移 · 滚轮缩放 · Alt 取样";
  }
  // 播放只更新预览参数，定格时才作为一次编辑进入撤销栈。
  const seasonNames=["春","夏","秋","冬","春"];
  let cycle=null, windDraft;
  const frameSeason=()=>cycle?.value ?? model.season;
  function updateClimateUI(value=frameSeason(),wind=windDraft ?? model.wind) {
    const n=Math.floor(value)%4, t=value%1;
    marks("season",String(Math.round(value)%4));
    if (!$("#seasonValue")) return;
    const season=$("#seasonValue"), breeze=$("#windValue");
    season.value=value;
    breeze.value=wind;
    fill(season); fill(breeze);
    $("#seasonLabel").textContent=t===0 ? seasonNames[n]+"季" :
      seasonNames[n]+" → "+seasonNames[n+1]+"  "+Math.round(100*t)+"%";
    $("#windLabel").textContent=wind>0 ? num(wind)+" ×" : "无风";
    windNotice();
  }
  function windNotice() {
    const note=$("#windNotice");
    if (!note || !preview) return;
    const text=preview.windNotice;
    if (note.textContent!==text) note.textContent=text;
    if (note.hidden!==!text) note.hidden=!text;
  }
  function setClimate(season,wind) {
    windDraft=undefined;
    const target=model;
    if (target.season!==season || target.wind!==wind) {
      let oldSeason=target.season, oldWind=target.wind;
      target.season=season; target.wind=wind;
      remember({bytes:32,swap() {
        [target.season,oldSeason]=[oldSeason,target.season];
        [target.wind,oldWind]=[oldWind,target.wind];
        return target;
      }});
    }
    if (preview) preview.setClimate(frameSeason(),wind);
    else { map.draw(); if (tab==="plant") params(); }
    updateClimateUI();
  }
  function markCycle() {
    const b=$("#cycle");
    b.setAttribute("aria-pressed",String(!!cycle));
    b.title=cycle?"暂停并定格当前季节":"播放四季变化";
    b.setAttribute("aria-label",b.title);
    b.innerHTML=icon(cycle?"pause":"play");
    decorate(b);
  }
  function stopCycle(freeze) {
    if(!cycle) return;
    const value=cycle.value;
    cancelAnimationFrame(cycle.frame);
    cycle=null; markCycle();
    if (freeze) setClimate(value,model.wind);
  }
  function play() {
    if (cycle) return stopCycle(true);
    if(!preview) setView("3d");
    if(!preview) return;
    const start=performance.now(), initial=model.season;
    cycle={value:initial};
    markCycle();
    function tick(timestamp) {
      if (!cycle) return;
      const value=Math.floor(((initial+Math.max(0,timestamp-start)/3000)%4)*100)/100;
      if (cycle.value!==value) {
        cycle.value=value;
        preview.setClimate(value,windDraft ?? model.wind);
        updateClimateUI();
      }
      cycle.frame=requestAnimationFrame(tick);
    }
    cycle.frame=requestAnimationFrame(tick);
  }
  function focusGrove(point) {
    if (!preview) return;
    if (!options.plants) setLayer("plants",true);
    nearPoint=point;
    const center=point || TerrainAtlas.grove(model);
    preview.focusGrove(center?.x,center?.z,point?6:15);
    resumeGrove=true;
  }
  function inspectAt(point) {
    if(!inside(point)) return;
    setView("3d");
    if(preview) focusGrove(point);
    setCursor("draw");
  }
  $("#cycle").onclick=play;
  all("[data-season]").forEach(b=>b.onclick=()=>{
    finish(); stopCycle(false);
    if (options.mode==="height" && !preview) setView("map");
    setClimate(Number(b.dataset.season),model.wind);
  });
  function setView(view) {
    finish();
    stopCycle(false);
    preview?.destroy();
    preview = null;
    $("#preview").hidden = view!=="3d";
    canvas.hidden = view==="3d";
    studio.dataset.view = view;
    marks("view",view);
    $("#legend").hidden = view!=="height";
    if (view==="3d") {
      $("#fit").textContent = "复位";
      try { preview = TerrainPreview.create($("#preview"),model,options); }
      catch (e) { tell("无法创建三维视图。"+e.message); return setView("map"); }
    } else {
      options.mode = view;
      map.relief.update(model,options);
      map.resize();
    }
    documentInfo(); params(); setCursor(cursor);
  }
  function showModel(next,reset) {
    const resized = next.width!==model.width || next.height!==model.height || next.nx!==model.nx || next.nz!==model.nz;
    if (resized || reset) profile.clear();
    model = next;
    if (reset || resized) map.load(model);
    else { map.m = model; map.relief.update(model,options); map.draw(); }
    documentInfo();
    params();
    profile.draw();
    $("#position").textContent = "";
    $("#altitude").textContent = "";
    $("#material").textContent = "";
  }
  function replace(next, previous=null, example="") {
    opened=true;
    $("#gallery").hidden=true;
    studio.hidden=false;
    resumeView=null;
    resumeGrove=false;
    nearPoint=hoverPoint=null;
    undo = []; redo = []; card = previous;
    revision = ++counter;
    savedRevision = card || example ? revision : -1;
    tool.radius = Math.max(1,Math.round(Math.min(next.width,next.height)/32));
    tool.level = next.seaLevel+8;
    tool.target = next.seaLevel+32;
    tab="land"; tool.mode="raise";
    options.mode="map";
    if(!options.plants) setLayer("plants",true);
    if(!options.water) setLayer("water",true);
    $("#preview").hidden=true;
    canvas.hidden=false;
    studio.dataset.view="map";
    marks("view","map");
    $("#legend").hidden=true;
    showModel(next,true);
    setCursor("draw");
    panel.close();
    inspector.scrollTop=0;
    $("#tools").scrollTop=0;
    if (example==="forest") {
      setView("3d");
      focusGrove();
    }
  }
  function remember(item) {
    redo = [];
    const before = revision;
    revision = ++counter;
    undo.push({ swap:item.swap, bytes:item.bytes, before, after:revision });
    let size = undo.reduce((sum,p)=>sum+p.bytes,0);
    while (undo.length > 1 && (size > 96*1024*1024 || undo.length > 64)) size -= undo.shift().bytes;
    documentInfo();
  }
  function change(next) {
    let old = model;
    const size = old.heights===next.heights ? 0 : old.heights.length*36;
    remember({bytes:size + (old.plants===next.plants?0:old.plants.length*112), swap() {
      const previous = old;
      old = model;
      return previous;
    }});
    showModel(next,false);
  }
  function history(back) {
    if (preview || active) return;
    const item = (back?undo:redo).pop();
    if (!item) return;
    (back?redo:undo).push(item);
    revision = back ? item.before : item.after;
    showModel(item.swap(),false);
  }

  function setLayer(key,val) {
    options[key] = val;
    const el = $("[data-layer="+key+"]");
    if (el.type==="checkbox") el.checked = val;
    if (preview) preview.update(options);
    else {
      if (["water","contours","interval"].includes(key)) map.relief.update(model,options);
      map.draw();
    }
  }
  function layerMenu(show) {
    $("#layerMenu").hidden = !show;
    $("#layers").setAttribute("aria-expanded",show);
  }
  $("#layers").onclick = () => layerMenu($("#layerMenu").hidden);
  root.addEventListener("pointerdown",e=>{ if(!e.target.closest("#layerMenu,#layers")) layerMenu(false); });
  $("#layerMenu").oninput = e => {
    const el = e.target;
    if(el.type==="range") fill(el);
    setLayer(el.dataset.layer,el.type==="checkbox" ? el.checked : Number(el.value));
  };
  function selectTab(key) {
    if (preview) setView("map");
    if (tab!==key) tool.mode = ({land:"raise",surface:"paint",plant:"plant",water:"river"})[key];
    if (key==="plant" && !options.plants) setLayer("plants",true);
    if (key==="water" || key==="surface") {
      if (options.mode==="height") setView("map");
      if (key==="water" && !options.water) setLayer("water",true);
    }
    tab = key;
    setCursor("draw"); params();
    inspector.scrollTop = 0;
    $("#tools").scrollTop = 0;
  }
  all("[data-tab]").forEach(b=>b.onclick=()=>selectTab(b.dataset.tab));
  all("[data-cursor]").forEach(b=>b.onclick=()=>setCursor(b.dataset.cursor));
  all("[data-view]").forEach(b=>b.onclick=()=>setView(b.dataset.view));
  inspector.onclick = e => {
    const el = e.target.closest("button");
    if (!el) return;
    if (el.id==="return") return setView(options.mode);
    if (el.hasAttribute("data-look")) {
      if (preview) setView("map");
      setCursor(cursor==="look"?"draw":"look");
      if (cursor==="look") tell("点击地图上的一点，查看该处三维近景。");
      return;
    }
    if (el.id==="grove") return focusGrove();
    if (el.id==="full") { resumeGrove=false; return preview.reset(); }
    if (el.dataset.group) {
      tool.species=chosen[el.dataset.group];
    } else if (el.dataset.mode) {
      const mode = el.dataset.mode;
      if (mode==="single" || mode==="plant") {
        tool.single=mode==="single";
        tool.mode="plant";
      } else tool.mode = mode;
    } else if (el.dataset.option!==undefined) {
      const k = Number(el.dataset.option);
      if (tab==="surface") { tool.surface = k; tool.mode = "paint"; }
      else { tool.species=k; chosen[TerrainCatalog.items[k].group]=k; }
    }
    setCursor("draw"); params();
  };
  function setParam(key,v) {
    const obj = preview ? options : tool;
    const range = $("#r-"+key);
    if (!range) return;
    range.value = clamp(v,+range.min,+range.max);
    obj[key] = +range.value;
    $("[data-number="+key+"]").value = range.value;
    fill(range);
    if ($("#modelSize")) $("#modelSize").textContent=TerrainControls.specimenSize();
    if (preview) {preview.update(options); preview.setClimate(frameSeason(),model.wind);}
  }
  inspector.oninput = e => {
    const el = e.target;
    if (el.id==="eraseScope") {
      tool.onlyGroup=el.value==="group";
      tool.onlySpecies=el.value==="species";
      return;
    }
    if (el.id==="seasonValue") {
      stopCycle(false);
      preview.setClimate(+el.value,model.wind);
      updateClimateUI(+el.value);
      return;
    }
    if (el.id==="windValue") {
      windDraft=+el.value;
      preview.setClimate(frameSeason(),+el.value);
      updateClimateUI(frameSeason(),+el.value);
      return;
    }
    if (el.id==="autoGrass") return change({...model,autoGrass:el.checked});
    if (el.dataset.range) setParam(el.dataset.range, Number(el.value));
    if (el.dataset.check) { tool[el.dataset.check] = el.checked; params(); }
  };
  inspector.onchange = e => {
    if (e.target.id==="seasonValue") return setClimate(+e.target.value,model.wind);
    if (e.target.id==="windValue") return setClimate(model.season,+e.target.value);
    const key = e.target.dataset.number;
    if (key) setParam(key,e.target.value===""?(preview?options:tool)[key]:Number(e.target.value));
  };
  inspector.onkeydown = e => { if (e.key==="Enter" && e.target.type==="number") e.target.blur(); };

  function onDraw() {
    if (preview) return;
    profile.overlay();
    $("#fit").textContent = Math.round(map.zoom*100)+"%";
    const raw = Math.min(100,map.w/5)/map.scale, power = 10**Math.floor(Math.log10(raw));
    const meters = (raw>=5*power?5:raw>=2*power?2:1)*power;
    $(".ruler").style.width = meters*map.scale+"px";
    $(".ruler").innerHTML = `<span>${num(meters>=1000 ? meters/1000 : meters)} ${meters>=1000 ? "km" : "m"}</span>`;
  }
  map.onDraw = onDraw;
  const inside = p => p.x>=0 && p.z>=0 && p.x<=model.width && p.z<=model.height;
  const point = e => {
    const r = canvas.getBoundingClientRect();
    return {x:e.clientX-r.left,y:e.clientY-r.top};
  };
  function indicate(pt) {
    const b = $("#brush"), p = map.world(pt.x,pt.y);
    const ok = inside(p);
    hoverPoint=ok?p:null;
    b.hidden = !ok || space || gesture || cursor!=="draw" || !!active?.pan;
    if (!b.hidden) {
      b.style.left = pt.x+"px"; b.style.top = pt.y+"px";
      b.style.width = b.style.height = (tool.mode==="plant" && tool.single ? 15 : 2*tool.radius*map.scale)+"px";
      b.style.setProperty("--edge",["land","surface"].includes(tab) ? tool.softness/2+"%" : "50%");
    }
    if (!ok) return;
    const s = sample(model,p.x,p.z);
    const [cols,rows] = tileInfo(model);
    const col = Math.min(cols-1,Math.floor(p.x/model.tileWidth)), row = Math.min(rows-1,Math.floor(p.z/model.tileHeight));
    $("#position").textContent = "X "+Math.round(p.x)+"  Z "+Math.round(p.z)+"  ·  "+col+","+row;
    $("#altitude").textContent = "海拔 "+s.y.toFixed(1)+" m";
    $("#material").textContent = (s.depth>0.01 ? "水深 "+s.depth.toFixed(1)+" m · " : "")+surfaces[s.surface];
  }
  function applyStroke(p) {
    const prior = active.last;
    if (prior) active.action.move(p);
    active.last = p;
    const r = tool.radius+TerrainModel.grid(model);
    const origin = prior || p;
    if (tab!=="plant") map.relief.update(model,options,{
      x0:Math.min(origin.x,p.x)-r, x1:Math.max(origin.x,p.x)+r,
      z0:Math.min(origin.z,p.z)-r, z1:Math.max(origin.z,p.z)+r
    });
    map.draw();
  }
  function finish(cancel=false) {
    if (cancel && active?.profile) profile.clear();
    const action = active?.action;
    active = null;
    canvas.classList.remove("panning");
    if (!action) return;
    if (cancel) {
      action.swap();
      map.relief.update(model,options); map.draw();
    } else {
      if (action.changed) {
        if (options.mode==="height" && tab!=="plant") {
          map.relief.update(model,options); map.draw();
        }
        remember(action);
      }
      if (action.limit) tell("已达到 10 万个花草树石实例上限。");
      else if (!action.changed && tool.mode==="plant") tell("笔刷范围内没有可种植的陆地。");
    }
  }
  function pickup(p) {
    const s = sample(model,p.x,p.z);
    tool.target = +s.y.toFixed(1);
    tool.level = +Math.max(model.seaLevel,s.y+s.depth).toFixed(1);
    tool.surface = s.surface;
    if (tab==="land") tool.mode="flatten";
    if (tab==="water") { tool.mode="river"; tool.autoLevel=false; }
    params(); setCursor("draw");
    tell("已取样　海拔 "+num(tool.target)+" m · "+surfaces[s.surface]);
  }
  canvas.oncontextmenu = e=>e.preventDefault();
  // 触摸滑动由指针事件处理。避免浏览器把快速笔画当作惯性滚动，吞掉下一次工具点击。
  for (const surface of [canvas,$("#preview")]) {
    surface.addEventListener("touchmove",e=>{ if(e.cancelable) e.preventDefault(); },{passive:false});
  }
  canvas.onpointerdown = e => {
    if (panel.open || e.button>2) return;
    const pt = point(e), p = map.world(pt.x,pt.y);
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,pt);
    if (pointers.size>1 || gesture) {
      finish(true); gesture = true; $("#brush").hidden = true; return;
    }
    if (e.button!==0 || cursor==="pan" || space) {
      active = {pan:true};
      canvas.classList.add("panning");
    } else if (inside(p)) {
      if (cursor==="look") return inspectAt(p);
      if (cursor==="sample" || e.altKey) return pickup(p);
      if (cursor==="profile") { active={profile:true}; profile.begin(p); return; }
      const brush = {...tool};
      if (e.shiftKey && ["lower","raise"].includes(tool.mode)) brush.mode = tool.mode==="raise" ? "lower" : "raise";
      active = {action:stroke(model,brush,p)};
      applyStroke(p);
    }
    indicate(pt);
  };
  canvas.onpointermove = e => {
    const pt = point(e), old = pointers.get(e.pointerId);
    if (old) {
      pointers.set(e.pointerId,pt);
      const dx = pt.x-old.x, dy = pt.y-old.y;
      if (gesture && pointers.size===2) {
        const other = [...pointers.values()].find(t=>t!==pt);
        const a = Math.hypot(old.x-other.x,old.y-other.y), b = Math.hypot(pt.x-other.x,pt.y-other.y);
        map.pan(dx/2,dy/2);
        if (a>2 && b>2) map.magnify(b/a,(other.x+pt.x)/2,(other.y+pt.y)/2);
      } else if (active?.pan) map.pan(dx,dy);
      else if (active?.profile) profile.move(map.world(pt.x,pt.y));
      else if (active?.action) {
        const p = map.world(pt.x,pt.y);
        if (inside(p)) applyStroke(p);
        else finish();
      }
    }
    indicate(pt);
  };
  for (const type of ["pointerup","pointercancel","lostpointercapture"]) canvas.addEventListener(type,e=>{
    if (!pointers.delete(e.pointerId)) return;
    if (pointers.size===0) { gesture=false; finish(type==="pointercancel"); }
    if (e.pointerType==="touch") $("#brush").hidden = true;
  });
  canvas.onpointerleave = () => { hoverPoint=null; $("#brush").hidden = true; };
  canvas.addEventListener("wheel",e=>{
    e.preventDefault();
    if (active) return;
    const pt = point(e);
    map.magnify(Math.exp(-clamp(e.deltaY*(e.deltaMode?16:1),-300,300)*0.0018),pt.x,pt.y);
    indicate(pt);
  },{passive:false});
  function zoom(factor) {
    if (preview) preview.zoom(factor);
    else map.magnify(factor);
  }
  $("#zoomIn").onclick=()=>zoom(1.3);
  $("#zoomOut").onclick=()=>zoom(1/1.3);
  $("#fit").onclick=()=>{ resumeGrove=false; if(preview) preview.reset(); else map.reset(); };
  $("#clearSection").onclick=()=>setCursor("draw");
  $("#undo").onclick=()=>history(true);
  $("#redo").onclick=()=>history(false);

  function modal(title,html,actions=[]) {
    finish(); layerMenu(false); space=false;
    $("#dialogTitle").textContent = title;
    body.innerHTML = html;
    $("#error").hidden = true;
    $("#actions").replaceChildren();
    for (const [label,fn,css=""] of actions) {
      const b = document.createElement("button");
      b.textContent = label; b.className = css; b.onclick = fn;
      $("#actions").append(b);
    }
    decorate(body);
    if (!panel.open) panel.showModal();
    panel.scrollTop = 0;
  }
  function warn(e) {
    const message = e.name==="QuotaExceededError" ? "可用存储空间不足，请下载方案备份后再清理旧方案。" :
      ["SecurityError","InvalidStateError","NotAllowedError"].includes(e.name) ? "浏览器不允许本地存储，请从导出菜单下载方案备份。" : e.message;
    if (!panel.open && studio.hidden) return gallery.error(Error(message));
    if (!panel.open) return tell(message,6000);
    $("#error").textContent = message;
    $("#error").hidden = false;
    $("#error").scrollIntoView({block:"nearest"});
  }
  const canReplace = () => !dirty() || confirm("当前方案的更改还未保存。确定放弃更改吗？");
  const close = () => panel.close();
  $("#close").onclick=() => { if(exportJob) exportJob.abort(); else if(!busy) close(); };
  panel.oncancel=e=>{ if (busy || exportJob) {e.preventDefault(); exportJob?.abort();} };
  function form(title,markup,submit,label) {
    modal(title,markup,[["取消",close], [label,()=>body.querySelector("form").requestSubmit(),"primary"]]);
    body.querySelector("form").onsubmit = e=>{
      e.preventDefault();
      try { submit(new FormData(e.target)); } catch(err) { warn(err); }
    };
  }
  function configure(fresh) {
    if (preview) setView("map");
    const base = fresh ? {...defaults,name:"未命名世界"} : settings(model);
    form(fresh?"新建方案":"世界与分块",configForm(base,fresh),data=>{
      const next = values(data);
      if (fresh) {
        if (canReplace()) replace(create(next,data.get("template")));
      } else {
        if (Object.keys(next).some(k=>next[k]!==model[k])) change(resize(model,next));
        close();
      }
    },fresh?"创建方案":"应用设置");
    const f = $("#settings");
    function values(data) {
      const s = fresh ? {} : settings(model);
      for (const key of Object.keys(defaults)) s[key] = key==="name"?data.get(key).trim():Number(data.get(key));
      return validate(s);
    }
    f.oninput = e=>{
      if (e?.target.name==="resolution" && f.elements.resolution.value) {
        f.elements.nx.value = +f.elements.resolution.value;
        f.elements.nz.value = +f.elements.resolution.value*2/3;
      } else if (["nx","nz"].includes(e?.target.name)) f.elements.resolution.value="";
      const out = $("#summary");
      try {
        const s = values(new FormData(f));
        const [x,z] = tileInfo(s);
        let warning = "";
        if (TerrainMesh.maxTileCells(s)>65536) warning = "单块超过 65,536 格，导出前请减小块宽高。";
        else if (s.nx<192 || s.nz<128) warning = "较低精度可能丢失岛屿与窄河。";
        out.textContent = `${x} 列 × ${z} 行，共 ${x*z} 块。采样间距 ${num(s.width/s.nx)} × ${num(s.height/s.nz)} m。${warning}`;
      } catch(err) { out.textContent = err.message; }
    };
    f.oninput();
  }
  $("#config").onclick=$("#rename").onclick=()=>configure(false);

  async function saveAs(name,copy) {
    if (busy) return;
    busy=true;
    try {
      const next = {...model,name:name.trim()};
      validate(next);
      const stored = await TerrainPlans.write(copy?null:card,next,TerrainMap.thumbnail(next));
      if (name.trim()!==model.name) {
        if (preview) setView("map");
        change(next);
      }
      card = stored;
      savedRevision = revision;
      documentInfo(); close();
      tell("已保存，可从方案库再次打开。");
    } catch(e) { warn(e); }
    finally { busy=false; }
  }
  function save(copy=false) {
    if(busy || active) return;
    stopCycle(true);
    const current = !!card && !copy;
    form(copy?"另存副本":"保存方案",`<form>${nameInput(copy?model.name.slice(0,55)+" · 副本":model.name)}
      <small>${current?"将更新本机方案「"+escape(card.name)+"」。":"方案保存在当前浏览器的本地数据库中。"} 清除网站数据会移除本地方案，建议定期下载备份。</small></form>`,
      data=>saveAs(data.get("name"),copy),current?"更新方案":"保存方案");
    if (current) {
      const b = document.createElement("button");
      b.textContent="另存副本";
      b.onclick=()=>saveAs(body.querySelector("input").value,true);
      $("#actions").prepend(b);
    }
    body.querySelector("input").select();
  }
  $("#save").onclick=()=>save();
  const gallery=TerrainGallery.setup(root,{
    go, canReplace, resume, open:replace, create:()=>configure(true),
    review:()=>TerrainGallery.review(root,modal,close),
    deleted(c) {
      if(card?.id!==c.id) return;
      card=null; savedRevision=-1;
      documentInfo();
      library();
    }
  });
  function suspend() {
    if (studio.hidden) return;
    finish(); release(); pointers.clear(); gesture=false; layerMenu(false);
    stopCycle(false);
    resumeView=preview?"3d":options.mode;
    preview?.destroy(); preview=null;
    studio.hidden=true;
  }
  function resume() {
    $("#gallery").hidden=true;
    studio.hidden=false;
    setView(resumeView || "map");
    if (resumeGrove && preview) focusGrove(nearPoint);
    else if (!preview) map.resize();
  }
  function library() {
    suspend();
    return gallery.show(opened?{model,card,dirty:dirty()}:null);
  }
  $("#plans").onclick=library;
  $("#input").onchange=async e=>{
    const file=e.target.files[0];
    e.target.value="";
    if (!file || busy) return;
    busy=true;
    try {
      if(file.size>128*1024*1024) throw Error("方案文件超过 128 MB。");
      const loaded=TerrainPlans.parse(await file.text());
      if(canReplace()) { replace(loaded); tell("已导入副本，保存后可在本机方案库中查找。"); }
    } catch(err) { warn(err instanceof SyntaxError ? Error("文件不是有效的方案 JSON。") : err); }
    finally { busy=false; }
  };

  function offerExport() {
    stopCycle(true);
    const [cols,rows]=tileInfo(model);
    const large = TerrainMesh.maxTileCells(model)>65536;
    modal("导出地图",`<h3>Blender 与 Unity 建模包</h3>
      <p>按世界设置拆成 ${cols*rows} 块，每块含四级地形、六层地表权重、水面和花草树石实例。ZIP 内附导入器、着色器、说明与可重新编辑的方案。</p>
      <div class="summary">${num(model.width)} × ${num(model.height)} m　·　${cols} 列 × ${rows} 行<br>每块 ${num(model.tileWidth)} × ${num(model.tileHeight)} m　·　${num(model.plants.length)} 件布景</div>
      <small>西南角为原点，X 向东，Z 向北。水下只保留石头。Unity 近景草坪${model.autoGrass?"已开启":"已关闭"}，可在布景页调整。季节和风力随清单导出。</small>
      <hr><h3>网页方案备份</h3><p>仅保存可继续编辑的数据。通过「方案库 → 恢复备份」恢复 .terrain.json 文件。</p>`,
      [["方案备份",()=>{try{TerrainExport.backup(model);close();}catch(e){warn(e);}},"outline"],
        large?["调整分块",()=>configure(false),"primary"]:["导出 ZIP",download,"primary"]]);
    if (large) warn(Error("单个块超过 65,536 个采样格。请减小块宽高或降低采样格数。"));
  }
  async function download() {
    const controller = exportJob = new AbortController();
    modal("正在导出",'<progress id="progress" value="0" max="1"></progress><p id="status">准备世界数据…</p>',
      [["取消导出",()=>controller.abort()]]);
    try {
      const report = await TerrainExport.archive(model,controller.signal,(v,label)=>{
        $("#progress").value=v; $("#status").textContent=label;
      });
      modal("建模包已生成",`<p>${report.tiles} 块地形 · ${num(report.plants)} 件布景 · ${num(report.bytes/1048576)} MB</p>
        <p>各级地形三角面数　${report.faces.map(num).join(" / ")}</p>
        <hr><p>下载后先解压。用 Blender 运行 blender/empyrean_terrain.py，选取 world.json。使用验收工程时，新建空场景，在「Tools → 晴空纪」里导入世界地形，再选「预览自定义地图」。其他工程需先复制 Unity 文件夹至 Assets 下。</p>`,
        [["完成",close,"primary"]]);
    } catch(e) {
      if (controller.signal.aborted) { close(); tell("已取消导出。"); }
      else { offerExport(); warn(e); }
    } finally { exportJob=null; }
  }
  $("#export").onclick=offerExport;
  $("#help").onclick=()=>modal("地形编辑指南",`
    <h3>从世界地图开始</h3>
    <p>晴空大陆草案参照原图拟制。开启「图层 → 原始地形图」对照构图，或显示行旅图据点。尺寸、高程与植被分布仍待标定，浮岚岛的悬空底部需独立建模。</p>
    <h3>绘制与取样</h3>
    <p>滚轮缩放，按住空格或右键平移。双指可平移和缩放。Alt 点击取样后可整平地面、吸取地表或设定水位。按 [ 和 ] 改变半径，Ctrl Z 撤销，Ctrl Shift Z 重做。</p>
    <p>按 P 后在地图拖线测量剖面。横轴从落笔点延伸到终点，金线表示地面，蓝色表示水体。沿图表移动可回看沿途海拔。按 Esc 结束测量。</p>
    <p>河流从上游向下游绘制，坡降为每千米降低的米数。取消起点取高可画等水位湖泊。隐藏水面检查河床与海底，海拔图显示相对海平面设色的地形。</p>
    <h3>花草树石与四季</h3>
    <p>「布景」中选择花、草、树或石，再选择品种。「单个」可指定大小和朝向，点按一次放置一件。「散布」按半径、数量和随机缩放成片绘制。擦除可限定品种或分类。</p>
    <p>点下画布上的春、夏、秋、冬可查看不同季相。平面图上指向目标后按 F，可近看该处。进入 3D 预览后再按 F 可靠近样林，调整风力或点击播放连续看完四季。定格后，季节与风力可随方案一同保存。</p>
    <h3>方案与分块</h3>
    <p>「世界与分块」可改地图尺度和采样密度。实际分辨率取决于采样间距。独立小岛和细河宜提高格数。布景按品种复用模型。花草树木避开水下，石头可铺在河床与海底。</p>
    <p>Ctrl S 保存到本机。用「导出」下载可迁移备份或包含 Blender 与 Unity 工具的建模包。</p>`,
    [["新建方案",()=>configure(true),"outline"],["知道了",close,"primary"]]);

  document.addEventListener("keydown",e=>{
    if(!activePage || studio.hidden || panel.open || e.isComposing || document.querySelector("dialog[open]") || document.body.classList.contains("drawer-open")) return;
    const target=e.composedPath()[0];
    const key = e.key.toLowerCase(), cmd=e.metaKey || e.ctrlKey;
    if(e.key==="Escape") { layerMenu(false); finish(true); setCursor("draw"); return; }
    if(cmd && key==="s") { e.preventDefault(); save(e.shiftKey); return; }
    if(target.matches("input,select,textarea") || active) return;
    if(cmd) {
      if(key==="z" || key==="y") {e.preventDefault();history(key==="z" && !e.shiftKey);}
      return;
    }
    if (e.defaultPrevented) return;
    if (key==="f" && preview) return focusGrove();
    if (key==="f" && hoverPoint) return inspectAt(hoverPoint);
    if (key==="0") $("#fit").click();
    if (key==="+" || key==="=") zoom(1.3);
    if (key==="-") zoom(1/1.3);
    if (preview) return;
    if (key===" " && !target.closest("button,a")) {
      e.preventDefault(); space=true; setCursor(cursor);
    }
    if (["h","b","i","p"].includes(key)) setCursor(({h:"pan",b:"draw",i:"sample",p:"profile"})[key]);
    if(key==="[" || key==="]") setParam("radius",Math.round(tool.radius*(key==="["?0.8:1.25)));
  });
  function release() { if (space) {space=false; setCursor(cursor);} }
  window.addEventListener("keyup",e=>{ if(e.key===" ") release(); });
  window.addEventListener("blur",()=>{release();finish();pointers.clear();gesture=false;});
  window.addEventListener("beforeunload",e=>{ if (dirty() || exportJob) {e.preventDefault();e.returnValue=true;} });
  new ResizeObserver(()=>{ map.resize(); profile.draw(); }).observe(canvas);
  decorate(root);
  fill($("[data-layer=opacity]"));
  return {
    enter() { activePage=true; library(); },
    leave() {
      activePage=false; suspend();
      if(exportJob) exportJob.abort();
      if(panel.open) panel.close();
    }
  };
};
