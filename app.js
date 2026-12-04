"use strict";

// 三个资料栏目共用浏览器地址，世界页内的小节保留各自的锚点。
class LibraryNavigation {
  /** @type {NodeListOf<HTMLElement>} 可独立显示的一级栏目。 */
  pages = document.querySelectorAll("[data-library-page]");
  /** @type {NodeListOf<HTMLAnchorElement>} 与栏目一一对应的主导航链接。 */
  links = document.querySelectorAll(".site-nav a");

  /** 首次打开、点击锚点或使用浏览器历史记录时同步栏目。 */
  constructor() {
    this.showCurrentPage();
    window.addEventListener("hashchange", () => this.showCurrentPage());
  }

  /** 显示地址所指小节的所属栏目，直接访问首页时默认显示世界。 */
  showCurrentPage() {
    // 深链接可以指向栏目本身，也可以指向世界页内的地图或图鉴。
    const target = document.getElementById(window.location.hash.slice(1));
    // 没有栏目锚点时使用首页的世界栏目。
    const current = target?.closest("[data-library-page]") ?? this.pages[0];
    // 隐藏栏目中的锚点须在栏目显示后重新定位。
    const changed = current.hidden;
    for (const page of this.pages) page.hidden = page !== current;
    for (const link of this.links) {
      if (link.hash.slice(1) === current.id) {
        link.setAttribute("aria-current", "page");
        document.title = link.textContent + "｜晴空纪资料库";
        document.querySelector(".skip-link").href = link.hash;
        document.querySelector(".site-footer__top").href = link.hash;
      } else {
        link.removeAttribute("aria-current");
      }
    }
    if (changed && target) {
      current.focus({ preventScroll: true });
      target.scrollIntoView({ behavior: "instant" });
    }
  }
}

// 世界目录用原生锚点跳转，滚动时仅更新当前阅读位置。
class WorldSectionNavigation {
  /** @type {HTMLElement} 世界栏目容器，切换到其他栏目时暂停定位。 */
  page = document.getElementById("world");
  /** @type {HTMLAnchorElement[]} 按正文顺序排列的目录链接。 */
  links = Array.from(this.page.querySelectorAll(".world-index a"));
  /** @type {HTMLElement[]} 由链接锚点直接对应的章节元素。 */
  sections = this.links.map((link) => document.getElementById(link.hash.slice(1)));
  /** @type {Array<{top: number, fits: boolean}>} 首屏与各章的对齐位置，以及各自能否在一屏完整读完。 */
  stops = [];
  /** @type {HTMLAnchorElement|null} 当前高亮的目录链接。 */
  activeLink = this.page.querySelector(".world-index [aria-current]");
  /** @type {number|null} 本次滚轮或单指滑动的起点，其他输入方式保持原生定位。 */
  gestureStart = null;
  /** @type {number} 上次收到滚动通知时的位置，避免异步滚轮回调把新位置当作起点。 */
  lastScrollTop = window.scrollY;
  /** @type {MediaQueryList} 系统减少动态效果偏好，开启时关闭磁吸。 */
  reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  /** @type {number} 待执行的吸附动画帧，用户接手时立即取消。 */
  snapFrame = 0;

  /** 首次测量章节位置，并在视口或正文高度变化后重新测量。 */
  constructor() {
    // 展开设定、筛选图鉴或切换栏目都可能改变章节的实际位置。
    const layout = new ResizeObserver(() => this.measureSections());
    layout.observe(document.body);
    for (const section of this.sections) layout.observe(section);
    window.addEventListener("resize", () => this.measureSections());
    window.addEventListener("scroll", () => this.updateLocation(), { passive: true });
    this.measureSections();
    this.bindSectionSnap();
  }

