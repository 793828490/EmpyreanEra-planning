"use strict";

const $ = (query, parent = document) => parent.querySelector(query);
const $$ = (query, parent = document) => [...parent.querySelectorAll(query)];
const el = atlasElement;
const world = window.empyreanAtlasData.world;
const journey = window.JOURNEY_ATLAS;
const pad = n => String(n).padStart(2, "0");
const termsOf = query => normalizeAtlasText(query).split(/\s+/).filter(Boolean);
const fits = (text, terms) => terms.every(term => text.includes(term));

// 所有图标均来自随站点附带的 Lucide 子集。动态资料始终作为文本节点插入。
function icon(name) {
  const span = el("span", "", "icon");
  span.setAttribute("aria-hidden", "true");
  span.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
    window.empyreanIcons[name] + "</svg>";
  return span;
}

function facts(rows) {
  return rows.map(([term, description]) => {
    const row = el("div");
    row.append(el("dt", term), el("dd", description));
    return row;
  });
}

function showItem(item, trigger) {
  const dialog = $("#item-dialog");
  $("#item-title").textContent = item.name;
  $("img", dialog).src = item.pictures[0].src;
  $("p", dialog).textContent = item.role;
  $("dl", dialog).replaceChildren(...facts(item.facts));
  trigger?.focus({ preventScroll: true });
  dialog.showModal();
}

function viewImage(src, title, file, transparent = false) {
  const viewer = $("#art-viewer");
  const image = $("img", viewer);
  image.alt = title;
  image.src = src;
  viewer.classList.toggle("is-cutout", transparent);
  $("#art-title").textContent = title;
  const save = $("[download]", viewer);
  save.href = src;
  save.download = file;
  viewer.showModal();
}

function setViewerScale(viewer, large) {
  const stage = $(".viewer-stage", viewer);
  const button = $(".viewer-zoom", viewer);
  const content = stage.firstElementChild;
  const x = (stage.scrollLeft + stage.clientWidth / 2) / stage.scrollWidth;
  const y = (stage.scrollTop + stage.clientHeight / 2) / stage.scrollHeight;
  const bitmap = content.matches("img") ? content : $("img", content);
  const naturalWidth = bitmap.naturalWidth || bitmap.width;
  content.style.setProperty("--zoom-width", Math.max(naturalWidth, content.offsetWidth * 1.8) + "px");
  viewer.classList.toggle("is-zoomed", large);
  button.setAttribute("aria-pressed", String(large));
  button.replaceChildren(icon(large ? "ZoomOut" : "ZoomIn"), el("span", large ? "适应" : "放大"));
  stage.scrollTo(large ? x * stage.scrollWidth - stage.clientWidth / 2 : 0,
                 large ? y * stage.scrollHeight - stage.clientHeight / 2 : 0);
}

function bindViewers() {
  const ground = $("#art-ground");
  ground.addEventListener("change", () => { $("#art-viewer").dataset.ground = ground.value; });
  for (const viewer of $$(".image-viewer")) {
    const stage = $(".viewer-stage", viewer);
    const toggle = () => setViewerScale(viewer, !viewer.classList.contains("is-zoomed"));
    $(".viewer-zoom", viewer).addEventListener("click", toggle);
    viewer.addEventListener("close", () => setViewerScale(viewer, false));
    // 触屏使用原生双向滚动；桌面放大后可按住图片平移。
    let drag;
    stage.addEventListener("pointerdown", e => {
      drag = null;
      if (e.button !== 0 || e.pointerType !== "mouse" || e.target.closest("button") ||
          !viewer.classList.contains("is-zoomed")) return;
      drag = { x: e.clientX, y: e.clientY, left: stage.scrollLeft, top: stage.scrollTop };
    });
    stage.addEventListener("pointermove", e => {
      if (!drag || !(e.buttons & 1)) return;
      const dx = drag.x - e.clientX, dy = drag.y - e.clientY;
      if (!drag.moved && Math.hypot(dx, dy) < 5) return;
      if (!drag.moved) {
        stage.setPointerCapture(e.pointerId);
        drag.moved = true;
      }
      stage.scrollTo(drag.left + dx, drag.top + dy);
    });
    stage.addEventListener("click", e => {
      if (drag?.moved) {
        e.stopImmediatePropagation();
        drag = null;
      } else if (e.target.matches("img")) toggle();
    }, true);
  }
  for (const dialog of $$("dialog")) {
    const close = () => dialog.id === "species-dialog" ? gallery.leave() : dialog.close();
    $("[data-close]", dialog).addEventListener("click", close);
    if (dialog.id !== "map-viewer") dialog.addEventListener("click", event => {
      if (event.target === dialog || event.target.classList.contains("viewer-stage")) close();
    });
  }
  for (const button of $$("[data-art]")) {
    button.addEventListener("click", () => {
      const title = $("img", button).alt;
      viewImage("./assets/key-art/" + button.dataset.art + ".webp", title, title + ".webp");
    });
  }
}

