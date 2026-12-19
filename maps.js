// 交互地图与原图查阅。
(function initMapTools(){
  "use strict";
  const {
    world, atlas, areas, sites, notes, mapIds, owner, icon, esc, action, artCard, landmarks, landmarkNames, searchField, routeKinds, matches, scene
  } = window.ReferenceBook;
  // 每一张地图都用同一个相对坐标系。图标底部的尖端与底图点位重合。
  const sprite = {capital:0,town:1,village:2,fort:3,port:4,camp:5,tribe:6,watchtower:13,workshop:14};
  const unique = {crown:7,anvil:3,sail:8,sandfort:3,horn:9,tide:10,nest:11,duskbell:12,fishing:15};
  const guide = ["dial","crown","anvil","sail","bell","amber","grain","wind","pass"];
  const preferred = [...guide.map(id=>sites.get(id)),...atlas.sites.filter(site=>!guide.includes(site.id))];
  const previewArt = ["dial-landmark","grain-academy","amber-landmark","nest-rope"];
  const markerHtml = (site,chosen) => {
    const column = unique[site.id] ?? sprite[site.kind];
    return `<a href="#site-${site.id}" data-location="${site.id}" aria-label="${esc(site.name)}，${esc(owner(site))}，查看档案"
      class="marker ${site.kind==="capital"?"capital":""} ${site.id===chosen?"located":""} ${site.x > 84?"tip-right":site.x < 14?"tip-left":""} ${site.y<15?"tip-under":""}"
      style="left:${site.x}%;top:${site.y}%;--building:${column}"><span class="building"></span>
      <span class="map-tip" aria-hidden="true">${esc(site.name)}</span></a>`;
  };
  function mapCanvas(index,chosen,expanded=false) {
    const map=world.maps[index];
    return `<div class="map-plane${expanded?" enlarged":""}">
      <img src="./assets/map/${esc(map.image)}" draggable="false" alt="${esc(map.alt)}" width="${map.width}" height="${map.height}">
      ${!expanded ? `<button class="map-hit" type="button" data-open-map aria-label="全屏查看${esc(map.label)}"></button>`:""}
      ${map.showSettlements ? `<div class="markers">${atlas.sites.map(site=>markerHtml(site,chosen)).join("")}</div>` : ""}
    </div>`;
  }
  const legend = () => `<div class="legend" aria-label="道路图例">${Object.entries(routeKinds).map(([kind,term]) =>
    `<span><i class="${kind}" style="--road:${atlas.roads[kind].color}"></i>${term}</span>`).join("")}</div>`;
  const directoryRow = (site,chosen) => `<a class="directory-row${site.id === chosen?" located":""}" data-directory="${site.id}" href="#site-${site.id}">
    <img src="${scene(site.id,"index/")}" alt="" width="68" height="51" loading="lazy" decoding="async">
    <span><b>${esc(site.name)}</b><small>${esc(owner(site))}</small></span>${icon("right")}
  </a>`;
  /** 创建专题切换与名录。图像的所有操作都可通过名录或键盘访问。 */
  class AtlasMap {
    constructor(root,page) {
      this.root=root;
      this.index=page.mapIndex ?? 2;
      this.chosen=page.chosen;
      const map=world.maps[this.index];
      const journey=map.showSettlements;
      const heading=document.querySelector(".page-title-row");
      heading.insertAdjacentHTML("beforeend",`<nav class="map-tabs" aria-label="地图专题">${[2,1,0].map(i=>
        `<a href="#${mapIds[i]}" ${i===this.index?'aria-current="page"':""}>${icon(["mountain","globe","map"][i])}${esc(world.maps[i].label)}</a>`).join("")}
        <a class="terrain-entry" href="#world-editor">${icon("feather")}地形编辑器</a></nav>`);
      root.innerHTML=`<div class="map-columns">
        <section class="map-work" aria-label="${esc(map.label)}">
          <div class="map-frame">
            ${mapCanvas(this.index,this.chosen)}
          </div>
          <div class="map-caption">
            ${journey ? legend()+`<span class="map-hint">${icon("pin")}点击据点查看档案</span>` : `<p>${esc(map.caption)}</p>`}
            <div class="float-tools">
              <button type="button" data-open-map data-magnify="true" title="放大地图" aria-label="放大地图">${icon("plus")}</button>
              <button type="button" data-open-map title="全屏查看" aria-label="全屏查看">${icon("expand")}</button>
            </div>
          </div>
        </section>
        <aside class="map-directory" aria-label="${journey ? "城镇" : "地域"}索引">
          <div class="directory-inner">
            <div class="directory-head"><h2>${journey?"城镇索引":"地域索引"}</h2><span class="tally" aria-live="polite"></span></div>
            ${searchField(journey?"搜索城镇或国家":"搜索地域或方位","map-query")}
            <div class="directory-list"></div>
          </div>
        </aside>
      </div>
      <div class="map-related">
        <div class="subsection-row"><h2>地标设定图</h2>${action("landmarks","查看全部")}</div>
        <div class="picture-grid">${previewArt.map(id=>artCard(landmarks.find(art=>art.id===id))).join("")}</div>
      </div>`;
      this.list=root.querySelector(".directory-list");
      this.input=root.querySelector("#map-query");
      this.plane=root.querySelector(".map-plane");
      this.renderList();
      this.input.addEventListener("input",()=>this.renderList());
      if (journey) this.bindLocations();
      if (this.chosen) this.centerChosenRow();
      root.addEventListener("click",event=>{
        const trigger=event.target.closest("[data-open-map]");
        if(trigger) window.pictureViewer.openMap(this.index,this.chosen,trigger.hasAttribute("data-magnify"));
        if(event.target.closest("[data-clear]")) {
          this.input.value="";
          this.renderList();
          this.input.focus();
        }
      });
    }
    renderList() {
      const query=this.input.value;
      const journey=world.maps[this.index].showSettlements;
      const matching=journey ? preferred.filter(site=>matches(query,
        [site.name,owner(site),site.people,site.location,...landmarkNames(site.id)].join(" "))) :
        [...areas.values()].filter(area=>matches(query,`${area.name} ${area.zone} ${area.overview}`));
      this.root.querySelector(".tally").textContent=matching.length;
      this.list.innerHTML=matching.map(item=>journey ? directoryRow(item,this.chosen) :
        `<a class="directory-row area-row" href="#region-${item.id}">${icon("mountain")}<span><b>${esc(item.name)}</b><small>${esc(item.zone)}</small></span>${icon("right")}</a>`).join("") ||
        `<div class="empty"><b>未找到匹配的条目</b><button class="text-action" type="button" data-clear>清空搜索</button></div>`;
      this.list.scrollTop=0;
    }
    centerChosenRow() {
      const row=this.list.querySelector(".located");
      if(row) this.list.scrollTop+=row.getBoundingClientRect().top-this.list.getBoundingClientRect().top-(this.list.clientHeight-row.offsetHeight)/2;
    }
    bindLocations() {
      // 只联动对应标记与名录行，预览不会滚动名录或夺走焦点。
      const mark = target => {
        const id=target?.closest("[data-location],[data-directory]")?.getAttribute("href")?.slice(6);
        if(id===this.hovered) return;
        this.hovered=id;
        this.root.querySelectorAll(".previewing").forEach(node=>node.classList.remove("previewing"));
        this.plane.classList.toggle("inspecting",!!id);
        if(id) this.root.querySelectorAll(`[data-location="${id}"],[data-directory="${id}"]`).forEach(node=>node.classList.add("previewing"));
      };
      this.root.addEventListener("pointerover",event=>mark(event.target));
      this.root.addEventListener("pointerleave",()=>mark(null));
      this.root.addEventListener("focusin",event=>mark(event.target));
      this.root.addEventListener("focusout",event=>mark(event.relatedTarget));
    }
  }

  /** 地图、建筑和子种族共用原图查看器。缩放后可拖动，也可直接用方向键滚动。 */
  class PictureViewer {
    dialog = document.querySelector("#viewer");
    stage = this.dialog.querySelector(".viewer-stage");
    footer = this.dialog.querySelector(".viewer-footer");
    title = this.dialog.querySelector("#viewer-title");
    scale = 1;
    aspect = 1.5;
    drag = null;
    moved = false;
    constructor(){
      this.dialog.addEventListener("click",event=>{
        const close=event.target.closest("[data-close]");
        if (close || event.target===this.dialog || (event.target===this.stage && !this.moved)) this.dialog.close();
        const btn=event.target.closest("[data-zoom]");
        if (btn) {
          const step=btn.dataset.zoom;
          this.zoom(step==="reset"?1:this.scale*(step==="in"?1.5:1/1.5));
        }
      });
      this.dialog.addEventListener("close",()=>{
        this.drag=null;
        this.stage.replaceChildren();
        this.stage.classList.remove("dragging","zoomed");
      });
      this.dialog.addEventListener("keydown",event=>{
        if (["+","=","-","0"].includes(event.key)) {
          event.preventDefault();
          this.zoom(event.key==="0"?1:this.scale*(event.key==="-"?1/1.5:1.5));
        }
      });
      this.stage.addEventListener("wheel",event=>{
        if(event.ctrlKey || event.metaKey || event.deltaY===0) return;
        event.preventDefault();
        this.zoom(this.scale*Math.exp(-Math.sign(event.deltaY)*.14),event);
      },{passive:false});
      this.stage.addEventListener("pointerdown",event=>{
        this.moved=false;
        if (event.pointerType==="touch" || event.button!==0 || this.scale===1 || event.target.closest("a,button")) return;
        this.drag={id:event.pointerId,x:event.clientX,y:event.clientY,left:this.stage.scrollLeft,top:this.stage.scrollTop};
      });
      this.stage.addEventListener("pointermove",event=>{
        const d=this.drag;
        if(!d || d.id!==event.pointerId) return;
        if(!this.stage.hasPointerCapture(d.id)){
          if(Math.hypot(event.clientX-d.x,event.clientY-d.y)<4) return;
          // 拖动结束后浏览器会把 click 派发给捕获指针的舞台，不能把它当作点击留白。
          this.moved=true;
          this.stage.setPointerCapture(d.id);
          this.stage.classList.add("dragging");
        }
        this.stage.scrollTo(d.left+d.x-event.clientX,d.top+d.y-event.clientY);
      });
      const finish=()=>{
        this.drag=null;
        this.stage.classList.remove("dragging");
      };
      this.stage.addEventListener("pointerup",finish);
      this.stage.addEventListener("pointercancel",finish);
      this.stage.addEventListener("lostpointercapture",finish);
      this.stage.addEventListener("pointerleave",event=>{
        if (!this.stage.hasPointerCapture(event.pointerId)) finish();
      });
      this.stage.addEventListener("click",event=>{
        if (event.target.closest("[data-location]")) this.dialog.close();
      });
      window.addEventListener("resize",()=>{ if (this.dialog.open) this.fit(); });
    }
    openMap(index,chosen,magnified) {
      const map=world.maps[index];
      this.open(map.label,mapCanvas(index,chosen,true),map.width/map.height,map.showSettlements ? legend() : "");
      if(magnified) this.zoom(1.5);
    }
    openArt(button) {
      const img=button.querySelector("img");
      const src=button.dataset.image;
      const ratio=img.naturalWidth ? img.naturalWidth/img.naturalHeight : 1;
      const label=button.dataset.label;
      let link="";
      if (src.startsWith("./assets/settlements/")) {
        // 浏览器可能忽略本地文件的 download 属性，另开原图以保留当前图册。
        const local=location.protocol==="file:";
        const action=local ? 'target="_blank" rel="noopener"' : `download="${esc(label)}.webp"`;
        link=`<a class="scene-download" href="${esc(src)}" ${action}>${local?"打开原图":"下载线稿"} <span>1600 × 1200 · WebP</span></a>`;
      }
      this.open(label,`<div class="art-plane"><img src="${esc(src)}" alt="${esc(img.alt)}" draggable="false"></div>`,ratio,link);
      const full=this.stage.querySelector("img");
      if(!img.naturalWidth) full.addEventListener("load",()=>{this.aspect=full.naturalWidth/full.naturalHeight;this.fit();},{once:true});
    }
    open(title,html,ratio,foot) {
      this.title.textContent=title;
      this.stage.innerHTML=html;
      this.footer.innerHTML=foot;
      this.footer.hidden=!foot;
      this.aspect=ratio;
      this.dialog.showModal();
      this.fit();
      this.dialog.querySelector(".viewer-back").focus({preventScroll:true});
    }
    fit() {
      this.base=Math.min(this.stage.clientWidth-24,(this.stage.clientHeight-20)*this.aspect);
      this.zoom(1);
    }
    /** 缩放时保留光标下的地理坐标。键盘和按钮默认以视口中心为基点。 */
    zoom(factor,event) {
      const plane=this.stage.firstElementChild;
      if(!plane) return;
      const before=plane.getBoundingClientRect();
      const bounds=this.stage.getBoundingClientRect();
      const x=event?.clientX ?? (bounds.left+bounds.right)/2;
      const y=event?.clientY ?? (bounds.top+bounds.bottom)/2;
      this.scale=Math.max(1,Math.min(5,factor));
      plane.style.width=`${Math.round(this.base*this.scale)}px`;
      plane.style.aspectRatio=String(this.aspect);
      this.stage.classList.toggle("zoomed",this.scale>1);
      const after=plane.getBoundingClientRect();
      if(this.scale===1) this.stage.scrollTo(0,0);
      else this.stage.scrollBy(after.left+(x-before.left)*after.width/before.width-x,after.top+(y-before.top)*after.height/before.height-y);
      this.dialog.querySelector(".zoom-value").textContent=Math.round(100*this.scale)+"%";
      this.dialog.querySelector('[data-zoom="out"]').disabled=this.scale<=1;
      this.dialog.querySelector('[data-zoom="in"]').disabled=this.scale>=5;
    }
  }
  window.AtlasMap=AtlasMap;
  window.pictureViewer=new PictureViewer();
})();