  /** 只记录世界页的纵向阅读手势，保留拖动滚动条、快捷键与深链接的落点。 */
  bindSectionSnap() {
    // 合并一次触控板手势的连续滚轮事件，滑动停稳后只决定一次落点。
    let settleTimer = 0;
    const deferSnap = (delay) => {
      window.clearTimeout(settleTimer);
      if (this.gestureStart !== null) settleTimer = window.setTimeout(() => this.snapNearBoundary(), delay);
    };
    this.page.addEventListener("wheel", (event) => {
      window.clearTimeout(settleTimer);
      this.stopSnap();
      // 横向滚动和缩放不参与章节定位。
      if (event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) {
        this.gestureStart = null;
      } else {
        this.gestureStart ??= this.lastScrollTop;
      }
    }, { passive: true });
    // 点击链接、拖动滚动条和键盘定位会接管上一次手势。
    const release = () => {
      window.clearTimeout(settleTimer);
      this.stopSnap();
      this.gestureStart = null;
    };
    document.addEventListener("pointerdown", release, { capture: true, passive: true });
    window.addEventListener("keydown", release);
    window.addEventListener("hashchange", release);
    this.reducedMotion.addEventListener("change", release);
    this.page.addEventListener("touchmove", (event) => {
      // 滑动才参与吸附，点按搜索框、多指缩放仍由浏览器处理。
      if (event.touches.length === 1) this.gestureStart ??= this.lastScrollTop;
      else release();
    }, { passive: true });

    if ("onscrollend" in document) {
      document.addEventListener("scrollend", () => deferSnap(90));
    } else {
      // 旧版移动浏览器在手指离开、惯性结束后再执行定位。
      let touching = false;
      // 手指仍停在屏幕上时不启动回弹计时器。
      const afterScroll = () => { if (!touching) deferSnap(160); };
      document.addEventListener("touchstart", () => { touching = true; }, { passive: true });
      // 所有触点释放后才允许吸附。
      const endTouch = (event) => {
        touching = event.touches.length > 0;
        afterScroll();
      };
      document.addEventListener("touchend", endTouch, { passive: true });
      document.addEventListener("touchcancel", endTouch, { passive: true });
      document.addEventListener("scroll", afterScroll, { passive: true });
    }
  }

  /** 在惯性结束后吸向前进方向附近的章节起点；长篇正文中间可自由停留。 */
  snapNearBoundary() {
    // 使用手势实际位移判断方向，避开刚离开的吸附点。
    const origin = this.gestureStart;
    this.gestureStart = null;
    if (origin === null || this.page.hidden || this.reducedMotion.matches || document.querySelector("dialog[open]")) return;
    // 读取原生滚动的终点，用实际位移区分向上、向下与原地操作。
    const position = window.scrollY;
    const travel = position - origin;
    if (Math.abs(travel) < 8) return;
    const direction = Math.sign(travel);
    // 从对齐的短章出发，明确的一格滚轮或一次滑动只跨越相邻的一章。
    const current = this.stops.findIndex((stop) => Math.abs(stop.top - origin) <= 4);
    if (current >= 0 && Math.abs(travel) >= 64) {
      const adjacent = this.stops[current + direction];
      // 上翻只跨过可以一屏读完的前一章，以免跳过长章末尾。
      if (adjacent && (direction > 0 ? this.stops[current] : adjacent).fits) {
        this.animateSnap(position, adjacent.top);
        return;
      }
    }
    // 接近边界时可向前吸附约五分之一屏，越过边界后只修正很小的余量。
    const reach = Math.min(200, window.innerHeight * 0.22);
    const overshoot = Math.min(48, reach / 3);
    let nearest = null;
    // 首屏与各章共用已缓存的阈值，结束滚动时无需重新读取布局。
    for (const { top: boundary } of this.stops) {
      // 正数代表即将抵达该边界，负数代表已经越过。
      const distance = (boundary - position) * direction;
      if ((boundary - origin) * direction <= 1 || distance < -overshoot || distance > reach) continue;
      if (nearest === null || Math.abs(boundary - position) < Math.abs(nearest - position)) nearest = boundary;
    }
    if (nearest !== null && Math.abs(nearest - position) > 1) {
      this.animateSnap(position, nearest);
    }
  }

