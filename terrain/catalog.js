// 数组下标是方案与分块共用的物种编号。既有编号永久保留，新条目只追加。
(() => {
  "use strict";
  const groups = { flower: "花", grass: "草", tree: "树", stone: "石" };
  // 高度单位为米，表示原型的标称高度。相同编号的实例共享网格与材质。
  const items = [
    ["meadow",    "草丛",    "grass",   .45, "#83ae57", "细叶草坪"],
    ["reed",      "芦苇",    "grass",  1.65, "#b6b874", "浅滩穗草"],
    ["daisy",     "雏菊",    "flower", .38, "#fff7da", "白瓣黄心"],
    ["lavender",  "薰衣草",  "flower", .68, "#a68bd7", "紫色花穗"],
    ["oak",       "橡树",    "tree",   8,   "#70a34d", "落叶阔叶"],
    ["pine",      "松树",    "tree",  10,   "#377361", "常绿针叶"],
    ["fescue",    "蓝羊茅",  "grass",  .34, "#72a8a7", "银蓝细叶"],
    ["pampas",    "蒲苇",    "grass", 1.85, "#e3cb96", "蓬松白穗"],
    ["fern",      "蕨草",    "grass",  .72, "#48895b", "羽状复叶"],
    ["clover",    "三叶草",  "grass",  .18, "#75a356", "贴地圆叶"],
    ["sedge",     "苔草",    "grass",  .52, "#99ae50", "湿地长叶"],
    ["rye",       "野麦草",  "grass",  .96, "#cfb66c", "金色麦穗"],
    ["poppy",     "虞美人",  "flower", .61, "#e36257", "朱红薄瓣"],
    ["sunflower", "向日葵",  "flower",1.52, "#f1b834", "金黄大花"],
    ["bluebell",  "风铃草",  "flower", .49, "#7884dc", "蓝紫吊钟"],
    ["tulip",     "郁金香",  "flower", .44, "#e8899c", "粉色杯状"],
    ["lily",      "百合",    "flower", .83, "#ffe7c0", "浅色星瓣"],
    ["cosmos",    "波斯菊",  "flower", .78, "#df86c1", "玫粉细叶"],
    ["cherry",    "樱树",    "tree",   6,   "#e7a1b2", "春樱落叶"],
    ["maple",     "枫树",    "tree",   8,   "#b57542", "秋红阔叶"],
    ["birch",     "白桦",    "tree",  11,   "#96ba61", "白皮疏冠"],
    ["willow",    "垂柳",    "tree",   7,   "#8bb65d", "滨水垂枝"],
    ["fir",       "冷杉",    "tree",  13,   "#40776e", "常绿塔冠"],
    ["cedar",     "雪松",    "tree",  12,   "#487f69", "常绿层冠"],
    ["ginkgo",    "银杏",    "tree",  10,   "#b5bd50", "金秋扇叶"],
    ["palm",      "椰树",    "tree",   9,   "#739743", "滨海常绿"],
    ["cypress",   "柏树",    "tree",   9,   "#416d4c", "常绿柱冠"],
    ["acacia",    "金合欢",  "tree",   6,   "#929c47", "平展伞冠"],
    ["apple",     "苹果树",  "tree",   4,   "#8baa57", "春花秋果"],
    ["bamboo",    "青竹",    "tree",   7,   "#70a15b", "常绿竹丛"],
    ["granite",   "花岗巨岩","stone", 3.8,  "#999499", "粗晶花岗岩"],
    ["limestone", "石灰岩",  "stone", 1.7,  "#c8c2ab", "灰白层理"],
    ["basalt",    "玄武岩柱","stone", 5.5,  "#555969", "暗色柱状"],
    ["sandstone", "砂岩",    "stone", 2.4,  "#ca9666", "赭红沉积"],
    ["pebble",    "河卵石",  "stone",  .23, "#909b9a", "水磨圆石"],
    ["obsidian",  "黑曜石",  "stone", 1.25, "#433d55", "玻璃光泽"],
    ["slate",     "板岩",    "stone",  .62, "#717e8b", "青灰薄层"],
    ["quartz",    "白水晶",  "stone", 1.85, "#c2dfe4", "半透晶簇"],
    ["mossrock",  "苔岩",    "stone", 1.08, "#828a5a", "覆苔圆岩"],
    ["marble",    "大理石",  "stone", 2.05, "#dfd8cd", "白底纹脉"],
    ["gravel",    "碎石堆",  "stone",  .37, "#a19583", "风化碎砾"],
    ["lava",      "火山岩",  "stone", 2.8,  "#744e42", "暗红多孔"]
  ].map(([key,name,group,height,color,material], id) => Object.freeze({id,key,name,group,height,color,material}));
  globalThis.TerrainCatalog = Object.freeze({ groups: Object.freeze(groups), items: Object.freeze(items) });
})();
