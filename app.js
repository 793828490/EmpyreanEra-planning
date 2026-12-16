"use strict";

// 各资料栏目共用浏览器地址，栏目内的小节保留各自的锚点。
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
    // 深链接可直达栏目、世界分区或方案中的具体章节。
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

// 保留章节内的原生滚动，在章节交界处用整段过渡对齐世界页。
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
  /** @type {boolean} 当前手势来自滚轮，允许在跨越视口中线时立即吸附。 */
  wheelGesture = false;
  /** @type {number} 固定页头下方可阅读高度的一半，用于章节切入判断。 */
  snapRange = 0;
  /** @type {number} 上次收到滚动通知时的位置，避免异步滚轮回调把新位置当作起点。 */
  lastScrollTop = window.scrollY;
  /** @type {MediaQueryList} 系统减少动态效果偏好，开启时关闭磁吸。 */
  reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  /** @type {number} 待执行的吸附动画帧，用户接手时立即取消。 */
  snapFrame = 0;
  /** @type {number|null} 正在对齐的章节位置，动画期间也用它更新侧签。 */
  snapTarget = null;
  /** @type {number} 吸附动画的移动方向，用于区分同向惯性和主动反向滚动。 */
  snapDirection = 0;
  /** @type {number} 最近一次滚轮输入的时间，用于识别连续手势。 */
  wheelTime = 0;
  /** @type {number} 当前滚轮手势的累计滚动量，按像素折算并带方向。 */
  wheelDistance = 0;
  /** @type {boolean} 当前滚轮手势已完成一次整章切换，余下惯性不再翻页。 */
  wheelTurned = false;

  /** 首次测量章节位置，并在视口或正文高度变化后重新测量。 */
  constructor() {
    // 展开设定、筛选图鉴或切换栏目都可能改变章节的实际位置。
    const layout = new ResizeObserver(() => this.measureSections());
    layout.observe(document.body);
    for (const section of this.sections) layout.observe(section);
    window.addEventListener("resize", () => this.measureSections());
    window.addEventListener("scroll", () => this.handleScroll(), { passive: true });
    this.measureSections();
    this.bindSectionSnap();
  }

  /** 只记录世界页的纵向阅读手势，保留拖动滚动条、快捷键与深链接的落点。 */
  bindSectionSnap() {
    // 滑动停稳后补齐未在滚轮中线触发的章节，例如触屏手势。
    let settleTimer = 0;
    const deferSnap = (delay) => {
      window.clearTimeout(settleTimer);
      if (this.gestureStart !== null) settleTimer = window.setTimeout(() => this.snapNearBoundary(), delay);
    };
    // 点击链接、拖动滚动条和键盘定位会接管上一次手势。
    const release = () => {
      window.clearTimeout(settleTimer);
      this.resetGesture();
    };
    this.page.addEventListener("wheel", (event) => {
      window.clearTimeout(settleTimer);
      this.handleWheel(event);
    }, { passive: false });
    document.addEventListener("pointerdown", release, { capture: true, passive: true });
    window.addEventListener("keydown", release);
    window.addEventListener("hashchange", release);
    this.reducedMotion.addEventListener("change", release);
    this.page.addEventListener("touchmove", (event) => {
      // 滑动才参与吸附，点按搜索框、多指缩放仍由浏览器处理。
      if (event.touches.length === 1) {
        this.wheelGesture = false;
        this.gestureStart ??= this.lastScrollTop;
      } else {
        release();
      }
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

  /** 清除滚轮积累和未完成的动画，交还浏览器默认滚动。 */
  resetGesture() {
    this.stopSnap();
    this.gestureStart = null;
    this.wheelGesture = false;
    this.wheelTime = 0;
    this.wheelDistance = 0;
    this.wheelTurned = false;
  }

  /**
   * 对齐位置的一格滚轮直接翻到相邻短章，长章内继续原生滚动。
   * @param {WheelEvent} event 鼠标滚轮或触控板输入。
   */
  handleWheel(event) {
    if (this.reducedMotion.matches || event.ctrlKey || event.shiftKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) {
      this.resetGesture();
      return;
    }
    // 一格实体滚轮与触控板的小幅输入统一折算为像素。
    const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1);
    const direction = Math.sign(pixels);
    const now = performance.now();
    // 反向输入可以立即中断过渡，同向密集输入仍属于同一次翻页。
    if (this.snapFrame && direction !== this.snapDirection) this.resetGesture();
    if (direction !== Math.sign(this.wheelDistance) || now - this.wheelTime > 150) {
      this.wheelDistance = 0;
      this.wheelTurned = false;
    }
    this.wheelTime = now;
    this.wheelDistance += pixels;
    this.wheelGesture = true;
    if (this.snapFrame || this.wheelTurned) {
      if (event.cancelable) event.preventDefault();
      this.wheelTurned = true;
      return;
    }

    // 在浏览器产生局部位移之前接管整章切换，避免先滚一截再吸附。
    const position = window.scrollY;
    const target = this.wholePageTarget(position, direction);
    if (target !== null && event.cancelable) {
      event.preventDefault();
      if (Math.abs(this.wheelDistance) >= 36) this.animateSnap(position, target, true);
      return;
    }
    this.gestureStart ??= this.lastScrollTop;
  }

  /**
   * 找到对齐状态下可整段切换的相邻章节，超出一屏的正文留给原生滚动。
   * @param {number} position 当前页面滚动位置，单位为像素。
   * @param {number} direction 向下为 1，向上为 -1。
   * @returns {number|null} 可直接对齐的目标位置，或空值。
   */
  wholePageTarget(position, direction) {
    // 容许锚点与滚动位置之间存在少量像素取整差异。
    const index = this.stops.findIndex((stop) => Math.abs(stop.top - position) <= 4);
    if (index < 0) return null;
    const adjacent = this.stops[index + direction];
    // 下翻要能看完本章，上翻要能完整容纳上一章。
    const complete = direction > 0 ? this.stops[index] : adjacent;
    return adjacent && complete?.fits ? adjacent.top : null;
  }

  /** 向下滚动让新章节进入半屏时，立即对齐其标题并同步左侧标签。 */
  handleScroll() {
    const previous = this.lastScrollTop;
    this.updateLocation();
    if (this.page.hidden || this.snapFrame || !this.wheelGesture || this.gestureStart === null) return;
    const position = this.lastScrollTop;
    if (position <= previous || position - this.gestureStart < 8) return;
    // 首屏和地图共用侧签，半屏切换适用于设定和图鉴的进入边界。
    const target = this.stops.find((stop, index) => index > 1 && position < stop.top - 1 &&
      previous < stop.top - this.snapRange && position >= stop.top - this.snapRange);
    if (!target || document.querySelector("dialog[open]")) return;
    this.animateSnap(position, target.top);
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
    const wholePage = Math.abs(travel) >= 64 ? this.wholePageTarget(origin, direction) : null;
    if (wholePage !== null) {
      this.animateSnap(position, wholePage, true);
      return;
    }
    // 向下与滚轮中线共用半屏阈值；向上接近章首才对齐，以便继续读上一章末尾。
    const reach = direction > 0 ? this.snapRange : Math.min(160, this.snapRange / 2);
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
      this.snapTarget = null;
      this.updateLocation();
    }
  }

  /**
   * 以短促的减速位移对齐到标题，高刷新率屏幕也按相同时长播放。
   * @param {number} from 发起吸附时的纵向位置，单位为像素。
   * @param {number} to 章节吸附位置，单位为像素。
   * @param {boolean} wholePage 是否为一格滚轮触发的整章过渡。
   */
  animateSnap(from, to, wholePage = false) {
    // 整章切换使用稳定时长，无论两段内容相距多远，起落节奏一致。
    const start = performance.now();
    const duration = wholePage ? 520 : Math.min(460, Math.max(240, Math.abs(to - from) * 0.7));
    this.gestureStart = null;
    this.wheelTurned = this.wheelGesture;
    this.snapTarget = to;
    this.snapDirection = Math.sign(to - from);
    // 逐帧定位可由新输入立即打断，避免原生平滑动画吞掉反向滚轮。
    const advance = (now) => {
      const progress = Math.min(1, (now - start) / duration);
      // 整章切换先加速再收尾，连续阅读时的短程吸附直接平滑减速。
      const remaining = wholePage ? (1 + Math.cos(Math.PI * progress)) / 2 : (1 - progress) ** 3;
      window.scrollTo({ top: to + (from - to) * remaining, behavior: "instant" });
      if (progress < 1) {
        this.snapFrame = requestAnimationFrame(advance);
      } else {
        this.snapFrame = 0;
        this.snapTarget = null;
      }
    };
    this.snapFrame = requestAnimationFrame(advance);
    this.updateLocation();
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
    this.snapRange = Math.max(0, (height - offset) / 2);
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
    const position = (this.snapTarget ?? this.lastScrollTop) + 1;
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

/**
 * 创建资料库节点，使用文本属性写入设定和名称。
 * @param {string} tag 节点标签名。
 * @param {string} text 节点文案。
 * @param {string} className 节点样式名。
 * @returns {HTMLElement} 待插入的节点。
 */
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
    this.panel.prepend(this.choices);
    this.panel.append(this.roadKey, this.note);

    // 图例只在合并后的专题里出现，颜色与底图从同一数据源读取。
    for (const [kind, label] of Object.entries({ main: "大路", minor: "小路", hidden: "隐秘荒路" })) {
      const entry = atlasElement("li", label);
      entry.dataset.kind = kind;
      entry.style.setProperty("--route-color", atlas.roads[kind].color);
      this.roadKey.append(entry);
    }
    // 打开大图后仍可就近辨认道路类型。
    this.viewerKey = this.roadKey.cloneNode(true);
    this.viewer.querySelector(".map-viewer__toolbar").append(this.viewerKey);

    for (const map of maps) {
      const button = atlasElement("button", map.label, "filter-button");
      button.type = "button";
      button.value = map.label;
      button.addEventListener("click", () => this.activate(map, atlas.sites));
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

  /**
   * 打开专题大图，从城镇名录进入时同时点亮目标建筑与地名。
   * @param {object} map 要在大图中显示的专题。
   * @param {object[]} sites 与缩览共用的据点坐标。
   * @param {HTMLElement} trigger 关闭大图后恢复焦点的入口。
   * @param {string} [siteId] 名录选中的据点编号，普通看图时省略。
   */
  openViewer(map, sites, trigger, siteId) {
    this.drawCanvas(this.full, map, sites);
    this.viewerKey.hidden = !map.showSettlements;
    this.viewer.querySelector(".map-viewer__return").textContent = siteId ? "返回名录" : "返回地图";
    trigger.focus({ preventScroll: true });
    this.viewer.showModal();
    if (siteId) {
      // 只查找大图里的同编号贴纸，避免误选缩览中的建筑。
      const target = this.full.querySelector(`[data-site="${CSS.escape(siteId)}"]`);
      this.setTappedSticker(target);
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
    this.roadKey.hidden = !map.showSettlements;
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
    this.drawWorld();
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
    const settingSection = document.getElementById("world-background");
    // 从书签进入或使用前进后退时，先让目标分区参与布局。
    const revealHash = () => {
      const target = document.getElementById(window.location.hash.slice(1));
      const panel = target?.closest(".settings-panel");
      if (!panel) return;
      // 控件的 aria-controls 与分区锚点一致。
      const tab = this.settingTabs.find((item) => item.getAttribute("aria-controls") === panel.id);
      if (!tab) return;
      // 产地和遗迹链接直接展开对应的国家，保留其余名录的开合状态。
      const wasHidden = panel.hidden;
      this.selectSetting(tab);
      if (target.matches("details.settlement-realm")) target.open = true;
      if (wasHidden || target !== panel) target.scrollIntoView({ behavior: "instant" });
    };
    for (const [index, tab] of this.settingTabs.entries()) {
      tab.addEventListener("click", () => {
        this.selectSetting(tab);
        window.history.replaceState(window.history.state, "", "#" + tab.getAttribute("aria-controls"));
        // 切换到较短的分类时，立即回到章首，避免沿用原阅读位置而落入图鉴。
        settingSection.scrollIntoView({ behavior: "instant", block: "start" });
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
    revealHash();
    window.addEventListener("hashchange", revealHash);
    // 手动收起后再访问同一国名时，浏览器不会再次触发 hashchange。
    settingSection.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest('a[href^="#realm-"]');
      if (link?.hash === window.location.hash) revealHash();
    });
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
  drawWorld() {
    const world = this.world;
    document.querySelector("#world-summary").replaceChildren(atlasElement("p", world.intro));

    // 地域先显示标题，展开后再阅读正文、路线和对应图鉴。
    const regions = world.regions.map((region) => {
      const card = atlasElement("details", "", "archive-fold");
      const content = atlasElement("div", "", "region-description");
      content.append(atlasElement("p", region.overview));
      // 展示已有的聚落名，便于对照所属地域与交通说明。
      if (region.settlements.length) {
        content.append(atlasElement("p", "聚落 · " + region.settlements.join("、"), "region-route"));
      }
      if (region.route) content.append(atlasElement("p", region.route, "region-route"));
      // 没有图鉴条目的地区不生成空的链接区域。
      if (region.species.length) {
        const related = atlasElement("div", "", "region-links");
        for (const name of region.species) {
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

  /** 货币条目和道具图鉴使用相同的图标与说明。 */
  drawCurrencies() {
    const { currencies, coinExchange, magicDevices } = this.world;
    document.getElementById("coin-exchange").textContent = coinExchange;
    const list = document.getElementById("currency-list");
    for (const item of currencies) {
      const card = atlasElement("article", "", "currency-card");
      const button = atlasElement("button");
      button.type = "button";
      button.setAttribute("aria-haspopup", "dialog");
      button.setAttribute("aria-label", "查看" + item.name + "图鉴");
      const icon = atlasElement("img");
      icon.alt = "";
      icon.src = item.pictures[0].src;
      button.append(icon);
      button.addEventListener("click", () => this.gallery.openRecord(item.name, button));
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
   * @param {string} race 种族名。
   * @returns {HTMLElement} 带分支插图的定义列表项。
   */
  drawLoreProfiles(race) {
    const links = atlasElement("dd", "", "lore-profiles");
    const profiles = this.gallery.profiles.filter((item) => item.race === race);
    for (const profile of profiles) {
      const button = atlasElement("button");
      button.type = "button";
      button.setAttribute("aria-haspopup", "dialog");
      button.setAttribute("aria-label", "查看" + profile.name + "图鉴");
      const cover = profile.pictures[0];
      if (cover) {
        const image = atlasElement("img");
        image.alt = "";
        image.loading = "lazy";
        image.src = cover.thumb;
        button.append(image);
      }
      if (profiles.length > 1 || !cover) button.append(atlasElement("span", profile.name));
      button.addEventListener("click", () => this.gallery.openRecord(profile.key, button));
      links.append(button);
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
      const definitions = atlasElement("dl", "", "lore-definitions");
      // 索引保留条目节点，搜索时只更新可见性。
      const rows = section.entries.map((entry) => {
        // 名称与释义一起筛选，保持定义列表的语义完整。
        const node = atlasElement("div");
        node.append(atlasElement("dt", entry.title), atlasElement("dd", entry.description));
        if (section.showProfiles) {
          const links = this.drawLoreProfiles(entry.title);
          if (links.childElementCount) node.append(links);
        }
        definitions.append(node);
        return { node, terms: normalizeAtlasText([section.title, entry.title, entry.description].join(" ")) };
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

/** @typedef {{race:string,subtype:string,group:string,skin:string,label:string,thumb:string,image:string}} CharacterEntry 来自大种族、子种族编号和皮肤目录的立绘索引。 */
/** @typedef {{src:string,thumb:string,label:string,alt:string,portrait?:boolean}} AtlasPicture 图鉴图片的浏览图、缩略图、读屏说明和立绘标记。 */
/** @typedef {{key:string,name:string,race:string,subtype?:string,type?:string,profile?:object,lore?:object,pictures:AtlasPicture[],skins?:Map<string,AtlasPicture[]>,terms?:string}} AtlasRecord 图鉴条目及其设定附图或分皮肤的立绘。 */

// 图鉴负责合并资料和立绘，每次只渲染当前页的卡片与当前打开的图片集。
class AtlasGallery {
  /** @type {Map<string, AtlasRecord>} 以名称查询设定条目，并以目录查询各个立绘角色。 */
  records = new Map();
  /** @type {AtlasRecord[]} 按正式目录顺序排列的立绘角色。 */
  portraits = [];
  /** @type {AtlasRecord[]} 按设定资料顺序排列的词条。 */
  profiles = [];
  /** @type {Map<string,Set<string>>} 立绘目录中每个大种族可选的子种族。 */
  taxonomy = new Map();
  /** @type {string} 当前浏览立绘或设定资料。 */
  mode = "portraits";
  /** @type {string} 立绘选中的大种族，空串表示全部。 */
  family = "";
  /** @type {string} 搜索指定的皮肤编号，打开结果时直接选中。 */
  searchedSkin = "";
  /** @type {AtlasRecord[]} 当前类别、种族与关键词共同命中的条目。 */
  matches = [];
  /** @type {string} 当前图鉴类别，空串表示全部。 */
  type = "";
  /** @type {number} 当前图鉴页码，从零开始。 */
  page = 0;
  /** @type {number} 每页渲染的最大卡片数，用于限制缩略图请求。 */
  pageSize = 12;
  /** @type {AtlasRecord|null} 当前详情窗口的条目。 */
  current = null;
  /** @type {number} 当前大图在图片集中的位置，从零开始。 */
  pictureIndex = 0;
  /** @type {AtlasPicture[]} 当前皮肤或设定条目可浏览的图片。 */
  pictures = [];
  /** @type {HTMLInputElement} 图鉴独立的搜索框。 */
  search = document.getElementById("species-search");
  /** @type {HTMLElement} 全部、魔物、人物和道具按钮的容器。 */
  filters = document.getElementById("group-filters");
  /** @type {HTMLElement} 立绘与设定资料的视图切换按钮组。 */
  modes = document.getElementById("atlas-mode");
  /** @type {HTMLElement} 立绘的大种族选择按钮组。 */
  families = document.getElementById("atlas-families");
  /** @type {HTMLSelectElement} 当前大种族之下可筛选的子种族。 */
  subtype = document.getElementById("atlas-subtype");
  /** @type {HTMLElement} 筛选结果与已显示范围的读屏提示。 */
  result = document.getElementById("result-meta");
  /** @type {HTMLElement} 当前页的卡片容器。 */
  grid = document.getElementById("species-grid");
  /** @type {HTMLElement} 图鉴分页控件。 */
  pages = document.getElementById("atlas-pages");
  /** @type {HTMLDialogElement} 共用的原生图鉴详情窗口。 */
  dialog = document.getElementById("species-dialog");
  /** @type {HTMLElement} 当前图鉴条目的文字正文。 */
  detail = document.getElementById("species-detail");
  /** @type {HTMLImageElement} 详情窗口内当前展示的大图。 */
  picture = this.dialog.querySelector(".detail-image");
  /** @type {HTMLElement} 支持横向浏览的缩略图列表。 */
  thumbs = this.dialog.querySelector(".atlas-media__thumbs");
  /** @type {HTMLElement} 当前角色的皮肤选择区。 */
  wardrobe = this.dialog.querySelector(".atlas-wardrobe");
  /** @type {HTMLElement} 按皮肤编号排列的封面按钮。 */
  skinList = this.wardrobe.querySelector(".atlas-wardrobe__list");

  /**
   * 合并已有图鉴和角色目录，并绑定筛选、翻页以及详情输入。
   * @param {Array<{title:string,type:string,entries:object[]}>} groups 图鉴资料及默认类别。
   * @param {CharacterEntry[]} illustrations 按大种族、子种族编号及皮肤分组的立绘。
   * @param {object[]} loreSections 设定页中可关联到现有种族的资料。
   */
  constructor(groups, illustrations, loreSections) {
    this.indexRecords(groups, illustrations, loreSections);
    this.renderFamilies();
    this.search.addEventListener("input", () => this.filter());
    this.subtype.addEventListener("change", () => this.filter());
    this.modes.addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button || this.mode === button.value) return;
      this.mode = button.value;
      for (const item of this.modes.children) item.setAttribute("aria-pressed", String(item === button));
      const portraits = this.mode === "portraits";
      this.families.hidden = !portraits;
      this.filters.hidden = portraits;
      this.search.placeholder = portraits ? "搜索种族、角色编号或皮肤" : "搜索名称、能力或栖地";
      this.setSubtypeOptions();
      this.filter();
    });
    this.families.addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button || button.value === this.family) return;
      this.family = button.value;
      for (const item of this.families.children) item.setAttribute("aria-pressed", String(item === button));
      this.setSubtypeOptions();
      this.filter();
    });
    this.filters.addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button || this.type === button.value) return;
      this.type = button.value;
      for (const item of this.filters.children) item.setAttribute("aria-pressed", String(item === button));
      this.filter();
    });
    this.grid.addEventListener("click", (event) => {
      // 卡片重绘后仍由同一个监听器打开详情。
      const card = event.target.closest("[data-atlas-entry]");
      // 同名角色可以属于不同种族或子种类，用目录索引打开对应条目。
      if (card) this.openRecord(card.dataset.atlasEntry, card);
    });
    this.pages.addEventListener("click", (event) => {
      const button = event.target.closest("[data-page-step]");
      if (!button) return;
      // 翻页后把焦点移到新一页的首张卡片。
      this.page += Number(button.dataset.pageStep);
      this.renderPage();
      this.grid.querySelector("button").focus({ preventScroll: true });
      document.getElementById("bestiary").scrollIntoView({ behavior: "instant" });
    });
    this.bindPictureControls();
    this.bindOriginalViewer();
    this.setSubtypeOptions();
    this.filter();
  }

  /**
   * 构建设定资料和角色卡索引，一张角色卡归并其所有皮肤。
   * @param {Array<{title:string,type:string,entries:object[]}>} groups 已有的生物与道具资料。
   * @param {CharacterEntry[]} illustrations 来源目录中的角色图片。
   * @param {object[]} loreSections 世界种族设定的原始分节。
   */
  indexRecords(groups, illustrations, loreSections) {
    // 自动生成的浏览图与缩略图路径均以此资源目录为基准。
    const illustrationRoot = "./assets/character-references/";
    // 已有设定图继续作为种族条目的首张图片。
    for (const group of groups) {
      for (const profile of group.entries) {
        const type = profile.type ?? group.type;
        const race = profile.race ?? (type === "道具" ? "" : profile.name);
        // 道具和人物等条目也可直接收录附图，格式与角色立绘的浏览图一致。
        const pictures = (profile.pictures ?? []).map((picture) => ({
          src: picture.src,
          thumb: picture.thumb ?? picture.src,
          label: picture.label,
          alt: picture.alt ?? profile.name,
          portrait: picture.portrait,
        }));
        if (profile.image) {
          const source = "./assets/species/" + profile.image;
          pictures.unshift({ src: source, thumb: source, label: "设定图", alt: profile.alt ?? profile.name });
        }
        // 设定卡保留名称索引，供地域条目直接打开。
        const entry = { key: profile.name, name: profile.name, race, type, profile, pictures };
        this.records.set(profile.name, entry);
        this.profiles.push(entry);
      }
    }

    // 同名图鉴已包含分布，立绘只额外引用其他设定和没有独立图鉴的族群总述。
    const lore = new Map(loreSections.flatMap((section) => section.entries
      .filter((entry) => !section.showProfiles || !this.records.has(entry.title)))
      .map((entry) => [entry.title, entry]));
    for (const item of illustrations) {
      const key = [item.race, item.group].join("/");
      let record = this.records.get(key);
      if (!record) {
        const ancestors = [item.group, item.subtype, item.race];
        const knownProfile = ancestors.map((name) => this.records.get(name)?.profile).find(Boolean);
        const knownLore = ancestors.map((name) => lore.get(name) ?? lore.get(name + "族")).find(Boolean);
        record = {
          key,
          name: item.group,
          race: item.race,
          subtype: item.subtype,
          profile: knownProfile,
          lore: knownLore,
          pictures: [],
          skins: new Map(),
        };
        if (!this.taxonomy.has(item.race)) this.taxonomy.set(item.race, new Set());
        this.taxonomy.get(item.race).add(item.subtype);
        this.records.set(key, record);
        this.portraits.push(record);
      }
      // 每个 skin 目录只加载当前选中的立绘，封面直接使用该皮肤第一张。
      if (!record.skins.has(item.skin)) record.skins.set(item.skin, []);
      record.skins.get(item.skin).push({
        src: illustrationRoot + item.image,
        thumb: illustrationRoot + item.thumb,
        label: item.label,
        alt: item.group + " 皮肤 " + item.skin.slice(4) + " · 立绘 " + item.label,
        portrait: true,
      });
    }

    for (const entry of this.records.values()) {
      const profile = entry.profile;
      entry.terms = normalizeAtlasText([entry.name, entry.race, entry.subtype, entry.type,
        entry.lore?.description,
        profile?.role, profile?.habitat, profile?.traits, profile?.behavior, profile?.use,
        ...(profile?.facts ?? []).flat(), ...(profile?.aliases ?? [])].join(" "));
    }
  }

  /** 从实际资源目录构建大种族入口。 */
  renderFamilies() {
    const buttons = ["", ...this.taxonomy.keys()].map((race) => {
      const button = atlasElement("button", race || "全部种族", "filter-button");
      button.type = "button";
      button.value = race;
      button.setAttribute("aria-pressed", String(!race));
      return button;
    });
    this.families.replaceChildren(...buttons);
  }

  /** 切换大种族时仅列出该种族实际拥有的子种族，单一选项时收起筛选。 */
  setSubtypeOptions() {
    const subtypes = [...(this.taxonomy.get(this.family) ?? [])];
    const previous = this.subtype.value;
    this.subtype.replaceChildren(new Option("全部子种族", ""), ...subtypes.map((name) => new Option(name, name)));
    if (subtypes.includes(previous)) this.subtype.value = previous;
    this.subtype.closest("label").hidden = this.mode !== "portraits" || subtypes.length < 2;
  }

  /** 在当前视图内组合种族或资料类型和关键词，筛选后返回第一页。 */
  filter() {
    const portraits = this.mode === "portraits";
    const subtype = this.subtype.value;
    const query = normalizeAtlasText(this.search.value);
    // 搜索 skin02 或「皮肤02」时匹配实际编号，避免把角色编号当成皮肤编号。
    const skin = portraits ? query.match(/(?:skin|皮肤)\s*(\d+)(?!\d)/) : null;
    this.searchedSkin = skin ? "skin" + skin[1].padStart(2, "0") : "";
    const terms = (skin ? query.replace(skin[0], " ") : query).split(/\s+/).filter(Boolean);
    this.matches = (portraits ? this.portraits : this.profiles).filter((entry) =>
      (portraits
        ? (!this.family || entry.race === this.family) && (!subtype || entry.subtype === subtype) &&
          (!this.searchedSkin || entry.skins.has(this.searchedSkin))
        : !this.type || entry.type === this.type) &&
      terms.every((term) => entry.terms.includes(term)));
    this.page = 0;
    this.renderPage();
  }

  /** 仅渲染当前页，更新结果计数、页码和翻页按钮。 */
  renderPage() {
    const total = this.matches.length;
    const start = this.page * this.pageSize;
    const end = Math.min(start + this.pageSize, total);
    const pages = Math.ceil(total / this.pageSize);
    // 分页按钮仅在有第二页时出现。
    this.pages.hidden = pages <= 1;
    this.pages.querySelector('[data-page-step="-1"]').disabled = this.page === 0;
    this.pages.querySelector('[data-page-step="1"]').disabled = end === total;
    this.pages.querySelector(".atlas-page-number").textContent = (this.page + 1) + " / " + pages;
    if (!total) {
      this.result.textContent = "共 0 项";
      const message = this.mode === "profiles" && this.type === "道具" && !this.search.value.trim()
        ? "暂无道具条目。" : "暂无匹配的图鉴条目。";
      this.grid.replaceChildren(atlasElement("p", message, "empty-state"));
      return;
    }
    this.result.textContent = this.mode === "portraits"
      ? total + " 个角色 · " + (start + 1) + "–" + end
      : total + " 条资料 · " + (start + 1) + "–" + end;
    this.grid.replaceChildren(...this.matches.slice(start, end).map((entry) => this.makeCard(entry)));
  }

  /**
   * 创建卡片，只在封面之外显示名称和种族。
   * @param {AtlasRecord} entry 用于渲染的图鉴条目。
   * @returns {HTMLButtonElement} 可打开详情的图鉴卡片。
   */
  makeCard(entry) {
    const button = atlasElement("button", "", "species-card");
    button.type = "button";
    // 图片角色使用目录键，种族资料继续使用名称键。
    button.dataset.atlasEntry = entry.key;
    button.setAttribute("aria-haspopup", "dialog");
    const cover = entry.skins
      ? (entry.skins.get(this.searchedSkin) ?? entry.skins.values().next().value)[0]
      : entry.pictures[0];
    if (cover) {
      // 封面使用缩略图，卡片名称已经提供可读标签。
      const image = atlasElement("img", "", cover.portrait ? "species-card__image is-portrait" : "species-card__image");
      image.alt = "";
      image.loading = "lazy";
      image.decoding = "async";
      image.src = cover.thumb;
      button.append(image);
    } else {
      button.append(atlasElement("span", "暂无图像", "species-card__placeholder"));
    }
    const caption = atlasElement("span", "", "species-card__body");
    caption.append(atlasElement("span", entry.name, "species-card__title"));
    if (entry.skins) {
      caption.append(atlasElement("span", entry.race + " · " + entry.skins.size + " 套皮肤", "species-card__category"));
    } else if (entry.race && entry.race !== entry.name) {
      caption.append(atlasElement("span", entry.race, "species-card__category"));
    }
    button.append(caption);
    return button;
  }

  /**
   * 从卡片或地域条目打开图鉴，详情关闭后由浏览器恢复入口焦点。
   * @param {string} key 设定条目的名称或立绘角色的目录键。
   * @param {HTMLButtonElement} trigger 打开详情的按钮。
   */
  openRecord(key, trigger) {
    const entry = this.records.get(key);
    if (!entry) return;
    this.current = entry;
    this.dialog.querySelector("#species-detail-title").textContent = entry.name;
    this.dialog.querySelector(".detail-kicker").textContent = (entry.skins
      ? [...new Set([entry.race, entry.subtype])]
      : [entry.type, entry.race].filter(Boolean)).join(" · ");
    this.renderProfile(entry);
    this.wardrobe.hidden = !entry.skins || entry.skins.size < 2;
    this.skinList.replaceChildren(...Array.from(this.wardrobe.hidden ? [] : entry.skins, ([skin, pictures]) => {
      const button = atlasElement("button", "", "atlas-skin");
      const image = atlasElement("img");
      const title = "皮肤 " + skin.slice(4);
      button.type = "button";
      button.dataset.skin = skin;
      button.setAttribute("aria-pressed", "false");
      image.alt = "";
      image.loading = "lazy";
      image.decoding = "async";
      image.src = pictures[0].thumb;
      button.append(image, atlasElement("span", title), atlasElement("small", pictures.length + " 张"));
      return button;
    }));
    if (entry.skins) {
      this.selectSkin(entry.skins.has(this.searchedSkin) ? this.searchedSkin : entry.skins.keys().next().value);
    }
    else this.renderPictures(entry.pictures);
    trigger?.focus({ preventScroll: true });
    this.dialog.showModal();
    this.dialog.scrollTop = 0;
    // 搜索直达靠后的皮肤时，让选中的封面在皮肤列表中可见。
    this.skinList.scrollTo(0, 0);
    const selectedSkin = this.skinList.querySelector('[aria-pressed="true"]');
    if (selectedSkin) {
      const list = this.skinList.getBoundingClientRect();
      const item = selectedSkin.getBoundingClientRect();
      this.skinList.scrollBy(Math.max(0, item.right - list.right), Math.max(0, item.bottom - list.bottom));
    }
  }

  /**
   * 切到目标皮肤，并从该皮肤的第一张立绘开始展示。
   * @param {string} skin 目录中的皮肤编号，例如 skin01。
   */
  selectSkin(skin) {
    for (const button of this.skinList.children) {
      button.setAttribute("aria-pressed", String(button.dataset.skin === skin));
    }
    this.renderPictures(this.current.skins.get(skin), "皮肤 " + skin.slice(4));
  }

  /**
   * 构建当前皮肤或设定词条的选图控件。
   * @param {AtlasPicture[]} pictures 当前可以浏览的图片。
   * @param {string} skinTitle 当前皮肤标签，设定附图留空。
   */
  renderPictures(pictures, skinTitle = "") {
    this.pictures = pictures;
    this.pictureIndex = 0;
    // 只有一张立绘时省去重复的缩略图。可换装的角色保留翻图栏，切换皮肤时浏览区等高。
    const showPictureList = pictures.length > 1 || (!this.wardrobe.hidden && pictures.length === 1);
    this.dialog.querySelector(".atlas-media__skin").textContent = skinTitle;
    this.dialog.querySelector(".atlas-media__skin").hidden = !skinTitle;
    // 用缩略图提供选图入口，只为当前选择加载大图。
    this.thumbs.replaceChildren(...(showPictureList ? pictures.map((picture, index) => {
      const button = atlasElement("button", "", "atlas-thumb");
      const image = atlasElement("img");
      button.type = "button";
      button.dataset.pictureIndex = index;
      button.setAttribute("aria-label", "第 " + (index + 1) + " 张 " + picture.label);
      button.setAttribute("aria-pressed", "false");
      button.title = picture.label;
      image.alt = "";
      image.loading = "lazy";
      image.decoding = "async";
      image.src = picture.thumb;
      button.append(image);
      return button;
    }) : []));
    this.dialog.querySelector(".atlas-media").hidden = pictures.length === 0;
    this.dialog.querySelector(".atlas-media__bar").hidden = !showPictureList;
    this.thumbs.hidden = !showPictureList;
    this.thumbs.scrollLeft = 0;
    if (pictures.length) this.selectPicture(0);
    else this.picture.removeAttribute("src");
  }

  /**
   * 展示已确认的资料，缺少个体资料的角色注明引用的种族。
   * @param {AtlasRecord} entry 当前图鉴条目。
   */
  renderProfile(entry) {
    const profile = entry.profile;
    this.detail.hidden = Boolean(entry.skins && !profile && !entry.lore);
    this.detail.replaceChildren();
    if (entry.lore) {
      this.detail.append(atlasElement("h3", entry.lore.title + "设定"),
        atlasElement("p", entry.lore.description, "detail-summary"));
    }
    if (!profile) {
      if (!entry.skins) this.detail.append(atlasElement("p", "资料待补充。", "detail-summary"));
      return;
    }

    // 个体只有种族级描述时，注明文字适用的对象。
    const summary = atlasElement("p", profile.role, "detail-summary");
    const facts = atlasElement("dl", "", "detail-facts");
    // 自定义的词条字段适用于道具等不同于生物的资料。
    const fields = profile.facts ?? [
      ["栖地", profile.habitat], ["识别与能力", profile.traits],
      ["社会与习性", profile.behavior], ["剧情与玩法", profile.use],
    ];
    for (const [label, value] of fields) {
      if (!value) continue;
      const row = atlasElement("div");
      row.append(atlasElement("dt", label), atlasElement("dd", value));
      facts.append(row);
    }
    if (entry.name !== profile.name && entry.lore?.title !== profile.name) {
      this.detail.append(atlasElement("h3", profile.name + "的种族资料"));
    }
    this.detail.append(summary, facts);
  }

  /** 绑定大图切换、键盘翻图和遮罩退出。 */
  bindPictureControls() {
    this.dialog.addEventListener("click", (event) => {
      // 缩略图直接前往该图，翻图按钮按顺序移动。
      const thumb = event.target.closest("[data-picture-index]");
      const step = event.target.closest("[data-image-step]");
      const skin = event.target.closest("[data-skin]");
      if (skin) this.selectSkin(skin.dataset.skin);
      else if (thumb) this.selectPicture(Number(thumb.dataset.pictureIndex));
      else if (step) this.selectPicture(this.pictureIndex + Number(step.dataset.imageStep));
      else if (event.target === this.dialog) {
        const bounds = this.dialog.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right ||
            event.clientY < bounds.top || event.clientY > bounds.bottom) this.dialog.close();
      }
    });
    this.dialog.addEventListener("keydown", (event) => {
      // 左右键与按钮执行同一套图序边界检查。
      if (this.wardrobe.contains(event.target) || this.pictures.length < 2 ||
          (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
      event.preventDefault();
      this.selectPicture(this.pictureIndex + (event.key === "ArrowRight" ? 1 : -1));
      // 在缩略图上用键盘翻图时，让焦点与选中的图片一致。
      if (this.thumbs.contains(document.activeElement)) {
        this.thumbs.children[this.pictureIndex].focus({ preventScroll: true });
      }
    });
  }

  /** 在图鉴上方查看当前原图，并通过原生对话框回到原入口。 */
  bindOriginalViewer() {
    // 查看器独立于详情弹窗，保留其当前图片、滚动和筛选状态。
    const viewer = document.getElementById("atlas-image-viewer");
    const trigger = this.dialog.querySelector(".atlas-media__original");
    // 返回和缩放固定在工具栏，原图超出视口时只滚动浏览区。
    const toolbar = viewer.querySelector(".atlas-image-viewer__toolbar");
    const stage = viewer.querySelector(".atlas-image-viewer__stage");
    const picture = stage.querySelector("img");
    const resize = toolbar.querySelector("[data-original-size]");

    trigger.addEventListener("click", () => {
      // 使用当前选图的原文件，每次进入时先等比完整展示。
      picture.src = this.picture.src;
      picture.alt = this.picture.alt;
      viewer.removeAttribute("data-original-size");
      resize.setAttribute("aria-pressed", "false");
      trigger.focus({ preventScroll: true });
      viewer.showModal();
      stage.scrollTo(0, 0);
    });
    resize.addEventListener("click", () => {
      // 以图像中心为起点进入原尺寸，拖动任一滚动条可查看边缘。
      const original = viewer.toggleAttribute("data-original-size");
      resize.setAttribute("aria-pressed", String(original));
      stage.scrollTo((stage.scrollWidth - stage.clientWidth) / 2, (stage.scrollHeight - stage.clientHeight) / 2);
    });
    viewer.addEventListener("click", (event) => {
      // 图片和滚动条仍可操作，只通过可点击的留白、返回键或 Escape 退出。
      if (event.target === viewer || event.target === toolbar) {
        viewer.close();
      } else if (event.target === stage) {
        const bounds = stage.getBoundingClientRect();
        if (event.clientX < bounds.left + stage.clientWidth && event.clientY < bounds.top + stage.clientHeight) viewer.close();
      }
    });
  }

  /**
   * 切换当前大图、可用按钮与缩略图选中状态。
   * @param {number} index 目标图片在条目内的序号，从零开始。
   */
  selectPicture(index) {
    const picture = this.pictures[index];
    if (!picture) return;
    this.pictureIndex = index;
    this.picture.src = picture.src;
    this.picture.alt = picture.alt;
    this.dialog.querySelector(".atlas-media__count").textContent = (index + 1) + " / " + this.pictures.length + " · " + picture.label;
    this.dialog.querySelector('[data-image-step="-1"]').disabled = index === 0;
    this.dialog.querySelector('[data-image-step="1"]').disabled = index === this.pictures.length - 1;

    // 缩略图列表独立横向滚动，选图时不移动详情正文。
    const thumb = this.thumbs.children[index];
    if (!thumb) return;
    this.thumbs.querySelector('[aria-pressed="true"]')?.setAttribute("aria-pressed", "false");
    thumb.setAttribute("aria-pressed", "true");
    if (this.dialog.open) {
      const frame = this.thumbs.getBoundingClientRect();
      const selected = thumb.getBoundingClientRect();
      if (selected.left < frame.left) this.thumbs.scrollLeft -= frame.left - selected.left;
      else if (selected.right > frame.right) this.thumbs.scrollLeft += selected.right - frame.right;
    }
  }
}

// 沿用品质表的色阶，避免把研发成果当成市场上的量产品质。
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

// 在图鉴建索引前汇入产地，按国家、药名或供应情况都能检索到相应药品。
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

// 药效表的列头直接打开对应图鉴，保留当前系统章节的阅读位置。
function renderMedicineTable(gallery) {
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
    button.addEventListener("click", () => gallery.openRecord(medicine.name, button));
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
function renderFieldGuide(world, gallery) {
  function itemLink(item) {
    const button = atlasElement("button", "", "item-link");
    button.type = "button";
    button.setAttribute("aria-haspopup", "dialog");
    button.setAttribute("aria-label", "查看" + item.name + "图鉴");
    const image = atlasElement("img");
    image.alt = "";
    image.loading = "lazy";
    image.src = item.pictures[0].src;
    button.append(image, atlasElement("span", item.name));
    button.addEventListener("click", () => gallery.openRecord(item.name, button));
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

// 先整理产地并建立图鉴索引，地图和设定再绑定各自的入口。
renderMedicineOrigins(window.empyreanAtlasData.world, window.JOURNEY_ATLAS.realms);
const atlasGallery = new AtlasGallery(window.empyreanAtlasData.groups, window.empyreanCharacterCatalog,
  window.empyreanAtlasData.world.loreSections);
new WorldMap(window.empyreanAtlasData.world.maps, window.JOURNEY_ATLAS);
new EmpyreanAtlas(window.empyreanAtlasData.world, atlasGallery, window.JOURNEY_ATLAS);
renderMedicineTable(atlasGallery);
renderFieldGuide(window.empyreanAtlasData.world, atlasGallery);
renderCalendar(window.empyreanAtlasData.world.calendar);
bindLandPreview();
document.querySelectorAll(".damage-preview").forEach(bindDamagePreview);
// 规则正文填充完毕后再定位栏目锚点，避免前文增高将目标章节推到屏幕外。
new LibraryNavigation();
new WorldSectionNavigation();
