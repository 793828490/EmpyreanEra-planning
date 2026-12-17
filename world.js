// 地图、世界设定和系统规则。所有资料由本地脚本提供，打开文件即可查阅。
function atlasElement(tag, text = "", className = "") {
  // 资料中的特殊字符按文本显示。
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = className;
  return node;
}

/**
 * 归一化大小写与全半角，供检索词和索引统一比较。
 * @param {string} text 输入或待检索的内容。
 * @returns {string} 归一化后的文本。
 */
function normalizeAtlasText(text) {
  return text.normalize("NFKC").toLocaleLowerCase("zh-CN").trim();
}

// 地图专题、聚落贴纸和站内大图共用同一套地图坐标。
class WorldMap {
  /** @type {HTMLElement} 世界地图的专题面板。 */
  panel = document.querySelector("#geography .map-panel");
  /** @type {HTMLDialogElement} 显示大图的原生对话框。 */
  viewer = document.getElementById("map-viewer");
  /** @type {HTMLElement} 约束大图可用宽高的展示区。 */
  stage = this.viewer.querySelector(".map-viewer__stage");
  /** @type {HTMLElement} 缩览图和比例坐标覆盖层的共同容器。 */
  preview = this.panel.querySelector(".map-canvas");
  /** @type {HTMLElement} 大图和比例坐标覆盖层的共同容器。 */
  full = this.stage.querySelector(".map-canvas");
  /** @type {NodeListOf<HTMLAnchorElement>} 可打开所选专题大图的两个入口。 */
  links = this.panel.querySelectorAll(".map-frame, .map-panel__caption a");
  /** @type {HTMLElement} 地图图注中的当前专题标题。 */
  heading = this.panel.querySelector(".map-panel__caption h3");
  /** @type {HTMLElement} 存放专题切换按钮的控件组。 */
  choices = atlasElement("div", "", "map-choices");
  /** @type {HTMLElement} 可朗读的当前专题说明。 */
  note = atlasElement("p", "", "map-note");
  /** @type {HTMLElement} 邦域行旅图的道路图例。 */
  roadKey = atlasElement("ul", "", "map-road-key");
  trailBar = atlasElement("div", "", "trail-bar");
  trailSelect = atlasElement("select");
  trailStops = atlasElement("div", "", "trail-stops");
  trails = new Map();
  /** @type {HTMLElement} 大图工具栏中复用的道路图例。 */
  viewerKey;
  /** @type {object} 当前专题及其底图选项。 */
  activeMap;
  /** @type {Map<number, string>} 国家编号对应的首府称谓，和国家据点名录共用地图数据。 */
  capitalTitles;
  /** @type {HTMLButtonElement|null} 通过触屏或城镇名录展开名称的据点贴纸。 */
  tappedSticker = null;
  /** @type {Record<string, number>} 通用建筑和专属据点贴纸在雪碧图中的列号，从零开始。 */
  stickerColumns = {
    capital: 0, town: 1, village: 2, fort: 3, port: 4, camp: 5, tribe: 6,
    "forest-city": 7, "harbor-city": 8, "demon-caverns": 9, "tidal-ruins": 10, "wind-nests": 11,
    // 东麓古堡、羽人哨台、岩洞工坊与海岬渔村在图集末尾各占一格。
    "bell-castle": 12, watchtower: 13, workshop: 14, "fishing-huts": 15
  };
  /** @type {Record<string, string>} 以据点编号指定专属建筑图案，级别仍由据点类型决定。 */
  siteBuildings = {
    crown: "forest-city", anvil: "fort", sail: "harbor-city", sandfort: "fort",
    horn: "demon-caverns", tide: "tidal-ruins", nest: "wind-nests",
    duskbell: "bell-castle", fishing: "fishing-huts"
  };