  /** 取消尚未执行的吸附帧，让新的滚轮、触摸或键盘输入立即接管。 */
  stopSnap() {
    if (this.snapFrame) {
      window.cancelAnimationFrame(this.snapFrame);
      this.snapFrame = 0;
    }
  }

  /**
   * 以短促的减速位移对齐到标题，高刷新率屏幕也按相同时长播放。
   * @param {number} from 手势自然结束时的纵向位置，单位为像素。
   * @param {number} to 章节吸附位置，单位为像素。
   */
  animateSnap(from, to) {
    // 短程对齐用 240 毫秒，整章切换按距离略延长，最多 460 毫秒。
    const start = performance.now();
    const duration = Math.min(460, Math.max(240, Math.abs(to - from) * 0.7));
    // 逐帧定位可由新输入立即打断，避免原生平滑动画吞掉反向滚轮。
    const advance = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      const remaining = (1 - progress) ** 3;
      window.scrollTo({ top: to + (from - to) * remaining, behavior: "instant" });
      this.snapFrame = progress < 1 ? requestAnimationFrame(advance) : 0;
    };
    this.snapFrame = requestAnimationFrame(advance);
  }

  /** 缓存各节的阅读起点，使滚动过程只需比较坐标。 */
  measureSections() {
    if (this.page.hidden) return;
    // 采用与浏览器锚点跳转相同的页头留白。
    const offset = parseFloat(getComputedStyle(this.sections[0]).scrollMarginTop);
    // 将视口内的章节位置换算为文档坐标。
    const scrollTop = window.scrollY;
    // 首屏包含顶部栏，正文章节则从吸顶栏下方开始计算可读高度。
    const height = document.documentElement.clientHeight;
    const hero = this.page.querySelector(".hero").getBoundingClientRect();
    this.stops = [{ top: 0, fits: hero.bottom + scrollTop <= height + 1 }];
    for (const section of this.sections) {
      // 标题和内容能完全放入视口时才允许一格切章。
      const bounds = section.getBoundingClientRect();
      this.stops.push({ top: bounds.top + scrollTop - offset, fits: bounds.height <= height - offset + 1 });
    }
    // 内容较短时，滚动到底也能选中最后一个章节。
    const maxScroll = document.documentElement.scrollHeight - height;
    if (maxScroll > 0) {
      const last = this.stops[this.stops.length - 1]; // 末节起点最多取页面可到达的最底位置。
      last.top = Math.min(last.top, maxScroll);
    }
    this.updateLocation();
  }

  /** 根据实际滚动位置标记一个活动链接，保留浏览器原有的锚点历史。 */
  updateLocation() {
    // 合成线程有时会在滚轮监听器执行前移动页面，此处留存上一帧的实际位置。
    this.lastScrollTop = window.scrollY;
    if (this.page.hidden || !this.stops.length) return;
    // 一像素余量覆盖缩放和锚点对齐产生的取整差异。
    const position = this.lastScrollTop + 1;
    let index = this.stops.length - 1;
    while (index > 1 && position < this.stops[index].top) index--;
    // 首屏和地图共用第一个目录项，只在跨章时更新可访问状态。
    const link = this.links[index - 1];
    if (link === this.activeLink) return;
    this.activeLink?.removeAttribute("aria-current");
    link.setAttribute("aria-current", "location");
    this.activeLink = link;
  }
}

// 图鉴页面的 DOM、查询条件与详情对话框仅由当前页面实例管理。
class EmpyreanAtlas {
  /** @type {HTMLInputElement} 种族设定区的搜索框，与图鉴区共用查询条件。 */
  loreSearch = document.querySelector("#lore-search");
  /** @type {HTMLElement} 设定区内显示的文字检索结果数量。 */
  loreResult = document.querySelector("#lore-meta");
  /** @type {Array<{panel: HTMLDetailsElement, rows: Array<{node: HTMLElement, terms: string}>, openBeforeSearch: boolean|null}>} 文字条目的搜索索引及分组展开状态。 */
  loreGroups = [];

