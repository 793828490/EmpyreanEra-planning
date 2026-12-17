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

  // 七档品质与九级职称按升序对应。颜色仅辅助辨识，文本保留完整含义。
  const grades = [
    ["白", "F、E", "white"], ["绿", "D、C", "green"], ["蓝", "B", "blue"],
    ["紫", "A", "purple"], ["橙", "S", "orange"], ["红", "SS", "red"], ["暗金", "SSS", "dark-gold"]
  ];
  /** 保留品质名称，缺少颜色显示时仍可从文字核对等级。 */
  function gradeLabel(name) {
    const tone = grades.find(([label]) => label === name)?.[2];
    return `<span class="rule-grade" data-tone="${tone}">${text(name)}档</span>`;
  }

  // 成长点数、职业与子种族关系分开登记，方便单独检索隐藏条件。
  const growth = "角色与成长";
  addPage(growth, "growth-points", "点数与基础能力",
    "角色有能力点、天赋点和特技点。三者分别用于提升基础数值、点亮天赋节点和取得特技。", [
      ["point-types", "点数分配", table(["点数", "投入对象", "判定方式"], [
        ["能力点", link("base-attributes", "基础能力"), "玩家自由分配，按每项能力的转换公式换算增量。"],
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
      ]) + `<p>出生时，角色已有少量物理和魔法攻防数值。这四项都可用能力点提升。结算时，主要加成通常来自${link("equipment-performance", "按性能折算的装备")}。${link("damage-resolution", "查看伤害试算")}</p>`]
    ]);

  const awakeningRules = world.hiddenRules.filter(rule => rule.title.startsWith("魔王种"));
  addPage(growth, "professions", "职业与特技",
    "自由公会依据当前专长认定职业。角色可以兼修其他方向，特技候选由能力、天赋和前置特技共同决定。", [
      ["guild-professions", "公会职业认定", definitions(world.professionRules) +
        `<p>${link("quality-ranks", "对照公会职称与任务难度")} · ${link("weapon-skills", "查阅技能的装备条件")}</p>`],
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
    "按角色与子种族分别记录好感度。非智慧魔物成为同伴后，命名、升级和进阶各自对应一次形态解锁。", [
      ["affinity-records", "子种族好感度", definitions(lore.get("race-affinity")) +
        `<p>例如，同一玩家的两名角色都与精灵、矮人来往，需分别保存 2 × 2 = 4 份好感度记录。</p>` +
        pending("各子种族的初始好感度、每次增加值，以及任务和剧情的解锁门槛。")],
      ["companion-forms", "非智慧魔物的形态进阶", definitions(lore.get("companion-forms")) +
        `<p>切换形态时按${link("equipment-slots", "对应的装备槽")}处理穿戴。每种进阶外观与装备形态之间的对应关系待定。</p>`]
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

  addPage(growth, "quality-ranks", "等级与品质",
    "物品和装备的稀有度、公会职称、任务难度及族内身份共用七档品质色。只有职称和任务采用九级字母评级。", [
      ["guild-ranks", "公会职称与任务难度",
        table(["品质色", "公会职称", "任务难度"], grades.map(([name, rank]) => [gradeLabel(name), rank, rank])) +
        `<p>共用白档的 F、E 级和共用绿档的 D、C 级仍须显示字母，以便区分。暗金档的${link("art-specs", "界面规格")}与其他品质色分开处理。</p>`],
      ["identity-ranks", "族内地位与特殊身份", definitions(lore.get("quality-ranks")) +
        `<p>恶魔灵魂的颜色反映性格，和身份品质的底色分别记录。</p>`]
    ]);

  // 每次渲染只绑定容器内的控件，卸载旧页或生成离屏搜索索引时都不会串页。
  const numberFormat = new Intl.NumberFormat("zh-CN", { maximumFractionDigits: 2 });
  const percentage = new Intl.NumberFormat("zh-CN", { style: "percent", maximumFractionDigits: 2 });

  /** 创建带可读标签的数值输入。空值仅用于允许留空的剩余面积。 */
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

  /** 生成物理或魔法试算面板，两个面板的输入与结果保持独立。 */
  function damageFields(type, prefix) {
    const a = prefix + "attack-total";
    const d = prefix + "defense-total";
    return `<h3>${type}伤害试算</h3>
      <div class="rule-preview" role="group" aria-label="${type}伤害试算">
        ${numberField(a, `总${type}攻击力 A`, 100)}
        ${numberField(d, `总${type}防御力 D`, 100)}
        <output for="${a} ${d}" id="${prefix}damage-results"></output>
      </div>`;
  }

  /** 用同一伤害类型的总攻防核算伤害，损耗以每件装备自身能耗为基数。 */
  function calculateDamage(attack, defense) {
    const a = attack.valueAsNumber;
    const d = defense.valueAsNumber;
    const total = a + d;
    if (!Number.isFinite(total) || a < 0 || d < 0) return ["请输入两项非负数。"];
    if (total === 0) return ["伤害 0", "装备性能消耗待定。"];
    const damage = a * (2 * (a / total));
    if (!Number.isFinite(damage)) return ["攻防数值过大，无法计算。"];
    return [
      `伤害 ${numberFormat.format(damage)}`,
      `武器消耗 ${percentage.format((d / total) ** 1.5)}`,
      `每件防具消耗 ${percentage.format((a / total) ** 1.5)}`
    ];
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
         <p>粗估战力时，魔物、精灵或魔法师通常更看重魔素量，剑士或重骑士通常更看重体能。</p>`],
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
        `<p>穿戴后，相应部位显示装备模型。除武器强制显示外，其余部位可单独隐藏外观，装备仍处于穿戴状态。</p>` +
        pending("卸下装备的存放位置、恢复形态后是否自动穿回、各类同伴进阶外观对应的装备形态。")],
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
    "先按性能折算每件装备的攻防加成，再选取本次伤害类型对应的总攻防值。主动技能每次判定直接伤害时分别结算损耗。", [
      ["direct-damage", "单次伤害公式",
        table(["伤害类型", "攻击方 A", "受击方 D"], [
          ["物理", "总物理攻击力", "总物理防御力"],
          ["魔法", "总魔法攻击力", "总魔法防御力"]
        ]) + `<p>总值由角色自身属性和各件装备${link("equipment-performance", "折算后的加成")}相加得到。</p>` +
        formula("A + D > 0 时，伤害 = 2 × A² ÷ (A + D)", "A = D = 0 时，伤害 = 0") +
        `<p>攻防相等时伤害等于攻击力，防御力为 0 时伤害等于攻击力的两倍。攻击力固定且大于 0 时，防御力越高，伤害越低。</p>`],
      ["damage-preview", "单次直接伤害试算",
        `<p>损耗以每件装备自身能耗的百分比表示，结果最多显示两位小数。</p>` +
        damageFields("物理", "") + damageFields("魔法", "magic-") +
        `<p>当 D 固定为 100，A 从 100 增至 101 时，伤害由 100 提升至约 101.50。</p>`],
      ["gear-cost", "主动技能的性能消耗",
        `<p>每次判定主动技能的直接伤害，都要独立结算施放武器和受击方所有防具的性能消耗。每件装备有独立的隐藏能耗，魔法杖的能耗远低于大剑。中毒、流血等持续伤害不触发损耗。</p>
         <p>当 A + D &gt; 0 时，施放武器与每件防具分别按下式计算。</p>` +
        formula("施放武器消耗 = 该武器自身能耗 × Mathf.Pow(1 − A / (A + D), 1.5)",
          "每件防具消耗 = 该防具自身能耗 × Mathf.Pow(1 − D / (A + D), 1.5)") +
        `<p>一剑击中两名敌人，武器按两人的物理防御力分别结算两次。范围魔法按每个目标的魔法防御力逐一结算。每名受击者的防具都按部位独立计算消耗。</p>` +
        pending("实际取整方式、攻防均为 0 时的装备消耗。")],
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
          ["国家势力范围内", "向该国地产商购买面积额度，在该国境内选地安家。", `地价高昂，按面积向所属势力${link("land-tax", "定期缴税")}。`],
          ["国家势力范围外", `取得${link("demon-lords", "八星魔王席位")}后，选定境外地块，向组织申请购地。`, "购得后永久拥有产权，免缴一切税费。"]
        ]) +
        `<p>家园面积以世界坐标对应的方格数计算。${link("farming", "开垦耕地")}或修建房屋时，地块须位于玩家自己拥有产权的家园内，地面平坦且没有树木、花草。</p>` +
        pending("方格边长、具体地价及地块重叠时的处理。")],
      ["buildings", "家园建筑", table(["建筑", "功能与限制"], [
        ["居住小屋", "外观小巧，内部空间宽敞。可自由摆放家具，自带可休息的床和可烹饪的灶台。"],
        ["仓库", "存放各类物品。"],
        ["铸铁台", `修复装备，将${link("equipment-performance", "装备性能")}恢复至 100%。`],
        ["巨石矿", `占地较大。建成后可用镐头持续${link("farm-tools", "开采矿石")}，矿源不会枯竭。`],
        ["水井", "可打水，也可给浇地用的水壶补水。"]
      ])]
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
         <p>例如，原有 100 格，每天收回 10 格。若没有因整座建筑而多收，第 10 天恰好收完。</p>`],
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
        pending("各生长阶段的耗时、降雨能否代替浇水、树苗是否适用相同的缺水枯萎规则、食谱和食物效果。")],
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
        `<p>画面保留清晰的色块和明暗层次，避免整体灰化。界面上的品质标识采用${link("quality-ranks", "七档概念色")}。暗金档以近黑色为底，镶亮金边，配金色等级字样。</p>` +
        pending("插画的画幅、输出尺寸与交付格式，界面设计基准分辨率、屏幕适配方式与切图规格。")],
      ["terrain-lod", "模块化地形与 LOD",
        `<p>世界地形分模块制作。每个模块按观察距离切换细节层级，兼顾近景细节与远方轮廓。</p>` +
        table(["观察距离", "模型精度"], [
          ["近距离", "高精度"], ["中距离", "中等精度"], ["远距离", "低精度"], ["超远距离", "极低精度或空模块"]
        ]) +
        `<p>巨型山脉若在超远处仍清晰可辨，用极简模型保留山脊和整体轮廓。</p>`],
      ["water-modeling", "河流与近海建模",
        `<p>河流建出河床，近海建出珊瑚礁底。透过水面观察时，浅处能看清水下地形，随水深增加，细节平滑变得模糊。</p>
         <p>${link("movement", "核对入水与水面游泳规则")} · ${link("technical-notes", "查看移动视角验收要点")}</p>`]
    ]);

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