  /**
   * 绑定专题切换、大图预览与点位名称交互。
   * @param {object[]} maps 按界面顺序排列的地图专题。
   * @param {object} atlas 邦域行旅图的聚落坐标和道路图例。
   */
  constructor(maps, atlas) {
    // 初始化首府称谓索引，让缩览和大图共用各国已有称谓。
    this.capitalTitles = new Map(atlas.realms.map((realm) => [realm.id, realm.capitalTitle ?? "首府"]));
    this.choices.setAttribute("role", "group");
    this.choices.setAttribute("aria-label", "世界地图专题");
    this.note.setAttribute("aria-live", "polite");
    this.roadKey.setAttribute("aria-label", "陆路图例");
    this.panel.prepend(this.choices, this.trailBar);
    this.panel.append(this.note);
    this.trailBar.append(this.trailSelect, this.roadKey, this.trailStops);
    this.trailSelect.setAttribute("aria-label", "在地图上查看陆路");
    this.trailSelect.append(new Option("全部陆路（" + atlas.trails.length + "）", ""));
    this.trailStops.setAttribute("aria-live", "polite");
    const towns = new Map(atlas.sites.map(s => [s.id,s.name]));

    // 图例只在合并后的专题里出现，颜色与底图从同一数据源读取。
    for (const [kind, label] of Object.entries({ main: "大路", minor: "小路", hidden: "隐秘荒路" })) {
      const entry = atlasElement("li", label);
      entry.dataset.kind = kind;
      entry.style.setProperty("--route-color", atlas.roads[kind].color);
      this.roadKey.append(entry);
      const options = atlasElement("optgroup");
      options.label = label;
      for (const path of atlas.trails.filter(p => p.kind === kind)) {
        const hash = "#road-" + path.id;
        const names = path.stops.map(id => towns.get(id) || atlas.junctions[id]);
        this.trails.set(hash, { ...path, names, label, color: atlas.roads[kind].color });
        options.append(new Option(path.name, hash));
      }
      this.trailSelect.append(options);
    }
    // 打开大图后仍可就近辨认道路类型。
    this.viewerKey = this.roadKey.cloneNode(true);
    this.viewerTrail = atlasElement("span", "", "viewer-trail");
    this.viewer.querySelector(".map-viewer__toolbar").append(this.viewerKey, this.viewerTrail);
    this.trailSelect.addEventListener("change", () => {
      const hash = this.trailSelect.value;
      this.showTrail(hash);
      history.replaceState(null, "", hash || "#geography");
    });

    for (const map of maps) {
      const button = atlasElement("button", map.label, "filter-button");
      button.type = "button";
      button.value = map.label;
      button.addEventListener("click", () => {
        if (!map.showSettlements && this.trails.has(location.hash)) history.replaceState(null, "", "#geography");
        this.activate(map, atlas.sites);
      });
      this.choices.append(button);
    }
    this.activate(maps[0], atlas.sites);

    for (const link of this.links) {
      link.setAttribute("aria-haspopup", "dialog");
      link.addEventListener("click", (event) => {
        // 保留浏览器打开原图的快捷操作。
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        // 缩览入口打开当前专题，保留返回时的原阅读位置。
        this.openViewer(this.activeMap, atlas.sites, link);
      });
    }
    this.viewer.addEventListener("click", (event) => {
      // 仅大图四周的留白用于关闭，图内的建筑可独立操作。
      if (event.target === this.stage || event.target === this.viewer) this.viewer.close();
    });
    // 从名录打开时保留定位，读者在大图内主动移向其他建筑后交还悬停控制。
    this.full.addEventListener("pointerover", (event) => {
      if (this.tappedSticker && event.pointerType === "mouse" && this.viewer.contains(event.relatedTarget)
          && event.target.closest(".map-sticker")) this.setTappedSticker(null);
    });
    // 键盘切换到建筑时，只展示当前焦点对应的名称。
    this.full.addEventListener("focusin", (event) => {
      if (event.target.matches(".map-sticker:focus-visible")) this.setTappedSticker(null);
    });

    // 名录只定位到带建筑的专题，不改变读者原先选中的缩览图。
    const journeyMap = maps.find((map) => map.showSettlements);
    this.journeyMap = journeyMap;
    this.sites = atlas.sites;
    // 复用地图的点击委托，名录无需为每个据点分别添加监听。
    document.addEventListener("click", (event) => {
      // 名录按钮携带地图编号，大图打开后直接标出对应建筑。
      const locator = event.target.closest("[data-locate-site]");
      if (locator) {
        this.openViewer(journeyMap, atlas.sites, locator, locator.dataset.locateSite);
        return;
      }
      const sticker = event.target.closest(".map-sticker");
      // 旧版触屏浏览器的点击事件没有 pointerType，按输入设备能力判定。
      const tapped = sticker && event.detail > 0 && (event.pointerType
        ? event.pointerType === "touch" || event.pointerType === "pen"
        : window.matchMedia("(hover: none)").matches);
      const next = tapped && sticker !== this.tappedSticker ? sticker : null;
      this.setTappedSticker(next);
    });
    this.viewer.addEventListener("close", () => this.setTappedSticker(null));
  }

  // 一条陆路可以经过几个驿站。路口只标名称，不给它虚构城镇档案。
  showTrail(hash) {
    this.activate(this.journeyMap, this.sites);
    this.trailSelect.value = hash;
    const trail = this.trails.get(hash);
    this.roadKey.hidden = Boolean(trail);
    this.trailStops.hidden = !trail;
    this.trailStops.replaceChildren();
    this.note.textContent = trail?.notes.join("") || this.journeyMap.caption;
    if (trail) {
      this.trailStops.append(atlasElement("strong", trail.label));
      trail.stops.forEach((id,i) => {
        const site = this.sites.some(s => s.id === id);
        const stop = atlasElement(site ? "a" : "span", trail.names[i], site ? "text-link" : "");
        if (site) stop.href = "#site-" + id;
        this.trailStops.append(stop);
      });
    }
    this.trace(this.preview, trail);
  }

  // 高亮线和原图使用同一组折点，放大、平移后依然经过对应据点。
  trace(canvas, trail) {
    const layer = canvas.querySelector(".map-markers");
    layer.querySelector("svg")?.remove();
    layer.classList.toggle("tracing", Boolean(trail));
    for (const sticker of layer.querySelectorAll(".map-sticker")) {
      sticker.classList.toggle("en-route", Boolean(trail?.stops.includes(sticker.dataset.site)));
    }
    if (!trail) return;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("viewBox", "0 0 " + this.journeyMap.width + " " + this.journeyMap.height);
    for (const color of ["#112635", trail.color]) {
      const line = document.createElementNS(svg.namespaceURI, "polyline");
      line.setAttribute("points", trail.points);
      line.setAttribute("stroke", color);
      svg.append(line);
    }
    layer.prepend(svg);
  }

  /**
   * 打开专题大图，从城镇名录进入时同时点亮目标建筑与地名。
   * @param {object} map 要在大图中显示的专题。
   * @param {object[]} sites 与缩览共用的据点坐标。
   * @param {HTMLElement} trigger 关闭大图后恢复焦点的入口。
   * @param {string} [siteId] 名录选中的据点编号，普通看图时省略。
   */
  openViewer(map, sites, trigger, siteId) {
    this.drawCanvas(this.full, map, sites);
    const trail = map.showSettlements && !siteId && this.trails.get(this.trailSelect.value);
    this.viewerKey.hidden = !map.showSettlements || Boolean(trail);
    this.viewerTrail.hidden = !trail;
    if (trail) {
      this.viewerTrail.textContent = trail.name + " · " + trail.label;
      this.trace(this.full, trail);
    }
    this.viewer.querySelector(".map-viewer__return").textContent = siteId ? "返回名录" : "返回地图";
    trigger.focus({ preventScroll: true });
    this.viewer.showModal();
    if (siteId) {
      // 只查找大图里的同编号贴纸，避免误选缩览中的建筑。
      const target = this.full.querySelector(`[data-site="${CSS.escape(siteId)}"]`);
      this.setTappedSticker(target);
      if (this.stage.clientWidth < 850) setViewerScale(this.viewer, true);
      target?.scrollIntoView({ inline: "center", block: "center" });
    }
  }

