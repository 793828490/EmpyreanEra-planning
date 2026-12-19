// 《晴空纪》开发资料库：导航、搜索、收藏与阅读位置。
(() => {
  "use strict";
  const book = window.ReferenceBook;
  const {esc, icon, link, normalize, meta, pages, families, resolve, areaNames, homeIds, groupBy} = book;
  const main = document.getElementById("main");
  const sidebar = document.getElementById("sidebar");
  const menu = document.querySelector(".menu-toggle");
  const drawerCover = document.querySelector(".drawer-scrim");
  const mobile = matchMedia("(max-width: 940px)");
  const noticer = document.getElementById("notice");
  let noticeTimer;
  function notify(message) {
    clearTimeout(noticeTimer);
    noticer.textContent = message;
    noticer.classList.add("visible");
    noticeTimer = setTimeout(()=>noticer.classList.remove("visible"),2100);
  }

  // 收藏只保存本机条目编号，正文和图片始终取自打开的工程。
  class Favorites {
    key = "qingkongji.design.bookmarks";
    items = new Set();
    constructor() {
      try {
        const saved = JSON.parse(localStorage.getItem(this.key) || "[]");
        // 合并过的图鉴按现行编号收藏，兼容旧链接并去重。
        this.items = new Set(saved.filter(id=>typeof id==="string" && id)
          .map(id=>resolve(id)?.id).filter(id=>id && id!=="bookmarks"));
      } catch { /* 隐私模式禁用存储时，收藏在当前页面内仍可用。 */ }
    }
    toggle(id){
      if(this.items.has(id)) this.items.delete(id); else this.items.add(id);
      let label=this.items.has(id)?"已加入收藏":"已取消收藏";
      try {localStorage.setItem(this.key,JSON.stringify([...this.items]));}
      catch {label+="，仅本次访问有效";}
      this.sync();
      notify(label);
    }
    sync() {
      document.querySelectorAll("[data-save]").forEach(button=>{
        const active=this.items.has(button.dataset.save);
        button.setAttribute("aria-pressed",String(active));
        const label=(active?"取消收藏":"收藏")+resolve(button.dataset.save).title;
        button.title=label;
        button.setAttribute("aria-label",label);
      });
      document.querySelector(".saved-link").classList.toggle("filled",this.items.size>0);
    }
    render(root) {
      const saved=[...this.items].reverse().map(resolve);
      if(!saved.length) {
        root.innerHTML=`<div class="empty big-empty">${icon("bookmark")}<h2>还没有收藏</h2><p>在资料页点一下书签，即可在这里继续查阅。</p>${book.action("geography","浏览世界地图")}</div>`;
        return;
      }
      root.innerHTML=`<div class="bookmark-list">${saved.map(page=>`<div>
        <a href="#${esc(page.id)}">${icon(page.symbol)}<span><strong>${esc(page.title)}</strong><small>${esc(areaNames[page.area])} / ${esc(page.group)}</small></span></a>
        <button class="icon-button" type="button" data-save="${esc(page.id)}">${icon("bookmark")}</button></div>`).join("")}</div>`;
    }
  }

  /** 以条目标题、正文和章节名称查找，匹配片段直接链接到对应章或档案。 */
  class FullSearch {
    dialog = document.getElementById("search-dialog");
    input = this.dialog.querySelector("#global-query");
    output = this.dialog.querySelector(".search-results");
    summary = this.dialog.querySelector(".search-summary");
    constructor(){
      document.querySelector(".search-open").addEventListener("click",()=>this.open());
      this.input.addEventListener("input",()=>this.refresh());
      this.dialog.addEventListener("click",event=>{
        if(event.target===this.dialog || event.target.closest("[data-close],a")) this.dialog.close();
      });
      this.dialog.addEventListener("keydown",event=>{
        if (event.isComposing || event.keyCode===229) return;
        const active = document.activeElement;
        if (event.key==="Enter" && active===this.input) {
          event.preventDefault();
          this.output.querySelector("a")?.click();
        } else if (event.key==="ArrowDown"||event.key==="ArrowUp") {
          const items=[this.input,...this.output.querySelectorAll("a")];
          const next=(items.indexOf(active)+(event.key==="ArrowDown"?1:-1)+items.length)%items.length;
          event.preventDefault();
          items[next].focus();
        }
      });
      document.addEventListener("keydown",event=>{
        if (event.altKey || event.isComposing || document.querySelector("dialog[open]") ||
            studioRoot?.querySelector("dialog[open]")) return;
        if (((event.ctrlKey || event.metaKey) && event.key.toLowerCase()==="k") ||
            (event.key==="/" && !event.composedPath()[0].closest("input,textarea,select,[contenteditable]"))) {
          event.preventDefault();
          this.open();
        }
      });
    }
    open(){
      setDrawer(false);
      this.records ??= book.buildIndex();
      this.dialog.showModal();
      this.input.value="";
      this.refresh();
      this.input.focus();
    }
    refresh(){
      const q=this.input.value.trim();
      const terms=q.split(/\s+/).map(normalize).filter(Boolean);
      const suggested=["geography","bestiary","family-"+families.indexOf("魔物"),"institutions","damage-preview","land-preview","calendar","magic-devices"];
      let results=[];
      if(!terms.length) {
        results=suggested.map(id=>this.records.find(row=>row.id===id)).filter(Boolean);
        this.summary.textContent="常用资料";
      } else {
        // 完整种族别名优先于标题片段和正文提及，例如「蜥族」首先命中蜥蜴人。
        const score=row=>terms.reduce((total,t)=>{
          if(row.key===t) return total+100;
          if(row.aliases.includes(t)) return total+85;
          return total+(row.key.startsWith(t)?60:row.key.includes(t)?35:0);
        },0);
        const matches=this.records.filter(row=>terms.every(t=>row.search.includes(t))).sort((a,b)=>score(b)-score(a));
        const seen=new Set();
        for (const record of matches) {
          if(!seen.has(record.id)) results.push(record);
          seen.add(record.id);
        }
        this.summary.textContent=`找到 ${results.length} 条资料`;
      }
      this.output.innerHTML=results.map(row=>{
        const found=terms.map(t=>row.body.toLowerCase().indexOf(t)).find(i=>i>=0);
        const start=Math.max(0,(found??0)-18);
        const excerpt=(start?"…":"")+row.body.slice(start,start+80)+(row.body.length>start+80?"…":"");
        return `<a href="#${esc(row.id)}"><span><b>${this.highlight(row.title,terms)}</b>${row.category===row.title?"":`<small>${esc(row.category)}</small>`}
          ${excerpt && q?`<span class="snippet">${this.highlight(excerpt,terms)}</span>`:""}</span>${icon("right")}</a>`;
      }).join("") || `<div class="empty"><b>没有匹配的资料</b><p>可试试城镇名称、种族特征或规则关键词。</p></div>`;
      this.output.scrollTop=0;
    }
    highlight(value,terms) {
      if(!terms.length) return esc(value);
      const pattern=terms.map(t=>t.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|");
      return value.split(new RegExp("("+pattern+")","gi")).map((piece,i)=>i%2?`<mark>${esc(piece)}</mark>`:esc(piece)).join("");
    }
  }

  function setDrawer(open) {
    document.body.classList.toggle("drawer-open",open);
    menu.setAttribute("aria-expanded",String(open));
    menu.setAttribute("aria-label",open?"关闭资料目录":"打开资料目录");
    menu.innerHTML=icon(open?"close":"menu");
    drawerCover.hidden=!open;
    sidebar.inert=(mobile.matches || document.body.classList.contains("at-studio")) && !open;
    main.inert=open;
    if (open) {
      const target=sidebar.querySelector("[aria-current]")||sidebar.querySelector("a");
      revealChapter(target);
      target?.focus({preventScroll:true});
    }
  }
  function revealChapter(target) {
    if (!target) return;
    const box=target.getBoundingClientRect(), frame=sidebar.getBoundingClientRect();
    if (box.bottom>frame.bottom || box.top<frame.top) sidebar.scrollTop+=box.top-frame.top-32;
  }
  function navSections(page){
    if(page.area==="world")return meta.filter(entry=>entry.area==="world");
    if(page.area==="species")return [pages.get("bestiary"),pages.get("encounters"),...families.map((title,i)=>({
      id:"family-"+i,title,group:"分类索引",symbol:"feather",count:window.SPECIES.filter(item=>item.family===title).length
    }))];
    if(page.area==="saved")return [pages.get("bookmarks"),...Object.keys(homeIds).filter(k=>k!=="saved").map(k=>({
      id:homeIds[k],title:areaNames[k],group:"资料导航",symbol:pages.get(homeIds[k]).symbol
    }))];
    const entries=meta.filter(entry=>entry.area===page.area);
    return entries.map(entry=>entry.summary ? entry : {...entry,group:"资料目录",title:page.area==="tech"?"技术方案总览":"规则总览"});
  }
  function selectedNav(page){
    if(page.mapIndex!==undefined) return "geography";
    if(page.family) return page.id;
    if(page.item) return "family-"+families.indexOf(page.item.family);
    return page.parent||page.id;
  }
  function updateNav(page){
    const selected=selectedNav(page);
    const nav=document.getElementById("chapter-nav");
    if(nav.dataset.area!==page.area) {
      nav.dataset.area=page.area;
      nav.innerHTML=[...groupBy(navSections(page),entry=>entry.group)].map(([heading,items])=>`
        <div class="chapter-group"><p>${esc(heading)}</p>${items.map(item=>`
        <a href="#${item.id}" class="chapter-link">${icon(item.symbol)}<span>${esc(item.title)}</span>${item.count?`<small>${item.count}</small>`:""}</a>`).join("")}</div>`).join("");
      sidebar.scrollTop=0;
    }
    for(const anchor of nav.querySelectorAll("a")) {
      if(anchor.hash==="#"+selected) anchor.setAttribute("aria-current","page");
      else anchor.removeAttribute("aria-current");
    }
    for(const anchor of document.querySelectorAll(".top-nav a,.saved-link")){
      const active = (anchor.dataset.area||"saved")===page.area;
      if(active) anchor.setAttribute("aria-current","page"); else anchor.removeAttribute("aria-current");
    }
    if (!mobile.matches) revealChapter(nav.querySelector("[aria-current]"));
  }

  /** 目录与收藏只指向现有资料，旧的章节链接仍可直达正文小节。 */
  const favorites = new Favorites();
  function header(page) {
    const trail=[];
    if(page.parent) {
      const parent=pages.get(page.parent);
      trail.push(link(parent.id,parent.title));
      if(page.item && book.parents.has(page.item.id)) trail.push(link("species-"+book.parents.get(page.item.id).id,book.parents.get(page.item.id).name));
      if(page.art) trail.push(link("site-"+page.art.site,book.sites.get(page.art.site).name));
      if(page.site?.realm) trail.push(link("realm-"+page.site.realm,book.realms.get(page.site.realm).name));
    } else {
      trail.push(link(homeIds[page.area],areaNames[page.area]));
      if(page.group!==areaNames[page.area]) trail.push(`<span>${esc(page.group)}</span>`);
    }
    const canSave=page.area!=="saved";
    const id=page.mapIndex!==undefined && !page.chosen ? book.mapIds[page.mapIndex] : page.id;
    return `<div class="page-crumb"><div class="trail">${page.parent?`<button type="button" data-back class="icon-button" title="返回上一页" aria-label="返回上一页">${icon("back")}</button>`:""}${trail.join(icon("right"))}</div>
      ${canSave ? `<div class="page-tools"><button class="icon-button" data-copy type="button" title="复制页面链接" aria-label="复制页面链接">${icon("link")}</button>
      <button class="icon-button" data-save="${esc(id)}" type="button" title="收藏本页" aria-label="收藏本页">${icon("bookmark")}</button></div>`:""}</div>
      <div class="page-title-row"><h1>${esc(page.title)}</h1></div>`;
  }

  let current;
  let refreshOutline;
  window.addEventListener("scroll",()=>refreshOutline?.(),{passive:true});
  window.addEventListener("resize",()=>refreshOutline?.());
  const keyFromUrl=()=>location.hash.slice(1)||"home";
  function pageFor(key){
    const base=resolve(key);
    if(base) return base;
    const part=key.match(/^(world-background|planning|organizations)-part-\d+$/);
    const specific={"mana-cycle":"mana-sources","mana-sites":"mana-sources","monster-ecology":"mana-sources","magic-materials":"mana-sources","currency-types":"currencies","pharmacy-trade":"currencies"};
    const id=part?.[1]||specific[key];
    return id && pages.has(id)?{...pages.get(id),anchor:key}:null;
  }
  // 切换资料时只记录轻量的阅读位置，不保存旧图、正文或搜索结果。
  function readingPosition() {
    const input=main.querySelector("#map-query,#entry-query");
    const filter=main.querySelector("#entry-filter");
    const fields=main.querySelectorAll(".rule-preview input, .rule-preview select");
    const values=Object.fromEntries(Array.from(fields,field=>[field.id,field.value]));
    return {y:window.scrollY,query:input?.value,filter:current?.area==="species"?undefined:filter?.value,
      region:main.querySelector("#habitat-filter")?.value,kind:main.querySelector("#kind-filter")?.value,
      site:main.querySelector("#site-filter")?.value,art:main.querySelector("[data-art-id][aria-pressed=true]")?.dataset.artId,
      list:main.querySelector(".directory-list")?.scrollTop,values};
  }
  function restorePosition(pos) {
    const input=main.querySelector("#map-query,#entry-query");
    const filter=main.querySelector("#entry-filter");
    if(pos.filter!==undefined && filter) filter.value=pos.filter;
    const habitat=main.querySelector("#habitat-filter");
    if(pos.region && habitat) habitat.value=pos.region;
    const kind=main.querySelector("#kind-filter");
    if(pos.kind && kind) kind.value=pos.kind;
    const site=main.querySelector("#site-filter");
    if(pos.site && site) site.value=pos.site;
    if(pos.art) Array.from(main.querySelectorAll("[data-art-id]")).find(el=>el.dataset.artId===pos.art)?.click();
    if(pos.query!==undefined && input) {
      input.value=pos.query;
      input.dispatchEvent(new Event("input"));
    }
    if (pos.values) {
      for (const field of main.querySelectorAll(".rule-preview input, .rule-preview select")) {
        if (!Object.hasOwn(pos.values,field.id) || field.value===pos.values[field.id]) continue;
        field.value=pos.values[field.id];
        field.dispatchEvent(new Event("input"));
      }
    }
    const list=main.querySelector(".directory-list");
    if(list && pos.list!==undefined) list.scrollTop=pos.list;
    window.scrollTo({top:pos.y,behavior:"instant"});
  }
  function addOutline(body) {
    if(!body.classList.contains("prose")) return;
    const headings=[...body.querySelectorAll(":scope > h2[id]")];
    if(headings.length<2) return;
    const aside=document.createElement("nav");
    aside.setAttribute("aria-label","本页目录");
    aside.className="outline";
    aside.innerHTML=`<p>本页目录</p>${headings.map(h=>link(h.id,h.textContent)).join("")}`;
    body.parentElement.classList.add("reading-layout");
    body.before(aside);
    const links=[...aside.querySelectorAll("a")];
    let selected=-1;
    let targetY;
    // 跳至文末时，滚动距离可能不足以让指定小节贴顶。移动前保持该小节选中。
    refreshOutline=(anchor)=>{
      if (anchor) targetY=scrollY;
      const bar=document.querySelector(".topbar").getBoundingClientRect().bottom;
      const atEnd=scrollY>1 && window.innerHeight+scrollY>=document.documentElement.scrollHeight-2;
      const explicit=targetY===scrollY ? headings.findIndex(h=>h.id===current.anchor) : -1;
      let active=atEnd ? headings.length-1 : Math.max(0,headings.findLastIndex(h=>h.getBoundingClientRect().top<=bar+60));
      if(explicit>=0) {
        const box=headings[explicit].getBoundingClientRect();
        if (box.top<innerHeight && box.bottom>bar) active=explicit;
      }
      if(active===selected) return;
      links[selected]?.removeAttribute("aria-current");
      links[active].setAttribute("aria-current","location");
      selected=active;
    };
  }
  // 封面使用独立的概念原画，点击龙身进入线稿档案。
  function showCover() {
    current=null;
    refreshOutline=null;
    document.title="晴空纪 · 开发资料库";
    main.dataset.page="home";
    main.replaceChildren(document.getElementById("cover-template").content.cloneNode(true));
    const title=main.querySelector("#cover-title img");
    title.addEventListener("error",()=>title.replaceWith(title.alt),{once:true});
    favorites.sync();
    for(const item of main.querySelectorAll("[data-icon]")) item.innerHTML=icon(item.dataset.icon);
    main.querySelector(".cover-search").addEventListener("click",()=>search.open());
    window.scrollTo({top:0,behavior:"instant"});
    main.focus({preventScroll:true});
  }
  // 只在首次进入时加载编辑器。离开页面时保留未保存的笔迹和撤销记录，停止三维绘制。
  const studioHost=document.createElement("div");
  studioHost.id="terrain-host";
  let studioRoot,studio,studioLoad;
  function loadEditor() {
    const files=document.querySelector("#terrain-scripts").content.querySelectorAll("script");
    return Promise.all([...files].map(source=>new Promise((resolve,reject)=>{
      const script=document.createElement("script");
      script.async=false;
      script.src=source.src;
      script.onload=resolve;
      script.onerror=()=>reject(Error("无法加载 "+script.src.split("/").pop().split("?")[0]));
      document.head.append(script);
    })));
  }
  async function showEditor() {
    if (!studioHost.isConnected) main.replaceChildren(studioHost);
    if (studio) return studio.enter();
    try {
      studioHost.innerHTML='<p class="empty" role="status">正在准备地图方案库…</p>';
      studioLoad ??= loadEditor();
      await studioLoad;
      if (!studioHost.isConnected || studio) return;
      studioRoot ??= studioHost.attachShadow({mode:"open"});
      studioRoot.replaceChildren(document.getElementById("terrain-template").content.cloneNode(true));
      studio=window.TerrainEditor(studioRoot,go);
      studio.enter();
    } catch(error) {
      studioLoad=null;
      const node=studioRoot || studioHost;
      node.innerHTML='<div class="empty"><p></p><button class="text-action">重新加载</button></div>';
      node.querySelector("p").textContent="地图编辑器加载失败。"+error.message;
      node.querySelector("button").onclick=showEditor;
      console.error(error);
    }
  }
  function showPage(key,pos) {
    if (current?.id==="world-editor" && key!=="world-editor") studio?.leave();
    document.body.classList.toggle("at-studio",key==="world-editor");
    document.querySelectorAll("dialog[open]").forEach(d=>d.close());
    setDrawer(false);
    document.body.classList.toggle("at-cover",key==="home");
    document.querySelector('meta[name="theme-color"]').content=key==="home" ? "#101c30" : "#f9f8f3";
    if(key==="home") return showCover();
    const page=pageFor(key);
    if(!page) {
      refreshOutline=null;
      current=null;
      document.title="找不到资料 · 晴空纪";
      updateNav(pages.get("geography"));
      main.innerHTML=`<div class="empty big-empty"><h1>这条资料已调整</h1><p>可通过上方搜索按名称查找。</p>${book.action("geography","回到世界地图")}</div>`;
      window.scrollTo(0,0);
      return;
    }
    const same=current?.id===page.id && main.querySelector(".page-body.prose");
    current=page;
    document.title=page.title+" · 晴空纪开发资料库";
    updateNav(page);
    if(page.id==="world-editor") {
      main.dataset.page=page.id;
      refreshOutline=null;
      showEditor();
      window.scrollTo(0,0);
      main.focus({preventScroll:true});
      favorites.sync();
      return;
    }
    if(!same) {
      main.innerHTML=header(page)+`<div class="page-content"><div class="page-body"></div></div>`;
      const body=main.querySelector(".page-body");
      if(page.mapIndex!==undefined || page.id==="geography") new window.AtlasMap(body,page);
      else if(page.area==="saved") favorites.render(body);
      else book.render(body,page,go);
      favorites.sync();
      refreshOutline=null;
      addOutline(body);
    }
    main.dataset.page=page.parent || (page.mapIndex!==undefined?"geography":page.id);
    if (!same && !mobile.matches) main.focus({preventScroll:true});
    if(pos) restorePosition(pos);
    else {
      const heading=page.anchor && document.getElementById(page.anchor);
      if(heading && main.contains(heading)) heading.scrollIntoView({behavior:"instant",block:"start"});
      else window.scrollTo({top:0,behavior:"instant"});
    }
    refreshOutline?.(page.anchor);
  }
  function go(key,pos) {
    const prev=keyFromUrl();
    if(key!==prev) {
      history.replaceState({...history.state,position:readingPosition()},"",location.href);
      history.pushState({from:prev},"","#"+key);
    }
    showPage(key,pos);
  }
  function back() {
    if(history.state?.from) history.back();
    else go(current?.parent || "geography");
  }
  /** 复制当前已解析的网址，本地只读环境下也提供可选取的地址。 */
  async function copyLink(){
    try {
      await navigator.clipboard.writeText(location.href);
      notify("已复制页面链接");
    } catch { window.prompt("复制页面链接",location.href); }
  }

  // 只接管本站资料链接，保留新标签打开、拖动及浏览器原有快捷键。
  document.addEventListener("click",event=>{
    if(event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button!==0) return;
    const a=event.target.closest('a[href^="#"]');
    if(a){
      const id=a.hash.slice(1);
      if(id==="main") {event.preventDefault(); main.focus({preventScroll:true});return;}
      event.preventDefault();
      const category=a.closest("#chapter-nav") && (id==="bestiary" || id.startsWith("family-"));
      const query=category && main.querySelector("#entry-query")?.value;
      go(id,query?{query,y:0}:undefined);
      return;
    }
    const button=event.target.closest("button");
    if(!button) return;
    if(button.hasAttribute("data-image")) window.pictureViewer.openArt(button);
    else if(button.hasAttribute("data-back")) back();
    else if(button.hasAttribute("data-copy")) copyLink();
    else if(button.dataset.save) {
      favorites.toggle(button.dataset.save);
      if(current?.area==="saved") showPage("bookmarks");
    }
  });
  for (const node of document.querySelectorAll("[data-icon]")) node.innerHTML=icon(node.dataset.icon);
  menu.addEventListener("click",()=>setDrawer(menu.getAttribute("aria-expanded")!=="true"));
  drawerCover.addEventListener("click",()=>setDrawer(false));
  document.addEventListener("keydown",event=>{
    if(event.key==="Escape" && document.body.classList.contains("drawer-open")){setDrawer(false);menu.focus();}
  });
  mobile.addEventListener("change",()=>setDrawer(false));
  const search = new FullSearch();
  history.scrollRestoration="manual";
  window.addEventListener("popstate",()=>showPage(keyFromUrl(),history.state?.position));
  showPage(keyFromUrl());
})();