  /**
   * 将世界观与种族资料挂载到页面。
   * @param {{groups: Array, world: object}} data 分组图鉴与世界设定。
   */
  constructor(data) {
    this.data = data;
    this.group = "";
    this.entries = new Map();
    this.search = document.querySelector("#species-search");
    this.filters = document.querySelector("#group-filters");
    this.result = document.querySelector("#result-meta");
    this.grid = document.querySelector("#species-grid");
    this.dialog = document.querySelector("#species-dialog");
    this.detail = document.querySelector("#species-detail");
    // 预先整理可搜索字段，输入时只遍历已归一化的文本。
    for (const group of data.groups) {
      for (const entry of group.entries) {
        const terms = [entry.name, ...(entry.aliases ?? []), entry.role, entry.habitat,
          entry.traits, entry.behavior, entry.use, group.title].join(" ");
        this.entries.set(entry.name, { ...entry, group: group.title, terms: this.normalize(terms) });
      }
    }

    this.drawWorld();
    // 为文字设定建立一次索引，后续筛选复用已有节点。
    this.drawLore(data.world.loreSections);
    this.drawFilters();
    this.renderResults();
    // 任一入口输入时同步关键词，每次只筛选一次文字与插画。
    for (const [input, other] of [[this.search, this.loreSearch], [this.loreSearch, this.search]]) {
      input.addEventListener("input", () => {
        other.value = input.value;
        this.renderResults();
      });
    }
    this.dialog.querySelector("[data-close-dialog]").addEventListener("click", () => this.dialog.close());
    this.dialog.addEventListener("click", (event) => {
      // 通过边界确认落点在遮罩上，表格及插图内的点击保留详情。
      if (event.target !== this.dialog) return;
      const bounds = this.dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) {
        this.dialog.close();
      }
    });
  }

  /**
   * 创建一个文本节点容器，统一使用 textContent 绑定资料文本。
   * @param {string} tag HTML 标签名。
   * @param {string} text 节点中的可见文本。
   * @param {string} className 可选的样式名。
   * @returns {HTMLElement} 待插入的节点。
   */
  element(tag, text = "", className = "") {
    const node = document.createElement(tag);
    node.textContent = text;
    node.className = className;
    return node;
  }

  /**
   * 统一大小写与全半角，便于关键字比较。
   * @param {string} text 待归一化的查询或索引文本。
   * @returns {string} 可直接比较的文本。
   */
  normalize(text) {
    return text.normalize("NFKC").toLocaleLowerCase("zh-CN").trim();
  }

  /** 填充世界背景、基本法则、地域图鉴入口与地图。 */
  drawWorld() {
    const { world } = this.data;
    document.querySelector("#world-summary").replaceChildren(this.element("p", world.intro));

    const regions = world.regions.map((region) => {
      const card = this.element("article", "", "region-card");
      card.append(this.element("h4", region.name), this.element("p", region.overview));
      // 展示已有的聚落名，便于对照所属地域与交通说明。
      if (region.settlements.length) {
        card.append(this.element("p", "聚落 · " + region.settlements.join("、"), "region-route"));
      }
      if (region.route) card.append(this.element("p", region.route, "region-route"));
      // 没有图鉴条目的地区不生成空的链接区域。
      if (region.species.length) {
        const related = this.element("div", "", "region-links");
        for (const name of region.species) {
          const button = this.element("button", name, "region-species");
          button.type = "button";
          button.addEventListener("click", () => this.showSpecies(name));
          related.append(button);
        }
        card.append(related);
      }
      return card;
    });
    document.querySelector("#regions-list").replaceChildren(...regions);

    const rules = world.rules.map((rule) => {
      const card = this.element("article", "", "rule-card");
      card.append(this.element("h4", rule.title), this.element("p", rule.description));
      return card;
    });
    document.querySelector("#rules-list").replaceChildren(...rules);

    this.drawMapChooser(world.maps);
  }

  /**
   * 生成地图专题选择器，在底图上标注所选专题已知的代表地域。
   * @param {Array} maps 地图专题列表，首项提供共用底图，markers 为可选的百分比坐标注记。
   */
  drawMapChooser(maps) {
    // 地图面板及显示当前图件的图片节点。
    const panel = document.querySelector("#geography .map-panel");
    const image = panel.querySelector("#map-image");
    // 图题和两处可打开大图的入口随当前图件更新。
    const heading = panel.querySelector(".map-panel__caption h3");
    const links = panel.querySelectorAll(".map-frame, .map-panel__caption a");
    // 专题按钮容器、地域注记层和随切换朗读的说明。
    const buttons = this.element("div", "", "map-choices");
    const markers = this.element("span", "", "map-markers");
    const note = this.element("p", "", "map-note");
    buttons.setAttribute("role", "group");
    buttons.setAttribute("aria-label", "世界地图专题");
    markers.setAttribute("aria-hidden", "true");
    note.setAttribute("aria-live", "polite");
    panel.prepend(buttons);
    image.after(markers);
    panel.append(note);

    /**
     * 显示专题资料，并在共用底图时复用已加载的图片。
     * @param {object} map 当前选中的地图专题记录。
     */
    const activate = (map) => {
      // 未提供独立图件的专题沿用首项的底图和替代说明。
      const artwork = map.image ? map : maps[0];
      // 地图文件统一从项目地图资源目录读取。
      const path = "./assets/map/" + artwork.image;
      if (image.getAttribute("src") !== path) image.src = path;
      image.alt = artwork.alt;
      heading.textContent = map.title;
      note.textContent = map.caption;
      for (const link of links) link.href = path;
      links[0].setAttribute("aria-label", "打开" + map.title + "大图");
      // 百分比锚点随底图缩放，标示资料涉及的地域或岛屿。
      markers.replaceChildren(...(map.markers ?? []).map((point) => {
        // 每条注记对应图上一处地域标签。
        const pin = this.element("span", point.label, "map-pin");
        pin.style.left = point.x + "%";
        pin.style.top = point.y + "%";
        return pin;
      }));
      for (const button of buttons.children) {
        button.setAttribute("aria-pressed", String(button.value === map.label));
      }
    };

    for (const map of maps) {
      // 按专题名称生成按钮，共用底图的专题也可单独选择。
      const button = this.element("button", map.label, "filter-button");
      button.type = "button";
      button.value = map.label;
      button.addEventListener("click", () => activate(map));
      buttons.append(button);
    }
    activate(maps[0]);
    this.bindMapViewer(links, image);
  }

  /**
   * 将普通点击接到站内大图，关闭后保留专题、阅读位置和触发入口的焦点。
   * @param {NodeListOf<HTMLAnchorElement>} links 地图卡片和「查看大图」链接。
   * @param {HTMLImageElement} image 当前地图缩览，用于同步大图的替代文本。
   */
  bindMapViewer(links, image) {
    // 原生模态对话框处理焦点限制，并支持 Escape 退出。
    const viewer = document.getElementById("map-viewer");
    // 空白展示区可用于关闭，图片本身留给读者查看。
    const stage = viewer.querySelector(".map-viewer__stage");
    // 大图直接使用当前专题的图片资源，不复制缩览上的注记。
    const fullImage = stage.querySelector("img");
    for (const link of links) {
      link.setAttribute("aria-haspopup", "dialog");
      link.addEventListener("click", (event) => {
        // 保留链接的浏览器快捷操作，常规打开则留在当前页面。
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        fullImage.alt = image.alt;
        if (fullImage.src !== link.href) fullImage.src = link.href;
        link.focus({ preventScroll: true });
        viewer.showModal();
      });
    }
    viewer.addEventListener("click", (event) => {
      // 展示区留白和对话框边距都可以关闭，点击图片不会误触退出。
      if (event.target === stage || event.target === viewer) viewer.close();
    });
  }

  /**
   * 按主题生成可展开的文字设定，保存正文与名称供搜索。
   * @param {Array<{title: string, entries: Array<{title: string, description: string}>}>} sections 按阅读顺序排列的设定分组。
   */
  drawLore(sections) {
    // 文字设定目录，分组只在页面初始化时创建。
    const list = document.querySelector("#lore-list");
    for (const section of sections) {
      // 原生折叠面板支持鼠标和键盘，标题始终可见。
      const panel = this.element("details", "", "archive-fold");
      // 同一分组的术语和释义共用一个定义列表。
      const definitions = this.element("dl", "", "lore-definitions");
      // 索引保留条目节点，搜索时只更新可见性。
      const rows = section.entries.map((entry) => {
        // 名称与释义一起筛选，保持定义列表的语义完整。
        const node = this.element("div");
        node.append(this.element("dt", entry.title), this.element("dd", entry.description));
        definitions.append(node);
        return { node, terms: this.normalize([section.title, entry.title, entry.description].join(" ")) };
      });
      panel.append(this.element("summary", section.title), definitions);
      list.append(panel);
      this.loreGroups.push({ panel, rows, openBeforeSearch: null });
    }
  }

  /**
   * 展开含搜索结果的设定分组，清空搜索后恢复读者原有的展开状态。
   * @param {string[]} terms 已归一化的搜索词，空数组表示显示全部。
   * @returns {number} 匹配的文字条目数量。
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
    return total;
  }

  /** 创建图鉴分类按钮，分类筛选与搜索词可同时生效。 */
  drawFilters() {
    for (const name of ["", ...this.data.groups.map((group) => group.title)]) {
      const button = this.element("button", name || "全部", "filter-button");
      button.type = "button";
      button.value = name;
      button.setAttribute("aria-pressed", String(this.group === name));
      button.addEventListener("click", () => {
        this.group = name;
        for (const item of this.filters.children) {
          item.setAttribute("aria-pressed", String(item.value === name));
        }
        this.renderResults();
      });
      this.filters.append(button);
    }
  }

  /** 根据当前分类和词组更新图鉴卡片及可读的命中数量。 */
  renderResults() {
    const terms = this.normalize(this.search.value).split(/\s+/).filter(Boolean);
    const matches = [...this.entries.values()].filter((entry) =>
      (!this.group || entry.group === this.group) && terms.every((term) => entry.terms.includes(term)));
    // 关键词同时查询文字与插画，插画分类只影响下方插画数。
    const loreCount = this.filterLore(terms);
    this.result.textContent = "设定 " + loreCount + " 条 · 插画 " + matches.length + " / " + this.entries.size + " 幅";
    if (!matches.length) {
      this.grid.replaceChildren(this.element("p", "暂无匹配的种族插画。", "empty-state"));
      return;
    }
    this.grid.replaceChildren(...matches.map((entry) => this.makeCard(entry)));
  }

  /**
   * 生成保留完整构图的种族图片。
   * @param {object} entry 种族资料，含图片名与替代文本。
   * @param {string} className 图片使用的版式。
   * @param {boolean} lazy 卡片是否按需加载。
   * @returns {HTMLImageElement} 可在卡片或弹窗中使用的图片。
   */
  makeImage(entry, className, lazy) {
    const image = this.element("img", "", className);
    image.alt = entry.alt;
    image.loading = lazy ? "lazy" : "eager";
    image.decoding = "async";
    image.src = "./assets/species/" + entry.image;
    return image;
  }

  /**
   * 生成一个可用键盘打开的图鉴卡片。
   * @param {object} entry 种族资料。
   * @returns {HTMLButtonElement} 图鉴卡片按钮。
   */
  makeCard(entry) {
    const button = this.element("button", "", "species-card");
    button.type = "button";
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-label", "查看" + entry.name + "的设定");
    const body = this.element("span", "", "species-card__body");
    body.append(
      this.element("span", entry.group, "species-card__category"),
      this.element("span", entry.name, "species-card__title"),
      this.element("span", entry.role, "species-card__summary"),
    );
    button.append(this.makeImage(entry, "species-card__image", true), body);
    button.addEventListener("click", () => this.showSpecies(entry.name));
    return button;
  }

  /**
   * 打开种族详情，共用图鉴卡片与地域入口。
   * @param {string} name 图鉴中的种族名称。
   */
  showSpecies(name) {
    const entry = this.entries.get(name);
    const layout = this.element("div", "", "detail-layout");
    const content = this.element("div", "", "detail-content");
    const heading = this.element("h2", entry.name, "detail-title");
    heading.id = "species-detail-title";
    const facts = this.element("dl", "", "detail-facts");
    // 字段顺序保证先看到辨识和生态，再查阅剧情或玩法信息。
    const fields = [
      ["栖地", entry.habitat],
      ["识别与能力", entry.traits],
      ["社会与习性", entry.behavior],
      ["剧情与玩法", entry.use],
    ];
    for (const [label, value] of fields) {
      const fact = this.element("div");
      fact.append(this.element("dt", label), this.element("dd", value));
      facts.append(fact);
    }
    content.append(
      this.element("p", entry.group, "detail-kicker"), heading,
      this.element("p", entry.role, "detail-summary"), facts,
    );
    layout.append(this.makeImage(entry, "detail-image", false), content);
    this.detail.replaceChildren(layout);
    this.dialog.showModal();
  }
}

