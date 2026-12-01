"use strict";

// 图鉴页面的 DOM、查询条件与详情对话框仅由当前页面实例管理。
class EmpyreanAtlas {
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
    this.drawFilters();
    this.renderResults();
    this.search.addEventListener("input", () => this.renderResults());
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

  /** 填充地理概况、各地区的关联条目、生态规则及资料来源。 */
  drawWorld() {
    const { world } = this.data;
    document.querySelector("#world-summary").replaceChildren(this.element("p", world.intro));

    const regions = world.regions.map((region) => {
      const card = this.element("article", "", "region-card");
      card.append(this.element("h4", region.name), this.element("p", region.overview));
      if (region.route) card.append(this.element("p", region.route, "region-route"));
      const related = this.element("div", "", "region-links");
      for (const name of region.species) {
        const button = this.element("button", name, "region-species");
        button.type = "button";
        button.addEventListener("click", () => this.showSpecies(name));
        related.append(button);
      }
      card.append(related);
      return card;
    });
    document.querySelector("#regions-list").replaceChildren(...regions);

    const rules = world.rules.map((rule) => {
      const card = this.element("article", "", "rule-card");
      card.append(this.element("h4", rule.title), this.element("p", rule.description));
      return card;
    });
    document.querySelector("#rules-list").replaceChildren(...rules);

    const references = world.references.map((source) => {
      const item = this.element("li");
      const link = this.element("a", source.label, "text-link");
      link.href = source.href;
      item.append(link);
      return item;
    });
    document.querySelector("#references-list").replaceChildren(...references);
    this.drawMapChooser(world.maps);
  }

  /**
   * 创建地图图层选择，并同步图片说明和原图链接。
   * @param {Array} maps 依默认显示顺序排列的三种地图。
   */
  drawMapChooser(maps) {
    const panel = document.querySelector("#geography");
    const image = panel.querySelector("#map-image");
    const heading = panel.querySelector(".map-panel__caption h3");
    const links = panel.querySelectorAll("a");
    const buttons = this.element("div", "", "map-choices");
    const note = this.element("p", "", "map-note");
    buttons.setAttribute("role", "group");
    buttons.setAttribute("aria-label", "切换地图");
    note.setAttribute("aria-live", "polite");
    panel.prepend(buttons);
    panel.append(note);

    const activate = (map) => {
      const path = "./assets/" + map.image;
      if (image.getAttribute("src") !== path) image.src = path;
      image.alt = "《晴空纪》" + map.title + "，" + map.caption;
      heading.textContent = map.title;
      note.textContent = map.caption;
      for (const link of links) link.href = path;
      links[0].setAttribute("aria-label", "打开" + map.title + "原图");
      for (const button of buttons.children) {
        button.setAttribute("aria-pressed", String(button.value === map.image));
      }
    };

    for (const [map, label] of maps.map((map, index) => [map, ["种族与怪兽", "疆域与据点", "城镇交通"][index]])) {
      const button = this.element("button", label, "filter-button");
      button.type = "button";
      button.value = map.image;
      button.addEventListener("click", () => activate(map));
      buttons.append(button);
    }
    activate(maps[0]);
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
    this.result.textContent = "显示 " + matches.length + " / " + this.entries.size + " 个条目";
    if (!matches.length) {
      this.grid.replaceChildren(this.element("p", "未找到匹配条目。可换一个关键词或选择「全部」。", "empty-state"));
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

new EmpyreanAtlas(window.empyreanAtlasData);