// 历版的皮肤和多角度参考仅列在技术资料，与当前图鉴的个体条目分开。
function bindReferenceArchive() {
  const role = $("#reference-role");
  const skin = $("#reference-skin");
  const archive = window.empyreanCharacterCatalog;
  const prefix = "./assets/character-references/";
  const selectOptions = (select, options) => {
    select.replaceChildren(...[...new Set(options)].map(value => new Option(value, value)));
  };
  const refresh = () => {
    const images = archive.filter(row => row.group === role.value && row.skin === skin.value);
    $("#reference-grid").replaceChildren(...images.map(row => {
      const button = el("button");
      button.type = "button";
      const image = el("img");
      image.src = prefix + row.thumb;
      image.alt = "";
      image.loading = "lazy";
      const label = [row.group, row.skin, row.label].join(" · ");
      button.setAttribute("aria-label", label);
      button.setAttribute("aria-haspopup", "dialog");
      button.append(image, el("span", row.label));
      button.addEventListener("click", () => viewImage(prefix + row.image, label, label + ".webp", true));
      return button;
    }));
  };
  const choose = () => {
    selectOptions(skin, archive.filter(row => row.group === role.value).map(row => row.skin));
    refresh();
  };
  selectOptions(role, archive.map(row => row.group));
  role.addEventListener("change", choose);
  skin.addEventListener("change", refresh);
  $("#reference-archive").addEventListener("toggle", event => {
    if (event.target.open && !skin.options.length) choose();
  });
}

const highlights = new Map([
  ["storm", "暴风山"], ["slime", "翠镜湖"], ["elf", "星野大森林"], ["phoenix", "赤炉大火山"], ["fang", "曙辉原野"]
]);

function profileFrom(entry) {
  const { id } = entry;
  const wild = Boolean(entry.regions);
  const areas = world.regions.filter(area => wild ? entry.regions.includes(area.id) : area.species.includes(entry.name));
  const title = id === "dragonkin" ? "人形龙族" : entry.name;
  const category = id === "storm" ? "智慧龙种" : wild ? "魔物" : "族群";
  const units = entry.units.map((unit, i) => {
    const stem = id + "-" + pad(i + 1);
    const number = entry.name + pad(i + 1);
    return { ...unit, number, hash: "#unit-" + stem, file: "./assets/atlas/units/" + stem + ".png",
      thumb: "./assets/atlas/portraits/" + stem + ".webp" };
  });
  const terms = normalizeAtlasText([title, entry.race, category, entry.name, ...(entry.aliases ?? []),
    entry.habitat, entry.traits, entry.role, entry.behavior, entry.use, ...areas.map(area => area.name),
    ...units.flatMap(u => [u.name, u.number, u.note])].join(" "));
  return { ...entry, title, units, areas, terms, category, group: wild ? "wild" : "people",
    hash: "#species-" + id, scene: "./assets/atlas/scenes/" + id + ".webp", thumb: "./assets/atlas/thumbs/" + id + ".webp" };
}

class AtlasGallery {
  profiles = [...window.empyreanWildlife, ...window.empyreanPeoples].map(profileFrom);
  routes = new Map();
  dialog = $("#species-dialog");
  search = $("#species-search");
  region = $("#species-region");
  filter = "all";
  page = 1;
  perPage = 20;