/** @typedef {{race:string,group:string,kind:string,number:number,thumb:string,image:string}} CharacterEntry 标准化角色素材的分类、组内编号及浏览图相对路径。 */

// 角色素材的筛选、分页和大图预览独立于原种族图鉴。
class CharacterReferenceGallery {
  /** @type {CharacterEntry[]} 每张标准化素材对应一个索引条目。 */
  entries;
  /** @type {CharacterEntry[]} 满足当前种族与取景的条目，保持目录顺序。 */
  matches = [];
  /** @type {number} 一页最多创建十二张卡片，限制缩略图请求与 DOM 数量。 */
  pageSize = 12;
  /** @type {string} 缩略图和大图共用的站内资源目录。 */
  base = "./assets/character-references/";
  /** @type {HTMLSelectElement} 种族筛选器。 */
  race = document.getElementById("character-race");
  /** @type {HTMLSelectElement} 取景筛选器。 */
  kind = document.getElementById("character-kind");
  /** @type {HTMLSelectElement} 当前筛选结果的页码选择器，值从零开始。 */
  pages = document.getElementById("character-page");
  /** @type {HTMLElement} 当前页的卡片容器。 */
  grid = document.getElementById("character-grid");
  /** @type {HTMLTemplateElement} 用于克隆素材卡片的静态模板。 */
  template = document.getElementById("character-card");
  /** @type {HTMLDialogElement} 只在用户选中素材时加载浏览图的原生对话框。 */
  dialog = document.getElementById("character-dialog");
  /** @type {HTMLElement} 筛选结果数量及范围的读屏提示。 */
  count = document.getElementById("character-count");
  /** @type {HTMLButtonElement} 返回上一页。 */
  prev = document.getElementById("character-prev");
  /** @type {HTMLButtonElement} 进入下一页。 */
  next = document.getElementById("character-next");