  /**
   * 显示当前专题并更新图注、图例和打开大图的入口。
   * @param {object} map 当前地图专题。
   * @param {object[]} sites 所有据点的百分比坐标。
   */
  activate(map, sites) {
    if (map === this.activeMap) return;
    this.activeMap = map;
    this.setTappedSticker(null);
    this.drawCanvas(this.preview, map, sites);
    this.heading.textContent = map.title;
    this.note.textContent = map.caption;
    this.trailBar.hidden = !map.showSettlements;
    this.trailSelect.value = "";
    this.roadKey.hidden = false;
    this.trailStops.hidden = true;
    for (const link of this.links) link.href = "./assets/map/" + map.image;
    this.links[0].setAttribute("aria-label", "打开" + map.title + "大图");
    for (const button of this.choices.children) {
      button.setAttribute("aria-pressed", String(button.value === map.label));
    }
  }

  /**
   * 更新底图和比例覆盖层，缩览与大图使用同样的点位转换。
   * @param {HTMLElement} canvas 图像及覆盖层的共同容器。
   * @param {object} map 地图文件、图像尺寸及标注选项。
   * @param {object[]} sites 邦域行旅图的据点列表。
   */
  drawCanvas(canvas, map, sites) {
    const image = canvas.querySelector("img");
    const path = "./assets/map/" + map.image;
    image.width = map.width;
    image.height = map.height;
    image.alt = map.alt;
    if (image.getAttribute("src") !== path) image.src = path;
    canvas.style.setProperty("--map-ratio", map.width / map.height);
    canvas.style.setProperty("--map-width", map.width + "px");

    // 只为当前专题添加匹配的标注，图像可在切换专题时由浏览器缓存。
    canvas.querySelector(".map-markers")?.remove();
    if (!map.showSettlements && !map.markers?.length) return;
    const overlay = atlasElement("div", "", "map-markers");
    if (map.showSettlements) {
      // 缩览和大图各设置一次总列数，样式按列号计算贴纸位置。
      overlay.style.setProperty("--sticker-columns", Object.keys(this.stickerColumns).length);
      for (const site of sites) overlay.append(this.drawSticker(site));
    } else {
      for (const point of map.markers) {
        const pin = atlasElement("span", point.label, "map-pin");
        pin.style.left = point.x + "%";
        pin.style.top = point.y + "%";
        overlay.append(pin);
      }
    }
    canvas.append(overlay);
  }

  /**
   * 构建据点贴纸，使鼠标、键盘和触屏都可查看名称及首府称谓。
   * @param {{id:string,name:string,kind:string,realm:number|null,x:number,y:number}} site 据点名称、级别、所属国家和相对坐标，归属待定时国家编号为空。
   * @returns {HTMLButtonElement} 以建筑底部为坐标锚点的贴纸。
   */
  drawSticker(site) {
    const sticker = atlasElement("button", "", "map-sticker");
    sticker.type = "button";
    // 首府在名称后注明具体称谓，视觉标签和读屏名称保持一致。
    const capitalTitle = site.kind === "capital" ? this.capitalTitles.get(site.realm) ?? "首府" : "";
    sticker.setAttribute("aria-label", capitalTitle ? site.name + " · " + capitalTitle : site.name);
    sticker.setAttribute("aria-pressed", "false");
    sticker.style.left = site.x + "%";
    sticker.style.top = site.y + "%";
    sticker.dataset.kind = site.kind;
    // 名录按唯一编号定位，地名调整后仍能找到原据点。
    sticker.dataset.site = site.id;
    // 靠近图边的名称向图内展开，避免提示被边框挡住。
    if (site.x > 85) sticker.dataset.align = "end";
    if (site.x < 12) sticker.dataset.align = "start";
    if (site.y < 13) sticker.dataset.side = "below";
    // 专属图案按据点编号选取，普通据点直接使用对应类型的建筑。
    const building = this.siteBuildings[site.id] ?? site.kind;
    sticker.dataset.building = building;
    sticker.style.setProperty("--sticker-column", this.stickerColumns[building]);
    const name = atlasElement("span", site.name, "map-sticker__name");
    if (capitalTitle) name.append(atlasElement("small", " · " + capitalTitle, "map-sticker__role"));
    name.setAttribute("aria-hidden", "true");
    sticker.append(name);
    return sticker;
  }

  /**
   * 同步触屏或名录选中的据点名称，并收起原先选中的名称。
   * @param {HTMLButtonElement|null} sticker 新选中的贴纸，空值表示收起。
   */
  setTappedSticker(sticker) {
    if (this.tappedSticker === sticker) return;
    this.tappedSticker?.setAttribute("aria-pressed", "false");
    sticker?.setAttribute("aria-pressed", "true");
    this.tappedSticker = sticker;
  }
}

// 世界设定按地域、国家城镇及种族分栏，通过图鉴入口打开已收录的生物。
class EmpyreanAtlas {
  /** @type {object} 地图、地域及文字设定的数据。 */
  world;
  /** @type {AtlasGallery} 地域条目引用的图鉴。 */
  gallery;
  /** @type {HTMLButtonElement[]} 设定页的分类标签，按界面顺序排列。 */
  settingTabs = Array.from(document.querySelectorAll(".settings-tabs [role=tab]"));
  /** @type {HTMLInputElement} 种族设定区专用搜索框。 */
  loreSearch = document.querySelector("#lore-search");
  /** @type {HTMLElement} 设定区内显示的文字检索结果数量。 */
  loreResult = document.querySelector("#lore-meta");
  /** @type {Array<{panel: HTMLDetailsElement, rows: Array<{node: HTMLElement, terms: string}>, openBeforeSearch: boolean|null}>} 文字条目的搜索索引及分组展开状态。 */
  loreGroups = [];
  /** @type {Record<string, string>} 据点类型在档案中使用的通用中文名称。 */
  siteKindNames = {
    capital: "首府", town: "城镇", village: "村落", fort: "堡垒", port: "港口", camp: "营地或驿站",
    tribe: "部落驻地", watchtower: "哨台", workshop: "工坊"
  };

