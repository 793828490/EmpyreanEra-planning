// 方案列表仅读取 IndexedDB 的缩略图和索引。点击地图时才读取完整格点。
(() => {
  "use strict";
  const { escape, icon, decorate, num } = TerrainControls;
  const seasonName = n => ["春","夏","秋","冬"][Math.round(n ?? 1)%4];
  const templates = [
    { key:"atlas", title:"晴空大陆", description:"参照世界地图拟制 · 海拔与分区待标定", create:()=>TerrainModel.create(TerrainModel.defaults,"atlas") },
    { key:"forest", title:"四季林地", description:"林间近景 · 试看树冠风动与溪床", create:()=>TerrainScenes.forest() }
  ];
  const size = m => `${num(m.width)} × ${num(m.height)} m　·　${Math.ceil(m.width/m.tileWidth)*Math.ceil(m.height/m.tileHeight)} 块`;
  function cover(m, label, attributes, caption, tag) {
    const picture = m.image ?
      `<img alt="${escape(label)} 地图缩略图" src="${escape(m.image)}">` :
      [0,1,2,3].map(n=>`<img alt="${n===0?"四季林地实景":""}" src="./assets/terrain/forest-${n}.jpg" class="forest-frame">`).join("");
    return `<button class="open-plan" ${attributes} title="打开「${escape(label)}」">
      <span class="art">${picture}
        <span class="card-tag">${tag}</span><span class="enter-arrow">${icon("next")}</span></span>
      <strong>${escape(label)}</strong><span class="map-size">${size(m)}</span>
      ${caption?`<span class="caption">${caption}</span>`:""}
    </button>`;
  }
  function plan(c,index,current) {
    const recent = new Date(c.time).toLocaleString("zh-CN",{year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false});
    const tag = (current?"编辑中　·　":"")+seasonName(c.season)+"季";
    return `<article class="plan-card">
      ${cover(c,c.name,'data-open="'+index+'"',"",tag)}
      <div class="card-foot"><small>${recent}</small>
        <button class="icon" data-copy="${index}" title="创建副本" aria-label="创建副本">${icon("copy")}</button>
        <button class="icon" data-backup="${index}" title="下载备份" aria-label="下载备份">${icon("export")}</button>
        <button class="icon danger" data-delete="${index}" title="删除方案" aria-label="删除方案">${icon("trash")}</button>
      </div></article>`;
  }
  function setup(root, actions) {
    const gallery = root.querySelector("#gallery");
    const $ = s => gallery.querySelector(s);
    gallery.innerHTML = `<div class="shelf">
      <div class="shelf-head">
        <div><div class="path"><button data-route="geography">世界地图</button>${icon("next")}地形编辑器</div>
          <h1>地图方案库</h1></div>
        <div class="shelf-actions">
          <button id="resume" class="outline" hidden>${icon("back")}<span>继续编辑</span></button>
          <button id="review" class="outline" aria-haspopup="dialog">${icon("play")}Unity 验收</button>
          <button class="primary" data-create>${icon("plus")}新建方案</button>
        </div>
      </div>
      <p id="gallery-error" role="alert" hidden></p>
      <section class="saved">
        <div class="section-line"><h2>我的方案 <span id="plan-count"></span></h2>
          <div id="filters" hidden><input type="search" id="query" placeholder="搜索方案名称" aria-label="搜索方案名称">
            <select id="sort" aria-label="方案排序"><option value="recent">最近编辑</option><option value="name">按名称</option><option value="area">地图面积</option></select></div>
        </div>
        <div id="saved-list" class="gallery-grid" aria-live="polite"></div>
      </section>
      <section class="samples">
        <div class="section-line"><h2>从样图开始</h2></div>
        <div class="gallery-grid" id="templates"></div>
      </section>
      <div class="storage"><p>${icon("info")}<span>方案保存在当前浏览器中。更换设备或清理网站数据前，请先备份。</span></p>
        <button id="import">${icon("import")}恢复备份</button><button data-route="terrain-editor">导出与建模指南${icon("next")}</button></div>
    </div>`;
    const errors = $("#gallery-error");
    const saved = $("#saved-list");
    let cards=[], current, request=0, locked=false;
    function error(e) {
      errors.hidden=false;
      errors.textContent=e.message;
    }
    function draw() {
      const query = $("#query").value.trim().toLocaleLowerCase();
      const found = cards.map((c,i)=>({c,i})).filter(({c})=>c.name.toLocaleLowerCase().includes(query));
      if($("#sort").value==="name") found.sort((a,b)=>a.c.name.localeCompare(b.c.name,"zh-CN",{numeric:true}));
      if($("#sort").value==="area") found.sort((a,b)=>b.c.width*b.c.height-a.c.width*a.c.height);
      $("#plan-count").textContent=cards.length;
      $("#filters").hidden=cards.length===0;
      gallery.classList.toggle("first-use",!cards.length);
      saved.innerHTML = found.map(({c,i})=>plan(c,i,c.id===current?.id && c.rev===current.rev)).join("") ||
        `<p class="no-plans">${cards.length?"找不到匹配的方案。":"保存后，地图缩略图会出现在这里。点击缩略图即可继续编辑。"}</p>`;
      decorate(saved);
    }
    async function show(active) {
      const id = ++request;
      gallery.hidden=false;
      current=active?.card;
      errors.hidden=true;
      $("#resume").hidden=!active;
      if (active) {
        const name=active.model.name;
        $("#resume span").textContent=(active.dirty?"继续编辑 · ":"返回 · ")+name;
        $("#resume").title="返回画布「"+name+"」"+(active.dirty?"，包含未保存修改":"");
      }
      if (!$("#templates").childElementCount) {
        $("#templates").innerHTML = templates.map(t=>{
          const m=t.create();
          if (t.key==="atlas") m.image=TerrainMap.thumbnail(m);
          return `<article class="plan-card">${cover(m,t.title,'data-template="'+t.key+'"',t.description,t.key==="forest"?"3D 近景":"世界样图")}</article>`;
        }).join("")+`<button class="new-plan" data-create><span>${icon("plus")}</span><strong>自定义世界</strong><small>设定地图尺寸、分块与初始地形</small></button>`;
        decorate(gallery);
      }
      $("#query").value="";
      try {
        const rows = await TerrainPlans.list();
        if (id!==request) return;
        cards=rows;
      } catch(e) {
        if(id!==request) return;
        cards=[];
        error(Error("无法读取此浏览器中的方案。请检查本地存储权限，仍可使用样图和导出备份。"));
      }
      draw();
      gallery.scrollTop=0;
    }
    $("#query").oninput=draw;
    $("#sort").onchange=draw;
    gallery.onclick=async e=>{
      const b=e.target.closest("button");
      if (!b || locked) return;
      errors.hidden=true;
      if (b.dataset.route) return actions.go(b.dataset.route);
      if (b.id==="resume") return actions.resume();
      if (b.id==="review") return actions.review();
      if (b.id==="import") return root.querySelector("#input").click();
      if (b.hasAttribute("data-create")) return actions.create();
      if (b.dataset.template) {
        if (!actions.canReplace()) return;
        const t=templates.find(t=>t.key===b.dataset.template);
        return actions.open(t.create(),null,t.key);
      }
      const key=Object.keys(b.dataset)[0], c=cards[Number(b.dataset[key])];
      if(!c) return;
      if(key==="open" && c.id===current?.id && c.rev===current.rev) return actions.resume();
      if(key==="open" && !actions.canReplace()) return;
      locked=true;
      try {
        if (key==="delete") {
          if(!confirm("确定删除本机方案「"+c.name+"」？此操作不可撤销。")) return;
          await TerrainPlans.write(c,null);
          actions.deleted(c);
          cards=cards.filter(x=>x.id!==c.id);
          draw();
        } else {
          const loaded=await TerrainPlans.read(c.id);
          if(key==="backup") TerrainExport.backup(loaded.model);
          else if(key==="copy"){
            const copy={...loaded.model,name:loaded.model.name.slice(0,52)+" · 副本"};
            const result=await TerrainPlans.write(null,copy,loaded.card.image);
            cards.unshift(result);
            $("#query").value=""; $("#sort").value="recent";
            draw();
          } else if(key==="open") actions.open(loaded.model,loaded.card);
        }
      } catch(err) { error(err); }
      finally { locked=false; }
    };
    return {show,error};
  }

  // 本地正式构建按白名单附带录屏和压缩包。没有 Unity 产物时仍可查阅操作说明。
  function review(root,modal,close) {
    const $=s=>root.querySelector(s);
    const mode=$("#gallery").dataset.unityReview;
    const clips=[
      ["四季与风", "", "F2 林间近景 · 按 1 至 4 切换四季，空格播放全年。调节风力，对照树梢和前景草叶。"],
      ["溪流与河床", "08-Creek", "F3 溪流 · 查看水面下的河床和石头。F4 前往湖岸，F5 查看浅海礁石。"],
      ["地形 LOD", "10-grid", "F7 巡航 · 按 F9 查看实际选级的三角网格。绿、蓝、金、珊瑚色依次表示 LOD 0 至 3。按 L 恢复自动选级。"],
      ["花草树石", "11-specimen-21", "F8 标本台 · 选择花、草、树、石和具体品种，切换实例 LOD 0 至 2，对比外形和三角形数。图为垂柳。"]
    ];
    const media=mode==="guide" ? "" : `<div class="review-media">
      <div class="review-tabs" role="group" aria-label="Unity 实拍内容">${clips.map(([name],i)=>`<button aria-pressed="${i===0}" data-shot="${i}">${name}</button>`).join("")}</div>
      <video controls playsinline preload="metadata" aria-label="Unity 林地四季实拍"></video>
      <a class="review-still" target="_blank" rel="noopener" title="打开原尺寸截图" hidden><img alt=""></a>
      <p class="shot-label" aria-live="polite"></p>
    </div>`;
    modal("Unity 地形验收",`<div class="review-pane">
      ${media}
      <div class="review-guide" ${media?"hidden":""}>
        ${clips.map(([name,,caption])=>`<p>${escape(caption)}</p>`).join("")}
      </div>
      <div class="review-steps">
        <div><h3>运行样图</h3><p>在 Unity Hub 中添加解压后的 EmpyreanTerrain 文件夹。用 Unity 2022.3.62f2 打开 TerrainReview 场景，点 Play 后在 Game 视图操作。</p></div>
        <div><h3>检查自己的地图</h3><p>解压画布导出的建模包。在验收工程新建空场景，选「Tools → 晴空纪 → 导入世界地形」载入 world.json，再选「预览自定义地图」。</p></div>
      </div>
      <small id="review-local" hidden>此副本仅含操作说明。工程由仓库的 scripts/unity-review/build.mjs 生成。</small>
    </div>`,[["关闭",close,"outline"]]);
    if (!media) { $("#review-local").hidden=false; return; }
    const area=$(".review-media"), guide=$(".review-guide"), note=$("#review-local");
    const video=area.querySelector("video"), still=area.querySelector("a"), image=still.querySelector("img");
    const caption=area.querySelector(".shot-label");
    const download=document.createElement("a");
    download.href="./UnityReview/晴空纪-地形验收.zip";
    download.download="晴空纪-地形验收.zip";
    download.textContent="下载 Unity 工程";
    download.className="review-zip";
    download.hidden=mode!=="bundle";
    $("#actions").append(download);
    const show=i=>{
      const [name,key,label]=clips[i];
      for(const b of area.querySelectorAll("[data-shot]")) b.setAttribute("aria-pressed",+b.dataset.shot===i);
      video.hidden=!!i;
      still.hidden=!i;
      caption.textContent=label;
      if(i) {
        video.pause();
        image.alt=name+" · Unity 实拍";
        image.src=still.href="./UnityReview/实测截图/"+key+".png";
      }
    };
    const unavailable=()=>{
      video.pause();
      area.hidden=true;
      guide.hidden=false;
      note.hidden=!download.hidden;
    };
    area.onclick=e=>{const b=e.target.closest("[data-shot]"); if(b) show(+b.dataset.shot);};
    image.onerror=unavailable;
    video.onerror=unavailable;
    video.onloadedmetadata=()=>{download.hidden=false;};
    video.src="./UnityReview/Unity-四季巡览.mp4";
    show(0);
    $("#panel").addEventListener("close",()=>{
      video.pause();
      video.onerror=video.onloadedmetadata=image.onerror=null;
      video.removeAttribute("src");
      video.load();
    },{once:true});
  }
  globalThis.TerrainGallery = {setup,review};
})();