  constructor() {
    for (const entry of this.profiles) {
      this.routes.set(entry.hash, { entry });
      for (const unit of entry.units) this.routes.set(unit.hash, { entry, unit });
    }
    for (const id of highlights.keys()) {
      $("#featured").append(this.card(this.profiles.find(p => p.id === id), true));
    }
    for (const button of $$("[data-filter]")) {
      button.addEventListener("click", () => {
        this.filter = button.dataset.filter;
        this.draw(1);
      });
    }
    for (const area of world.regions) {
      if (this.profiles.some(p => p.areas.includes(area))) this.region.add(new Option(area.name, area.id));
    }
    this.region.add(new Option("尚未标定", "unknown"));
    this.region.addEventListener("change", () => this.draw(1));
    this.search.addEventListener("input", () => this.draw(1));
    this.dialog.addEventListener("cancel", e => { e.preventDefault(); this.leave(); });
    $(".back-to-entry", this.dialog).addEventListener("click", () => this.leave(true));
    $(".jump-to-unit", this.dialog).addEventListener("click", () => {
      const { entry } = this.current;
      const single = this.matchedUnit(entry);
      if (single) this.enter(single.hash);
      else {
        $("#units-title").scrollIntoView({ block: "start" });
        $("#unit-list a").focus({ preventScroll: true });
      }
    });
    $(".book-picture", this.dialog).addEventListener("click", () => {
      const save = $(".download-art", this.dialog);
      viewImage(save.href, $("#species-detail-title").textContent, save.download, Boolean(this.current.unit));
    });
    // 只为图鉴路由接管普通左键。新标签页和复制链接可直接打开同一条目。
    document.addEventListener("click", e => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button) return;
      const link = e.target.closest("a");
      if (!link || !this.routes.has(link.hash)) return;
      e.preventDefault();
      if (link.closest("#search-dialog")) $("#search-dialog").close();
      this.enter(link.hash, link);
    });
    this.draw(1);
  }

  inRegion(id) {
    return this.profiles.filter(p => p.regions?.includes(id)).map(p => p.name);
  }

  // 搜到个体仍先展示子种族。仅当关键词能唯一指向其中一位时，给出该个体的直达入口。
  matchedUnit(entry, inGrid = false) {
    if (entry.units.length === 1) return entry.units[0];
    if (!inGrid && !this.fromGrid) return;
    const terms = termsOf(this.search.value);
    if (!terms.length) return;
    const hits = entry.units.filter(unit => fits(normalizeAtlasText([entry.title, unit.number, unit.name, unit.note].join(" ")), terms));
    if (hits.length === 1) return hits[0];
  }

  card(entry, featured = false) {
    const link = el("a", "", "species-card");
    link.href = entry.hash;
    link.setAttribute("aria-haspopup", "dialog");
    const img = el("img");
    img.alt = "";
    img.width = img.height = 530;
    img.loading = "lazy";
    img.decoding = "async";
    img.src = entry.thumb;
    const caption = el("span", "", "card-caption");
    const match = entry.units.length > 1 && this.matchedUnit(entry, true);
    const tag = entry.id === "storm" || entry.race === entry.title ? entry.category : entry.race;
    const label = featured ? highlights.get(entry.id) : match ? "个体 · " + match.name
      : tag + " · " + entry.units.length + " 个体";
    const meta = el("small", label);
    if (featured) meta.prepend(icon("MapPin"));
    caption.append(el("strong", entry.title), meta, icon("ChevronRight"));
    link.append(img, caption);
    return link;
  }

  draw(page, scroll = false) {
    const terms = termsOf(this.search.value);
    const area = this.region.value;
    const entries = this.profiles.filter(e =>
      (this.filter === "all" || this.filter === e.group) &&
      (!area || (area === "unknown" ? !e.areas.length : e.areas.some(r => r.id === area))) &&
      fits(e.terms, terms));
    const grid = $("#species-grid"), pages = $("#atlas-pages");
    const count = Math.ceil(entries.length / this.perPage);
    this.page = Math.min(page, count || 1);
    const start = (this.page - 1) * this.perPage;
    for (const b of $$("[data-filter]")) b.setAttribute("aria-pressed", String(b.dataset.filter === this.filter));
    const units = entries.reduce((sum, e) => sum + e.units.length, 0);
    $("#result-meta").textContent = "子种族 " + entries.length + "　/　个体记录 " + units;
    grid.replaceChildren(...entries.slice(start, start + this.perPage).map(entry => this.card(entry)));
    if (!entries.length) {
      const empty = el("div", "", "empty-state");
      const reset = el("button", "清除筛选", "text-link");
      reset.addEventListener("click", () => {
        this.search.value = "";
        this.region.value = "";
        this.filter = "all";
        this.draw(1);
        this.search.focus();
      });
      empty.append(el("p", "没有找到符合条件的生灵。"), reset);
      grid.append(empty);
    }
    pages.replaceChildren();
    pages.hidden = count < 2;
    for (let i = 0; i <= count + 1 && count >= 2; i++) {
      const button = el("button");
      const prev = i === 0, next = i > count;
      const n = prev ? this.page - 1 : next ? this.page + 1 : i;
      if (prev || next) button.append(icon(prev ? "ChevronLeft" : "ChevronRight"));
      else button.textContent = i;
      button.disabled = n < 1 || n > count;
      button.setAttribute("aria-label", prev ? "上一页" : next ? "下一页" : "第 " + i + " 页");
      if (i === this.page) button.setAttribute("aria-current", "page");
      button.addEventListener("click", () => this.draw(n, true));
      pages.append(button);
    }
    if (scroll) {
      $("#collection-tools").scrollIntoView();
      $("a", grid)?.focus({ preventScroll: true });
    }
  }
  openRecord(name, button) {
    const profile = this.profiles.find(p => p.id === name || p.name === name);
    if (profile) this.enter(profile.hash, button);
  }

  // 记录进入前的栏目与位置。个体可以直接分享，也可从原路径逐层返回。
  enter(hash, source) {
    if (hash === location.hash) return;
    const { entry, unit } = this.routes.get(hash);
    if (!this.dialog.open) {
      this.fromGrid = Boolean(source?.closest("#species-grid"));
      if (source && !source.closest("dialog")) source.focus({ preventScroll: true });
      const state = { origin: location.hash || "#home", offset: scrollY, depth: 1 };
      this.origin = state.origin;
      this.offset = state.offset;
      history.pushState(state, "", entry.hash);
      if (unit) history.pushState({ ...state, depth: 2 }, "", hash);
    } else if (this.current.unit) {
      history.replaceState(history.state, "", hash);
    } else {
      this.unitSource = source?.closest("#unit-list") ? hash : null;
      // 直接打开子种族链接时没有站内来源，先把图鉴目录补到父级之前。
      if (!history.state?.origin) {
        this.origin = "#bestiary";
        this.offset = 0;
        history.replaceState(null, "", this.origin);
        history.pushState({ origin: this.origin, depth: 1, offset: 0 }, "", entry.hash);
      }
      history.pushState({ ...history.state, depth: 2 }, "", hash);
    }
    this.show({ entry, unit });
  }

  leave(parent = false) {
    const { entry, unit } = this.current;
    const depth = history.state?.depth;
    if (parent && unit) {
      if (depth) history.back();
      else {
        history.replaceState(null, "", entry.hash);
        this.show({ entry });
      }
    } else if (history.state?.origin && depth) history.go(-depth);
    else {
      history.replaceState(null, "", "#bestiary");
      route();
    }
  }

  show({ entry, unit }) {
    const dialog = this.dialog;
    const previous = this.current;
    if (dialog.open && !previous.unit) this.entryScroll = dialog.scrollTop;
    if (!dialog.open) {
      this.entryScroll = 0;
      this.unitSource = null;
    }
    this.current = { entry, unit };
    const name = unit?.name ?? entry.title;
    document.title = name + " · 生灵图鉴｜晴空纪";
    const wild = entry.group === "wild";
    $(".back-to-entry span:last-child", dialog).textContent = unit ? entry.title : "返回";
    const jump = $(".jump-to-unit", dialog);
    jump.hidden = Boolean(unit);
    const single = this.matchedUnit(entry);
    jump.replaceChildren(el("span", "个体图鉴 · " + (single && entry.units.length > 1 ? single.name : entry.units.length)),
      icon(single ? "ChevronRight" : "ArrowDown"));
    $(".entry-type", dialog).textContent = unit ? "个体图鉴　/　" + entry.title : "子种族图鉴　/　" + entry.category;
    $("#species-detail-title").textContent = name;
    $(".species-role", dialog).textContent = unit?.note ?? entry.role;
    const desc = $(".species-facts", dialog);
    desc.replaceChildren(...facts(unit
      ? [[wild ? "出没地" : "族群分布", entry.habitat], ["共通特征", entry.traits]]
      : [[wild ? "栖地" : "分布", entry.habitat], ["辨识", entry.traits],
         [wild ? "习性" : "生活", entry.behavior], [entry.id === "dragonkin" ? "待考" : "行旅见闻", entry.use]]));
    if (!unit && entry.areas.length) {
      const places = el("dd", "", "profile-regions");
      for (const region of entry.areas) {
        const link = el("a", region.name, "text-link");
        link.href = "#region-" + region.id;
        places.append(link);
      }
      const row = el("div");
      row.append(el("dt", "相关地域"), places);
      desc.append(row);
    }
    $(".entry-note", dialog)?.remove();
    if (unit && wild && entry.id !== "storm") desc.after(el("p", "个体别称用于辨认，不能据此判定它已受名。", "entry-note"));
    const art = unit?.file ?? entry.scene;
    const image = $(".book-picture img", dialog);
    image.alt = name + (unit ? "透明全身立绘" : "栖地插图");
    image.src = art;
    const file = $(".download-art", dialog);
    file.href = art;
    file.download = entry.title + (unit ? "-" + unit.name + ".png" : "-栖地.webp");
    $("span:last-child", file).textContent = unit ? "下载透明立绘 · PNG" : "下载栖地插图 · WebP";
    dialog.classList.toggle("unit-view", Boolean(unit));
    $(".units", dialog).hidden = Boolean(unit && entry.units.length === 1);
    $("#units-title").textContent = (unit ? "同族个体" : "个体图鉴") + " · " + entry.units.length;
    $("#unit-list").replaceChildren(...entry.units.map((person, i) => {
      const link = el("a");
      link.href = person.hash;
      if (unit === person) link.setAttribute("aria-current", "true");
      if (!unit && single === person && entry.units.length > 1) link.className = "matched";
      const thumb = el("img");
      thumb.alt = "";
      thumb.src = person.thumb;
      const caption = el("span", person.name);
      if (entry.units.length > 1) caption.prepend(el("small", pad(i + 1)));
      link.append(thumb, caption, icon("ChevronRight"));
      return link;
    }));
    if (!dialog.open) dialog.showModal();
    else $(".back-to-entry", dialog).focus({ preventScroll: true });
    const back = !unit && previous?.entry === entry && previous.unit;
    dialog.scrollTop = back ? this.entryScroll : 0;
    if (back) {
      const trigger = this.unitSource && $('#unit-list a[href="' + this.unitSource + '"]');
      (trigger || jump).focus({ preventScroll: true });
    }
  }
}