  /**
   * 挂载世界设定和种族规则，绑定设定区交互。
   * @param {object} world 地域及文字设定的数据。
   * @param {AtlasGallery} gallery 用于打开地域相关图鉴的组件。
   * @param {object} atlas 各国及其聚落的名称、归属和族群。
   */
  constructor(world, gallery, atlas) {
    this.world = world;
    this.gallery = gallery;
    this.drawWorld(atlas);
    this.drawCurrencies();
    this.drawManaSources(atlas.realms);
    this.drawSettlementDirectory(atlas);
    this.drawLore(world.loreSections);
    // 设定检索与图鉴检索各自生效，切换时保留两处的阅读状态。
    this.filterLore([]);
    this.loreSearch.addEventListener("input", () => {
      // 单次输入分词后，复用预先整理的文字索引。
      const terms = normalizeAtlasText(this.loreSearch.value).split(/\s+/).filter(Boolean);
      this.filterLore(terms);
    });
    this.bindSettingTabs();
  }

  /** 绑定设定标签的点击、方向键和已有的深链接。 */
  bindSettingTabs() {
    // 各分类共用的「世界设定」章首，滚动时沿用其吸顶栏间距。
    for (const [index, tab] of this.settingTabs.entries()) {
      tab.addEventListener("click", () => {
        const hash = "#" + tab.getAttribute("aria-controls");
        if (location.hash === hash) document.querySelector(".settings-tabs").scrollIntoView();
        else location.hash = hash;
      });
      tab.addEventListener("keydown", (event) => {
        // 方向键循环浏览小标签，首尾键直接跳到两端。
        const count = this.settingTabs.length;
        let selected = index;
        if (event.key === "ArrowRight") selected = (index + 1) % count;
        else if (event.key === "ArrowLeft") selected = (index + count - 1) % count;
        else if (event.key === "Home") selected = 0;
        else if (event.key === "End") selected = count - 1;
        else return;
        event.preventDefault();
        const destination = this.settingTabs[selected];
        destination.click();
        // 键盘切换时只转移焦点，避免浏览器再次滚动遮住章首。
        destination.focus({ preventScroll: true });
      });
    }
  }

  /**
   * 切换设定阅读区，并同步键盘焦点入口。
   * @param {HTMLButtonElement} tab 当前选中的设定标签。
   */
  selectSetting(tab) {
    for (const item of this.settingTabs) {
      // 同一时刻只显示与当前标签对应的分区。
      const selected = item === tab;
      item.setAttribute("aria-selected", String(selected));
      item.tabIndex = selected ? 0 : -1;
      document.getElementById(item.getAttribute("aria-controls")).hidden = !selected;
    }
  }

  /** 填充世界背景、各类规则与地域图鉴入口。 */
  drawWorld(atlas) {
    const world = this.world;
    const siteIds = new Map(atlas.sites.map(s => [s.name, s.id]));
    document.querySelector("#world-summary").replaceChildren(atlasElement("p", world.intro));

    // 地域先显示标题，展开后再阅读正文、路线和对应图鉴。
    const regions = world.regions.map((region) => {
      const card = atlasElement("details", "", "archive-fold");
      card.id = "region-" + region.id;
      const content = atlasElement("div", "", "region-description");
      content.append(atlasElement("p", region.overview));
      // 展示已有的聚落名，便于对照所属地域与交通说明。
      if (region.settlements.length) {
        const sites = atlasElement("p", "聚落 · ", "region-route");
        for (const [i, name] of region.settlements.entries()) {
          if (i) sites.append("、");
          const link = atlasElement("a", name, "text-link");
          link.href = "#site-" + siteIds.get(name);
          sites.append(link);
        }
        content.append(sites);
      }
      if (region.route) content.append(atlasElement("p", region.route, "region-route"));
      // 没有图鉴条目的地区不生成空的链接区域。
      const species = [...new Set([...region.species, ...this.gallery.inRegion(region.id)])];
      if (species.length) {
        const related = atlasElement("div", "", "region-links");
        for (const name of species) {
          const button = atlasElement("button", name, "region-species");
          button.type = "button";
          button.setAttribute("aria-haspopup", "dialog");
          // 地域图鉴使用设定名称作为条目索引。
          button.addEventListener("click", () => this.gallery.openRecord(name, button));
          related.append(button);
        }
        content.append(related);
      }
      card.append(atlasElement("summary", region.name), content);
      return card;
    });
    document.querySelector("#regions-list").replaceChildren(...regions);

    // 基本法则、职业和隐性设定沿用同一套规则卡片。
    this.drawRuleCards("rules-list", world.rules);
    this.drawRuleCards("profession-list", world.professionRules);
    this.drawRuleCards("hidden-rule-list", world.hiddenRules);
  }

  /**
   * 按数据中的顺序展示同一分区的规则卡片。
   * @param {string} listId 卡片容器的元素 ID。
   * @param {Array<{title: string, description: string}>} rules 分区内的规则标题和正文。
   */
  drawRuleCards(listId, rules) {
    const cards = rules.map((rule) => {
      const card = atlasElement("article", "", "rule-card");
      card.append(atlasElement("h4", rule.title), atlasElement("p", rule.description));
      return card;
    });
    document.getElementById(listId).replaceChildren(...cards);
  }