  /** 初始化筛选项和分页交互。@param {CharacterEntry[]} entries 来自离线目录脚本的标准化素材。 */
  constructor(entries) {
    this.entries = entries;
    // 使用目录提供的种族，取景顺序与素材标准一致。
    for (const race of new Set(entries.map((item) => item.race))) this.race.add(new Option(race, race));
    for (const kind of ["全身", "半身", "四分之三", "插画"]) this.kind.add(new Option(kind, kind));
    this.race.addEventListener("change", () => this.filter());
    this.kind.addEventListener("change", () => this.filter());
    this.pages.addEventListener("change", () => this.showPage());
    this.prev.addEventListener("click", () => this.turnPage(-1));
    this.next.addEventListener("click", () => this.turnPage(1));
    this.grid.addEventListener("click", (event) => {
      // 卡片编号是当前筛选列表的索引，可直接定位点击的条目。
      const card = event.target.closest(".character-card");
      if (card) this.preview(this.matches[Number(card.dataset.index)], card);
    });
    this.filter();
  }

  /** 合并种族和取景条件，重新建立页码并显示第一页。 */
  filter() {
    this.matches = this.entries.filter((item) =>
      (!this.race.value || item.race === this.race.value) && (!this.kind.value || item.kind === this.kind.value));
    // 页码只在筛选条件改变时生成；单次翻页不重复过滤素材。
    const totalPages = Math.ceil(this.matches.length / this.pageSize);
    this.pages.replaceChildren();
    for (let page = 0; page < totalPages; page++) this.pages.add(new Option((page + 1) + " / " + totalPages, page));
    this.pages.disabled = totalPages < 2;
    this.prev.parentElement.hidden = totalPages < 2;
    this.showPage();
  }