function bindHero() {
  const slides = [
    { place: "晴空大陆", destination: "#geography", line: "循着苍雪河，踏上九国的旅途。", cta: "探索世界", link: "#world", icon: "Compass" },
    { place: "星野大森林", destination: "#region-forest", line: "初冠古树下，林径通往精灵的故乡。", cta: "寻访精灵", link: "#species-elf", icon: "Trees" },
    { place: "暴风山", destination: "#region-storm-mountain", line: "山脚晴空万里，峰顶雷鸣不息。", cta: "遇见暴风龙", link: "#species-storm", icon: "BookOpen" }
  ];
  const hero = $(".hero");
  const images = $$(".hero-art img");
  const buttons = $$(".slider-picks button");
  const link = $("#hero-link");
  let index = 0;
  function show(n) {
    index = (n + slides.length) % slides.length;
    const slide = slides[index];
    const target = images[index];
    // 初次进入只加载首幅大图。下一幅就绪后再淡入。
    if (target.dataset.src) {
      const source = $("source", target.parentElement);
      source.srcset = source.dataset.srcset;
      target.src = target.dataset.src;
      delete target.dataset.src;
    }
    function display() {
      if (slide !== slides[index]) return;
      hero.dataset.slide = index;
      images.forEach((img, i) => {
        img.setAttribute("aria-hidden", String(i !== index));
        buttons[i].setAttribute("aria-pressed", String(i === index));
      });
      $("#hero-line").textContent = slide.line;
      $("#hero-place").textContent = slide.place;
      $(".hero-copy h1").hidden = index !== 0;
      $(".hero-name").hidden = index === 0;
      $(".hero-name").textContent = slide.place;
      $(".hero-en").textContent = ["EMPYREAN ERA", "STARWOOD FOREST", "STORM PEAK"][index];
      $(".hero-location").href = slide.destination;
      link.href = slide.link;
      link.replaceChildren(icon(slide.icon), el("span", slide.cta), icon("ArrowRight"));
    }
    if (target.complete) display();
    else target.addEventListener("load", display, { once: true });
  }
  $("#hero-prev").addEventListener("click", () => show(index - 1));
  $("#hero-next").addEventListener("click", () => show(index + 1));
  buttons.forEach((b, n) => b.addEventListener("click", () => show(n)));
  bindSlides(hero, change => show(index + change));
}

