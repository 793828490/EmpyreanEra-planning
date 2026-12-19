// 《晴空纪》资料目录、正文和索引。独立资料表以编号关联，避免在页面间抄写设定。
(() => {
  "use strict";

  // 所有资料以稳定的英文编号互链。界面名称与图注可以独立修订。
  const world = window.empyreanAtlasData.world;
  const atlas = window.JOURNEY_ATLAS;
  const species = window.SPECIES;
  const encounters = species.filter(item => item.quest);
  const notes = window.PLACE_NOTES;
  const rules = window.DesignRules;
  const indexById = entries => new Map(entries.map(entry => [entry.id, entry]));
  const sites = indexById(atlas.sites);
  const realms = indexById(atlas.realms);
  const areas = indexById(world.regions);
  const families = [...new Set(species.map(entry => entry.family))];
  const people = indexById(species.flatMap(entry => [entry, ...(entry.individuals || [])]));
  const stormDragon = people.get("storm-dragon");
  const parents = new Map(species.flatMap(entry => (entry.individuals || []).map(person => [person.id, entry])));
  const areaOf = new Map(world.regions.flatMap(area => area.sites.map(id => [id, area])));
  const areasFor = id => world.regions.filter(area => area.species.includes(id) || area.reports?.includes(id));
  const stops = indexById([...atlas.sites, ...atlas.junctions]);
  const kinds = {capital:"首府", town:"城镇", village:"村落", fort:"城堡", port:"港口", camp:"营地", tribe:"据点", workshop:"工坊", watchtower:"哨台"};
  const routeKinds = {main:"大路", minor:"小路", hidden:"隐秘荒路"};
  const areaNames = {world:"世界设定", species:"子种族图鉴", rules:"规则设定", tech:"技术方案", saved:"收藏"};
  const homeIds = {world:"geography", species:"bestiary", rules:"systems", tech:"technology", saved:"bookmarks"};
  const siteKind = site => site.kind === "capital" ? realms.get(site.realm)?.capitalTitle || "首府" : kinds[site.kind];
  const owner = site => realms.get(site.realm)?.name || (site.realm === null ? "归属待定" : "独立据点");
  const peopleAt = id => [...people.values()].filter(entry => entry.sites.includes(id));
  // 全景、建筑和魔素源的原图、缩览与索引共用一版，避免读到旧构图。
  const scene = (id, directory="") => `./assets/settlements/${directory}${id}.webp?v=landmarks-4`;
  const thumb = id => scene(id,"thumbs/");
  // 图鉴的列表、详情、放大图共用同一份 800 × 800 方稿。
  const speciesImage = entry => `./assets/bestiary/${entry.image}?v=${entry.version}`;

  // 地点内的顺序由资料表指定，城外魔素源附在对应地点的末尾。
  const landmarks = atlas.sites.flatMap(({id:site}) => [
    ...notes[site].landmarks.map(art=>({...art,site})),
    ...world.manaSites.filter(item=>item.site===site).map(item=>({
      site, id:item.image, title:item.title, description:item.description, alt:item.alt, kind:"魔素源", species:item.species
    }))
  ]);
  const landmarksFor = id => landmarks.filter(art => art.species?.includes(id));
  const localArt = site => landmarks.filter(art => art.site===site);
  const landmarkNames = site => localArt(site).map(art=>art.title);
  const viewsOf = id => [
    {id, title:sites.get(id).name + " · 全景", alt:notes[id].sceneAlt},
    ...localArt(id)
  ];
  const roadsOf = id => atlas.routes.filter(road => road.from === id || road.to === id);
  // 海上往来由地理正文记载，不在陆路底图上擅加航线。
  const sails = [
    {from:"harbor", to:"shell", name:"云贝近航", travel:"沿听潮岬与云贝岛北湾之间的近海航线往来。"},
    {from:"sail", to:"tide", name:"青浪近航", travel:"航线只抵传说之岛外海。当地海族对人类怀有敌意，外来船只鲜少靠岸。"}
  ];

  // 统一的线描图标库。正文使用普通链接，键盘、历史记录与复制地址都能正常工作。
  const icons = {
    search:"M20.5 20.5 16 16 M18 10.6a7.4 7.4 0 1 1-14.8 0 7.4 7.4 0 0 1 14.8 0Z",
    bookmark:"M5.5 4.5A1.5 1.5 0 0 1 7 3h10a1.5 1.5 0 0 1 1.5 1.5v17L12 17l-6.5 4.5Z",
    map:"m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2V5Zm6-2v16m6-14v16",
    mountain:"m2 19 7.2-13 4.4 7.3L16.5 9l5.5 10Zm4.4-8.1 2.7 1.4 2.6-1.9m1.9 2.9 1.5 2.5",
    fortress:"M3 20h18M4 20V5h2v3h3V5h2v6h2V5h2v3h3V5h2v15M9.5 20v-3a2.5 2.5 0 1 1 5 0v3M6.5 12h1m9 0h1",
    temple:"m2.5 8 9.5-5 9.5 5ZM3 21h18M5 18h14M6 11v5m4-5v5m4-5v5m4-5v5",
    sun:"M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5M17.4 12a5.4 5.4 0 1 1-10.8 0 5.4 5.4 0 1 1 10.8 0Z",
    faith:"M12 2v6m-2-4h4M5 21v-9l7-5 7 5v9M3 21h18M9.5 21v-4a2.5 2.5 0 1 1 5 0v4M3 13l9-6 9 6",
    gem:"M12 2 4 9l8 13 8-13-8-7Zm0 0L9 9l3 13 3-13-3-7ZM4 9h16",
    coin:"M14 8A5 5 0 1 1 4 8a5 5 0 0 1 10 0ZM9 6v4m8.3-.8A6 6 0 1 1 9 16m6-3v5m-2.5-2.5h5",
    book:"M12 6C9.5 4 6 3.5 2.5 4v15c3.5-.5 7 0 9.5 2 2.5-2 6-2.5 9.5-2V4c-3.5-.5-7 0-9.5 2Zm0 0v15",
    scroll:"M6 4.5A2 2 0 0 1 8 3h11a2 2 0 0 1 2 2v3h-4V5a2 2 0 0 1 2-2m-2 5v10a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-1h11v1q0 3 2 2.8M6 17V4.5M9 8h5m-5 4h4",
    right:"m9 5 7 7-7 7",left:"m15 5-7 7 7 7",down:"m5 9 7 7 7-7",arrow:"M4 12h16m-6-6 6 6-6 6",
    back:"M20 12H4m7-7-7 7 7 7",menu:"M3 5h18M3 12h18M3 19h18",close:"m5 5 14 14M5 19 19 5",
    plus:"M4 12h16M12 4v16",minus:"M4 12h16",expand:"M4 9V4h5m6 0h5v5M4 15v5h5m6 0h5v-5",
    pin:"M20 10c0 5.5-8 12-8 12S4 15.5 4 10a8 8 0 1 1 16 0Zm-5 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
    target:"M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0ZM12 2v5m0 10v5M2 12h5m10 0h5M13 12a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z",
    layers:"m2.5 7 9.5-5 9.5 5-9.5 5-9.5-5Zm0 5 9.5 5 9.5-5m-19 5 9.5 5 9.5-5",
    image:"M3 5q0-2 2-2h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2Zm0 12 5-5 4 4 3-3 6 6m-4-11a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z",
    link:"M10 13.5a4.7 4.7 0 0 0 6.7 0l3.1-3.1a4.7 4.7 0 0 0-6.7-6.7l-1.8 1.8M14 10.5a4.7 4.7 0 0 0-6.7 0l-3.1 3.1a4.7 4.7 0 0 0 6.7 6.7l1.8-1.8",
    grid:"M3 3h7v7H3Zm11 0h7v7h-7ZM3 14h7v7H3Zm11 0h7v7h-7Z",list:"M8 5h13M8 12h13M8 19h13M3 5h1m-1 7h1m-1 7h1",
    globe:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18Z",
    flag:"M5 22V3c5-4 9 4 15 0v11c-6 4-10-4-15 0",people:"M13 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM2 20c0-8 14-8 14 0m0-16a4 4 0 0 1 0 8m2 3q4 1 4 5",
    spark:"M12 2q0 10-10 10 10 0 10 10 0-10 10-10Q12 12 12 2Z",
    feather:"M3 21 15 9m-9 9v-6l8-8a4.3 4.3 0 0 1 6 6l-2 2h-4l2 2-4 4H6Z",
    compass:"M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 0 1 19 0Zm-4.8-4.7-6.4 3-3 6.4 6.4-3Z",
    reset:"M3 10a9 9 0 1 1 .8 6M3 4v6h6",check:"m4 12 5 5L20 6",filter:"M3 6h10m4 0h4M3 12h4m4 0h10M3 18h10m4 0h4M15 4v4M9 10v4m6 2v4",
    page:"M5 3h10l4 4v14H5Zm9 0v5h5M8 12h8m-8 4h6",cloud:"M7 19a5 5 0 0 1-1-9.9 6.5 6.5 0 0 1 12.8 1.4A4.4 4.4 0 0 1 18 19Z",
    sword:"M19.5 3.5 15 4 6 13l4.5 4.5 9-9 .5-5ZM4 12l8 8m-5-3-4 4",
    star:"m12 2 3 6.3 7 .9-5.1 5 .9 7-5.8-3.3-5.8 3.3.9-7-5.1-5 7-.9Z",
    calendar:"M4 5h16v16H4ZM8 3v5m8-5v5M4 10h16M8 14h2m4 0h2m-8 3h2",
    home:"m2 11 10-8 10 8M5 9v12h14V9m-9 12v-7h4v7"
  };
  const icon = key => `<svg class="symbol" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${icons[key] || icons.page}"/></svg>`;
  const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[char]);
  const link = (id, label, css = "") => `<a href="#${esc(id)}" class="${css}">${esc(label)}</a>`;
  const action = (id, label) => `<a href="#${esc(id)}" class="text-action">${esc(label)}${icon("arrow")}</a>`;
  const tag = label => `<span class="tag">${esc(label)}</span>`;
  const siteLink = id => link("site-" + id, sites.get(id).name);
  const speciesLink = id => link("species-" + id, people.get(id).name);
  const entryImage = (src, alt = "", loading = "lazy") => `<img src="${esc(src)}" loading="${loading}" decoding="async" alt="${esc(alt)}">`;
  const term = (title, content) => `<div><dt>${esc(title)}</dt><dd>${content}</dd></div>`;
  const definitions = entries => `<dl>${entries.map(x => term(x.title, esc(x.description))).join("")}</dl>`;
  const paragraph = value => `<p>${esc(value)}</p>`;
  const compactLinks = items => `<div class="related">${items.join("")}</div>`;
  const section = (title, body, id = "") => `<h2${id ? ` id="${esc(id)}"` : ""}>${esc(title)}</h2>${body}`;
  const normalize = value => String(value).normalize("NFKC").toLowerCase().replace(/\s+/g, "");
  const matches = (query, source) => {
    const text = normalize(source);
    return query.toLowerCase().trim().split(/\s+/).every(t => text.includes(normalize(t)));
  };
  const groupBy = (entries, key) => {
    const groups = new Map();
    for (const entry of entries) {
      const group = key(entry);
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group).push(entry);
    }
    return groups;
  };
  const searchField = (label, id) => `<label class="filter-field">${icon("search")}<input id="${id}" type="search" aria-label="${label}" placeholder="${label}" autocomplete="off"></label>`;

  // 目录中的入口、页头与全库检索共用同一套标题。
  const toc = [
    ["geography","世界地图","地理与聚落","map"],
    ["world-editor","地形编辑器","地理与聚落","feather"],
    ["regions","地域志","地理与聚落","mountain"],
    ["institutions","国家与城镇","地理与聚落","fortress"],
    ["landmarks","建筑与地标","地理与聚落","temple"],
    ["world-background","世界起源","文化与设定","sun"],
    ["organizations","信仰与组织","文化与设定","faith"],
    ["mana-sources","魔素与生态","文化与设定","gem"],
    ["currencies","货币与魔导器","文化与设定","coin"],
    ["planning","企划概览","项目资料","book"]
  ].map(([id,title,group,symbol]) => ({id,title,group,symbol,area:"world"}));
  const meta = [
    ...toc,
    {id:"bestiary",title:"子种族图鉴",area:"species",group:"全部条目",symbol:"grid"},
    {id:"encounters",title:"冒险委托",area:"species",group:"全部条目",symbol:"sword",count:encounters.length},
    {id:"systems",title:"规则设定",area:"rules",group:"系统策划",symbol:"book"},
    {id:"technology",title:"技术方案",area:"tech",group:"开发规范",symbol:"layers"},
    {id:"bookmarks",title:"我的收藏",area:"saved",group:"个人目录",symbol:"bookmark"},
    ...rules.pages.map(item => ({...item, area:item.group === "技术方案" ? "tech" : "rules", symbol:"page"}))
  ];
  const pages = indexById(meta);
  const aliases = {world:"geography",top:"geography","species-lore":"bestiary","world-rules":"world-background","magic-devices":"currencies",...rules.aliases};
  const subpage = (heading, entry, id, extra = {}) => ({...pages.get(heading),id,title:entry.name || entry.title,parent:heading,...extra});
  const nested = new Map();
  for (const area of areas.values()) nested.set("region-"+area.id, subpage("regions",area,"region-"+area.id,{region:area}));
  for (const realm of realms.values()) nested.set("realm-"+realm.id, subpage("institutions",realm,"realm-"+realm.id,{realm}));
  for (const site of sites.values()) nested.set("site-"+site.id, subpage("institutions",site,"site-"+site.id,{site}));
  for (const item of people.values()) nested.set("species-"+item.id, subpage("bestiary",item,"species-"+item.id,{item}));
  for (const art of landmarks) nested.set("art-"+art.id, subpage("landmarks",art,"art-"+art.id,{art}));
  for (const [i,family] of families.entries()) nested.set("family-"+i, subpage("bestiary",{name:family},"family-"+i,{family}));
  const mapIds = ["terrain","regional-map","geography"];
  /** 从 URL 解析资料页，兼容原规则小节与地图定位，不从地址拼接未经校验的资源路径。 */
  function resolve(id) {
    if (!id) id = "geography";
    if (id === "species-falconfolk") id = "species-ravenfolk";
    if (id === "species-tempest-fang") id = "species-gale-fang";
    if (nested.has(id)) return nested.get(id);
    if (mapIds.includes(id) || (id.startsWith("locate-") && sites.has(id.slice(7)))) {
      const chosen = id.startsWith("locate-") ? id.slice(7) : null;
      return {...pages.get("geography"),id,mapIndex:chosen ? 2 : mapIds.indexOf(id),chosen};
    }
    if (pages.has(id)) return pages.get(id);
    if (Object.hasOwn(aliases,id)) return {...pages.get(aliases[id]),anchor:id};
    return null;
  }

  /** 文章段落同时服务正文、目录锚点与关键词检索。 */
  function article(title, paragraphs, related = []) {
    return {title, paragraphs, related};
  }
  const essays = {
    "world-background": [
      article("常人眼中的晴空大陆", [
        world.intro,
        "山石会坠落，河水流向低处。物质世界的基本规律与现实相近，魔法、魔物和魔素让这里的生活有了另一种可能。多数国家仍沿用欧洲中世纪式的生产与组织方式，少数工坊借助魔导器，已经能造出远超寻常工艺的器具。",
        "北地严寒，越往南越温暖，多数地方四季分明。学者曾把这种气候格局与魔素联系起来，至今没有定论。"
      ], [["regions","地域志"],["calendar","晴空历与天气"]]),
      article("创世与命名", [
        "创世神创造了原始七大炽天使，命他们协助管理世界。就在七位炽天使诞生的那一刻，他们的影子各自有了独立的意识，化作原初七恶魔。",
        "创世神为七位炽天使一一命名。从此，七位炽天使便拥有了近乎神明的力量。原初恶魔各有一种灵魂的颜色，七者最初地位平等。即使其中一位在战斗中落败，胜者也不能强令它服从。"
      ], [["species-angel","天使"],["species-demon","恶魔"],["organizations","天使信仰"]]),
      article("精神世界与肉体", [
        "常人无法看见精神世界。精灵、天使与恶魔都属于已知的精神生物。恶魔渴望得到肉体，借此长久留在物质世界。召唤契约只能让它们暂时降临。",
        "各属性的大圣灵曾分出自身的一部分。这些分体汲取魔素，在神祖的帮助下获得实体，成为妖精族。精灵与矮人都可将源头追溯至此。神祖又解析自己的肉体，创造了吸血鬼。"
      ], [["species-elf","精灵"],["species-dwarf","矮人"],["species-vampire","吸血鬼"],["demon-summoning","召唤契约"]]),
      article("龙族与暴风山", [
        "龙族天生能与魔法元素沟通。世上只有四只完全个体，它们不能繁衍。龙种死后可能丧失部分记忆和人格，恶魔只要核尚完好，复生后便能保留记忆。",
        "星野大森林和晴空平原之间有一座终年风雷交加的高山。相传一头拥有名字的远古巨龙独占山巅，商旅因它的恶名将这座山称为暴风山。"
      ], [["species-dragon","龙族"],["species-storm-dragon","个体档案 · 暴风龙"],["region-storm-mountain","暴风山"]])
    ],
    organizations: [
      article("神圣教廷与晨祷",[
        "悬钟城清晨的第一声钟响，是信徒向天使祈祷的时刻。守灯教士主持晨祷、料理城务，还会去灯誓镇轮值施粮，为行商和朝圣者安排住处。许多信徒能够施展神圣魔法，造诣各不相同。",
        "在教廷境内，教会的规模远胜当地的冒险者公会。"
      ],[["realm-5","神圣教廷"],["site-bell","悬钟城"],["art-bell-landmark","悬钟大教堂"]]),
      article("自由公会",[
        "商队出境前，会向自由公会登记目的地和沿途险段，再委托通过评级的冒险者随行。公会依成员当前展现的主要专长认定职业。职称和任务难度均从 F 到 SSS，分为九阶。",
        ...world.adventurers.map(entry => entry.description),
        "玩家角色的战斗力阶级与公会评级一致。每当公会上调评级，角色便一次性获得晋阶带来的属性增长。"
      ],[["professions","职业认定"],["quality-ranks","职称与任务难度"],["guild-growth","公会评级与属性成长"]]),
      article("青陇魔导学院",[
        "青陇侯国有大陆上最负盛名的魔法学府，也收藏着最完整的晴空大陆史。魔导学院接受一切醉心魔法的求学者。若有极端分子作乱，学院的顶尖魔法师便会出面平息。"
      ],[["realm-6","青陇侯国"],["currencies","魔导器"],["art-grain-landmark","大图书馆"],["art-grain-academy","魔导学院"]]),
      article("八星魔王 Ogdoad",[
        "魔王种是一种跨越族群的身份。最顶尖的八位魔王种各占一席，只有在席者才会被承认为魔王。挑战者要击败在席者、夺取称号，才能接替原有席位。"
      ],[["demon-lords","觉醒与席位更替"],["land-rights","境外置地资格"]])
    ],
    planning: [
      article("作品方向",[
        "《晴空纪》的城镇、行会与商路取材于中世纪欧洲。魔法融入各族的日常生活，矿工借魔导器照亮坑道，商队雇请冒险者护送货物穿过魔物出没的原野。",
        "视觉采用日系三渲二。地形、建筑和子种族的辨识特征先在设定资料中确认，再与模型、场景和界面所需的技术规格对应。"
      ],[["world-background","世界起源"],["art-specs","美术规格"]]),
      article("探索与定居",[
        "世界开放无缝，角色可以步行、骑乘或低空飞行。昼夜、天气和地形会改变出行环境。到达聚落后，角色可以在公会接受委托，置地建屋，或种植作物、采矿和维护装备。"
      ],[["geography","行旅路线"],["movement","行进与游泳"],["land-rights","家园与建筑"]]),
      article("成长与同伴",[
        "游戏不设等级。所有单位的战斗力按 F 至 SSS 分为九阶。野生战斗单位出生时定阶，玩家角色随公会评级晋阶。各族有自己的初始属性与各阶成长倍率。",
        "玩家可自由分配能力点，选择天赋与特技。击杀经验取决于敌方种族的基础经验，以及敌方评级与玩家隐性真实评级的差距。真实评级由玩家各项属性推算。经验每满 100 点，转为 1 点能力点。",
        "子种族好感度影响剧情与伙伴邀请。魔物同伴在原始魔物形态下保留全部属性。解锁兽人形态后，玩家可在两种形态间切换。切换为兽人时，同伴的所有自身属性减半，可用装备槽增多。皮肤按形态分为两类。"
      ],[["combat-ranks","战斗力阶级与成长"],["kill-experience","击杀经验与能力点"],["growth-points","点数分配"],["race-affinity","好感度与同伴"],["damage-resolution","伤害试算"]]),
      article("尚待定案",[
        "建筑设定图中的细部与图鉴中的任务构想供设计讨论。系统资料中标注为「待定」的数值和条件，需定案后再用于正式配置。"
      ],[["systems","系统规则"],["technology","技术方案"]])
    ]
  };
  function essayHtml(id) {
    return essays[id].map((part,index) => section(part.title,
      part.paragraphs.map(paragraph).join("") + (id==="planning" && index===0 ?
        `<figure class="project-art">${artwork(speciesImage(stormDragon),"暴风龙 · 个体线稿",stormDragon.alt,"species-plate")}
        <figcaption>暴风龙 · 个体线稿 ${action("species-storm-dragon","查看个体档案")}</figcaption></figure>` : "") +
        compactLinks(part.related.map(([dest,text]) => link(dest,text))),
      `${id}-part-${index+1}`)).join("");
  }
  const residentLinks = ids => ids.map(speciesLink).join("、");
  const shortCard = (dest, image, title, info) => `<a class="picture-card" href="#${dest}">
    <div class="frame">${entryImage(image)}</div>
    <div class="card-info"><div><strong>${esc(title)}</strong><span>${esc(info)}</span></div>${icon("right")}</div>
  </a>`;
  const siteCard = id => {
    const site = sites.get(id);
    return shortCard("site-"+id, thumb(id), site.name, `${owner(site)} · ${notes[id].function}`);
  };
  const artCard = art => shortCard("art-"+art.id,thumb(art.id),art.title,sites.get(art.site).name+" · "+art.kind);
  const pictureGrid = (items, render) => `<div class="picture-grid">${items.map(render).join("")}</div>`;
  const printRelated = list => list.length ? compactLinks(list) : "";
  const artwork = (src, label, alt, mode = "") => `<button class="artwork ${mode}" type="button" data-image="${esc(src)}" data-label="${esc(label)}" aria-label="放大查看${esc(label)}">
    ${entryImage(src,alt,"eager")}<span class="corner-expand">${icon("expand")}</span></button>`;

  const monsterBoundary = "人们通常把智慧族群以外的怪物称为魔物。湖畔的史莱姆、原野上的牙狼都在此列。亡灵系召唤物不计入魔物种族。单凭体内有魔素或与人类敌对，无法判定一个生物是否属于魔物。";
  const monsterNotes = [...world.monsterEcology, {
    title: "野生个体的差异",
    description: "野生战斗单位的评级与个性增长值在出生时确定。即使两头牙狼同属 B 级，也可能一头跑得更快，另一头更有体力。"
  }, ...world.ecology];
  const roadSafety = "判断一条路是否适合通行，要看当季的地形、魔物是否结群，以及途中有没有能暂避危险的聚落。";
  function magicHtml() {
    return section("魔素的来源",paragraph(world.manaOrigin) +
      definitions(world.manaEcology.slice(0,2)) + compactLinks([speciesLink("storm-dragon"),siteLink("crown")]),"mana-cycle") +
      section("三处来历未明的魔素源",
        `<div class="source-list">${world.manaSites.map(item => `<a class="source-item" href="#art-${item.image}">
        ${entryImage(thumb(item.image))}<div><span class="subtle">${esc(realms.get(item.realm).name)}</span><h3>${esc(item.title)}</h3>
        <p>${esc(item.description)}</p></div></a>`).join("")}</div>`,"mana-sites") +
      section("魔物与命名",paragraph(monsterBoundary) +
        definitions(monsterNotes)+paragraph(roadSafety)+
        compactLinks([link("family-"+families.indexOf("魔物"),"魔物图鉴"),link("species-dew-jelly","史莱姆"),link("species-gale-fang","牙狼"),link("fang-wolf-example","牙狼属性算例"),link("companion-forms","同伴形态与皮肤")]),"monster-ecology") +
      section("矿脉与冒险者",definitions(world.manaEcology.slice(2))+
        compactLinks([link("currencies","矿石与通货"),link("mining-yields","采矿产出")]),"magic-materials");
  }
  const pharmacyTrade = [
    "从冒险者的行囊到军队的补给车，都少不了恢复药水。有些国家把药水研发作为支柱产业。即便两国交恶，仍有商人冒险越境，走私少量药水。",
    "同一种恢复药水，品质决定按资源上限回复的比例，产地主要影响基础恢复量。"
  ];
  function moneyHtml(){
    return section("大陆通货",`<p class="exchange">${icon("coin")}${esc(world.coinExchange)}</p>
      <div class="money-list">${world.currencies.map(item => `<div>${entryImage(item.pictures[0].src)}
        <div><h3>${esc(item.name)}</h3>${paragraph(item.role)}
        ${item.facts.filter(([key]) => key !== "兑换").map(([key,value]) => `<p><b>${esc(key)}</b>　${esc(value)}</p>`).join("")}</div></div>`).join("")}</div>`,"currency-types") +
      section(world.magicDevices.title,paragraph(world.magicDevices.description)+compactLinks([link("realm-6","青陇侯国"),link("mana-sources","魔素源")]),"magic-devices") +
      section("制药与贸易",pharmacyTrade.map(paragraph).join("")+
      compactLinks([link("medicine-origins","各国制药记录"),link("medicines","药效表")]),"pharmacy-trade");
  }

  /** 聚落的路网以地图端点为准，路口单列，不把路口描述为城镇。 */
  function connections(site) {
    const routes = [...roadsOf(site.id), ...sails.filter(r=>r.from===site.id||r.to===site.id)];
    if (!routes.length) return "";
    const roads = routes.map(r=>{
      const other = r.from === site.id ? r.to : r.from;
      const stop = stops.get(other);
      const forks = sites.has(other) ? "" : roadsOf(other).flatMap(next => {
        const target = next.from === other ? next.to : next.from;
        return target !== site.id && sites.has(target) ? [siteLink(target)] : [];
      }).join("、");
      const target = sites.has(other) ? siteLink(other) : `${esc(stop.name)}${forks ? "，转往" + forks : ""}`;
      return `<li><div>${tag(routeKinds[r.kind] || "海路")}<b>${esc(r.name)}</b>${icon("arrow")}<span>${target}</span></div>
        ${r.travel ? paragraph(r.travel) : ""}</li>`;
    });
    return section("相邻路线",`<ul class="road-list">${roads.join("")}</ul>`);
  }
  function localLinks(items) {
    return `<div class="landmark-links">${items.map(view=>
      `<a href="#art-${esc(view.id)}">${esc(view.title)}${icon("right")}</a>`).join("")}</div>`;
  }
  function siteHtml(site) {
    const local = notes[site.id];
    const land = areaOf.get(site.id);
    const gallery = viewsOf(site.id);
    const nearby = gallery.filter(view=>view.kind==="魔素源");
    const ownerLink = site.realm ? link("realm-"+site.realm,owner(site)) : esc(owner(site));
    const races = peopleAt(site.id);
    return `<div class="split-record">
      <div class="art-col scene-gallery">
        <div class="site-art">${artwork(scene(site.id),gallery[0].title,gallery[0].alt)}</div>
        <div class="gallery-bar">
          <strong class="gallery-title" aria-live="polite">全景</strong>
          <a class="art-link" hidden>查看详情${icon("arrow")}</a>
          <div class="gallery-step">
            <button type="button" data-step="-1" aria-label="上一张线稿">${icon("left")}</button>
            <span><b>1</b> / ${gallery.length}</span>
            <button type="button" data-step="1" aria-label="下一张线稿">${icon("right")}</button>
          </div>
        </div>
        <div class="gallery-select" role="group" aria-label="切换场景线稿">${gallery.map((view,index) =>
        `<button type="button" data-art-index="${index}" data-art-id="${esc(view.id)}" aria-pressed="${!index}">${entryImage(thumb(view.id))}<span>${esc(index ? view.title : "全景")}</span></button>`).join("")}</div>
        <div class="art-note"><span>图注</span><p>${esc(gallery[0].alt)}</p></div>
      </div>
      <article class="prose">
        <div class="entry-meta">${tag(siteKind(site))}${tag(local.function)}</div>
        ${paragraph(world.siteProfiles[site.id])}
        <dl class="facts">${term("归属",ownerLink)}${term("所在地域",link("region-"+land.id,land.name))}
        ${term("位置",esc(site.location))}${term("主要居民",esc(site.people))}${term("空间布局",esc(local.layout))}${term("抵达路线",esc(local.approach))}</dl>
        <a class="primary-action" href="#locate-${site.id}">${icon("target")}在行旅图定位</a>
        ${section("重点建筑与场地", localLinks(local.landmarks))}
        ${nearby.length ? section("附近的魔素源",localLinks(nearby)) : ""}
        ${connections(site)}
        ${races.length ? section("相关图鉴",compactLinks(races.map(entry=>speciesLink(entry.id)))) : ""}
      </article>
    </div>`;
  }
  function bindSite(root, site) {
    const gallery = viewsOf(site.id);
    const strip = root.querySelector(".gallery-select");
    const buttons = [...strip.querySelectorAll("[data-art-index]")];
    const detail = root.querySelector(".art-link");
    let current = 0;
    function selectView(index) {
      current = (index+gallery.length)%gallery.length;
      const view = gallery[current];
      const selected = buttons[current];
      for (const button of buttons) button.setAttribute("aria-pressed",String(button===selected));
      root.querySelector(".site-art").innerHTML = artwork(scene(view.id),view.title,view.alt);
      root.querySelector(".gallery-title").textContent = current ? view.title : "全景";
      root.querySelector(".gallery-step b").textContent = current+1;
      root.querySelector(".art-note p").textContent = view.alt;
      detail.hidden = !current;
      if (current) detail.href = "#art-"+view.id;
      else detail.removeAttribute("href");
      // 只调整缩略图条的横向位置，保留正文滚动位置。
      const box = selected.getBoundingClientRect(), frame = strip.getBoundingClientRect();
      if (box.left<frame.left || box.right>frame.right) {
        strip.scrollLeft += box.left - frame.left + (box.width-frame.width)/2;
      }
    }
    buttons.forEach((button,i)=>button.addEventListener("click",()=>selectView(i)));
    for (const step of root.querySelectorAll("[data-step]")) {
      step.addEventListener("click",()=>selectView(current+Number(step.dataset.step)));
    }
    strip.addEventListener("keydown",event=>{
      const index = buttons.indexOf(event.target);
      const to = {ArrowLeft:index-1, ArrowRight:index+1, Home:0, End:gallery.length-1};
      if (index===-1 || !Object.hasOwn(to,event.key)) return;
      event.preventDefault();
      selectView(to[event.key]);
      buttons[current].focus({preventScroll:true});
    });
  }
  function artHtml(art) {
    const site = sites.get(art.site);
    return `<div class="split-record"><div class="art-col">${artwork(scene(art.id),art.title,art.alt)}
      <div class="art-note"><span>地标线稿</span><p>${esc(art.alt)}</p></div></div>
      <article class="prose"><div class="entry-meta">${tag(art.kind)}${tag(owner(site))}</div>
      ${paragraph(art.description)}
      ${art.kind === "魔素源" ? paragraph("该处魔素源的成因尚未确定。行旅图可定位关联城镇，遗迹或矿脉的精确坐标尚未标定。") : ""}
      ${art.species?.length ? section("相关图鉴",compactLinks(art.species.map(speciesLink))) : ""}
      ${section("关联城镇",`<a class="aside-place" href="#site-${site.id}">${entryImage(thumb(site.id))}<span><b>${esc(site.name)}</b><small>${esc(site.location)}</small></span>${icon("right")}</a>`)}
      ${paragraph(world.siteProfiles[site.id])}
      ${action("locate-"+site.id,"在行旅图查看"+site.name)}
      ${section("同地其他设计",localLinks(localArt(site.id).filter(other=>other.id!==art.id)))}
      </article></div>`;
  }
  function regionHtml(area) {
    return `<article class="prose region-entry"><div class="entry-meta">${tag(area.zone)}</div>${paragraph(area.overview)}
      ${area.route ? section("道路与往来",paragraph(area.route)) : ""}
      ${area.species.length ? section("相关子种族与个体",compactLinks(area.species.map(speciesLink))) : ""}
      ${area.reports?.length ? section("目击传闻",compactLinks(area.reports.map(speciesLink))) : ""}
      ${compactLinks([link("regional-map","查看地域图"),link("geography","查阅邦域行旅图")])}</article>` +
      (area.sites.length ? section("关联城镇与据点",pictureGrid(area.sites,siteCard)) : "");
  }
  function realmHtml(realm) {
    const state = world.realmProfiles[realm.id];
    const local = atlas.sites.filter(site=>site.realm===realm.id);
    const capital = local.find(site=>site.kind==="capital");
    return `<article class="prose wide"><div class="entry-meta">${tag(realm.people)}${tag(state.theme)}</div>
      ${paragraph(state.overview)}${paragraph(state.local)}
      ${printRelated([siteLink(capital.id),link("locate-"+capital.id,"定位"+siteKind(capital)),...(state.pharmacy?[link("medicine-origins","制药对照")]:[]),
        ...world.manaSites.filter(item=>item.realm===realm.id).map(item=>link("art-"+item.image,item.title)),
        ...(realm.id===6?[link("magic-devices","青陇的魔导器")]:[])])}
      ${state.pharmacy ? section("制药记录",definitions(state.pharmacy.map(item=>({title:item.grade+"档",description:item.items.join("、")+" · "+item.status})))) : ""}
      </article>${section("辖内城镇",pictureGrid(local.map(s=>s.id),siteCard))}`;
  }
  const speciesCard = (item, subtitle) =>
    `<a class="picture-card record-card" href="#species-${item.id}">
      <div class="frame">${entryImage(speciesImage(item),item.alt)}</div>
      <div class="card-info"><div><strong>${esc(item.name)}</strong><span>${esc(subtitle)}</span></div>${icon("right")}</div></a>`;
  function encounterHtml() {
    return `<p class="encounter-intro">从委托进入图鉴，查看当地族群的习性与应对办法。以下遭遇与攻略均为策划提案。</p>` +
      pictureGrid(encounters,item=>speciesCard(item,item.quest.title));
  }
  function speciesHtml(item) {
    const parent = parents.get(item.id);
    const regions = areasFor(item.id).map(area => link("region-"+area.id,area.name+(area.reports?.includes(item.id)?"（目击传闻）":"")));
    const localArt = landmarksFor(item.id).map(art => link("art-"+art.id,art.title));
    const relatives = item.individuals || [];
    const representative = people.get(item.representative);
    const ruleLinks = item.family==="魔物"
      ? [link("monster-ecology","魔物与命名"),link("companion-forms","同伴形态与皮肤")]
      : [link("race-affinity","子种族好感度")];
    ruleLinks.push(item.id==="gale-fang" ? link("fang-wolf-example","牙狼属性算例") : link("rank-growth","种族属性成长"));
    return `<div class="split-record species-entry"><div class="art-col">
      ${artwork(speciesImage(item),representative ? item.name+" · "+representative.name : item.name,item.alt,"species-plate")}
      <div class="art-note"><span>${representative ? "代表个体 · "+esc(representative.name) : parent ? "个体线稿" : "子种族线稿"}</span><p>${esc(item.alt)}</p></div></div>
      <article class="prose">
        <div class="entry-meta">${tag(parent ? "特定个体" : "子种族")}${parent ? speciesLink(parent.id) : link("family-"+families.indexOf(item.family),item.family)}</div>
        ${paragraph(item.summary)}
        ${relatives.length ? section("个体档案",relatives.map(person=>`<a class="aside-place" href="#species-${person.id}">${entryImage(speciesImage(person))}<span><b>${esc(person.name)}</b><small>${esc(person.habitat)}</small></span>${icon("right")}</a>`).join("")):""}
        <dl class="facts">${term("分布与栖地",esc(item.habitat))}${term("辨识特征",esc(item.traits))}
          ${term(item.family==="魔物"?"行为与生态":"文化与习性",esc(item.behavior))}</dl>
        ${item.notes?.length ? section("补充设定",definitions(item.notes)) : ""}
        ${item.quest ? section("委托提案 · "+item.quest.title,paragraph(item.use)+
          `<dl class="facts">${term("攻略思路",esc(item.quest.tactic))}</dl>${action("encounters","全部冒险委托")}`) :
          section("任务构想",paragraph(item.use))}
        ${regions.length || item.sites.length || localArt.length ? section(localArt.length ? "相关地域、据点与地标" : "相关地域与据点",compactLinks([...regions,...item.sites.map(siteLink),...localArt])) : ""}
        ${compactLinks([...(item.related||[]).map(speciesLink),...ruleLinks,link("bestiary","全部图鉴")])}
      </article></div>`;
  }

  /** 将规则正文拆到小节，搜索结果能直达公式或表格。仅在首次查目录时运行。 */
  let fragments;
  function ruleFragments() {
    if (fragments) return fragments;
    fragments = [];
    for (const page of rules.pages) {
      const doc = document.createElement("div");
      rules.render(page.id,doc);
      let current;
      for (const node of doc.children) {
        if (node.tagName === "H2") {
          current = {id:node.id,title:node.textContent,page:page.id,body:[]};
          fragments.push(current);
        } else if (current) current.body.push(node.textContent.trim().replace(/\s+/g, " "));
      }
    }
    return fragments;
  }
  function guideHtml(area) {
    const articles = meta.filter(page=>page.area===area && page.summary);
    return `<div class="guide-directory">${[...groupBy(articles,page=>page.group)].map(([group,items])=>
      `<section>${group===areaNames[area]?"":`<h2>${esc(group)}</h2>`}${items.map(page=>{
        const pieces = ruleFragments().filter(info=>info.page===page.id);
        return `<div class="guide-row"><a href="#${page.id}"><strong>${esc(page.title)}</strong>${icon("right")}</a>
          <div><p>${esc(page.summary)}</p>${compactLinks(pieces.map(part=>link(part.id,part.title)))}</div></div>`;
      }).join("")}</section>`).join("")}</div>`;
  }
  function regionIndex() {
    return `<div class="regions-list">${world.regions.map(area=>`<a href="#region-${area.id}">
      <div><small>${esc(area.zone)}</small><strong>${esc(area.name)}</strong></div>
      <p>${esc(area.overview)}</p>${icon("right")}</a>`).join("")}</div>`;
  }
  function changeGrid(root, items, card) {
    root.querySelector(".match-count").textContent = `${items.length} 项`;
    const target = root.querySelector(".filter-content");
    target.innerHTML = items.length ? pictureGrid(items,card) :
      `<div class="empty"><b>没有找到匹配的条目</b><button type="button" class="text-action" data-clear>清除筛选</button></div>`;
  }
  function speciesTerms(entry) {
    return [entry.family,entry.summary,entry.habitat,entry.traits,entry.behavior,entry.use,entry.alt,
      entry.quest?.title,entry.quest?.tactic,
      ...(entry.notes||[]).flatMap(n=>[n.title,n.description]),...(entry.aliases||[]),
      ...areasFor(entry.id).map(area=>area.name),...entry.sites.map(id=>sites.get(id).name),
      ...landmarksFor(entry.id).map(art=>art.title)];
  }
  function habitatLabel(entry) {
    const regions=areasFor(entry.id);
    if(!regions.length) return entry.family;
    return regions.map(area=>area.name+(area.reports?.includes(entry.id)?" · 传闻":"")).join("、");
  }
  /** 分类与关键词均在本地筛选，列表隐藏后不再载入后续图片。 */
  function bindDirectory(root,page,navigate) {
    const isSpecies = page.id==="bestiary" || !!page.family;
    const isArt = page.id==="landmarks";
    const habitats = page.family==="魔物" ? world.regions.filter(region =>
      [...region.species,...(region.reports || [])].some(id=>people.get(id).family===page.family)) : [];
    const places = !isSpecies && !isArt;
    const label = isSpecies ? "搜索子种族、特征或个体" : isArt ? "搜索地标或城镇" : "搜索国家、城镇或居民";
    const options = isSpecies ? families.map((title,id)=>({id:String(id),title})) : isArt ?
      ["建筑","场地","魔素源"].map(title=>({id:title,title})) :
      [...atlas.realms.map(realm=>({id:String(realm.id),title:realm.name})),{id:"0",title:"独立据点"},{id:"null",title:"归属待定"}];
    const all = isSpecies ? "全部类别" : isArt ? "全部类型" : "全部归属";
    const selected = page.family ? String(families.indexOf(page.family)) : "";
    const directoryShortcut = page.id==="bestiary" && encounters.length ? action("encounters","冒险委托") : "";
    root.innerHTML=`<div class="filter-bar${habitats.length || places || isArt || directoryShortcut ? " multi-filter":""}">
      ${searchField(label,"entry-query")}
      <select aria-label="${all}" id="entry-filter"><option value="">${all}</option>
      ${options.map(item=>`<option value="${item.id}" ${selected===item.id?"selected":""}>${esc(item.title)}</option>`).join("")}</select>
      ${habitats.length ? `<select id="habitat-filter" aria-label="分布地域">
        <option value="">全部地域</option>${habitats.map(area=>`<option value="${esc(area.id)}">${esc(area.name)}</option>`).join("")}
        </select>` : ""}
      ${isArt ? `<select id="site-filter" aria-label="关联地点">
        <option value="">全部地点</option>${world.regions.filter(r=>r.sites.length).map(r=>
          `<optgroup label="${esc(r.name)}">${r.sites.map(id=>`<option value="${id}">${esc(sites.get(id).name)}</option>`).join("")}</optgroup>`).join("")}
      </select>` : ""}
      ${places ? `<select id="kind-filter" aria-label="据点类型">
        <option value="">全部类型</option>${Object.entries(kinds).map(([id,title])=>`<option value="${id}">${esc(title)}</option>`).join("")}
        </select>` : ""}
      ${directoryShortcut}
      <span class="match-count" role="status"></span></div>
      ${places?`<div class="realm-line"><span>九国档案</span>${atlas.realms.map(r=>link("realm-"+r.id,r.name)).join("")}</div>`:""}
      <div class="filter-content"></div>`;
    const input = root.querySelector("#entry-query");
    const select = root.querySelector("#entry-filter");
    const habitat = root.querySelector("#habitat-filter");
    const kind = root.querySelector("#kind-filter");
    const locationFilter = root.querySelector("#site-filter");
    const filter=()=>{
      const q = input.value.trim(), value=select.value;
      if (isSpecies) {
        const items = species.filter(item => (!value || item.family===families[+value]) &&
          (!habitat?.value || areasFor(item.id).some(area=>area.id===habitat.value)) && matches(q,
          [item,...(item.individuals||[])].flatMap(entry=>[entry.name,...speciesTerms(entry)]).join(" ")));
        changeGrid(root,items,item=>{
          const representative = people.get(item.representative);
          const label = representative ? "代表个体 · "+representative.name : habitats.length ? habitatLabel(item) : item.family;
          return speciesCard(item,label);
        });
      } else if (isArt) {
        const visible = landmarks.filter(item=>(!value || value===item.kind) &&
          (!locationFilter.value || item.site===locationFilter.value) &&
          matches(q,[item.title,sites.get(item.site).name,owner(sites.get(item.site)),item.description,item.alt].join(" ")));
        changeGrid(root,visible,artCard);
      } else {
        const items = atlas.sites.filter(site=>(!value || value===String(site.realm)) && (!kind.value || kind.value===site.kind) && matches(q,
          [site.name,siteKind(site),owner(site),site.people,site.location,...landmarkNames(site.id),notes[site.id].function,notes[site.id].sceneAlt].join(" ")));
        changeGrid(root,items,site=>siteCard(site.id));
      }
    };
    input.addEventListener("input",filter);
    habitat?.addEventListener("change",filter);
    kind?.addEventListener("change",filter);
    locationFilter?.addEventListener("change",filter);
    select.addEventListener("change",()=>{
      if (!isSpecies) return filter();
      navigate(select.value ? "family-"+select.value : "bestiary", {query:input.value,y:0});
    });
    root.addEventListener("click",event=>{
      if (event.target.closest("[data-clear]")) {
        if (habitat) {
          input.value=""; habitat.value=""; filter(); input.focus(); return;
        }
        input.value=""; select.value="";
        if (kind) kind.value="";
        if (locationFilter) locationFilter.value="";
        if (page.family) navigate("bestiary");
        else { filter(); input.focus(); }
      }
    });
    filter();
  }
  /** 只输出正文，外层的页面标题、面包屑和目录由统一导航管理。 */
  function render(root,page,navigate) {
    if (page.id==="encounters") { root.innerHTML=encounterHtml(); return; }
    if (page.site) { root.innerHTML=siteHtml(page.site); bindSite(root,page.site); return; }
    if (page.item) { root.innerHTML=speciesHtml(page.item); return; }
    if (page.art) { root.innerHTML=artHtml(page.art); return; }
    if (page.realm) { root.innerHTML=realmHtml(page.realm); return; }
    if (page.region) { root.innerHTML=regionHtml(page.region); return; }
    if (["bestiary","institutions","landmarks"].includes(page.id)||page.family) { bindDirectory(root,page,navigate); return; }
    if (page.id==="regions") root.innerHTML=regionIndex();
    else if (page.id==="systems" || page.id==="technology") root.innerHTML=guideHtml(page.area);
    else {
      root.classList.add("prose");
      if (Object.hasOwn(essays,page.id)) root.innerHTML=essayHtml(page.id);
      else if (page.id==="mana-sources") root.innerHTML=magicHtml();
      else if (page.id==="currencies") root.innerHTML=moneyHtml();
      else if (page.summary) {
        rules.render(page.id,root);
        root.insertAdjacentHTML("afterbegin",`<p class="standfirst">${esc(page.summary)}</p>`);
      }
    }
  }
  // 构建站内文字索引时排除 HTML、资源路径和辅助字段，不扫描参考资料。
  function buildIndex() {
    const records=[];
    const add=(id,title,category,parts=[],aliases=[])=>{
      const body=parts.filter(Boolean).join("　").replace(/\s+/g," ");
      records.push({id,title,category,body,search:normalize(title+" "+category+" "+body),key:normalize(title),aliases:aliases.map(normalize)});
    };
    for(const p of meta) {
      if(p.area==="saved") continue;
      add(p.id,p.title,areaNames[p.area],[p.id==="world-editor"?"地图方案库、海拔、花草树石、河床、四季林地、Blender 与 Unity LOD":p.summary]);
      essays[p.id]?.forEach((part,i)=>add(p.id+"-part-"+(i+1),part.title,p.title,part.paragraphs));
    }
    add("family-"+families.indexOf("魔物"),"魔物图鉴","子种族图鉴",["按分布地域、外形和习性查找魔物。"]);
    for(const part of ruleFragments())add(part.id,part.title,pages.get(part.page).title,part.body);
    for(const [i,map] of world.maps.entries()) add(mapIds[i],map.label,"世界地图",[map.title,map.caption,map.alt]);
    const terms = rows => rows.flatMap(item=>[item.title,item.description]);
    add("mana-cycle","魔素的来源","魔素与生态",[world.manaOrigin,...terms(world.manaEcology.slice(0,2))]);
    add("mana-sites","三处来历未明的魔素源","魔素与生态",terms(world.manaSites));
    add("monster-ecology","魔物与命名","魔素与生态",[monsterBoundary,...terms(monsterNotes),roadSafety]);
    add("magic-materials","矿脉与冒险者","魔素与生态",terms(world.manaEcology.slice(2)));
    for (const item of world.currencies) add("currency-types",item.name,"货币与魔导器",[item.role,...item.facts.flat()]);
    add("magic-devices",world.magicDevices.title,"货币与魔导器",[world.magicDevices.description]);
    add("pharmacy-trade","制药与贸易","货币与魔导器",pharmacyTrade);
    add("currency-types","大陆通货","货币与魔导器",[world.coinExchange]);
    for(const area of areas.values())add("region-"+area.id,area.name,"地域志",[area.zone,area.overview,area.route]);
    for(const realm of realms.values()){
      const state=world.realmProfiles[realm.id];
      add("realm-"+realm.id,realm.name,"国家档案",[state.theme,state.overview,state.local,realm.people,...(state.pharmacy||[]).map(p=>p.grade+"档 "+p.items.join(" ")+" "+p.status)]);
    }
    for(const site of sites.values()){
      const n=notes[site.id];
      add("site-"+site.id,site.name,owner(site),[siteKind(site),site.people,site.location,n.function,world.siteProfiles[site.id],n.layout,n.sceneAlt,...landmarkNames(site.id),n.approach,...roadsOf(site.id).map(r=>r.name)]);
    }
    for (const art of landmarks) add("art-"+art.id,art.title,"建筑与地标",[sites.get(art.site).name,art.kind,art.description,art.alt]);
    for (const entry of people.values()) add("species-"+entry.id,entry.name,parents.has(entry.id)?parents.get(entry.id).name+" · 个体档案":"子种族图鉴",
      speciesTerms(entry),entry.aliases);
    return records;
  }

  window.ReferenceBook = {
    world, atlas, rules, sites, realms, areas, people, parents, families, notes, meta, pages, nested,
    landmarks, landmarkNames, areaNames, homeIds, icon, esc, link, action, thumb, scene, speciesImage, siteKind, owner, artCard,
    searchField, matches, normalize, groupBy, resolve, mapIds, routeKinds, render, buildIndex, ruleFragments
  };
})();
