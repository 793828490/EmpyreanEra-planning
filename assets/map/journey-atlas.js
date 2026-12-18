// 由 scripts/render-atlas.py 生成。记录邦域行旅图的国家、据点、路口与陆路。
window.JOURNEY_ATLAS = {
  "realms": [
    {
      "id": 1,
      "name": "艾尔菲亚王朝",
      "people": "精灵",
      "capitalTitle": "王都",
      "color": "#72d29b",
      "description": "精灵敬畏自然，在初冠古树下设王庭。各支依季节巡护，常住聚落集中在古树和东林台地。"
    },
    {
      "id": 2,
      "name": "苍冕王国",
      "people": "矮人",
      "capitalTitle": "王都",
      "color": "#9ebcfe",
      "description": "矮人凿山筑城，王堡守住矿谷，矿工在雪垭换驮。地底矿脉魔素浓郁，地表常住城镇仅有两处。"
    },
    {
      "id": 3,
      "name": "曜庭帝国",
      "people": "人类",
      "capitalTitle": "首都",
      "color": "#f6c56c",
      "description": "疆域最广的人类国家，天晷城以斗兽场闻名。湖埠与谷仓供养了全陆最多的城镇，桥镇征收渡税，护粮队仅巡行境内。"
    },
    {
      "id": 4,
      "name": "晨隘公国",
      "people": "人类",
      "color": "#ddaaea",
      "description": "苍雪河畔盛产粮食、水果与美酒。两座隘城据守浅渡和山口，靠渡资、谷物和换驮集市维持驻军，南面时有晴空森林的魔物滋扰。"
    },
    {
      "id": 5,
      "name": "神圣教廷",
      "people": "人类",
      "capitalTitle": "圣都",
      "color": "#ff9675",
      "description": "信奉天使的国度，黎明的第一声悬钟召集信徒晨祷。守灯教士主持城务，在东面的灯誓镇轮值施粮，商旅也能入院借宿。"
    },
    {
      "id": 6,
      "name": "青陇侯国",
      "people": "人类",
      "color": "#7dd2de",
      "description": "以大陆最大的图书馆和魔导学院闻名。流霞湖西北岸的稻田与堤渠环绕侯府，居民以谷物和芦编交换山货，湖外林坡少有人开垦。"
    },
    {
      "id": 7,
      "name": "风冕伯国",
      "people": "人类",
      "color": "#d19af3",
      "description": "重商的伯国，丘南两镇守山口和海岬灯塔，为行商提供驮马和风信。巡防在山脚即止。岬灯镇西北的巨坑约占国土四分之一。"
    },
    {
      "id": 8,
      "name": "银帆联邦",
      "people": "人类",
      "capitalTitle": "议都",
      "color": "#e8e1a2",
      "description": "由众多小国联合而成，渔业、贸易和航海兴盛。北岬渔户与泊位行栈在艾维斯城合议。海岬上只有这一座常设港城，周边滩头随渔季使用。"
    },
    {
      "id": 9,
      "name": "日珀王国",
      "people": "人类",
      "capitalTitle": "王都",
      "color": "#efa39b",
      "description": "沿三处泉井建国，日常巡护止于绿洲边缘，另派少数护卫看守沙漠中的巨塔遗迹。驼队赶在旱季封井前运盐，谷地以南要另雇向导。"
    }
  ],
  "sites": [
    {
      "id": "crown",
      "name": "洛瑟兰城",
      "kind": "capital",
      "realm": 1,
      "people": "精灵",
      "location": "星野大森林，初冠古树东南根台",
      "x": 22.0952,
      "y": 25.202
    },
    {
      "id": "perch",
      "name": "希露卡镇",
      "kind": "town",
      "realm": 1,
      "people": "精灵",
      "location": "古树以东，通向星落瀑的林间高台",
      "x": 29.0759,
      "y": 26.9129
    },
    {
      "id": "anvil",
      "name": "天砧堡",
      "kind": "capital",
      "realm": 2,
      "people": "矮人",
      "location": "苍冕主脊南侧的背风矿谷",
      "x": 53.2232,
      "y": 28.303
    },
    {
      "id": "iron",
      "name": "鸣铁镇",
      "kind": "town",
      "realm": 2,
      "people": "矮人",
      "location": "王堡西南、出山雪垭下方",
      "x": 49.8753,
      "y": 32.3663
    },
    {
      "id": "dial",
      "name": "天晷城",
      "kind": "capital",
      "realm": 3,
      "people": "人类",
      "location": "晴空平原中央，映雪湖东南的缓岗",
      "x": 54.8615,
      "y": 43.701
    },
    {
      "id": "bridge",
      "name": "曦桥镇",
      "kind": "town",
      "realm": 3,
      "people": "人类",
      "location": "平原东缘，通往曙辉原野的桥头",
      "x": 60.1326,
      "y": 42.6317
    },
    {
      "id": "snowdock",
      "name": "映雪埠",
      "kind": "town",
      "realm": 3,
      "people": "人类",
      "location": "映雪湖西南岸的谷物卸货埠",
      "x": 49.448,
      "y": 41.9901
    },
    {
      "id": "ear",
      "name": "金穗镇",
      "kind": "town",
      "realm": 3,
      "people": "人类",
      "location": "平原西南麦地与公国来路交汇处",
      "x": 51.0863,
      "y": 47.0158
    },
    {
      "id": "pass",
      "name": "晨关城",
      "kind": "capital",
      "realm": 4,
      "people": "人类",
      "location": "苍雪河东岸，浅渡以东的关丘",
      "x": 43.7495,
      "y": 50.0099
    },
    {
      "id": "beacon",
      "name": "谷烽镇",
      "kind": "town",
      "realm": 4,
      "people": "人类",
      "location": "晨关东南，南麓烽台下的谷口",
      "x": 46.7412,
      "y": 52.4693
    },
    {
      "id": "bell",
      "name": "悬钟城",
      "kind": "capital",
      "realm": 5,
      "people": "人类",
      "location": "曙辉原野西缘的钟岩台地",
      "x": 66.2585,
      "y": 39.3168
    },
    {
      "id": "lamp",
      "name": "灯誓镇",
      "kind": "town",
      "realm": 5,
      "people": "人类",
      "location": "钟岩以东，朝圣者入境借宿的灯院",
      "x": 70.0338,
      "y": 39.103
    },
    {
      "id": "grain",
      "name": "苍穗城",
      "kind": "capital",
      "realm": 6,
      "people": "人类",
      "location": "流霞湖西北的高田",
      "x": 66.1873,
      "y": 48.7267
    },
    {
      "id": "reed",
      "name": "芦堤镇",
      "kind": "town",
      "realm": 6,
      "people": "人类",
      "location": "流霞湖东北角的堤岸",
      "x": 70.8885,
      "y": 50.7584
    },
    {
      "id": "wind",
      "name": "听风城",
      "kind": "capital",
      "realm": 7,
      "people": "人类",
      "location": "晨风丘陵南段，西向山口的风台",
      "x": 80.576,
      "y": 27.9822
    },
    {
      "id": "cape",
      "name": "岬灯镇",
      "kind": "town",
      "realm": 7,
      "people": "人类",
      "location": "听风城东面的临海岬坡",
      "x": 83.7101,
      "y": 28.303
    },
    {
      "id": "sail",
      "name": "艾维斯城",
      "kind": "capital",
      "realm": 8,
      "people": "人类",
      "location": "晨风丘陵北段，北岸内港的议事集市",
      "x": 83.2827,
      "y": 22.7426
    },
    {
      "id": "amber",
      "name": "日珀城",
      "kind": "capital",
      "realm": 9,
      "people": "人类",
      "location": "曜烬沙海中央的常水绿洲",
      "x": 18.8898,
      "y": 49.1544
    },
    {
      "id": "towers",
      "name": "双塔埠",
      "kind": "town",
      "realm": 9,
      "people": "人类",
      "location": "绿洲西南盐井，双塔标识的换驮埠",
      "x": 16.0406,
      "y": 50.7584
    },
    {
      "id": "sandfort",
      "name": "沙弦堡",
      "kind": "town",
      "realm": 9,
      "people": "人类",
      "location": "绿洲东口，沙梁背风处",
      "x": 21.8103,
      "y": 49.0475
    },
    {
      "id": "grove",
      "name": "鹿涧村",
      "kind": "village",
      "realm": 0,
      "people": "鹿人",
      "location": "星野大森林南部、林镜外林溪谷",
      "x": 21.4541,
      "y": 36.9644
    },
    {
      "id": "relay",
      "name": "飞栈驿",
      "kind": "camp",
      "realm": 0,
      "people": "人类驿户",
      "location": "暴风山东北，苍冕雪垭下山的换驮处",
      "x": 42.5385,
      "y": 39.103
    },
    {
      "id": "duskbell",
      "name": "暮钟堡",
      "kind": "fort",
      "realm": 0,
      "people": "吸血鬼",
      "location": "苍冕山脉东麓的永暮尖崖，唤风古道从崖东绕过",
      "x": 70.5324,
      "y": 28.6238
    },
    {
      "id": "sunwatch",
      "name": "巡日台",
      "kind": "watchtower",
      "realm": 0,
      "people": "妖羽族",
      "location": "苍冕山脉东段的雪峰之巅，可从暮钟堡沿隐秘荒路登顶",
      "x": 66.401,
      "y": 22.5287
    },
    {
      "id": "ember",
      "name": "赤炉镇",
      "kind": "town",
      "realm": 0,
      "people": "蜥蜴人",
      "location": "赤炉大火山西南的温热岩坡",
      "x": 85.7046,
      "y": 57.8158
    },
    {
      "id": "forge",
      "name": "赤钻工坊",
      "kind": "workshop",
      "realm": 0,
      "people": "侏儒",
      "location": "赤炉温坡的岩洞，沿小路向西可到赤炉镇",
      "x": 90.762,
      "y": 57.3881
    },
    {
      "id": "fishing",
      "name": "风冕岬渔村",
      "kind": "village",
      "realm": null,
      "people": "人类渔户",
      "location": "晨风丘陵东南岸的风冕岬一带，标示渔村分布，具体村名和归属待定",
      "x": 86.2745,
      "y": 32.6871
    },
    {
      "id": "bay",
      "name": "银螺村",
      "kind": "village",
      "realm": 0,
      "people": "人类",
      "location": "银弧湾西北岸，林货换盐的独立村落",
      "x": 62.0559,
      "y": 64.4455
    },
    {
      "id": "scale",
      "name": "砂鳞营",
      "kind": "camp",
      "realm": 0,
      "people": "蛇人",
      "location": "断日大峡谷南缘的落光沙岸盐滩",
      "x": 21.1692,
      "y": 70.2198
    },
    {
      "id": "harbor",
      "name": "贝尔纳港",
      "kind": "port",
      "realm": 0,
      "people": "人类",
      "location": "银弧湾南侧，听潮岬避风泊地与卸货栈桥",
      "x": 69.8913,
      "y": 82.5168
    },
    {
      "id": "sentry",
      "name": "奥尔涅",
      "kind": "village",
      "realm": 0,
      "people": "人类渔户",
      "location": "沉星海渊南缘，孤帆岛南岸浅滩",
      "x": 44.6755,
      "y": 24.1327
    },
    {
      "id": "shell",
      "name": "云贝港",
      "kind": "port",
      "realm": 0,
      "people": "人类",
      "location": "云贝岛北向水湾内的独立港镇",
      "x": 44.2481,
      "y": 77.0633
    },
    {
      "id": "nest",
      "name": "织风巢",
      "kind": "tribe",
      "realm": 0,
      "people": "妖羽族",
      "location": "浮岚岛上层背风石台",
      "x": 91.9729,
      "y": 10.8733
    },
    {
      "id": "horn",
      "name": "烬角窟",
      "kind": "tribe",
      "realm": 0,
      "people": "恶魔",
      "location": "恶魔岛火口旁的黑岩洞群，散居各窟的恶魔在此议事",
      "x": 10.7695,
      "y": 82.8376
    },
    {
      "id": "tide",
      "name": "亚特兰蒂斯",
      "kind": "tribe",
      "realm": 0,
      "people": "鲛人与人鱼",
      "location": "传说之岛上的海族据点，鲛人与人鱼共治",
      "x": 85.7046,
      "y": 82.196
    },
    {
      "id": "moss",
      "name": "苔冠寨",
      "kind": "tribe",
      "realm": 0,
      "people": "哥布林",
      "location": "晴空森林深处，翠镜湖（又称暮翠湖）东南岸背水林坡，以树脂向湖栖族换鱼",
      "x": 41.5413,
      "y": 65.6218
    },
    {
      "id": "egret",
      "name": "伊洛汀村",
      "kind": "village",
      "realm": 0,
      "people": "湖栖族",
      "location": "翠镜湖东面的河弯，村民为林缘行人摆渡",
      "x": 43.8919,
      "y": 62.4138
    }
  ],
  "junctions": [
    {
      "id": "forest-fork",
      "name": "北麓林口",
      "x": 27.2239,
      "y": 37.1782
    }
  ],
  "routes": [
    {
      "name": "万叶林径",
      "kind": "main",
      "from": "crown",
      "to": "perch"
    },
    {
      "name": "万叶林径",
      "kind": "main",
      "from": "perch",
      "to": "forest-fork",
      "travel": "自希露卡镇南下至北麓林口，在此与从绿洲东口来的驮队会合。"
    },
    {
      "name": "万叶林径",
      "kind": "main",
      "from": "forest-fork",
      "to": "relay",
      "travel": "沿暴风山北面的林带绕过主峰，从东北坡下至飞栈驿，接天砧山道。"
    },
    {
      "name": "天砧山道",
      "kind": "main",
      "from": "anvil",
      "to": "iron"
    },
    {
      "name": "天砧山道",
      "kind": "main",
      "from": "iron",
      "to": "relay",
      "travel": "雪垭常有落石，也有魔物出没。驿户在飞栈驿集中驮队。"
    },
    {
      "name": "天砧山道",
      "kind": "main",
      "from": "relay",
      "to": "snowdock"
    },
    {
      "name": "湖仓道",
      "kind": "main",
      "from": "snowdock",
      "to": "dial"
    },
    {
      "name": "麦仓驿道",
      "kind": "main",
      "from": "pass",
      "to": "ear"
    },
    {
      "name": "麦仓驿道",
      "kind": "main",
      "from": "ear",
      "to": "dial"
    },
    {
      "name": "曙辉御道",
      "kind": "main",
      "from": "dial",
      "to": "bridge"
    },
    {
      "name": "曙辉御道",
      "kind": "main",
      "from": "bridge",
      "to": "bell",
      "travel": "曦桥镇以东有一段无人巡守的草甸，黄昏时常有魔物尾随驮队。"
    },
    {
      "name": "青陇粮道",
      "kind": "main",
      "from": "bridge",
      "to": "grain"
    },
    {
      "name": "唤风古道",
      "kind": "main",
      "from": "bell",
      "to": "wind",
      "travel": "从永暮尖崖东侧进丘谷。离开原野钟楼的视野后，商队常合雇一队冒险者。"
    },
    {
      "name": "北岬驮道",
      "kind": "main",
      "from": "wind",
      "to": "sail"
    },
    {
      "name": "断日驼道",
      "kind": "main",
      "from": "towers",
      "to": "amber"
    },
    {
      "name": "断日驼道",
      "kind": "main",
      "from": "amber",
      "to": "sandfort"
    },
    {
      "name": "断日驼道",
      "kind": "main",
      "from": "sandfort",
      "to": "forest-fork",
      "travel": "出沙弦堡沿沙林交界北行，至北麓林口汇入万叶林径，再随商队绕山到飞栈驿。"
    },
    {
      "name": "盐滩小路",
      "kind": "minor",
      "from": "scale",
      "to": "pass",
      "travel": "营地的运盐队沿沙林交界东北行，经河边浅渡至晨关城。汛期要等水退。"
    },
    {
      "name": "断日谷底径",
      "kind": "hidden",
      "from": "sandfort",
      "to": "scale",
      "travel": "自沙弦堡向东寻到北口，折入断日大峡谷中央的干沟，循谷底南行到砂鳞营。碎石遮住径口，行人要由熟路的向导带领。"
    },
    {
      "name": "烽台路",
      "kind": "minor",
      "from": "pass",
      "to": "beacon"
    },
    {
      "name": "灯院路",
      "kind": "minor",
      "from": "bell",
      "to": "lamp"
    },
    {
      "name": "芦堤路",
      "kind": "minor",
      "from": "grain",
      "to": "reed"
    },
    {
      "name": "岬灯坡道",
      "kind": "minor",
      "from": "wind",
      "to": "cape"
    },
    {
      "name": "岬灯镇至风冕岬渔村",
      "kind": "minor",
      "from": "cape",
      "to": "fishing",
      "travel": "从岬灯镇向东南沿小路下到海岸，便是风冕岬渔村。"
    },
    {
      "name": "赤炉镇至赤钻工坊",
      "kind": "minor",
      "from": "ember",
      "to": "forge",
      "travel": "出赤炉镇沿温坡上的小路东行，可到赤钻工坊所在的岩洞。"
    },
    {
      "name": "鹿影山路",
      "kind": "minor",
      "from": "beacon",
      "to": "egret",
      "travel": "沿林缘旧径下到伊洛汀村，涨水后由渡户摆渡。"
    },
    {
      "name": "鹿影山路",
      "kind": "minor",
      "from": "egret",
      "to": "bay"
    },
    {
      "name": "南湾港道",
      "kind": "minor",
      "from": "bay",
      "to": "harbor",
      "travel": "绕银弧湾西岸再沿听潮岬陆脊南下，退潮时才能在栈桥外卸下重货。"
    },
    {
      "name": "鹿涧兽径",
      "kind": "hidden",
      "from": "grove",
      "to": "perch"
    },
    {
      "name": "碎石猎径",
      "kind": "hidden",
      "from": "duskbell",
      "to": "lamp"
    },
    {
      "name": "暮钟堡至巡日台",
      "kind": "hidden",
      "from": "duskbell",
      "to": "sunwatch",
      "travel": "从暮钟堡循隐秘荒路向西北攀上山脊，沿雪坡登顶可达巡日台。"
    },
    {
      "name": "赤坡采药径",
      "kind": "hidden",
      "from": "reed",
      "to": "ember"
    },
    {
      "name": "树脂小径",
      "kind": "hidden",
      "from": "egret",
      "to": "moss",
      "travel": "哥布林在树根内侧刻下路标，循小径去伊洛汀村用树脂换鱼。雨季蕨丛常会遮住路标。"
    }
  ],
  "roads": {
    "main": {
      "color": "#ffcb69"
    },
    "minor": {
      "color": "#fff1c6"
    },
    "hidden": {
      "color": "#94ece1"
    }
  }
};
