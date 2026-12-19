// 《晴空纪》可检索的规则正文与技术方案。脚本在 data.js 和行旅图数据之后加载。
(() => {
  "use strict";

  // 规则页与地图共用原始名称和数值。这里仅做归类与展示，不改写资料对象。
  const world = window.empyreanAtlasData.world;
  const realms = window.JOURNEY_ATLAS.realms;
  const lore = new Map(world.loreSections.filter(item => item.systemChapter)
    .map(item => [item.systemChapter, item.entries]));
  const pages = [];
  const articles = new Map();
  // 旧书签和正文小节都归到唯一的主题页。导航据此换页，再对齐对应小节。
  const aliases = Object.assign(Object.create(null), {
    "character-growth": "growth-points",
    "homestead-system": "land-rights",
    homestead: "land-rights",
    equipment: "equipment-slots"
  });

  /** 将资料中的纯文本转义后插入模板，保留作者输入的比较符号。 */
  function text(value) {
    return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;").replaceAll('"', "&quot;");
  }

  /** 注册目录摘要、正文小节及可选的试算初始化函数。小节的首项是稳定的旧链接锚点。 */
  function addPage(group, id, title, summary, sections, mount) {
    pages.push({ id, title, group, summary });
    const body = sections.map(([anchor, label, content]) => {
      aliases[anchor] = id;
      return `<h2 id="${anchor}">${text(label)}</h2>\n${content}`;
    }).join("\n");
    articles.set(id, { body, mount });
  }

  /** 所有链接保留原生锚点行为，兼容目录路由、浏览器历史与复制链接。 */
  function link(id, label) {
    return `<a href="#${text(id)}">${text(label)}</a>`;
  }

  /** 图标沿用物资记录，文字保持可复制和检索。 */
  function itemLabel(entry) {
    const image=entry.pictures?.[0]?.src;
    if(!image) return text(entry.name);
    return `<span class="material-name"><img src="${text(image)}" width="22" height="27" alt="" loading="lazy">${text(entry.name)}</span>`;
  }

  /** 表头和行首标明作用域，窄屏时表格可在正文内横向滚动。内容允许内联链接。 */
  function table(headers, rows, caption = "") {
    return `<div class="table-scroll"><table>
      ${caption ? `<caption>${text(caption)}</caption>` : ""}
      <thead><tr>${headers.map(label => `<th scope="col">${typeof label==="string" ? text(label) : itemLabel(label)}</th>`).join("")}</tr></thead>
      <tbody>${rows.map(([name, ...cells]) => `<tr><th scope="row">${name}</th>${
        cells.map(value => `<td>${value}</td>`).join("")}</tr>`).join("\n")}</tbody>
    </table></div>`;
  }

  /** 短定义及配置条目统一按「术语、解释」展示。 */
  function definitions(entries) {
    return `<dl>${entries.map(({ title, description }) =>
      `<div><dt>${text(title)}</dt><dd>${text(description)}</dd></div>`).join("\n")}</dl>`;
  }

  /** 公式逐行排列，方便复制和核算。 */
  function formula(...lines) {
    return `<div class="rule-formula">${lines.map(line => `<code>${text(line)}</code>`).join("\n")}</div>`;
  }

  /** 将尚无定案的开发决策从已确认规则中单列。 */
  function pending(description) {
    return `<p class="rule-note"><strong>待定</strong>　${text(description)}</p>`;
  }

  // 九阶只按字母顺序计差。共用同一品质色的两阶也要分别计数。
  const grades = [
    ["白", ["F", "E"], "white"], ["绿", ["D", "C"], "green"], ["蓝", ["B"], "blue"],
    ["紫", ["A"], "purple"], ["橙", ["S"], "orange"], ["红", ["SS"], "red"], ["暗金", ["SSS"], "dark-gold"]
  ];
  const ranks = grades.flatMap(([, letters]) => letters);
  /** 保留品质名称，缺少颜色显示时仍可从文字核对档位。 */
  function gradeLabel(name) {
    const tone = grades.find(([label]) => label === name)?.[2];
    return `<span class="rule-grade" data-tone="${tone}">${text(name)}档</span>`;
  }

  // 成长点数、职业与子种族关系分开登记，方便单独检索隐藏条件。
  const growth = "角色与成长";
  const numberFormat = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2 });
  const percentage = new Intl.NumberFormat("zh-CN", { style: "percent", maximumFractionDigits: 2 });

  addPage(growth, "combat-ranks", "战斗力阶级与属性成长",
    "游戏没有角色等级。每个单位都有战斗力阶级，野生战斗单位在出生时定阶，玩家角色的阶级就是公会评级。", [
      ["rank-sources", "九阶与评级来源",
        `<p>战斗力阶级从低到高依次为 <strong>${ranks.join(" → ")}</strong>。每相邻两档相差一阶，S 到 SSS 相差两阶。</p>` +
        table(["对象", "评级依据", "用途"], [
          ["野生战斗单位", "系统在个体出生时决定评级。", "生成个体属性。被击杀时取这一个体的评级。"],
          ["玩家角色", `以${link("guild-ranks", "自由公会评级")}为准。`, "公会评级提高时，一次性增加各项属性。"],
          ["玩家击杀结算", `从自身各项属性推算${link("true-rank", "隐性真实评级")}。`, "与被击杀单位比较，计算经验收益。此项不改变公会评级。"]
        ]) +
        pending("玩家取得首次公会评级前的阶级与初评结算时点，以及其他单位的定阶方式。")],
      ["rank-growth", "种族初始属性与个性增长值",
        `<p>每个种族分别设定${link("base-attributes", "各项属性")}的初始值、F 至 SSS 九个不同的评级成长倍率，以及隐藏的${link("kill-experience", "被击杀基础经验值")}。同一阶的各项属性共用本种族该阶的倍率。</p>
         <p>单位出生时确定<strong>个性增长值</strong>，即各项属性在各阶的增长区间。野生单位从 F 阶算到出生评级，首尾都计入。每一阶的每一项属性都在自己的区间内独立抽取一个整数，包含两端。</p>` +
        formula("某属性的当阶增量 = 该属性本阶随机值 × 本种族该阶成长倍率",
          "出生属性 = 种族初始值 + 从 F 到出生评级的各阶增量之和") +
        `<p>F 阶也要计算一次增长。B 阶要依次计入 F、E、D、C、B 共五次。初始值只加一次，倍率只乘当阶抽取的数值。</p>` +
        pending("各族的正式初始值、九阶成长倍率、个性增长区间的生成规则和小数精度。")],
      ["fang-wolf-example", "牙狼算例 · 同阶个体差异",
        `<p>曙辉原野的${link("species-gale-fang", "牙狼")}甲出生时为 B 阶。从 F 到 B，每一阶都分别在体能 3～5、魔素 2～3、速度 5～7 的区间内抽取。下表假设五阶倍率依次为 1、2、3、4、5，每格列出抽取值与当阶倍率。</p>` +
        table(["牙狼甲", "体能", "魔素", "速度"], [
          ["种族初始值", 10, 5, 20],
          ["个性增长值", "3～5", "2～3", "5～7"],
          ["F", "4 × 1", "3 × 1", "6 × 1"],
          ["E", "3 × 2", "2 × 2", "5 × 2"],
          ["D", "5 × 3", "2 × 3", "7 × 3"],
          ["C", "4 × 4", "3 × 4", "6 × 4"],
          ["B", "5 × 5", "2 × 5", "7 × 5"],
          ["出生属性", "<strong>76</strong>", "<strong>40</strong>", "<strong>116</strong>"]
        ], "B 阶牙狼 · 倍率和抽取结果仅供演算") +
        formula("体能 = 10 + 4×1 + 3×2 + 5×3 + 4×4 + 5×5 = 76") +
        `<p>同为 B 阶的牙狼乙，假如只有最后一次体能抽取从 5 变为 3，最终体能就是 66。两头牙狼的阶级相同，体能相差 10 点。${link("companion-forms", "查看牙狼成为同伴后的形态差异")}。</p>`],
      ["guild-growth", "玩家角色的公会晋阶",
        `<p>玩家每项属性的个性增长值固定为 <strong>5～5</strong>。公会评级提高时，按本种族新达到的每一阶计算增量，一次性加到各项属性上。已经结算过的阶级不重复计算。</p>` +
        formula("每项属性本次增加值 = 5 × 本种族本次新增各阶的成长倍率之和") +
        `<p>首次计算时从 F 累加至初评所在阶。此后若从 D 晋至 B，只加 C 与 B 两阶。若该族这两阶的倍率分别为 4、5，每项属性一次增加 5 × (4 + 5) = 45。</p>
         <p>公会另按专长${link("guild-professions", "认定职业")}。玩家还可用${link("experience-conversion", "经验兑换能力点")}自由加点。加点会影响隐性真实评级，公会晋阶仍须经公会评定。</p>`]
    ]);

  // 两侧从同阶的 1 倍出发。低阶收益下降较快，越阶奖励上升较缓。
  const xpCurve = { high: 50, low: 0.01, rewardDecay: 0.75, penaltyDecay: 0.4 };
  function experienceFactor(gap) {
    const limit = gap < 0 ? xpCurve.low : xpCurve.high;
    const decay = gap < 0 ? xpCurve.penaltyDecay : xpCurve.rewardDecay;
    return limit + (1 - limit) * decay ** Math.abs(gap);
  }

  // 示例种族 F 至 SSS 的成长倍率依次取 1 至 9，每阶固定增长 5 × 该阶倍率。
  const sampleThresholds = ranks.map((_, i) => 5 * (i + 1) * (i + 2) / 2);
  const sampleAttributes = [
    ["xp-stamina", "体能上限", 20], ["xp-mana", "魔素上限", 10], ["xp-speed", "速度", 15]
  ];
  const xpFormat = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 5 });

  // 算例与曲线共用参数，按相邻两阶的实际倍率差展示每步增减。
  function experienceSteps(direction) {
    return [1, 2, 3].map(n => xpFormat.format(Math.abs(
      experienceFactor(direction * n) - experienceFactor(direction * (n - 1))
    ))).join("、");
  }

  // 仅在显示时取近似值。临界分数不显示成已经到达的门槛，余数也不能显示成 100。
  function formatGrowth(value) {
    const label = xpFormat.format(value);
    return !Number.isInteger(value) && !label.includes(".") ? String(value) : label;
  }

  // 两侧量级差异较大，分别使用线性刻度，便于看清低阶收益的变化。
  function experienceChart() {
    const gaps = ranks.map((_, i) => i);
    const x = i => 100 * i / (ranks.length - 1);
    const plot = (direction, title, ticks) => {
      const y = m => 100 * (1 - m / ticks.at(-1));
      const points = gaps.map(i => [x(i), y(experienceFactor(i * direction))]);
      return `<div>
        <strong>${title}</strong>
        <svg class="${direction > 0 ? "higher" : "lower"}" role="img" aria-label="${title}，从同阶到相差八阶，倍率变化逐渐趋缓。数值见下表。">
          ${ticks.map(m => `<line y1="${y(m)}%" y2="${y(m)}%" x2="100%"/>
            <text x="-8" y="${y(m)}%" dy=".35em" text-anchor="end">${m}×</text>`).join("")}
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" overflow="visible">
            <polyline points="${points.join(" ")}" vector-effect="non-scaling-stroke"/>
          </svg>
          ${points.map(([cx, cy], i) => `<circle cx="${cx}%" cy="${cy}%" r="3.5"/>
            ${i % 2 === 0 ? `<text x="${cx}%" y="100%" dy="1.8em" text-anchor="middle">${i === 0 ? "同阶" : direction > 0 ? "+" + i : "−" + i}</text>` : ""}`).join("")}
        </svg>
      </div>`;
    };
    return `<figure class="xp-curve">
      ${plot(1, `越阶奖励 · 高八阶约 ${numberFormat.format(experienceFactor(ranks.length - 1))} 倍`, Array.from({ length: 6 }, (_, i) => xpCurve.high * i / 5))}
      ${plot(-1, `低阶衰减 · 低八阶约 ${xpFormat.format(experienceFactor(1 - ranks.length))} 倍`, [0, 0.25, 0.5, 0.75, 1])}
    </figure>`;
  }

  const xpExample = { base: 20, carry: 95 };
  function experienceExample() {
    const { base, carry } = xpExample;
    const earned = base * experienceFactor(1);
    const total = carry + earned;
    return `<p>例如已有 ${carry} 点经验，击杀基础经验为 ${base}、比自己高一阶的敌人，获得 ${xpFormat.format(earned)} 点经验。累计 ${xpFormat.format(total)} 点，兑换 ${Math.floor(total / 100)} 点能力点后余 ${xpFormat.format(total % 100)} 点。兑换不会提升${link("guild-growth", "公会评级")}。</p>`;
  }

  function experienceFields() {
    const ids = sampleAttributes.map(([id]) => id).join(" ");
    return `<div class="rule-preview xp-preview" role="group" aria-label="击杀经验试算">
      <p><strong>玩家属性</strong>　点选阶级填入示例属性。</p>
      <div class="xp-scale" role="group" aria-label="各阶示例门槛">
        ${ranks.map((rank, i) => `<button type="button" aria-label="填入 ${rank} 阶示例属性，门槛 ${sampleThresholds[i]}">
          <b>${rank}</b><span>${sampleThresholds[i]}</span></button>`).join("")}
      </div>
      ${sampleAttributes.map(([id, label, base]) => numberField(id, label, base + sampleThresholds[ranks.indexOf("B")])).join("")}
      <p><strong>击杀结算</strong></p>
      <label>敌方评级<select id="xp-target">${ranks.map((rank, i) =>
        `<option value="${i}"${rank === "A" ? " selected" : ""}>${rank}</option>`).join("")}</select></label>
      ${numberField("xp-base", "敌方基础经验", xpExample.base)}
      ${numberField("xp-remainder", "已有经验", xpExample.carry)}
      <output for="${ids} xp-target xp-base xp-remainder" id="xp-results"></output>
    </div>`;
  }

  function mountExperience(root) {
    if (!root.isConnected) return;
    const buttons = root.querySelectorAll(".xp-scale button");
    const fields = sampleAttributes.map(([id]) => root.querySelector("#" + id));
    buttons.forEach((button, i) => button.addEventListener("click", () => {
      fields.forEach((field, j) => { field.value = sampleAttributes[j][2] + sampleThresholds[i]; });
      fields[0].dispatchEvent(new Event("input"));
    }));
    preview(root, "xp-results", (stamina, mana, speed, enemy, base, previous) => {
      const values = [stamina, mana, speed].map(field => field.valueAsNumber);
      const score = values.reduce((sum, v, i) => sum + (v - sampleAttributes[i][2]), 0) / values.length;
      const valid = Number.isFinite(score) && values.every(value => value >= 0);
      const rank = valid ? Math.max(0, sampleThresholds.findLastIndex(t => score >= t)) : -1;
      buttons.forEach((button, i) => button.setAttribute("aria-current", String(i === rank)));
      if (!valid) return ["请填写有效的非负属性值。"];
      const own = `属性得分 ${formatGrowth(score)} · 隐性真实评级 ${ranks[rank]}`;
      const initial = base.valueAsNumber, carry = previous.valueAsNumber;
      if (!(initial >= 0 && carry >= 0 && carry < 100)) {
        return [own, "基础经验须为非负数，已有经验须大于等于 0 且小于 100。"];
      }
      const gap = Number(enemy.value) - rank;
      const factor = experienceFactor(gap);
      const earned = initial * factor;
      // 去掉浮点加法在整百兑换时留下的极小尾差。
      const total = Number((carry + earned).toPrecision(15));
      if (total > Number.MAX_SAFE_INTEGER) return [own, "经验数值过大，无法精确结算。"];
      const exact = n => Number(n.toFixed(5)) === Number(n.toPrecision(15));
      const sign = exact(factor) && exact(earned) ? "=" : "≈";
      return [
        `${own} · 阶差 ${gap > 0 ? "+" : ""}${gap}`,
        `获得经验 ${formatGrowth(initial)} × ${xpFormat.format(factor)} ${sign} ${xpFormat.format(earned)}`,
        `兑换 ${formatGrowth(Math.floor(total / 100))} 点能力点`,
        `剩余经验 ${formatGrowth(total % 100)}`
      ];
    });
  }

  addPage(growth, "kill-experience", "击杀经验与能力点",
    "击杀经验取决于敌方评级与玩家隐性真实评级的差距。同阶获得敌方种族的全部基础经验。从同阶到相差一阶时，经验变化最大，随后每一步的变化量逐渐减小。", [
      ["experience-conversion", "每满 100 点兑换能力点",
        `<p>每个种族都有隐藏的被击杀经验值，作为结算的基础经验。经验归击杀者所有，每满 <strong>100 点</strong>自动转为 <strong>1 点${link("point-types", "能力点")}</strong>，可自由分配。一次可兑换多点，余数留到下一次。</p>` +
        formula("累计经验 = 已有经验 + 本次击杀经验", "新增能力点 = 向下取整(累计经验 ÷ 100)", "剩余经验 = 累计经验 − 100 × 新增能力点") +
        experienceExample()],
      ["true-rank", "隐性真实评级",
        `<p>玩家的隐性真实评级由击杀时的各项属性推算。公会评级决定角色的${link("combat-ranks", "战斗力阶级")}，不直接代入经验公式。</p>
         <h3>建议算法 · 与本族各阶的标准属性比较</h3>
         <p>将每项常驻属性减去种族初始值，按各自的正权重求平均。计入晋阶和已分配能力点带来的增长。生命力、体能、魔素取上限，避免消耗资源改变收益。试算暂不计装备和临时效果。</p>` +
        formula("属性得分 = Σ[(当前属性 − 本族初始值) × 该项权重] ÷ Σ各项权重",
          "某阶门槛 = 5 × 本族从 F 到该阶的成长倍率之和") +
        `<p>取属性得分达到的最高阶。低于 F 阶门槛仍按 F 计算，最高为 SSS。即使公会评级没变，玩家加点后也可能跨过下一阶门槛。</p>` +
        pending("各项属性的权重，以及装备和临时效果是否计入真实评级。")],
      ["experience-curve", "阶差与经验倍率曲线",
        `<p>同阶获得 1 倍基础经验。越阶奖励趋近 <strong>${xpCurve.high} 倍</strong>，低阶收益趋近 <strong>${xpCurve.low} 倍</strong>。从同阶向两侧各跨出第一阶时，倍率变化最大。随后每多差一阶，新增的奖励或扣减逐渐减少。</p>
         <h3>越阶奖励与低阶衰减</h3>
         <p>${ranks.join("、")} 依次编号 0 至 8。试算采用两组递减系数。</p>
         <ul>
           <li><strong>越阶奖励</strong>　敌方每高一阶，倍率就向 ${xpCurve.high} 倍靠近，补上剩余差距的 ${percentage.format(1 - xpCurve.rewardDecay)}。从同阶的 1 倍起算，高一阶为 ${xpFormat.format(experienceFactor(1))} 倍，此后每阶增量为上一步的 ${percentage.format(xpCurve.rewardDecay)}。</li>
           <li><strong>低阶衰减</strong>　敌方低一阶时获得 ${xpFormat.format(experienceFactor(-1))} 倍经验。此后每低一阶，新增扣减为上一步扣减量的 ${percentage.format(xpCurve.penaltyDecay)}。</li>
         </ul>` +
        formula("阶差 d = 敌方评级序号 − 玩家隐性真实评级序号",
          "同阶（d = 0）　M = 1",
          `敌方较高（d > 0）　M = ${xpCurve.high} − ${xpCurve.high - 1} × ${xpCurve.rewardDecay} ^ d`,
          `敌方较低（d < 0）　M = ${xpCurve.low} + ${1 - xpCurve.low} × ${xpCurve.penaltyDecay} ^ |d|`,
          "本次击杀经验 = 敌方种族基础经验 × 倍率 M") +
        `<p><strong>${xpCurve.high} 倍是公式的理论极限。</strong>从 F 到 SSS 最多相差八阶，按这组系数，实际最高奖励约为 ${numberFormat.format(experienceFactor(ranks.length - 1))} 倍。</p>` +
        experienceChart() +
        `<p>从同阶开始，敌方每高一阶，前三次倍率分别增加 ${experienceSteps(1)}。反过来，敌方每低一阶，前三次倍率分别减少 ${experienceSteps(-1)}。</p>` +
        table(["相差阶数", "敌方较低", "敌方较高"], ranks.map((_, d) => [
          d || "同阶", `× ${xpFormat.format(experienceFactor(-d))}`, `× ${xpFormat.format(experienceFactor(d))}`
        ]), "阶差倍率对照 · 按完整精度累计，仅展示时取近似值") +
        `<p>例如玩家真实评级为 B，敌方种族基础经验为 ${xpExample.base}。击杀 C、B、A、S、SS 阶个体，依次获得 ${[-1, 0, 1, 2, 3].map(d => xpFormat.format(xpExample.base * experienceFactor(d))).join("、")} 点经验。</p>` +
        pending("各族基础经验、越阶奖励与低阶衰减的具体递减系数及经验精度。")],
      ["experience-preview", "击杀经验试算",
        `<p>按建议公式试算。示例只取体能、魔素、速度三项，初始值分别为 ${sampleAttributes.map(([, , base]) => base).join("、")}，权重相等。九阶成长倍率依次取 1 至 9。</p>` +
        experienceFields() +
        `<p>将敌方评级改为 B，核对同阶收益。再把玩家体能上限从 95 改为 185，属性得分会从 75 升到 105，真实评级达到 A。</p>`]
    ], mountExperience);

  addPage(growth, "growth-points", "点数与基础能力",
    "每满 100 点经验转化为 1 点可自由分配的能力点。天赋点用于点亮天赋节点，特技点用于取得特技。", [
      ["point-types", "点数分配", table(["点数", "投入对象", "判定方式"], [
        ["能力点", link("base-attributes", "基础能力"), `${link("kill-experience", "击杀经验")}每满 100 点兑换 1 点。玩家自由分配，按各项能力的转换公式换算增量。`],
        ["天赋点", link("talent-board", "种族天赋盘"), "可集中投入一条分支，也可在多个方向点亮节点。"],
        ["特技点", link("hidden-settings", "候选特技"), "使用时先筛选候选列表，玩家再从中选择。特技点较为稀有。"]
      ]) + `<p>可分配能力点的项目包括体能、魔素、速度、精准、幸运、生命力，以及物理攻击力、物理防御力、魔法攻击力和魔法防御力。</p>
         <p>假设 1 点能力点可换算为 10 点生命值，那么投入 3 点就会增加 30 点生命值。</p>` +
      pending("各项能力的正式换算公式和系数。")],
      ["base-attributes", "基础能力及影响", table(["能力", "影响范围"], [
        ["生命力", "以生命值反映角色的健康程度。生命值降至 0 时，角色死亡。"],
        ["体能", `奔跑、极速、跳跃、耕作、建设和部分技能消耗体能。见${link("movement", "行进与游泳")}。`],
        ["魔素", "施放需要魔素的技能、魔法或特技时，从当前存量中扣除。"],
        ["物理攻击力", "计入攻击方的总物理攻击力，决定物理伤害。"],
        ["物理防御力", "计入受击方的总物理防御力，抵御物理伤害。"],
        ["魔法攻击力", "计入攻击方的总魔法攻击力，决定魔法伤害。施法所需魔素单独判定。"],
        ["魔法防御力", "计入受击方的总魔法防御力，抵御魔法伤害。"],
        ["速度", "影响移动速度，可加快部分技能的施放、缩短冷却，并提高部分闪避判定的成功率。"],
        ["精准", "影响战斗命中率，也能提高耕作、建设等行为的成功率。"],
        ["幸运", "可提高部分命中、闪避、稀有掉落和魔物刷新的概率，也影响强化、打造和开宝箱时获得有利结果的机会。"],
        ["毒抗性", `同时降低${link("status-effects", "中毒伤害与持续时间")}。`],
        ["再生力", `提高生命力、魔素和体能的自然恢复速度，同时降低${link("status-effects", "流血伤害与持续时间")}。`]
      ]) + `<p>自身属性由${link("combat-ranks", "种族初始值与阶级成长")}、能力点投入等共同决定。出生时已有的物理和魔法攻防数值都可用能力点提升。战斗时，攻防加成通常主要来自${link("equipment-performance", "按性能折算的装备")}。${link("damage-resolution", "查看伤害试算")}</p>`]
    ]);

  const awakeningRules = world.hiddenRules.filter(rule => rule.title.startsWith("魔王种"));
  addPage(growth, "professions", "职业与特技",
    "自由公会依据当前专长认定职业。角色可以兼修其他方向，特技候选由能力、天赋和前置特技共同决定。", [
      ["guild-professions", "公会职业认定", definitions(world.professionRules) +
        `<p>${link("quality-ranks", "对照公会职称与任务难度")} · ${link("guild-growth", "公会晋阶与属性成长")} · ${link("weapon-skills", "查阅技能的装备条件")}</p>`],
      ["talent-board", "种族天赋盘",
        `<p>各族有各自的天赋盘。投入越集中，相关专长通常越突出。关键节点的分支通向标志性能力。</p>` +
        table(["方向", "专长与能力"], [
          ["魔法", "召唤、元素和辅助。"],
          ["剑术", "进攻剑技，提高精准、命中和打击要害的能力。"],
          ["防卫", "强化保护能力和生命力，可习得嘲讽等控场能力。"],
          ["游侠", "擅长敏捷行动，可习得偷盗、隐身、暗杀与探查。"]
        ])],
      ["hidden-settings", "特技的隐藏条件", definitions(world.hiddenRules.filter(rule => !awakeningRules.includes(rule))) +
        `<p>${link("growth-points", "返回点数分配")} · ${link("demon-lords", "查阅魔王种的隐藏觉醒条件")}</p>`]
    ]);

  addPage(growth, "race-affinity", "好感度与同伴",
    "按角色与子种族分别记录好感度。魔物同伴解锁兽人形态后，玩家可在保留全部自身属性和换取更多装备槽之间选择。", [
      ["affinity-records", "子种族好感度", definitions(lore.get("race-affinity")) +
        `<p>例如，同一玩家的两名角色都与精灵、矮人来往，需分别保存 2 × 2 = 4 份好感度记录。</p>` +
        pending("各子种族的初始好感度、每次增加值，以及任务和剧情的解锁门槛。")],
      ["companion-forms", "魔物与兽人形态切换",
        `<p>敌方魔物成为我方伙伴时，沿用该个体${link("rank-growth", "出生时生成的属性")}。解锁兽人形态后，玩家可自由切换两种形态。切换时始终按同一份原始属性换算。</p>` +
        table(["形态", "每项自身属性", "装备槽"], [
          ["原始魔物形态", "保留原值的 100%", "使用原有槽位"],
          ["兽人形态", "全部减半，取原值的 50%", `比魔物形态增加${link("form-slots", "装备槽")}`]
        ]) +
        `<p>以${link("fang-wolf-example", "B 阶牙狼甲")}为例，体能、魔素、速度原为 76、40、116，切换到兽人形态后为 38、20、58，切回后恢复为 76、40、116。其他自身属性同样换算，切换不会重新抽取个性增长值。</p>` +
        pending("兽人形态的首次解锁条件、属性减半时的小数处理，以及切换时当前生命、魔素和体能存量如何换算。")],
      ["companion-skins", "命名进阶与两类皮肤",
        `<p>魔物形态和兽人形态各有自己的皮肤。先选已解锁的形态，再从对应的皮肤中挑选外观。换皮肤不改变形态的属性比例和装备槽。</p>` +
        definitions(lore.get("companion-forms")) +
        `<p>${link("species-gale-fang", "牙狼图鉴")} · ${link("species-werewolf", "苍冕山脉的狼人")}</p>`]
    ]);

  addPage(growth, "demon-summoning", "召唤与魔王",
    "召唤契约决定恶魔能否短暂降临。魔王种是跨种族的觉醒身份，正式魔王须在八星魔王中占据一席。", [
      ["demon-contract", "肉体与召唤契约", definitions(lore.get("demon-summoning"))],
      ["demon-lords", "魔王种的觉醒与席位",
        definitions(awakeningRules) +
        `<h3>八星魔王 Ogdoad</h3>` +
        definitions(lore.get("demon-lords").filter(item => !["魔王种", "魔王特别技能"].includes(item.title))) +
        `<p>${link("quality-ranks", "核对身份品质")} · ${link("land-rights", "查阅境外置地资格")}</p>`]
    ]);

  addPage(growth, "quality-ranks", "评级与品质",
    "单位战斗力、公会职称和任务难度都采用 F 至 SSS 九阶。物品和装备的稀有度、公会职称、任务难度及族内身份共用七档品质色。", [
      ["guild-ranks", "公会职称与任务难度",
        `<p>玩家角色的${link("combat-ranks", "战斗力阶级")}与公会评级一致。任务难度描述委托的危险程度。${link("kill-experience", "击杀经验")}按敌方评级与玩家隐性真实评级之差计算。</p>` +
        table(["品质色", "公会职称", "任务难度"], grades.map(([name, letters]) => [gradeLabel(name), letters.join("、"), letters.join("、")])) +
        `<p>共用白档的 F、E 级和共用绿档的 D、C 级仍须显示字母，以便区分。暗金档的${link("art-specs", "界面规格")}与其他品质色分开处理。</p>`],
      ["identity-ranks", "族内地位与特殊身份", definitions(lore.get("quality-ranks")) +
        `<p>恶魔灵魂的颜色反映性格，和身份品质的底色分别记录。</p>`]
    ]);

  /** 创建带可读标签的数值输入。可留空的字段由各试算器解释空值。 */
  function numberField(id, label, value, { min = 0, max, step = "any", placeholder } = {}) {
    return `<label>${text(label)}<input id="${id}" type="number" min="${min}" step="${step}"` +
      `${max === undefined ? "" : ` max="${max}"`} value="${value}"` +
      `${placeholder ? ` placeholder="${text(placeholder)}"` : ""}></label>`;
  }

  /** 在同一组控件中监听试算输入，初次进入时也展示默认算例。 */
  function preview(root, outputId, calculate) {
    const output = root.querySelector(`#${outputId}`);
    const controls = Array.from(output.htmlFor, id => root.querySelector(`#${id}`));
    const update = () => {
      const result = calculate(...controls);
      output.replaceChildren(...result.map((part, i) => {
        const line = document.createElement(i ? "span" : "strong");
        line.textContent = part;
        return line;
      }));
    };
    for (const control of controls) control.addEventListener("input", update);
    update();
  }

  // 以下能耗仅用于试算和算例，非装备配置值。
  const sampleCosts = { weapon: 0.02, armor: 0.03, legs: 0.01 };

  /** 能耗填百分数，空值表示未装备。物理和魔法面板的控件分别绑定。 */
  function damageFields(type, prefix) {
    const id = name => prefix + name;
    const fields = ["attack-total", "defense-total", "weapon-cost", "armor-cost", "legs-cost"].map(id);
    const [a, d, weapon, armor, legs] = fields;
    const optional = { placeholder: "未装备" };
    return `<h3>${type}伤害试算</h3>
      <div class="rule-preview damage-preview" role="group" aria-label="${type}伤害试算">
        ${numberField(a, `总${type}攻击力 A`, 100)}
        ${numberField(d, `总${type}防御力 D`, 100)}
        ${numberField(weapon, "武器能耗 %", sampleCosts.weapon * 100, optional)}
        ${numberField(armor, "铠甲能耗 %", sampleCosts.armor * 100, optional)}
        ${numberField(legs, "双腿能耗 %", sampleCosts.legs * 100, optional)}
        <output for="${fields.join(" ")}" id="${id("damage-results")}"></output>
      </div>`;
  }

  /** 比例与能耗均用小数。空槽为 null，已穿的零能耗装备仍占一份。 */
  function equipmentLoss(weaponRate, armorRate, weapon, armor, legs) {
    const count = Number(armor !== null) + Number(legs !== null);
    const share = count ? armorRate / count : 0;
    return {
      count, share,
      weapon: weapon === null ? null : weapon * weaponRate,
      armor: armor === null ? null : armor * share,
      legs: legs === null ? null : legs * share
    };
  }

  /** 用未舍入的攻防比例分摊并扣除性能，只在展示结果时取近似值。 */
  function calculateDamage(attack, defense, ...equipment) {
    const a = attack.valueAsNumber;
    const d = defense.valueAsNumber;
    if (![a, d].every(n => Number.isFinite(n) && n >= 0)) return ["请输入非负的攻击力和防御力。"];
    const total = a + d;
    if (total === 0) return ["伤害 0", "攻防均为 0 时，装备损耗待定。"];
    const damage = a * (2 * (a / total));
    if (!Number.isFinite(total) || !Number.isFinite(damage)) return ["攻防数值过大，无法计算。"];

    const costs = equipment.map(field => field.value === "" && !field.validity.badInput
      ? null : field.valueAsNumber / 100);
    const hit = `伤害 ${numberFormat.format(damage)}`;
    if (costs.some(n => n !== null && (!Number.isFinite(n) || n < 0))) {
      return [hit, "能耗请填非负百分数，未装备的部位留空。"];
    }
    const weaponRate = (d / total) ** 1.5;
    const armorRate = (a / total) ** 1.5;
    const loss = equipmentLoss(weaponRate, armorRate, ...costs);
    const percent = n => n > 0 && n < 0.0001 ? "不足 0.01%" : percentage.format(n);
    const split = loss.count === 2 ? `各分得 ${percent(loss.share)}`
      : loss.count === 1 ? "单件全额承担" : "无防具可扣";
    const deduction = (name, value) => value === null ? `${name}未装备` : `${name}扣除 ${percent(value)}`;
    return [
      hit,
      `武器损耗比例 ${percent(weaponRate)}　防具总损耗比例 ${percent(armorRate)}（${split}）`,
      deduction("武器", loss.weapon), deduction("铠甲", loss.armor), deduction("双腿", loss.legs)
    ];
  }

  /** 例题从给定结算比例开始，使用与攻防试算相同的分摊规则。 */
  function fireballExample() {
    const weaponRate = 0.35, armorRate = 0.4;
    const { weapon, armor, legs } = sampleCosts;
    const { format } = percentage;
    const loss = equipmentLoss(weaponRate, armorRate, weapon, armor, legs);
    const row = (name, chestCost, legCost) => {
      const result = equipmentLoss(weaponRate, armorRate, weapon, chestCost, legCost);
      const cell = (cost, value) => cost === null ? "未装备"
        : `${format(cost)} × ${format(result.share)} <strong>= ${format(value)}</strong>`;
      return [name, cell(chestCost, result.armor), cell(legCost, result.legs)];
    };
    return `<div class="loss-example"><p>魔杖施放火球术，命中一名敌人。假设本次伤结给出的武器损耗比例为 ${format(weaponRate)}，防具总损耗比例 ${format(armorRate)}。魔杖能耗为 ${format(weapon)}，本次实际扣除 <strong>${format(weapon)} × ${format(weaponRate)} = ${format(loss.weapon)}</strong>，性能从 100% 降至 ${format(1 - loss.weapon)}。</p>
      <p>以敌方铠甲能耗 ${format(armor)}、双腿装备能耗 ${format(legs)} 为例。两件都穿时各分得 ${format(loss.share)}，实际扣除量随各自能耗而变。</p>` +
      table(["受击方穿戴", "铠甲损耗", "双腿损耗"], [
        row("两件都穿", armor, legs), row("只穿铠甲", armor, null),
        row("只穿腿甲", null, legs), row("两槽皆空", null, null)
      ]) + "</div>";
  }

  /** 按武器类型列出自带技能，装备限制在单独的表中核对。 */
  function weaponTable() {
    return table(["武器", "特点", "随附技能与限制"], world.weaponTypes.map(item => [
      itemLabel(item), text(item.role),
      item.facts.map(([label, detail]) => `<strong>${text(label)}</strong>　${text(detail)}`).join("<br>")
    ]));
  }

  /** 以品质为行、药品为列，从药品配置直接读取恢复或减免比例。 */
  function medicineTable() {
    return table(["品质", ...world.medicines],
      grades.map(([name], index) => [gradeLabel(name), ...world.medicines.map(item => `${item.rates[index]}%`)]));
  }

  /** 量产、研制成功和可制成都按原产国记录分别列出。 */
  function supplyTable() {
    const rows = realms.flatMap(realm => (world.realmProfiles[realm.id].pharmacy || []).map(record => [
      link("realm-" + realm.id, realm.name), gradeLabel(record.grade), text(record.items.join("、")), text(record.status)
    ]));
    return table(["产地", "品质", "药品", "供应情况"], rows);
  }

  const combat = "战斗与装备";
  addPage(combat, "combat-resources", "战斗资源与状态",
    "分别结算生命力、魔素与体能。生命变化会联动另外两种资源，毒抗性和再生力则分别影响中毒与流血。", [
      ["resource-cost", "资源消耗与恢复",
        `<p>技能、魔法和特技各自消耗魔素、体能或两者。资源随时间恢复，也可以通过${link("medicines", "恢复药水")}或恢复技能补回。</p>
         <p>粗估战力时，魔物、精灵或魔法师通常更看重魔素量，剑士或重骑士通常更看重体能。击杀经验结算另按${link("true-rank", "各项属性推算真实评级")}。</p>`],
      ["health-link", "生命变化的联动结算",
        `<p>所有比例都以对应资源自身的上限为基准。魔素和体能各有一份累计扣除量 <var>X</var>，单位为百分点，只累计生命下降所造成的扣除。</p>
         <h3>生命下降</h3>
         <p>若资源剩余比例高于新的生命比例，就将它降到新的生命比例，并把差额计入 <var>X</var>。低于或等于该比例时，资源存量不变。</p>
         <p>生命降到 50% 时，原有 80% 的魔素降到 50%，累计扣除 30 个百分点。原有 20% 的体能保留 20%，本次不计扣除。</p>
         <h3>生命恢复</h3>
         <p>用 <var>H</var> 表示本次生命实际回升的百分点。魔素与体能分别结算，默认恢复折扣为 30%。</p>` +
        formula("本次结算量 B = min(H, X)", "本次资源恢复量 = B × (1 − 30%)", "更新后的 X = X − B") +
        `<p>若生命从 50% 回到 70%，魔素原先累计扣除了 30 个百分点，则本次结算 20 个百分点、实际恢复 14 个百分点。折扣部分也一并结清，剩余累计扣除量为 10 个百分点。</p>`],
      ["status-effects", "中毒、流血与自然恢复",
        `<p>所有单位都有基础毒抗性与再生力。施加中毒或流血时，用同一减免率同时降低每次伤害和持续时间。</p>` +
        formula("中毒减免率 = 毒抗性 ÷ (毒抗性 + 300)", "流血减免率 = 再生力 ÷ (再生力 + 300)",
          "每秒自然恢复比例 = 再生力 ÷ 10000") +
        table(["属性示例", "结算结果"], [
          ["毒抗性 300", "中毒减免 50%。原持续 20 秒、每次 80 点伤害，实际持续 10 秒、每次 40 点。"],
          ["再生力 100", "每次流血伤害和持续时间均减少 25%。生命力、魔素、体能每秒各恢复自身上限的 1%。"]
        ]) + `<p>${link("medicines", "核对解毒药水与创伤药对现有状态的影响")}</p>`]
    ]);

  addPage(combat, "medicines", "药效与产地",
    "五种恢复与治疗药品均不可在濒死时使用。恢复药水看产地与品质，治疗药品按当前异常状态结算。", [
      ["medicine-rates", "七档药效对照",
        `<p>三种恢复药水的百分比以对应资源上限为基数。解毒药水和创伤药的百分比同时作用于状态剩余时间和后续每次伤害。</p>` + medicineTable() +
        `<p>${link("quality-ranks", "查看七档品质与九级职称的对应关系")}</p>`],
      ["medicine-use", "使用条件与效果",
        `<h3>生命、魔素与体能</h3>
         <p>三种恢复药水只补充各自对应的资源，基础值主要取决于产地。</p>` +
        formula("单次恢复量 = 基础值 + 对应资源上限 × 品质比例") +
        `<h3>中毒与流血</h3>
         <p>中毒时才可用解毒药水，流血时才可用创伤药。只影响当前这次状态，解除后药效结束。</p>
         <p>若中毒还剩 10 秒、每次伤害 40 点，使用蓝档解毒药水后，剩余时间缩至 5 秒，后续每次伤害降至 20 点。</p>` +
        pending("濒死的判定条件、各产地的基础恢复值、同一状态下重复用药的叠加规则。")],
      ["medicine-origins", "各国制药对照",
        `<p>「可制成」表示已有制作能力，量产情况仍待确认。研制成功的品质也可能暂时无法稳定供应。</p>` + supplyTable()]
    ]);

  addPage(combat, "equipment-slots", "装备槽与武器",
    "当前形态决定可用槽位。武器提供基础技能，角色已掌握的部分技能另有装备要求。", [
      ["form-slots", "形态切换与卸装",
        `<p>切换时以新形态为准。原有装备如果失去对应槽位，便自动卸下。</p>` +
        table(["形态", "可用装备槽", "从人形态切换时卸下"], [
          ["人形态", "双手、铠甲、双腿、头饰、项链、戒指", "无"],
          ["兽形态", "头饰、项链、戒指", "双手、铠甲、双腿部位的装备"],
          ["宠物形态", "无", "全部装备"]
        ]) +
        `<p>${link("companion-forms", "魔物同伴")}切换到兽人形态时，自身各项属性减半，可用槽位增加。切回魔物形态时，新增槽位的装备自动卸下。同一形态内更换皮肤不触发卸装。</p>
         <p>穿戴后，相应部位显示装备模型。除武器强制显示外，其余部位可单独隐藏外观，装备仍处于穿戴状态。</p>
         <p>武器、铠甲和双腿装备各有自己的能耗。头饰、项链、戒指属于饰品，没有能耗。隐藏外观不影响${link("gear-cost", "装备损耗分摊")}。</p>` +
        pending("魔物和兽人形态与上表的对应关系、兽人形态具体新增哪些槽位、卸下装备的存放位置及恢复形态后是否自动穿回。")],
      ["weapon-skills", "武器自带的技能",
        `<p>一套连击只占一个攻击技能。短时间内连续施放时，动作和伤害随段数变化。徒手时，默认获得三段徒手连击。</p>` +
        weaponTable()],
      ["skill-requirements", "已学技能的施放条件",
        table(["类型", "装备要求"], [
          ["剑技与护卫", "部分剑技必须装备剑类武器，部分护卫技能必须装备盾类装备。"],
          ["魔法", "多数魔法不限制武器。满足魔素等条件即可施放，但缺少魔法武器提供的高额魔法攻击力时，威力通常明显降低。"],
          ["剑术与魔法兼修", "部分稀有宝剑同时提升物理与魔法攻击力。可施放要求剑类武器的剑技，也能强化不限定装备的魔法。"]
        ]) + pending("连击的衔接时限和各段伤害，剑盾是否可用于限定剑类的剑技。") +
        `<p>${link("equipment-performance", "核算装备性能与外观")} · ${link("professions", "查阅职业认定")}</p>`]
    ]);

  addPage(combat, "damage-resolution", "伤害与装备损耗",
    "先按性能折算每件装备的攻防加成，再选取本次伤害类型对应的总攻防值。每次直接命中，按装备自身能耗扣除性能。铠甲与双腿按实际穿戴件数平分防具损耗比例。", [
      ["direct-damage", "单次伤害公式",
        table(["伤害类型", "攻击方 A", "受击方 D"], [
          ["物理", "总物理攻击力", "总物理防御力"],
          ["魔法", "总魔法攻击力", "总魔法防御力"]
        ]) + `<p>总值由角色自身属性和各件装备${link("equipment-performance", "折算后的加成")}相加得到。</p>` +
        formula("A + D > 0 时，伤害 = 2 × A² ÷ (A + D)", "A = D = 0 时，伤害 = 0") +
        `<p>攻防相等时伤害等于攻击力，防御力为 0 时伤害等于攻击力的两倍。攻击力固定且大于 0 时，防御力越高，伤害越低。</p>`],
      ["gear-cost", "装备能耗与损耗分摊",
        `<p>除头饰、项链、戒指三件饰品外，每件装备都有独立的隐藏能耗。魔法杖的能耗通常远低于大剑。主动技能每次造成直接伤害时，按对应的总攻击力 <var>A</var> 和总防御力 <var>D</var> 算出损耗比例，再从各件装备的当前性能中扣除实际损耗。</p>` +
        formula("当 A + D > 0 时",
          "武器损耗比例 = (D / (A+D))^1.5",
          "防具总损耗比例 = (A / (A+D))^1.5",
          "单件实际损耗 = 装备能耗 × 分得的损耗比例") +
        `<p><strong>攻击方的施放武器</strong>承担全部武器损耗比例。徒手施放时跳过武器损耗。</p>
         <p><strong>受击方的铠甲和双腿</strong>平分防具总损耗比例。只有一个槽位穿戴装备时，该件承担全部比例。两槽皆空时不扣防具性能。饰品不参与分摊。</p>
         <p>同一技能连续命中或击中多个目标，每次直接命中都要分别结算。例如一剑击中两人，武器按两人的物理防御力分别结算两次。范围魔法逐个目标使用其魔法防御力。中毒、流血等持续伤害不触发装备损耗。</p>` +
        pending("正式结算的取整方式、攻防均为 0 时的装备损耗。")],
      ["fireball-example", "火球术单次命中示例", fireballExample()],
      ["damage-preview", "单次直接伤害试算",
        `<p>能耗为 2% 时填 2。<strong>未装备的槽位留空</strong>，填 0 表示已穿戴且能耗为零，仍占一份。默认能耗仅为示例。试算按完整精度计算，结果最多显示两位小数。</p>` +
        damageFields("物理", "") + damageFields("魔法", "magic-") +
        `<p>当 D 固定为 100，A 从 100 增至 101 时，伤害由 100 提升至约 101.50。</p>`],
      ["equipment-performance", "装备性能与外观",
        `<p>装备性能的满值为 100%，可在${link("buildings", "铸铁台")}维护至满值。每件装备的物理和魔法攻防加成共用该件装备的发挥比例。角色自身数值不参与折算。</p>` +
        formula("发挥比例 = 装备性能 × 60% + 40%", "实际攻防加成 = 该装备的原始攻防加成 × 发挥比例") +
        table(["性能", "发挥比例", "攻击力", "防御力", "外观"], [
          ["100%", "100%", "120", "80", "干净"],
          ["70%", "82%", "98.4", "65.6", "干净"],
          ["30%", "58%", "69.6", "46.4", "脏"],
          ["20%", "52%", "62.4", "41.6", "破损"],
          ["0%", "40%", "48", "32", "破烂"]
        ], "折算示例 · 原始攻击力 120，原始防御力 80") +
        `<p>武器与防具均需四种外观，可通过贴图或渲染实现。性能 ≥ 70% 时显示干净，30% 至不足 70% 时显示脏，高于 0% 且不足 30% 时显示破损。降到 0% 时显示破烂，仍有原始加成的 40%。</p>`]
    ], root => {
      preview(root, "damage-results", calculateDamage);
      preview(root, "magic-damage-results", calculateDamage);
    });

  // 从统一历法推导收税日和整期天数，避免日历与地税试算各自硬编码日期。
  const { firstYear, lastYear, seasons, daysPerSeason } = world.calendar;
  const yearDays = seasons.length * daysPerSeason;
  const taxDates = seasons.flatMap((season, i) => season.taxAtEnd
    ? [{ name: season.name, end: (i + 1) * daysPerSeason }] : []);
  const periodDays = yearDays / taxDates.length;

  /** 购地当天不征税。查找严格晚于购地日的下一次税期，必要时转到次年。 */
  function calculateTax(year, season, day) {
    const y = year.valueAsNumber;
    const d = day.valueAsNumber;
    if (!Number.isSafeInteger(y) || y < 1 || !Number.isInteger(d) || d < 1 || d > daysPerSeason) {
      return [`年份须为正整数，每季日期为 1 至 ${daysPerSeason} 日。`];
    }
    const start = season.selectedIndex * daysPerSeason + d;
    const next = taxDates.find(date => date.end > start) || taxDates[0];
    const crossesYear = next.end <= start;
    const days = next.end - start + (crossesYear ? yearDays : 0);
    const dueYear = crossesYear ? y + 1 : y;
    if (!Number.isSafeInteger(dueYear)) return ["年份过大，无法计算下一收税日。"];
    return [
      `首期缴纳整期税款的 ${percentage.format(days / periodDays)}`,
      `首次征税 · 晴空历 ${dueYear}年${next.name}${daysPerSeason}日`,
      `相隔 ${days} 天`
    ];
  }

  /** 当日目标按原始格数固定，抽中整座建筑可能多收，次日只更新剩余格数。 */
  function calculateLand(area, remaining, unbuilt, footprints) {
    const original = area.valueAsNumber;
    const total = remaining.value === "" && !remaining.validity.badInput ? original : remaining.valueAsNumber;
    const free = unbuilt.valueAsNumber;
    if (![original, total, free].every(Number.isSafeInteger) || free < 0 || total < free || original < total) {
      return ["格数须为非负整数。剩余面积不能超过原始面积，非建筑区不能超过剩余面积。"];
    }
    const quota = Math.ceil(original / 10);
    const target = Math.min(total, quota);
    const fields = Math.min(free, target);
    // 若须收回全部剩余地块，或非建筑区已够用，则无须输入建筑的抽取顺序。
    let taken = target === total ? total : fields;
    footprints.disabled = taken === target;
    if (!footprints.disabled) {
      const sizes = footprints.value.normalize("NFKC").split(/[、,\s]+/u).filter(Boolean);
      for (const size of sizes) {
        const count = Number(size);
        if (!/^\d+$/.test(size) || count < 1 || count > total - taken) {
          return ["每座建筑的占地须为正整数，且不能超过剩余建筑区的面积。"];
        }
        taken += count;
        if (taken >= target) break;
      }
    }
    const breakdown = [`当日目标 ${target} 格`, `非建筑区 ${fields} 格`, `建筑区 ${taken - fields} 格`];
    if (taken < target) return [`还差 ${target - taken} 格，请补充下一座建筑的占地。`, ...breakdown];
    const balance = total - taken;
    const result = [`实际没收 ${taken} 格`, ...breakdown, `剩余 ${balance} 格`];
    if (balance > 0) result.push(`次日若仍欠税，目标 ${Math.min(quota, balance)} 格`);
    return result;
  }

  /** 由作物首熟天数和复收间隔生成采收日程，次数上限包含首收。 */
  function cropSchedule() {
    const rows = world.crops.filter(plant => plant.repeat).map(plant => {
      const { stage, days, limit } = plant.repeat;
      const dates = Array.from({ length: limit }, (_, i) => plant.days + i * days);
      return [text(plant.name), text(stage), `${days} 天`, dates.join("、"),
        `${plant.amount * limit} ${text(plant.unit)}${text(plant.produce || plant.name)}`];
    });
    return table(["作物", "采后回到", "复收间隔", "采收日（第几天）", "累计产量"], rows);
  }

  const living = "生活与经济";
  addPage(living, "calendar", "历法与天气",
    `各方势力统一采用晴空历。本段历史从 ${firstYear} 年延续到 ${lastYear} 年。每季 ${daysPerSeason} 天，全年 ${yearDays} 天，直接按季记日。`, [
      ["calendar-year", "四季与收税日", table(["季节", "年内日期", "境内家园收税日"],
        seasons.map(({ name, taxAtEnd }, i) => [text(name),
          `第 ${i * daysPerSeason + 1} 至 ${(i + 1) * daysPerSeason} 天`, taxAtEnd ? `${text(name)} ${daysPerSeason} 日` : "—"])) +
        `<p>文献采用「晴空历 825年春季15日」这类记法，不设月份。每季从第 1 日重新计日。晴空历 825年冬季30日的次日是晴空历 826年春季01日。</p>
         <p>各国在春末、秋末同日收税，两次相隔 ${periodDays} 天。${link("land-tax", "按购地日期试算首期税款")}</p>`],
      ["weather-types", "昼夜与七种天气",
        `<p>白昼与黑夜交替。天气分为<strong>大晴、晴、多云、阴、雨、暴雨、暴风</strong>。雨天和暴风天较少见，暴风山顶则终年处于暴风之中。</p>
         <p>世界时刻统一，各地的天气由移动的云团决定。角色转移到其他区域时，天色随时刻与当地云况连续变化。${link("weather-rendering", "查看云图与光照方案")}</p>`]
    ]);

  addPage(living, "movement", "行进与游泳",
    "在无缝开放世界中，玩家可自由调整视角，沿地面探索或低空飞行。部分单位可以成为坐骑。行走、奔跑与极速三档仅适用于地面和水面。", [
      ["swimming", "入水条件与移动限制",
        `<p>玩家控制的角色可以入水游泳。其他单位中，只有鲛人、人鱼等海族享有这项资格。河水或海水达到一定深度时，角色自动改为水面游泳，无法下潜。海族的水下生活属于世界设定。实际移动时，海族也只能在水面游泳。</p>
         <p>同一角色入水后仍可切换三档速度。游泳速度为陆上同档的 50%，体能消耗为陆上同档的 2 倍。低空飞行不适用这套换算。</p>` +
        table(["档位", "陆上体能消耗", "游泳体能消耗", "游泳速度"], [
          ["行走", "无", "无", "陆上行走的 50%"],
          ["奔跑", "消耗体能", "陆上奔跑的 2 倍", "陆上奔跑的 50%"],
          ["极速", "快速消耗", "陆上极速的 2 倍", "陆上极速的 50%"]
        ]) +
        `<p>不同种族的奔跑与极速基础消耗各有不同。水面移动按同一角色的陆上同档折算，行走档的零消耗翻倍后仍为零。</p>` +
        pending("触发游泳的水深、各档速度、各族消耗、体能耗尽后的处理，以及水生魔物的实际移动方式。") +
        `<p>${link("water-modeling", "查看河流与近海建模要求")}</p>`]
    ]);

  addPage(living, "land-rights", "家园与建筑",
    "城镇与玩家家园均提供安保庇护。玩家须在城镇家园之外购地，土地归属决定购地资格和纳税义务。", [
      ["land-safety", "家园范围与安保",
        `<p>城镇家园通常以栅栏、围墙或护城河为界。城镇与玩家家园执行相同保护规则。所有单位进入范围后均无敌，无法攻击或索敌，也不能主动进入攻击姿态。野外魔物无法追入。</p>`],
      ["land-purchase", "购地与使用条件",
        table(["地块位置", "购地资格与流程", "产权及税费"], [
          ["国家势力范围内", "向该国地产商购买面积额度，在该国境内圈地设置家园。", `地价高昂，按面积向所属势力${link("land-tax", "定期缴税")}。`],
          ["国家势力范围外", `取得${link("demon-lords", "八星魔王席位")}后，选定境外地块，向组织申请购地。`, "购得后永久拥有产权，免缴一切税费。"]
        ]) +
        `<p>家园面积以世界坐标对应的方格数计算。${link("farming", "开垦耕地")}或修建房屋时，地块须位于玩家自己拥有产权的家园内，地面平坦且没有树木、花草。</p>` +
        pending("方格边长、具体地价及地块重叠时的处理。") +
        `<p>${link("homestead-grid", "技术方案 · 圈地与家园建设")}</p>`],
      ["buildings", "家园建筑", table(["建筑", "功能与限制"], [
        ["居住小屋", "外观小巧，内部空间宽敞。可自由摆放家具，自带可休息的床和可烹饪的灶台。"],
        ["仓库", "存放各类物品。"],
        ["铸铁台", `修复装备，将${link("equipment-performance", "装备性能")}恢复至 100%。`],
        ["巨石矿", `占地较大。建成后可用镐头持续${link("farm-tools", "开采矿石")}，矿源不会枯竭。`],
        ["水井", "可打水，也可给浇地用的水壶补水。"]
      ]) + `<p>${link("homestead-build", "查看多格建筑的放置与占地检查")}</p>`]
    ]);

  addPage(living, "land-tax", "地税与没收",
    `每年春季和秋季各在第 ${daysPerSeason} 日按境内家园总面积收税。八星魔王在国家势力范围外的永久产权家园免税。`, [
      ["first-tax", "首期应缴比例",
        `<p>首期只看首次购地日到下一个收税日的间隔。开垦和建屋时间、耕地与建筑的占比均不影响折算。<strong>收税日当天首次购地，当天免征，下一收税日缴整期。</strong></p>` +
        formula(`首期折算比例 = 购地日至下一收税日的间隔天数 ÷ ${periodDays}`,
          "首期应缴税款 = 按家园总面积核定的整期税款 × 首期折算比例") +
        `<h3>按首次购地日试算</h3>
         <div class="rule-preview" role="group" aria-label="按首次购地日试算">
           ${numberField("purchase-year", "首次购地年份", firstYear, { min: 1, step: 1 })}
           <label>季节<select id="purchase-season">${seasons.map(({ name }, i) =>
             `<option value="${i}">${text(name)}</option>`).join("")}</select></label>
           ${numberField("purchase-day", "购地日", 15, { min: 1, max: daysPerSeason, step: 1 })}
           <output for="purchase-year purchase-season purchase-day" id="tax-results"></output>
         </div>
         <p>${link("calendar", "晴空历")} 825年春季15日首次购地，距当季收税日 15 天。即使尚未开垦，也须缴纳整期税款的 25%。若在 825年秋季30日首次购地，则到 826年春季30日才缴首期，比例为 100%。</p>` +
        `<p>试算比例最多显示两位小数。</p>` + pending("具体税额和取整方式。")],
      ["overdue-land", "逾期未缴的处理",
        `<p>每日定额以本次逾期开始时的家园原始格数为准，整段逾期保持不变。连续欠税最迟第 10 天收回全部土地，向上取整或整座没收可能让收回时间提前。</p>` +
        formula("每日定额 = 向上取整（逾期开始时的原始格数 × 10%）",
          "当日目标 = min(每日定额，当日没收前的剩余格数)") +
        `<ol>
           <li>先在非建筑区随机抽取方格。种有作物的非建筑地块也在抽取范围内。</li>
           <li>若不足目标，从剩余的建筑区方格中随机抽取。抽到建筑的任一格，整座建筑及其全部占地一并没收。</li>
           <li>达到或超过当日目标就停止。实际没收面积可以超过原面积的 10%。若剩余面积已不足当日定额，一次收完。</li>
           <li>被没收地块上的建筑、作物直接毁坏，方格恢复原始状态。</li>
         </ol>
         <p>例如，原有 100 格，每天收回 10 格。若没有因整座建筑而多收，第 10 天恰好收完。${link("homestead-restore", "查看地块还原方案")}</p>`],
      ["land-preview", "单日没收试算",
        `<p>后续日期仍填本次逾期的原始面积。若需抽取建筑，按抽中顺序输入各座建筑的占地，用逗号分隔，每座只填一次。</p>
         <div class="rule-preview" role="group" aria-label="单日没收试算">
           ${numberField("land-area", "原始面积（格）", 101, { step: 1 })}
           ${numberField("land-remaining", "当日剩余面积（格）", "", { step: 1, placeholder: "留空按原始面积" })}
           ${numberField("land-unbuilt", "剩余非建筑区（格）", 6, { step: 1 })}
           <label>抽中建筑占地（格）<input id="land-footprints" type="text" value="3，4" placeholder="如 3，4"></label>
           <output for="land-area land-remaining land-unbuilt land-footprints" id="land-results"></output>
         </div>
         <p>原有 101 格，每日定额为 11 格。首日收回 6 格非建筑用地，又抽中 3 格和 4 格的两座建筑，共收回 13 格。次日还剩 88 格，目标仍为 11 格。</p>`]
    ], root => {
      preview(root, "tax-results", calculateTax);
      preview(root, "land-results", calculateLand);
    });

  addPage(living, "farming", "耕作与林木",
    "种子和树苗可向城镇商人购买。作物按实际生长日计成熟时间，复收次数包含首次采收。", [
      ["planting", "从开垦到再次播种",
        `<ol>
           <li>在${link("land-purchase", "满足开垦条件")}的自有地块上用锄头开出耕地，再播种或栽植树苗。</li>
           <li>每天给作物浇水。当天缺水则停止生长，连续 3 天未浇水则枯萎。</li>
           <li>一次性作物成熟后只收获一次。可复收作物在达到上限前，每次采收后退回指定阶段，继续照料即可再次结果。</li>
           <li>用锄头清除末次收获留下的枯萎苗、缺水枯萎的作物或砍伐留下的木桩，才能重新耕作。</li>
         </ol>
         <p>收成可卖给商人。部分作物也能按食谱在${link("buildings", "居住小屋")}的灶台上烹调成不同功效的食物。</p>` +
        pending("各生长阶段的耗时、降雨能否代替浇水、树苗是否适用相同的缺水枯萎规则、食谱和食物效果。") +
        `<p>${link("homestead-farm", "技术方案 · 方块化耕地与逐日结算")}</p>`],
      ["crops", "作物成熟期与产量",
        table(["作物", "首熟", "单次收获", "生长阶段"], world.crops.map(plant => [
          itemLabel(plant), `${plant.days} 天`, text(plant.harvest), text(plant.stages.join(" → "))
        ]), "每天浇水，持续生长")],
      ["harvest-calendar", "复收日程",
        `<p>生长满 1 天记作第 1 天，以下按每次成熟当天采收计算。未列出的作物只收获一次。</p>` + cropSchedule()],
      ["trees", "林木成熟期与木材产量",
        `<p>树木按「${text(world.trees[0].stages.join(" → "))}」生长。成熟后用斧头砍伐，清理木桩再种植。</p>` +
        table(["树种", "成熟期", "砍伐所得"], world.trees.map(plant =>
          [itemLabel(plant), `${plant.days} 天`, text(plant.harvest)])) +
        `<p>${link("farm-tools", "查阅浇灌、砍伐与采矿工具")}</p>`]
    ]);

  addPage(living, "farm-tools", "农具与采矿",
    "每项劳作须先装备对应农具。建成巨石矿后，持镐可持续开采。", [
      ["tool-catalog", "劳作所需工具",
        table(["农具", "使用方式"], world.farmTools.map(tool => [itemLabel(tool), text(tool.role)])) +
        pending("农具占用的装备槽。")],
      ["mining-yields", "单次开采的产出概率",
        table(["矿石", "相对概率"], world.miningYields.map(([name, chance]) => [text(name), text(chance)]),
          "按概率由低到高排列") +
        pending("各矿石的实际掉率。") +
        `<p>${link("currencies", "查看魔矿石的用途与交易")} · ${link("buildings", "查看巨石矿与水井")}</p>`]
    ]);

  const technology = "技术方案";
  addPage(technology, "art-specs", "美术与地形",
    "日系三渲二风格，采用干净的赛璐璐平涂和细致线条。强化明暗、冷暖对比，保持中上饱和度。", [
      ["visual-language", "插画与界面",
        `<p>画面保留清晰的色块和明暗层次，避免整体灰化。界面上的品质标识采用${link("quality-ranks", "七档概念色")}。暗金档以近黑色为底，镶亮金边，配金色评级字样。</p>` +
        pending("插画的画幅、输出尺寸与交付格式，界面设计基准分辨率、屏幕适配方式与切图规格。")],
      ["terrain-lod", "模块化地形与 LOD",
        `<p>世界地形分模块制作。每个模块按观察距离切换细节层级，兼顾近景细节与远方轮廓。</p>` +
        table(["观察距离", "模型精度"], [
          ["近距离", "高精度"], ["中距离", "中等精度"], ["远距离", "低精度"], ["超远距离", "极低精度或空模块"]
        ]) +
        `<p>巨型山脉若在超远处仍清晰可辨，用极简模型保留山脊和整体轮廓。</p>
         <p><a class="primary-action" href="#world-editor">打开世界地形编辑器</a></p>`],
      ["terrain-editor", "世界地形编辑器与方案库",
        `<p>参照${link("terrain", "世界地形图")}绘制底色地形，按需叠加行旅图据点。通过海拔图和三维预览核对山脊、河道和海岸。<a href="#world-editor">地图方案库</a>按缩略图列出当前浏览器保存的设计。点图可继续绘制，切换资料时保留当前编辑。不同设备间可用方案备份迁移。</p>
         <p>建模包同时提供 Blender 和 Unity 导入工具。按设定宽高划分地块，边缘不足整块时保留实际范围。相邻块即使切换不同精度，共用边上的海拔、法线和地表权重也应一致。</p>` +
        pending("世界的实际长宽、地貌高度、采样间距、分块尺寸与各级切换阈值。初始草案仅供试绘，浮岚岛的悬空部分需另建模型。")],
      ["terrain-vegetation", "地表与花草树石",
        `<p>草地、雪地、沙漠、泥路、山石和近岸珊瑚礁以权重过渡。「布景」按花、草、树、石分类，样例包含 8 种花、8 种草、14 种树与 12 种石头。同一品种复用一套原型，分别保存位置、朝向、大小和风摆相位。</p>
         <p>地形修改后，实例贴合新地面。淹没的陆生植物暂时隐藏，河卵石、砾石与其他岩石可保留在水下。花草树石各有近、中、远三档模型，过远时剔除。平缓草地可在相机附近补充草坪。</p>` +
        pending("正式纹理、原型、平台密度预算与各品种的切换距离。")],
      ["terrain-seasons", "同一片林地的四季",
        `<p>在<a href="#world-editor">方案库</a>打开「四季林地」可对照同一机位。春天樱花盛开，夏季绿叶茂密，秋天落叶树与草地渐黄。冬季枝干更明显，树冠和地面覆雪。回春时积雪逐片消退。切换季节保留地表绘制、河床高度和布景位置。</p>
         <p>根部固定，草尖和枝梢随风弯曲。相邻植株共享阵风方向，各自的反应随位置、相位与频率改变。岩石保持静止。可分别关风和切换精度，核对风动、远景轮廓和过渡。</p>` +
        pending("四季轮播用于美术校对。游戏中的季节周期、地区气候差异与积雪规则待确认。")],
      ["water-modeling", "河流与近海建模",
        `<p>河流建出河床，近海建出珊瑚礁底。透过水面观察时，浅处能看清水下地形，随水深增加，细节平滑变得模糊。</p>
         <p>${link("movement", "核对入水与水面游泳规则")} · ${link("technical-notes", "查看移动视角验收要点")}</p>`]
    ]);

  addPage(technology, "homestead-grid", "圈地与家园建设",
    "家园圈地、耕作和建造共用一套世界坐标网格。确认产权后，家园边界决定安保范围和境内计税面积。开垦和建屋只改变地块用途。演示尺寸仅供验证。", [
      ["homestead-demo", "圈地与建造演示",
        `<p>示例中已购 16 格境内土地额度，预选了 15 格。确认家园后，试着开垦一格，再把占地 2&nbsp;×&nbsp;2 格的小屋放到田边，查看相邻四格能否一起使用。</p>
         <div class="plot-demo"></div>`],
      ["homestead-coordinates", "世界坐标与方格",
        `<p>在世界地面的 X、Z 平面上铺一层逻辑网格。固定原点为 (X₀, Z₀)，每格边长为 S。圈地、耕作或放置建筑时，将指针的屏幕位置转换为射线，用射线与地表的交点换算格号。只检测地面层，避免树冠和屋顶遮挡选格。三维地形沿用${link("terrain-lod", "地形模块与 LOD")}，只在操作时将方格边线贴合到地表。</p>` +
        formula("列号 = floor((X − X₀) / S)", "行号 = floor((Z − Z₀) / S)", "家园面积（格）= 已确权的不同格号总数") +
        `<p>格号向下取整。以 X 轴为例，原点左侧半格的列号为 −1，原点和右侧半格的列号都为 0。跨地形模块、切换远近景或移动渲染原点时，先还原世界坐标，再查格号。</p>`],
      ["homestead-claim", "圈地设置家园",
        `<ol>
           <li><strong>检查购地资格。</strong>境内先向该国地产商购买面积额度，再在该国境内选地。境外由八星魔王选地并向组织申请，获准购得后享有永久产权并免税。两种路径都要避开城镇家园。</li>
           <li><strong>预览边界。</strong>圈地时显示可用额度与选中格数，同一格只计一次。检查每格所属势力和已有产权，标明越界、超额或权属冲突的位置。树木、花草与坡度只影响后续开垦和建屋。预览期间不扣额度，也不提供庇护。</li>
           <li><strong>确认产权。</strong>提交时再次核对资格、地块归属和可用额度。一次写入家园编号、产权人、所属势力及全部格号，境内同时扣减对应额度。失败则全部撤回，重复提交同一次操作只生效一次。</li>
           <li><strong>更新安保。</strong>按单位脚下的实际格号查询保护范围。凹进去的缺口和圈内未确权的空格仍在范围外。进入、离开或产权变化时，重新判定无敌、攻击、索敌与魔物追击限制。</li>
         </ol>
         <p>${link("land-purchase", "购地条件与税费")} · ${link("land-safety", "家园安保规则")}</p>` +
        pending("方格边长、圈选形状与连通要求、具体地价，以及不同产权申请重叠时的处理。")],
      ["homestead-farm", "方块化耕地",
        `<p>锄头命中地表后，用命中点查格。开垦和建屋共用逐格检查，确认地块属于自己的家园、地面平坦、没有树木花草，且没有其他用途占用。可在格心和四角采样地面高度，按最大高差判定平整度。</p>
         <p>开垦后在原格记录耕地状态，并在格内贴合地面显示翻土纹理，邻接耕地共用田垄边线。播种时写入作物编号、累计生长天数、末次浇水日、连续缺水天数、采收次数和上次结算日。</p>
         <p>每日结算时，浇过水的作物生长一天，连续缺水天数归零。未浇水的作物停止生长，连续缺水 3 天则枯萎。当日重复浇水或读档都不能多算一天。</p>
         <p>复收作物采摘后退回指定生长阶段。末次采收后的枯萎苗、缺水枯萎的植株和伐后木桩仍占格，用锄头清理后才能重新耕作。详见${link("planting", "耕作流程")}与${link("farm-tools", "农具使用条件")}。</p>` +
        pending("平整度阈值、降雨能否代替浇水、树苗是否沿用作物的缺水规则。")],
      ["homestead-build", "方块化建筑与多格占地",
        `<p>每种建筑配置一个定位格和一组占地偏移。移动建筑预览时，用定位格加上每个偏移得到全部占地，逐格检查产权、地面和占用情况。还要校验整片地基的高差，避免几个单独平坦的格子拼成台阶。检查失败时标出原因，保留全部地块的原状。</p>` +
        formula("示例小屋定位格 (2, 1)", "占地 (2, 1)、(3, 1)、(2, 2)、(3, 2)") +
        `<p>确认时复查全部占地。通过后只创建一个建筑实例，所有占地格都记录同一建筑编号。将模型对齐定位格，同步更新碰撞和寻路。这样从任意一格都能找到整座建筑。小屋内部的家具布局单独保存，不扩大室外占地。各类建筑的用途见${link("buildings", "家园建筑")}。</p>` +
        pending("各类建筑的实际占地、旋转方向、出入口及通行所需的净空。")],
      ["homestead-restore", "存档与地块还原",
        `<p>按地形分区保存发生变化的格号和用途。家园持有产权格集合，建筑实例持有完整占地。分区卸载时释放场景资源，保留产权索引和上次结算日期。重新加载时按编号恢复归属、耕地和建筑，跨区建筑只生成一次，已结算的作物日期不重复推进。</p>
         <p>地税按境内家园总格数核定。开垦、建屋只改用途，不增加面积。欠税时先从非建筑格中随机抽取，含有作物的耕地也在其中。若仍未达到当日目标，再从剩余建筑占地格中随机抽取。命中一格就收回整座及全部占地，达到或超过目标即停止。</p>
         <p>按实际收回的格号清除产权、作物和建筑，恢复原始地表与植被，同步刷新安保边界。逾期开始时记录的原始面积保持不变。可对照${link("overdue-land", "没收顺序")}和${link("land-preview", "单日没收试算")}。</p>`],
      ["homestead-tests", "验收要点",
        `<ul>
           <li>重复圈选同一格、取消预览和重复确认，核对面积、额度与保护范围。跨过凹形边界时，应按实际进出切换安保状态。</li>
           <li>在一块 15 格的家园里开垦 1 格，再放置占 4 格的小屋。总面积仍为 15 格，未占用 10 格。若小屋覆盖耕地或越界一格，四格都保持原样。</li>
           <li>跨分区建屋后切换远近景并重新读档，检查建筑数量、碰撞和地块归属。抽中一格没收时，所有占地都应恢复，不能留下半栋房屋或隐形障碍。</li>
         </ul>`]
    ], root => {
      // 搜索会在离屏节点中提取章节文字，无需创建交互控件。
      if (root.isConnected) window.mountHomesteadGrid(root.querySelector(".plot-demo"));
    });

  addPage(technology, "weather-rendering", "天气与昼夜渲染",
    "云图在全世界持续运行。天气和昼夜光照只在玩家角色附近渲染，并随所在区域与世界时刻更新。", [
      ["cloud-map", "全局云图与本地画面",
        table(["范围", "处理要求"], [
          ["全局云图", "记录各地云团的位置和范围。云团可以移动、扩大、缩小，也可以发展成雨云。"],
          ["天气过渡", "同一时刻，不同区域可分别出现晴空、积云和降雨。天气之间采用线性过渡。"],
          ["角色周围", "角色移动时，按当前位置的云况与世界时刻更新天气和光照。"],
          ["暴风山顶", "山顶终年维持暴风。即使山下放晴，山顶仍有风雷。"]
        ]) + `<p>${link("weather-types", "查阅昼夜与七种天气")} · ${link("calendar", "查阅晴空历")}</p>`],
      ["technical-notes", "开发与验收要点",
        `<h3>视角与移动</h3>
         <p>在自由视角下，分别从地面行走、骑乘、低空飞行的高度检查${link("terrain-lod", "地形模块")}接缝、远山轮廓和精度切换时的连续性。</p>
         <h3>降雨性能</h3>
         <p>建议在角色附近循环复用雨丝粒子，稍远处用简化雨幕衔接。根据当地降雨强度调整雨丝密度，控制同屏粒子数量。</p>`]
    ]);

  /**
   * 渲染目录页或其子节所属的正文。外层负责标题和锚点定位。
   * @param {string} pageId 主题页 ID 或旧书签。
   * @param {HTMLElement} container 正文容器，可为全文检索创建的离屏节点。
   * @param {Function} [navigate] 外层导航接口。正文直接使用原生链接，保留浏览器的打开方式。
   */
  function render(pageId, container, navigate) {
    const article = articles.get(aliases[pageId] || pageId);
    if (!article) return false;
    container.innerHTML = article.body;
    article.mount?.(container);
    return true;
  }

  window.DesignRules = { pages, aliases, render };
})();