  /** 渲染选定页的卡片、可读名称和浏览范围，只创建当前页所需节点。 */
  showPage() {
    // 下拉框的值直接换算为匹配列表中的首条索引。
    const start = Number(this.pages.value) * this.pageSize;
    const end = Math.min(start + this.pageSize, this.matches.length);
    const cards = document.createDocumentFragment();
    for (let index = start; index < end; index++) {
      // 模板保留懒加载、键盘按钮与标题结构，无需重复绑定点击事件。
      const item = this.matches[index];
      const card = this.template.content.firstElementChild.cloneNode(true);
      card.dataset.index = index;
      card.querySelector("img").src = this.base + item.thumb;
      card.querySelector(".character-group").textContent = item.group + " · " + String(item.number).padStart(3, "0");
      card.querySelector(".character-meta").textContent = item.race + " / " + item.kind;
      cards.append(card);
    }
    this.grid.replaceChildren(cards);
    this.count.textContent = end ? `共 ${this.matches.length} 幅 · 显示 ${start + 1}–${end} 幅` : "该组合暂无素材。";
    this.prev.disabled = start === 0;
    this.next.disabled = end === this.matches.length;
  }

  /** 翻页后定位到新一页开头。@param {number} step 点击上一页为 -1，下一页为 1。 */
  turnPage(step) {
    this.pages.selectedIndex += step;
    this.showPage();
    this.pages.focus({ preventScroll: true });
    document.getElementById("character-references").scrollIntoView({ behavior: "instant" });
  }

  /** 显示原尺寸浏览图。@param {CharacterEntry} item 当前素材。@param {HTMLElement} card 提供与列表一致的素材名称与分类。 */
  preview(item, card) {
    const name = card.querySelector(".character-group").textContent;
    const category = card.querySelector(".character-meta").textContent;
    // 大图在用户点开条目时才请求，独立链接可使用浏览器原生缩放。
    const picture = document.getElementById("character-detail-image");
    document.getElementById("character-detail-title").textContent = name;
    this.dialog.querySelector(".character-meta").textContent = category;
    picture.alt = category + "，" + name;
    picture.src = this.base + item.image;
    document.getElementById("character-detail-link").href = picture.src;
    this.dialog.showModal();
  }
}

new LibraryNavigation();
new EmpyreanAtlas(window.empyreanAtlasData);
new CharacterReferenceGallery(window.empyreanCharacterCatalog);
new WorldSectionNavigation();