  /** 货币条目和物品详情使用相同的图标与说明。 */
  drawCurrencies() {
    const { currencies, coinExchange, magicDevices } = this.world;
    document.getElementById("coin-exchange").textContent = coinExchange;
    const list = document.getElementById("currency-list");
    for (const item of currencies) {
      const card = atlasElement("article", "", "currency-card");
      const button = atlasElement("button");
      button.type = "button";
      button.setAttribute("aria-haspopup", "dialog");
      button.setAttribute("aria-label", "查看" + item.name + "详情");
      const icon = atlasElement("img");
      icon.alt = "";
      icon.src = item.pictures[0].src;
      button.append(icon);
      button.addEventListener("click", () => showItem(item, button));
      const text = atlasElement("div");
      text.append(atlasElement("h4", item.name), atlasElement("p", item.role));
      const usage = item.facts.find(([label]) => label === "用途");
      if (usage) text.append(atlasElement("p", usage[1]));
      card.append(button, text);
      list.append(card);
    }
    document.getElementById("magic-devices").append(
      atlasElement("h4", magicDevices.title), atlasElement("p", magicDevices.description)
    );
  }

  /** 三处魔素源按所在国家关联名录，与各国档案共用同一份描述。 */
  drawManaSources(realms) {
    document.getElementById("mana-origin").textContent = this.world.manaOrigin;
    const list = document.getElementById("mana-sites");
    for (const site of this.world.manaSites) {
      const realm = realms.find(({ id }) => id === site.realm);
      const row = atlasElement("div");
      row.id = "mana-site-" + site.realm;
      const term = atlasElement("dt", site.title);
      const link = atlasElement("a", realm.name, "text-link");
      link.href = "#realm-" + realm.id;
      term.append(link);
      row.append(term, atlasElement("dd", site.description));
      list.append(row);
    }
    this.drawRuleCards("mana-ecology", this.world.manaEcology);
  }

  /**
   * 按地图归属展示各国城镇、独立据点和归属待定的聚落。
   * @param {object} atlas 邦域行旅图中的国家列表及完整据点名录。
   */
  drawSettlementDirectory(atlas) {
    const directory = document.querySelector("#settlement-directory");
    // 归属待定的聚落暂列于其他据点，不为其指定国家。
    const sitesByRealm = new Map([[0, []], ...atlas.realms.map((realm) => [realm.id, []])]);
    for (const site of atlas.sites) sitesByRealm.get(site.realm ?? 0).push(site);

    const countries = atlasElement("div", "", "settings-directory");
    for (const realm of atlas.realms) {
      const sites = sitesByRealm.get(realm.id);
      const capital = sites.find((site) => site.kind === "capital");
      const profile = this.world.realmProfiles[realm.id];
      const group = atlasElement("details", "", "archive-fold settlement-realm");
      group.id = "realm-" + realm.id;
      group.style.setProperty("--realm-color", realm.color);
      const heading = atlasElement("summary", "", "realm-heading");
      heading.append(atlasElement("span", realm.name), atlasElement("small", profile.theme));
      if (capital) {
        // 以首府坐标取景，标题右侧展示该地的地形底图。
        heading.style.setProperty("--terrain-position", capital.x + "% " + capital.y + "%");
        heading.append(atlasElement("span", capital.name, "realm-capital"));
      }
      const content = atlasElement("div", "", "settlement-summary");
      if (capital) {
        const scene = atlasElement("figure", "", "realm-scene");
        const expand = atlasElement("button");
        expand.type = "button";
        expand.dataset.art = group.id;
        expand.setAttribute("aria-label", "放大" + capital.name + "街景");
        expand.setAttribute("aria-haspopup", "dialog");
        const picture = atlasElement("img");
        picture.width = 1040;
        picture.height = 462;
        picture.loading = "lazy";
        picture.src = "./assets/key-art/" + group.id + "-small.webp";
        picture.alt = capital.name + "街景";
        expand.append(picture, icon("Expand"));
        const caption = atlasElement("figcaption");
        caption.append(atlasElement("strong", capital.name + " · 街景构想"), profile.approach);
        const study = atlasElement("button", "", "realm-study");
        study.type = "button";
        study.dataset.study = group.id;
        study.dataset.title = capital.name;
        study.setAttribute("aria-haspopup", "dialog");
        study.setAttribute("aria-label", "查看" + capital.name + "路线白模");
        study.append(icon("Box"), "查看路线白模");
        caption.append(study);
        const shortcut = atlasElement("a", capital.name);
        shortcut.href = "#" + group.id;
        document.getElementById("study-capitals").append(shortcut);
        scene.append(expand, caption);
        content.append(scene);
      }
      content.append(atlasElement("p", profile.overview));
      const source = this.world.manaSites.find((site) => site.realm === realm.id);
      if (source) content.append(atlasElement("p", source.description));
      if (profile.craft) content.append(atlasElement("p", profile.craft.description));
      content.append(atlasElement("p", profile.local));
      if (profile.pharmacy) content.append(drawPharmacy(profile.pharmacy));
      group.append(heading, content, this.drawSettlementEntries(sites, realm.capitalTitle));
      countries.append(group);
    }
    const independent = atlasElement("details", "", "archive-fold settlement-realm");
    independent.id = "realm-0";
    independent.append(
      atlasElement("summary", "野外村镇与独立据点"),
      atlasElement("p", "国界以外，独立港镇自理商事，部落各守水源与猎场。商队离开各国巡防的路段后，往往要另雇护卫或请当地人带路。", "settlement-summary"),
      this.drawSettlementEntries(sitesByRealm.get(0))
    );
    directory.append(
      atlasElement("h4", "九国疆域与城镇", "settlement-heading"),
      countries,
      atlasElement("h4", "其他聚落与据点", "settlement-heading"),
      independent
    );
  }