function bindPostcards() {
  const section = $(".home-landscape");
  const picture = $("img", section);
  const capitals = journey.realms.map(realm => ({
    realm, profile: world.realmProfiles[realm.id],
    city: journey.sites.find(site => site.realm === realm.id && site.kind === "capital").name
  }));
  let current = 0;
  function turn(step) {
    current = (current + step + capitals.length) % capitals.length;
    const { realm, city, profile } = capitals[current];
    const key = "realm-" + realm.id;
    const stem = "./assets/key-art/" + key;
    picture.srcset = stem + "-small.webp 1040w, " + stem + ".webp 1881w";
    picture.src = stem + ".webp";
    picture.alt = city + " · " + profile.theme;
    $("#postcard-realm").textContent = realm.name;
    $("#landscape-title").textContent = city;
    $("#postcard-text").textContent = profile.postcard;
    $(".light-link", section).href = "#" + key;
    $(".postcard-dial").textContent = pad(current + 1) + " / " + pad(capitals.length);
  }
  $("#postcard-prev").addEventListener("click", () => turn(-1));
  $("#postcard-next").addEventListener("click", () => turn(1));
  bindSlides(section, turn);
  turn(0);
}

function bindSlides(section, turn) {
  let x, y;
  section.addEventListener("keydown", e => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      turn(e.key === "ArrowRight" ? 1 : -1);
    }
  });
  section.addEventListener("touchstart", e => {
    x = e.touches[0].clientX;
    y = e.touches[0].clientY;
  }, { passive: true });
  section.addEventListener("touchend", e => {
    const dx = e.changedTouches[0].clientX - x;
    const dy = e.changedTouches[0].clientY - y;
    if (!e.touches.length && Math.abs(dx) > Math.max(60, 1.8 * Math.abs(dy))) turn(dx < 0 ? 1 : -1);
  }, { passive: true });
}
// 全站搜索按名称、别称、正文排序。结果链接直接落到对应图鉴、折叠项或章节。
function searchIndex() {
  const entries = [];
  function add(title, section, href, text = "", image = "", altNames = [], item = null) {
    entries.push({ title, section, href, image, item, label: normalizeAtlasText(title),
      aliases: altNames.map(normalizeAtlasText), text: normalizeAtlasText([title, section, text, ...altNames].join(" ")) });
  }
  for (const e of gallery.profiles) {
    add(e.title, "子种族图鉴", e.hash, e.terms, e.thumb, e.aliases);
    for (const u of e.units) add(u.name, "个体 · " + e.title, u.hash, u.note, u.thumb, [u.number]);
  }
  for (const r of world.regions) add(r.name, "地域", "#region-" + r.id,
    [r.overview, r.route, ...r.settlements, ...r.species, ...gallery.inRegion(r.id)].join(" "));
  for (const realm of journey.realms) add(realm.name, "国家", "#realm-" + realm.id,
    $("#realm-" + realm.id + " .settlement-summary").textContent, "./assets/key-art/realm-" + realm.id + "-small.webp");
  for (const site of journey.sites) add(site.name, "聚落与据点", "#site-" + site.id,
    [site.location, site.people, world.siteProfiles[site.id]].join(" "));
  for (const [hash, trail] of worldMap.trails) {
    add(trail.name, "陆路 · " + trail.label, hash, [...trail.names, ...trail.notes].join(" "));
  }
  for (const article of $$("#institutions .region-list article")) {
    add($("h4", article).textContent, "信仰与机构", "#" + article.id, $("p", article).textContent);
  }
  add("魔素源的成因", "世界设定", "#mana-origin", world.manaOrigin);
  for (const site of world.manaSites) add(site.title, "魔素源", "#mana-site-" + site.realm, site.description);
  for (const [category, list] of [
    ["货币", world.currencies], ["药品", world.medicines], ["装备", world.weaponTypes],
    ["作物", world.crops], ["树木", world.trees], ["农具", world.farmTools]
  ]) for (const item of list) {
    add(item.name, category, null, [item.role, ...item.facts.flat()].join(" "), item.pictures[0].src, [], item);
  }
  for (const rule of $$("#world .rule-card[id]")) add($("h4", rule).textContent, "世界设定", "#" + rule.id, $("p", rule).textContent);
  for (const [i, s] of world.loreSections.entries()) {
    add(s.title, "种族设定", "#lore-section-" + (i + 1), s.entries.map(e => e.title + " " + e.description).join(" "));
  }
  for (const panel of $$(".settings-panel")) {
    add($("h3", panel).textContent, "世界", "#" + panel.id,
      $(".rule-list,.settings-directory,.settlement-directory", panel) ? "" : panel.textContent);
  }
  for (const chapter of $$(".system-guide__chapter, .planning-topics article")) {
    const title = $("h2,h3", chapter).textContent;
    const section = chapter.closest("#systems") ? "系统" : chapter.closest("#planning") ? "企划" : "技术";
    add(title, section, "#" + chapter.id, chapter.textContent);
  }
  for (const topic of $$(".scene-studies article")) {
    const name = $("h3", topic).textContent;
    add(name + "路线白模", "场景与建筑", "#" + topic.id, topic.textContent, $("img", topic).src);
  }
  for (const [title, hash] of [["晴空大陆", "#world"], ["世界地图", "#geography"], ["生灵图鉴", "#bestiary"],
    ["游戏企划", "#planning"], ["系统策划方案", "#systems"], ["技术方案", "#technology"]]) {
    const intro = hash === "#geography" ? world.maps.map(m => m.title + m.caption).join(" ")
      : hash === "#planning" ? $(".planning-intro").textContent : hash === "#world" ? world.intro : "";
    add(title, "栏目", hash, intro);
  }
  return entries;
}