  /**
   * 按地图编号生成可定位的据点名录，名称、级别和族群沿用地图资料。
   * @param {object[]} sites 某个国家或独立分类下的据点。
   * @param {string} capitalTitle 当地首府的特别称谓，例如圣都或议都。
   * @returns {HTMLDListElement} 当前分组的据点说明。
   */
  drawSettlementEntries(sites, capitalTitle = "首府") {
    const entries = atlasElement("dl", "", "lore-definitions settlement-entries");
    for (const site of sites) {
      // 每条记录分别展示定位入口、据点类型、居民和地方说明。
      const row = atlasElement("div");
      row.id = "site-" + site.id;
      // 据点名称与副标题组合为定义列表中的术语。
      const term = atlasElement("dt");
      // 按钮与大图贴纸使用同一编号，支持键盘、鼠标和触屏定位。
      const locator = atlasElement("button", site.name, "settlement-locator");
      locator.type = "button";
      locator.dataset.locateSite = site.id;
      locator.setAttribute("aria-haspopup", "dialog");
      locator.setAttribute("aria-controls", "map-viewer");
      locator.setAttribute("aria-label", site.name + "，在邦域行旅图中定位");
      // 都城保留各国专用头衔，其余据点直接显示建筑类型。
      const role = site.kind === "capital" ? capitalTitle : this.siteKindNames[site.kind];
      term.append(locator, atlasElement("small", role + " · " + site.people));
      row.append(term, atlasElement("dd", this.world.siteProfiles[site.id]));
      entries.append(row);
    }
    return entries;
  }

  /**
   * 分布记录以大种族为题，每一支都能独立打开对应图鉴。
   * @param {object} entry 可按族名关联，或在 profiles 中指明子种族编号。
   * @returns {HTMLElement} 带分支插图的定义列表项。
   */
  drawLoreProfiles(entry) {
    const links = atlasElement("dd", "", "lore-profiles");
    const profiles = this.gallery.profiles.filter(item => entry.profiles
      ? entry.profiles.includes(item.id) : item.race === entry.title || item.name === entry.title);
    for (const profile of profiles) {
      const link = atlasElement("a");
      link.href = profile.hash;
      link.setAttribute("aria-haspopup", "dialog");
      link.setAttribute("aria-label", "查看" + profile.title + "图鉴");
      const image = atlasElement("img");
      image.alt = "";
      image.loading = "lazy";
      image.src = profile.thumb;
      link.append(image, atlasElement("span", profile.title));
      links.append(link);
    }
    return links;
  }

  /**
   * 生成可检索的种族设定，并将共用条目同步到对应的系统方案章节。
   * @param {Array<{title: string, showProfiles?: boolean, systemChapter?: string, entries: Array<{title: string, description: string}>}>} sections 按阅读顺序排列的设定分组，systemChapter 为关联的系统章节 ID。
   */
  drawLore(sections) {
    // 文字设定目录，分组只在页面初始化时创建。
    const list = document.querySelector("#lore-list");
    for (const section of sections) {
      // 原生折叠面板支持鼠标和键盘，标题始终可见。
      const panel = atlasElement("details", "", "archive-fold");
      // 同一分组的术语和释义共用一个定义列表。
      panel.id = "lore-section-" + (this.loreGroups.length + 1);
      const definitions = atlasElement("dl", "", "lore-definitions");
      // 索引保留条目节点，搜索时只更新可见性。
      const rows = section.entries.map((entry) => {
        // 名称与释义一起筛选，保持定义列表的语义完整。
        const node = atlasElement("div");
        node.append(atlasElement("dt", entry.title), atlasElement("dd", entry.description));
        if (section.showProfiles) {
          const links = this.drawLoreProfiles(entry);
          if (links.childElementCount) node.append(links);
        }
        definitions.append(node);
        return { node, terms: normalizeAtlasText([section.title, node.textContent].join(" ")) };
      });
      const heading = atlasElement("summary", section.title);
      if (section.showProfiles) heading.append(atlasElement("small", "选择插图查看图鉴", "lore-hint"));
      panel.append(heading, definitions);
      list.append(panel);
      // 检索仅控制种族页的条目显隐，系统方案保留一份完整的定义列表。
      if (section.systemChapter) {
        document.getElementById(section.systemChapter).append(definitions.cloneNode(true));
      }
      this.loreGroups.push({ panel, rows, openBeforeSearch: null });
    }
  }

  /**
   * 展开含搜索结果的设定分组，清空搜索后恢复读者原有的展开状态。
   * @param {string[]} terms 已归一化的搜索词，空数组表示显示全部。
   */
  filterLore(terms) {
    let total = 0;
    for (const group of this.loreGroups) {
      let visible = 0;
      for (const row of group.rows) {
        row.node.hidden = !terms.every((term) => row.terms.includes(term));
        if (!row.node.hidden) visible++;
      }
      group.panel.hidden = visible === 0;
      if (terms.length) {
        group.openBeforeSearch ??= group.panel.open;
        group.panel.open = visible > 0;
      } else if (group.openBeforeSearch !== null) {
        group.panel.open = group.openBeforeSearch;
        group.openBeforeSearch = null;
      }
      total += visible;
    }
    // 零匹配时保留章节标题、检索框及左栏锚点，方便直接修改查询。
    this.loreResult.textContent = total ? "设定 " + total + " 条" : "暂无匹配的文字设定。";
  }

}



function drawPharmacy(records) {
  const list = atlasElement("ul", "", "pharmacy-list");
  const tones = document.querySelectorAll("#quality-ranks .quality-scale li");
  for (const { grade, items, status } of records) {
    const row = atlasElement("li");
    const rank = atlasElement("strong", grade + "档");
    rank.dataset.tone = tones[medicineGrades.indexOf(grade)].dataset.tone;
    row.append(rank, atlasElement("span", items.join("、")), atlasElement("small", status));
    list.append(row);
  }
  return list;
}

// 在全站检索建索引前汇入产地，按国家、药名或供应情况都能检索到相应药品。
function renderMedicineOrigins(world, realms) {
  const list = document.querySelector("#medicine-origins dl");
  for (const realm of realms) {
    const { pharmacy } = world.realmProfiles[realm.id];
    if (!pharmacy) continue;
    const row = atlasElement("div");
    const term = atlasElement("dt");
    const link = atlasElement("a", realm.name, "text-link");
    link.href = "#realm-" + realm.id;
    term.append(link);
    const supply = atlasElement("dd");
    supply.append(drawPharmacy(pharmacy));
    row.append(term, supply);
    list.append(row);
    for (const { grade, items, status } of pharmacy) {
      for (const name of items) {
        const medicine = medicines.find((item) => item.name === name);
        medicine.facts.push([realm.name, grade + "档 · " + status]);
      }
    }
  }
}

// 药效表的列头直接打开对应药品详情，保留当前系统章节的阅读位置。
function renderMedicineTable() {
  const table = document.querySelector(".medicine-table");
  for (const medicine of medicines) {
    const heading = atlasElement("th");
    heading.scope = "col";
    const button = atlasElement("button");
    button.type = "button";
    button.setAttribute("aria-haspopup", "dialog");
    const image = atlasElement("img");
    image.src = medicine.pictures[0].src;
    image.alt = "";
    button.append(image, atlasElement("span", medicine.name));
    button.addEventListener("click", () => showItem(medicine, button));
    heading.append(button);
    table.tHead.rows[0].append(heading);
  }
  const tones = document.querySelectorAll("#quality-ranks .quality-scale li");
  medicineGrades.forEach((grade, i) => {
    const row = table.tBodies[0].insertRow();
    const heading = atlasElement("th", grade);
    heading.scope = "row";
    heading.dataset.tone = tones[i].dataset.tone;
    row.append(heading);
    for (const medicine of medicines) row.insertCell().textContent = medicine.rates[i] + "%";
  });
}

// 图录、技能表与收成表中的物品都指向同一份可检索的道具资料。
function renderFieldGuide(world) {
  function itemLink(item) {
    const button = atlasElement("button", "", "item-link");
    button.type = "button";
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-label", "查看" + item.name + "详情");
    const image = atlasElement("img");
    image.alt = "";
    image.loading = "lazy";
    image.src = item.pictures[0].src;
    button.append(image, atlasElement("span", item.name));
    button.addEventListener("click", () => showItem(item, button));
    return button;
  }

  for (const [id, items] of [
    ["weapon-list", world.weaponTypes], ["crop-list", world.crops],
    ["tree-list", world.trees], ["tool-list", world.farmTools]
  ]) {
    const list = document.getElementById(id);
    for (const item of items) {
      const button = itemLink(item);
      if (item.stages) {
        const days = (item.repeat ? "首熟 " : "") + item.days + " 天";
        button.append(atlasElement("small", days + " · " + item.amount + " " + item.unit));
      }
      list.append(button);
    }
  }

  function describeItem(item, skills) {
    const row = atlasElement("div");
    const term = atlasElement("dt");
    term.append(itemLink(item));
    const description = atlasElement("dd", item.role);
    for (const [label, text] of skills) {
      const skill = atlasElement("p");
      skill.append(atlasElement("strong", label), text);
      description.append(skill);
    }
    row.append(term, description);
    return row;
  }
  document.getElementById("weapon-catalog").append(...world.weaponTypes.map(item => describeItem(item, item.facts)));
  document.getElementById("tool-catalog").append(...world.farmTools.map(item => describeItem(item, [])));
  const minerals = document.getElementById("mining-yields");
  for (const [name, chance] of world.miningYields) {
    const item = atlasElement("li");
    item.append(atlasElement("strong", name), atlasElement("span", chance));
    minerals.append(item);
  }

  function drawStages(list, stages) {
    for (const stage of stages) list.append(atlasElement("li", stage));
  }
  // 五种树木共用同一条生长轨迹，作物逐行显示各自的阶段。
  drawStages(document.getElementById("tree-stages"), world.trees[0].stages);
  const calendar = document.getElementById("harvest-calendar");
  for (const [id, plants] of [["crops", world.crops], ["trees", world.trees]]) {
    const body = document.querySelector("#" + id + " .yield-table tbody");
    for (const plant of plants) {
      const row = body.insertRow();
      const name = atlasElement("th");
      name.scope = "row";
      name.append(itemLink(plant));
      row.append(name);
      const maturity = row.insertCell();
      maturity.append(atlasElement("strong", plant.days + " 天"));
      if (!plant.timber) maturity.append(atlasElement("small", plant.kind));
      row.insertCell().textContent = plant.harvest;
      if (!plant.timber) {
        const stages = atlasElement("ol", "", "growth-stages");
        drawStages(stages, plant.stages);
        row.insertCell().append(stages);
      }
      if (!plant.repeat) continue;
      // 成熟当天采收的示例，间隔只计入首收之后的各轮。
      const example = atlasElement("div");
      const note = atlasElement("dd", plant.renewal);
      const dates = atlasElement("ol", "", "growth-stages harvest-days");
      for (let i = 0; i < plant.repeat.limit; i++) {
        dates.append(atlasElement("li", "第 " + (plant.days + i * plant.repeat.days) + " 天"));
      }
      note.append(dates);
      example.append(atlasElement("dt", plant.name), note);
      calendar.append(example);
    }
  }
}