function bindSearch() {
  const dialog = $("#search-dialog"), input = $("#global-search"), list = $("#search-results");
  const all = searchIndex();
  const popular = ["#species-storm", "#region-forest", "#geography", "#companion-forms", "#scene-design"];
  const cap = 30;
  function draw() {
    const query = normalizeAtlasText(input.value);
    const terms = termsOf(query);
    const rank = record => record.label === query ? 0 : record.aliases.includes(query) ? 1 :
      record.label.startsWith(query) ? 2 : fits(record.label, terms) ? 3 :
        record.aliases.some(a => fits(a, terms)) ? 4 : 5;
    const matches = query
      ? all.filter(r => fits(r.text, terms)).sort((a, b) => rank(a) - rank(b))
      : popular.map(href => all.find(r => r.href === href));
    $("#search-count").textContent = query
      ? matches.length ? "找到 " + matches.length + " 项" + (matches.length > cap ? "，显示前 " + cap + " 项" : "")
        : "没有找到匹配的资料，请换个关键词。" : "推荐查阅";
    list.replaceChildren(...matches.slice(0, cap).map(record => {
      const a = el(record.item ? "button" : "a");
      if (record.item) {
        a.type = "button";
        a.setAttribute("aria-haspopup", "dialog");
        a.addEventListener("click", () => showItem(record.item, a));
      } else a.href = record.href;
      if (record.image) {
        const img = el("img");
        img.alt = "";
        img.loading = "lazy";
        img.src = record.image;
        a.append(img);
      } else a.append(icon("FileText"));
      a.append(el("strong", record.title), el("small", record.section), icon("ChevronRight"));
      return a;
    }));
    list.scrollTop = 0;
  }
  function open() {
    setMenu(false);
    draw();
    dialog.showModal();
    input.select();
  }
  input.addEventListener("input", draw);
  $("#open-search").addEventListener("click", open);
  document.addEventListener("keydown", e => {
    if (e.isComposing || $("dialog[open]") || e.target.matches("input,textarea,select,[contenteditable]")) return;
    if (e.key === "/" || ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k")) {
      e.preventDefault();
      open();
    }
  });
  dialog.addEventListener("keydown", e => {
    if (e.isComposing) return;
    if (e.key === "Enter" && e.target === input) {
      e.preventDefault();
      list.firstElementChild?.click();
    }
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const options = [input, ...list.children];
      const pos = options.indexOf(document.activeElement);
      options[(pos + (e.key === "ArrowDown" ? 1 : -1) + options.length) % options.length].focus();
    }
  });
  list.addEventListener("click", e => {
    if (e.target.closest("a") && !e.ctrlKey && !e.metaKey && !e.shiftKey) dialog.close();
  });
}