// 季节条、购地日期与收税日共用晴空历。年内序号从春季第 1 日算起。
function renderCalendar({ firstYear, lastYear, seasons, daysPerSeason }) {
  const yearDays = seasons.length * daysPerSeason;
  document.getElementById("calendar-intro").textContent =
    `所有势力统一使用晴空历。本段历史发生在晴空历 ${firstYear} 年至 ${lastYear} 年之间。一年依次为春、夏、秋、冬四季，每季 ${daysPerSeason} 天，全年 ${yearDays} 天。`;
  const strip = document.getElementById("calendar-year");
  const year = document.getElementById("purchase-year");
  const season = document.getElementById("purchase-season");
  const day = document.getElementById("purchase-day");
  const output = document.getElementById("tax-results");
  const taxDates = [];
  seasons.forEach(({ name, taxAtEnd }, index) => {
    const end = (index + 1) * daysPerSeason;
    const item = atlasElement("li");
    item.append(atlasElement("strong", name), atlasElement("span", "年内第 " + (end - daysPerSeason + 1) + "–" + end + " 天"));
    if (taxAtEnd) {
      item.append(atlasElement("small", daysPerSeason + " 日收税"));
      taxDates.push({ name, end });
    }
    strip.append(item);
    season.add(new Option(name, index));
  });
  year.value = firstYear;
  day.max = daysPerSeason;
  const percent = new Intl.NumberFormat("zh-CN", { style: "percent", maximumFractionDigits: 2 });
  function update() {
    const y = year.valueAsNumber;
    const d = day.valueAsNumber;
    if (!Number.isSafeInteger(y) || y < 1 || !Number.isInteger(d) || d < 1 || d > daysPerSeason) {
      output.textContent = "请填入正整数年份，每季日期为 1 至 " + daysPerSeason + " 日。";
      return;
    }
    // 收税日当天首次购地不征收，秋末及之后顺延至次年春末。
    const start = season.selectedIndex * daysPerSeason + d;
    const next = taxDates.find(date => date.end > start) ?? taxDates[0];
    const nextYear = next.end <= start;
    const days = next.end - start + (nextYear ? yearDays : 0);
    const date = "晴空历 " + (nextYear ? y + 1 : y) + "年" + next.name + daysPerSeason + "日";
    output.replaceChildren(
      atlasElement("span", "首次征税 · " + date),
      atlasElement("span", "相隔 " + days + " 天"),
      atlasElement("strong", "首期缴纳整期税款的 " + percent.format(days / 60))
    );
  }
  for (const input of [year, season, day]) input.addEventListener("input", update);
  update();
}

// 本次逾期按原始面积固定每日定额。整座建筑多收的格数只影响余额。
function bindLandPreview() {
  const area = document.getElementById("land-area");
  const remaining = document.getElementById("land-remaining");
  const unbuilt = document.getElementById("land-unbuilt");
  const footprints = document.getElementById("land-footprints");
  const output = document.getElementById("land-results");
  function update() {
    const original = area.valueAsNumber;
    const total = remaining.value === "" && !remaining.validity.badInput ? original : remaining.valueAsNumber;
    const free = unbuilt.valueAsNumber;
    if (![original, total, free].every(Number.isSafeInteger) || free < 0 || total < free || original < total) {
      output.textContent = "格数须为非负整数。剩余面积不能超过原始面积，非建筑区不能超过剩余面积。";
      return;
    }
    const quota = Math.ceil(original / 10);
    const target = Math.min(total, quota);
    const fields = Math.min(free, target);
    // 剩余地块全部收回时，无须逐座输入建筑占地。
    let taken = target === total ? total : fields;
    footprints.disabled = taken === target;
    const sizes = footprints.value.normalize("NFKC").split(/[、,\s]+/u).filter(Boolean);
    for (const size of sizes) {
      if (taken >= target) break;
      const count = Number(size);
      if (!/^\d+$/.test(size) || count < 1 || count > total - taken) {
        output.textContent = "每座建筑占地须为正整数，且不能超过剩余建筑区的面积。";
        return;
      }
      taken += count;
    }
    output.replaceChildren(
      atlasElement("span", "当日目标 " + target + " 格"),
      atlasElement("span", "非建筑区 " + fields + " 格"),
      atlasElement("span", "建筑区 " + (taken - fields) + " 格")
    );
    if (taken < target) {
      output.append(atlasElement("span", "还差 " + (target - taken) + " 格，请补充下一座建筑的占地。"));
      return;
    }
    const balance = total - taken;
    output.append(atlasElement("strong", "实际没收 " + taken + " 格"), atlasElement("span", "剩余 " + balance + " 格"));
    if (balance > 0) output.append(atlasElement("span", "次日若仍欠税，目标 " + Math.min(quota, balance) + " 格"));
  }
  for (const input of [area, remaining, unbuilt, footprints]) input.addEventListener("input", update);
  update();
}

// 两类伤害沿用同一公式，各自读取本组的攻击力和防御力。
function bindDamagePreview(preview) {
  const [attack, defense] = preview.querySelectorAll("input");
  const result = preview.querySelector("output");
  const format = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2 });
  function update() {
    const a = attack.valueAsNumber;
    const d = defense.valueAsNumber;
    const sum = a + d;
    if (!Number.isFinite(sum) || a < 0 || d < 0) {
      result.textContent = "请输入两个非负数。";
      return;
    }
    if (sum === 0) {
      result.textContent = "伤害 0，装备性能消耗待定。";
      return;
    }
    const damage = a * (2 * (a / sum));
    const weapon = 100 * Math.pow(1 - a / sum, 1.5);
    const armor = 100 * Math.pow(1 - d / sum, 1.5);
    result.replaceChildren(
      atlasElement("span", "伤害 " + format.format(damage)),
      atlasElement("span", "武器消耗 " + format.format(weapon) + "%"),
      atlasElement("span", "每件防具消耗 " + format.format(armor) + "%"),
    );
  }
  attack.addEventListener("input", update);
  defense.addEventListener("input", update);
  update();
}