const pages = $$("[data-library-page]");
const pageNames = { home: "晴空纪 ｜ Empyrean Era", world: "晴空大陆", bestiary: "生灵图鉴",
  planning: "游戏企划", systems: "系统策划方案", technology: "技术方案" };
const header = $(".site-header");
let activePage;
function setMenu(open) {
  const toggle = $("#nav-toggle");
  header.classList.toggle("menu-open", open);
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-label", open ? "收起导航" : "展开导航");
  toggle.replaceChildren(icon(open ? "X" : "Menu"));
}
function syncHeader() {
  header.classList.toggle("solid", activePage?.id !== "home" || scrollY > 32);
}

function route() {
  const hash = location.hash;
  const book = gallery.routes.get(hash);
  const state = history.state;
  const section = book ? state?.origin ?? "#bestiary" : hash;
  const trail = worldMap.trails.has(section);
  const dest = trail ? $("#geography") : document.getElementById(section.slice(1)) || $("#home");
  const page = dest.closest("[data-library-page]") || $("#home");
  setMenu(false);
  for (const d of $$("dialog[open]")) {
    if (d !== gallery.dialog) d.close();
  }

  const returning = !book && gallery.dialog.open && gallery.origin === (hash || "#home");
  if (!book && gallery.dialog.open) {
    gallery.dialog.close();
    gallery.fromGrid = false;
  }
  pages.forEach(p => p.hidden = p !== page);
  for (const a of $$(".site-nav a")) {
    if (a.hash === "#" + page.id) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }
  activePage = page;
  syncHeader();
  if (trail) worldMap.showTrail(section);
  else if (dest.id === "geography" && worldMap.trailSelect.value) worldMap.showTrail("");
  const panel = dest.closest(".settings-panel");
  if (panel) {
    if (dest.closest("#lore-list") && atlas.loreSearch.value) {
      atlas.loreSearch.value = "";
      atlas.filterLore([]);
    }
    atlas.selectSetting(atlas.settingTabs.find(tab => tab.getAttribute("aria-controls") === panel.id));
  }
  const fold = dest.closest("details");
  if (fold) fold.open = true;

  if (book) {
    gallery.origin = state?.origin;
    gallery.offset = state?.offset;
    if (!gallery.dialog.open) window.scrollTo(0, gallery.offset || 0);
    gallery.show(book);
    return;
  }
  document.title = pageNames[page.id] + (page.id === "home" ? "" : "｜晴空纪");
  if (returning) {
    window.scrollTo(0, gallery.offset || 0);
    return;
  }
  if (page === dest || section === "#top" || section === "#main") {
    window.scrollTo(0, 0);
    page.focus({ preventScroll: true });
  } else {
    const target = panel === dest ? $(".settings-tabs") : dest;
    target.scrollIntoView({ block: "start" });
    if (panel === dest) {
      const selected = $('.settings-tabs [aria-selected="true"]');
      selected.scrollIntoView({ block: "nearest", inline: "nearest" });
      selected.focus({ preventScroll: true });
    } else {
      if (dest.tabIndex < 0) dest.tabIndex = -1;
      dest.focus({ preventScroll: true });
    }
  }
}

// 桌面目录与窄屏章节选择器共用链接，随正文滚动标出正在阅读的小节。
function bindContents(layout) {
  const aside = $(".guide-contents", layout);
  const select = $("select", aside);
  const entries = [];
  for (const nav of $$("nav", aside)) {
    const group = el("optgroup");
    group.label = $("h2", nav).textContent;
    for (const a of $$("a", nav)) {
      const target = document.getElementById(a.hash.slice(1));
      group.append(new Option(a.textContent, a.hash));
      entries.push({ a, target });
    }
    select.append(group);
  }
  select.addEventListener("change", () => {
    if (location.hash !== select.value) location.hash = select.value;
    else route();
  });
  let current, pending;
  function update() {
    pending = false;
    if (!layout.offsetHeight) return;
    const threshold = header.offsetHeight + 110;
    const atEnd = document.documentElement.scrollHeight - window.innerHeight - scrollY < 4;
    const next = atEnd ? entries.at(-1)
      : entries.findLast(({ target }) => target.getBoundingClientRect().top <= threshold) || entries[0];
    if (next === current) return;
    current?.a.removeAttribute("aria-current");
    current = next;
    next.a.setAttribute("aria-current", "location");
    select.value = next.a.hash;
    const top = next.a.getBoundingClientRect().top - aside.getBoundingClientRect().top;
    if (top < 0 || top + next.a.offsetHeight > aside.clientHeight) {
      aside.scrollTop += top - aside.clientHeight / 2;
    }
  }
  function schedule() {
    if (!pending) pending = requestAnimationFrame(update);
  }
  for (const event of ["scroll", "hashchange", "resize"]) window.addEventListener(event, schedule, { passive: true });
  schedule();
}

function bindNavigation() {
  history.scrollRestoration = "manual";
  window.addEventListener("hashchange", route);
  window.addEventListener("scroll", syncHeader, { passive: true });
  $(".skip-link").addEventListener("click", e => {
    e.preventDefault();
    setMenu(false);
    window.scrollTo(0, 0);
    activePage.focus({ preventScroll: true });
  });
  $("#nav-toggle").addEventListener("click", () => {
    const open = !header.classList.contains("menu-open");
    setMenu(open);
    if (open) $(".site-nav a").focus({ preventScroll: true });
  });
  document.addEventListener("focusin", e => {
    if (header.classList.contains("menu-open") && !header.contains(e.target)) setMenu(false);
  });
  document.addEventListener("click", e => {
    // 切换图标会替换原来的 SVG 节点，依据点击时的事件路径判断是否点到栏外。
    if (header.classList.contains("menu-open") && !e.composedPath().includes(header)) setMenu(false);
    const link = e.target.closest("a");
    if (!e.defaultPrevented && link?.hash && link.hash === location.hash && !gallery.routes.has(link.hash) &&
        !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      route();
    }
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && header.classList.contains("menu-open")) {
      setMenu(false);
      $("#nav-toggle").focus();
    }
  });
  $(".site-footer__top").addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
    activePage.focus({ preventScroll: true });
  });
}

// 初始化时先补足地名、章节和药品资料，再建检索索引和解析直达链接。
$$("[data-icon]").forEach(span => span.replaceWith(icon(span.dataset.icon)));
const gallery = new AtlasGallery();
const worldMap = new WorldMap(world.maps, journey);
const atlas = new EmpyreanAtlas(world, gallery, journey);
renderMedicineOrigins(world, journey.realms);
renderMedicineTable();
renderFieldGuide(world);
renderCalendar(world.calendar);
bindLandPreview();
$$(".damage-preview").forEach(bindDamagePreview);
$$(".rule-card").forEach((card, i) => card.id ||= "rule-" + (i + 1));
$$(".planning-topics article").forEach((topic, i) => topic.id = "topic-" + (i + 1));
$$("table").forEach(table => {
  const scroll = el("div", "", "table-scroll");
  scroll.tabIndex = 0;
  scroll.setAttribute("role", "region");
  scroll.setAttribute("aria-label", $("caption", table)?.textContent || "数据表格");
  table.replaceWith(scroll);
  scroll.append(table);
});
bindReferenceArchive();
bindViewers();
window.bindStudies();
bindHero();
bindPostcards();
bindNavigation();
$$(".guide-layout").forEach(bindContents);
bindSearch();
route();
