// 依据《晴空纪》1536 × 1024 无字地形图描绘。轮廓、河道和主路均是可重绘的草案。
// 原稿是斜视插画，不能由亮度反推高程。这里用山脊、河谷和海岸的相对位置构造底模。
(() => {
  "use strict";
  const W = 1536, H = 1024;

  // 原图坐标系，原点在西北角。浮岚岛仅给出投影和台面，悬空底部需另建模型。
  const land = [
    [70,244, 127,209, 181,201, 247,161, 308,150, 366,166, 413,170, 439,207, 510,183,
     552,206, 577,201, 566,220, 622,244, 609,259, 654,285, 700,285, 777,262, 754,249,
     778,229, 822,234, 872,204, 910,217, 942,223, 984,204, 1032,218, 1087,237,
     1132,225, 1178,237, 1211,210, 1195,194, 1242,182, 1291,210, 1329,220, 1354,216,
     1381,232, 1423,235, 1437,269, 1404,286, 1383,296, 1346,302, 1351,326, 1288,355,
     1280,373, 1327,390, 1387,394, 1396,417, 1350,431, 1322,433, 1301,451, 1278,456,
     1281,475, 1317,493, 1367,471, 1412,491, 1461,518, 1516,564, 1485,574, 1460,599,
     1404,610, 1373,632, 1329,647, 1331,672, 1297,679, 1282,709, 1230,711, 1186,693,
     1205,684, 1181,665, 1124,668, 1111,650, 1073,648, 1028,654, 975,679, 935,705,
     931,727, 955,747, 1003,760, 1059,797, 1055,812, 1095,842, 1097,872, 1076,887,
     1044,856, 1011,845, 1003,821, 948,806, 908,794, 910,777, 827,751, 843,732, 808,714,
     776,716, 752,734, 692,735, 673,726, 657,748, 557,787, 538,813, 505,806, 462,782,
     385,774, 334,751, 261,751, 225,731, 168,704, 106,692, 98,676, 57,662, 110,631,
     95,612, 50,599, 13,579, 48,545, 72,532, 94,532, 50,511, 97,485, 80,469, 120,447,
     64,435, 107,412, 67,399, 116,370, 39,352, 62,315, 110,295, 145,295, 165,269],
    // 永冻之土、孤帆岛、浮岚岛、恶魔岛、云贝岛、传说之岛
    [428,113, 479,92, 516,62, 559,49, 600,32, 618,46, 659,27, 696,13, 727,33,
     784,27, 834,5, 871,28, 888,15, 913,29, 979,71, 926,89, 895,104, 832,95, 801,108,
     766,118, 731,146, 701,129, 658,110, 608,115, 566,128, 518,120, 483,127],
    [654,253, 683,237, 709,251, 686,257],
    [1379,113, 1401,104, 1414,93, 1424,111, 1442,116, 1407,144],
    [99,855, 144,824, 170,818, 229,848, 243,876, 188,902, 149,898],
    [632,801, 681,772, 715,786, 727,798, 694,815, 648,811],
    [1241,859, 1274,837, 1317,813, 1349,827, 1389,850, 1353,860, 1292,883],
    [1165,198, 1193,176, 1201,198, 1183,203], [537,45, 547,34, 561,46],
    [966,93, 985,59, 1005,70], [1324,162, 1339,152, 1346,162],
    [35,621, 46,606, 61,621], [1160,707, 1175,691, 1187,703],
    [1340,690, 1356,673, 1365,689], [1437,644, 1456,626, 1468,640],
    [339,800, 362,790, 380,805, 355,809], [998,902, 1013,878, 1029,901]
  ];
  const sands = [
    [37,436, 239,460, 368,471, 463,452, 506,474, 552,556, 486,587, 405,679, 535,720,
     433,748, 330,762, 261,754, 103,690, 16,611]
  ];
  const woods = [
    [48,337, 107,215, 290,165, 431,211, 553,193, 585,272, 530,316, 454,364, 369,458,
     202,458, 81,417],
    [403,681, 552,561, 640,584, 735,576, 807,630, 895,623, 757,753, 499,795, 501,713],
    [1078,568, 1206,462, 1299,486, 1234,575, 1375,626, 1291,674, 1158,615]
  ];
  // 山脚覆盖范围和相对隆起，先合并山脊，再按同一组噪声细化山沟。
  // 每项为 [峰顶 X, 峰顶 Y, 东西半径, 南北半径, 起伏米数]。
  const peaks = [
    [512,88,88,50,175], [589,64,94,75,379], [691,51,122,84,478],
    [749,82,76,68,284], [830,38,111,92,460], [900,59,81,79,320],
    [290,192,104,60,175], [395,205,79,71,130], [518,226,106,80,164],
    [571,281,121,92,263], [626,308,88,87,194], [506,375,136,124,760],
    [742,335,107,73,231], [791,277,120,104,348], [811,326,97,70,336],
    [879,249,158,135,851], [914,289,114,113,576], [969,259,94,114,497],
    [1019,244,132,125,763], [1068,280,100,102,327], [1118,265,118,90,251],
    [871,363,75,43,174], [1007,325,88,52,238], [1238,207,78,68,181],
    [1226,309,147,90,177], [1328,292,86,64,97], [999,420,82,51,104],
    [998,469,77,46,138], [774,537,117,50,138], [844,558,96,44,93],
    [917,588,113,56,128], [1203,512,105,65,107], [1324,842,67,42,153],
    [686,791,50,35,83], [684,248,25,17,35]
  ];
  // 苍雪河向南入海、流霞湖出水河道、星落瀑下游。每个三元组末项为试设的水面海拔。
  const streams = [
    [769,308,154, 739,324,111, 705,341,78, 680,352,62, 687,366,55, 672,383,47,
     634,400,40, 654,423,36, 649,436,33, 593,457,28, 577,474,26, 586,486,25,
     558,507,23, 560,517,22, 579,531,21, 625,551,19, 619,562,18, 587,582,17,
     601,594,16, 648,611,15, 643,627,14, 661,636,13, 658,651,12, 703,677,10,
     663,700,6, 681,713,4, 671,725,1, 678,747,0],
    [1058,531,21, 1034,535,21, 1054,550,19, 1033,564,17, 1086,587,14, 1137,622,10,
     1197,623,7, 1194,640,5, 1229,680,1, 1227,718,0],
    [521,284,95, 520,306,78, 487,315,68, 481,331,58, 433,343,53, 370,344,50, 314,351,48]
  ];
  // 映雪湖、流霞湖、翠镜湖、星野大森林湖泊。最后两项是湖面高程和湖心深度。
  const lakes = [
    [792,423,34,13,39,10], [1061,531,30,13,21,8], [611,650,33,13,12,7], [306,351,26,11,48,6]
  ];
  // 参照邦域行旅图上的主路描线，仅用作泥路图层起稿，不改动正式路网。
  const tracks = [
    [339,258, 365,267, 393,259, 430,277, 447,276, 460,301, 434,344, 418,381,
     391,401, 375,442, 352,470, 330,486, 335,502, 309,497, 290,503, 278,510, 268,507, 246,520],
    [418,381, 446,356, 487,340, 542,344, 564,372, 605,382, 653,400, 687,406,
     713,412, 742,422, 760,430, 785,444, 801,440, 820,445, 843,447, 877,439, 924,437,
     945,429, 973,419, 1018,403, 1039,392, 1050,380, 1110,362, 1130,365, 1167,348,
     1190,320, 1238,287, 1248,280, 1279,233],
    [653,400, 675,372, 718,359, 749,340, 766,331, 793,305, 804,311, 818,290],
    [672,512, 699,502, 713,494, 736,495, 755,484, 785,481, 808,471, 825,454, 843,447],
    [924,437, 935,452, 963,471, 980,473, 1000,490, 1017,499]
  ];

  const clamp = n => Math.max(0, Math.min(1, n));
  const mix = (a, b, t) => a + (b-a) * t;
  function smooth(a, b, value) {
    const t = clamp((value-a) / (b-a));
    return t*t * (3 - 2*t);
  }

  function generator(seed) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }
  const random = generator(412);
  const grain = Float32Array.from({length: 256*256}, () => random()*2 - 1);
  function noise(x, y, size) {
    const u = (.8*x + .6*y)/size;
    y = (.8*y - .6*x)/size;
    x = u;
    const col = Math.floor(x), row = Math.floor(y);
    const a = col & 255, b = (col+1) & 255;
    const c = (row & 255) << 8, d = ((row+1) & 255) << 8;
    const t = smooth(0, 1, x-col);
    return mix(mix(grain[c+a], grain[c+b], t), mix(grain[d+a], grain[d+b], t), smooth(0, 1, y-row));
  }

  // 一起圆滑河道位置和水面，不改变源头、河口，也不会在单调下坡的河段产生上坡。
  function roundBends(line) {
    const result = line.slice(0,3);
    for (let i = 0; i < line.length-3; i += 3) {
      for (const t of [.22, .78]) {
        for (let j = i; j < i+3; j++) result.push(mix(line[j],line[j+3],t));
      }
    }
    return result.concat(line.slice(-3));
  }

  // 在每条边的局部包围盒中求最近点。闭合轮廓用扫描线区分内侧（正）和外侧（负）。
  // 河流同时按垂足插值水面。采样数组按南 → 北排列，与原图行号方向相反。
  function trace({nx, nz}, lines, radius, closed = false, levels = null) {
    const dx = W/nx, dy = H/nz;
    const stride = levels ? 3 : 2;
    const distances = new Float32Array((nx+1)*(nz+1)).fill(radius*radius);
    const cuts = closed && Array.from({length: nz+1}, () => []);
    for (const line of lines) {
      for (let j = 0; j < line.length - (closed ? 0 : stride); j += stride) {
        const k = (j+stride) % line.length;
        const x0 = line[j], y0 = line[j+1], x1 = line[k], y1 = line[k+1];
        const ux = x1-x0, uy = y1-y0, length2 = ux*ux + uy*uy;
        if (!length2) continue;
        const left = Math.max(0, Math.ceil((Math.min(x0, x1)-radius)/dx));
        const right = Math.min(nx, Math.floor((Math.max(x0, x1)+radius)/dx));
        const top = Math.max(0, Math.ceil((Math.min(y0, y1)-radius)/dy));
        const bottom = Math.min(nz, Math.floor((Math.max(y0, y1)+radius)/dy));
        for (let row = top; row <= bottom; row++) {
          const y = row*dy - y0;
          if (closed && (y < 0) !== (y < uy)) cuts[row].push(x0 + y*ux/uy);
          let i = (nz-row)*(nx+1) + left;
          for (let col = left; col <= right; col++, i++) {
            const x = col*dx - x0;
            const t = clamp((x*ux + y*uy) / length2);
            const d2 = (x-t*ux)**2 + (y-t*uy)**2;
            if (d2 >= distances[i]) continue;
            distances[i] = d2;
            if (levels) levels[i] = mix(line[j+2], line[k+2], t);
          }
        }
      }
    }
    for (let row = 0; row <= nz; row++) {
      const hits = closed && cuts[row].sort((a,b) => a-b);
      let hit = 0, i = (nz-row)*(nx+1);
      for (let col = 0; col <= nx; col++, i++) {
        while (closed && hits[hit] <= col*dx) hit++;
        distances[i] = Math.sqrt(distances[i]) * (closed && !(hit % 2) ? -1 : 1);
      }
    }
    return distances;
  }

  function relief(x, y, crags) {
    const u = x + 12*noise(x,y,34) + 3*noise(x,y,9);
    const v = y + 10*noise(y,x,28) + 3*noise(y,x,11);
    let height = 0;
    for (const p of peaks) {
      if (Math.abs(u-p[0]) > p[2] || Math.abs(v-p[1]) > p[3]) continue;
      const r = Math.sqrt(((u-p[0])/p[2])**2 + ((v-p[1])/p[3])**2);
      height = Math.max(height, p[4] * Math.max(0, 1-r)**1.35);
    }
    // 火山口内凹，避免赤炉大火山与恶魔岛被塑成两个实心锥。
    const furnace = Math.hypot((u-1365)/147, (v-514)/105);
    const horn = Math.hypot((u-166)/83, (v-850)/57);
    const crater = Math.min(furnace, horn);
    const cone = Math.min(1-crater, .48+crater*3.3);
    const volcano = (furnace < horn ? 670 : 442) * cone;
    return Math.max(height, volcano) * (1.10 - .31*Math.abs(crags) + .10*noise(x,y,12));
  }

  function paint(weights, index, grass, snow, sand, dirt, rock, reef) {
    const sum = grass + snow + sand + dirt + rock + reef;
    let i = index*6;
    weights[i++] = grass/sum;
    weights[i++] = snow/sum;
    weights[i++] = sand/sum;
    weights[i++] = dirt/sum;
    weights[i++] = rock/sum;
    weights[i] = reef/sum;
  }

  // 映雪湖南岸的近景样林。只在创建大陆模板时播种，读取旧方案时不补种。
  const groveCenter = m => ({x:6400*m.width/12288, z:4632*m.height/8192});
  const prototypes = Object.fromEntries(TerrainCatalog.items.map(({key,id}) => [key,id]));
  function grove(model) {
    // 保存在实例里的首对柳樱是取景参照物。复制、导入或等比缩放后依然能找到。
    const i = model.plants.findIndex((p,i,all) => p.species === prototypes.willow && p.scale === 1.04 &&
      all[i+1]?.species === prototypes.cherry && all[i+1].scale === 1.09);
    if (i < 0) return null;
    const a = model.plants[i], b = model.plants[i+1];
    return {x:a.x+(b.x-a.x)*4.3/8.5, z:2*b.z-a.z};
  }

  function plantGrove(model, cx, cz) {
    const draw = generator(2278);
    const add = (type, dx, dz, scale) => {
      const x = cx + dx, z = cz + dz;
      if (x<0 || x>model.width || z<0 || z>model.height || TerrainModel.sample(model, x, z).depth > 0) return;
      model.plants.push({species:prototypes[type], x, z, scale, yaw:draw()*360, phase:draw()*Math.PI*2});
    };
    // 从南往北看，两侧树群之间留出通向湖面的视线。
    for (const row of [
      ["willow",-4.3,1,1.04], ["cherry",4.2,.5,1.09],
      ["birch",-7.2,6.8,.97], ["maple",-11,10,.93], ["pine",-4,12.5,.76],
      ["apple",9.8,4.1,1.2], ["oak",10.2,12.8,1.15], ["ginkgo",5.4,15.4,.97],
      ["bamboo",-8,2.8,.94], ["bamboo",-8.8,2.6,.84], ["bamboo",-6,6.7,1.1],
      ["mossrock",3.2,-1.1,.79], ["granite",-6,3.8,.65], ["limestone",10,5.7,.94],
      ["mossrock",-3.5,-.8,.54], ["pebble",-2.4,-8.3,.84], ["slate",2.5,-7.2,.62]
    ]) add(...row);
    for (let i = 0; i < 32; i++) {
      const side = i%2 ? -1 : 1;
      const x = side * (4 + draw()*26), z = 19 + draw()*28;
      add(["pine","birch","maple","cedar","oak","willow","fir"][i%7], x, z, .72+draw()*.6);
    }
    for (const [type, x, z, count, spread] of [
      ["daisy",-2.15,-8.2,13,1.06], ["lavender",-3.65,-4,16,1.3],
      ["bluebell",2.5,-8.1,12,.96], ["cosmos",3.6,-3.8,15,1.15],
      ["daisy",1,-1.4,8,.72], ["tulip",-4,3.5,11,1.3],
      ["poppy",2.2,5.5,11,1.3], ["sunflower",-7,2.6,8,1.64], ["lily",5,2,9,1.2],
      ["clover",-.9,-10.2,10,.72], ["fescue",2,-7.2,11,1],
      ["fern",3.9,-.7,8,1.55], ["fern",-4.2,-1,6,1.2], ["pampas",-7,6,7,1.6],
      ["pebble",2.6,-7,6,.69], ["gravel",-3.2,-.75,6,.8]
    ]) {
      for (let i = 0; i < count; i++) {
        const angle = i*2.4, d = spread*Math.sqrt(draw());
        add(type, x+Math.cos(angle)*d, z+Math.sin(angle)*d, .66+draw()*.55);
      }
    }
  }

  function plantShallows(model, cx, cz) {
    const draw = generator(4541);
    // 两处水下砾石滩。缩放模板或降低采样精度后，只保留仍在浅水中的落点。
    for (const [offsetX,offsetZ,count] of [[0,0,14],[3,2,8],[1.5,-2.7,9],[-2.6,.4,7],[-4,4.5,5]]) {
      for (let i=0; i<count; i++) {
        const radius = .56*Math.sqrt(i);
        const x = cx+offsetX+radius*Math.cos(i*2.4), z = cz+offsetZ+radius*Math.sin(i*2.4);
        const {depth} = TerrainModel.sample(model, x, z);
        if (depth<.1 || depth>4) continue;
        const name = i===0 ? (count===14 ? "mossrock" : "slate") : draw()<.75 ? "pebble" : "gravel";
        const scale = i===0 ? .75 : .5+draw()*.99;
        model.plants.push({species:prototypes[name], x,z,scale,yaw:draw()*360,phase:draw()*Math.PI*2});
      }
    }
  }

  // 撒布只保存原型和变换。按滨水、林地、山地、沙海和火山带选择不同组合。
  function grow(model, forest) {
    const {nx,nz,heights,water,seaLevel,width,height,weights,plants} = model;
    const draw = generator(752);
    const pick = choices => choices[Math.floor(draw()*choices.length)];
    const density = Math.min(1, Math.sqrt(width*height / (12288*8192)));
    let treeCount = Math.round(1080*density);
    let fieldCount = Math.round(470*density);
    let bankCount = Math.round(85*density);
    let stoneCount = Math.round(260*density);
    const center = groveCenter(model);
    const near = width >= 6144 && height >= 4096 && nx >= 192 && nz >= 128;
    plants.length = 0;
    for (let n = 0; n < 32000 && (treeCount || fieldCount || bankCount || stoneCount); n++) {
      const x = draw(), z = draw();
      const i = Math.floor(x*nx) + Math.floor(z*nz)*(nx+1);
      const j = Math.round(x*nx) + Math.round(z*nz)*(nx+1);
      if ([i,i+1,i+nx+1,i+nx+2].some(k => heights[k] <= seaLevel || heights[k] <= water[k])) continue;
      if (near && Math.abs(x*width-center.x)<34 && Math.abs(z*height-center.z)<50) continue;
      const s = j*6;
      const grass = weights[s] > .45;
      const warm = z < .45;
      let name;
      if (bankCount && Number.isFinite(water[j])) {
        name = pick(["willow","reed","reed","pampas","sedge","pebble","mossrock"]);
        bankCount--;
      } else if (stoneCount && (weights[s+1] > .48 || weights[s+2] > .55 || weights[s+4] > .42)) {
        if (x>.84 && warm || x<.17 && z<.22) name = pick(["basalt","obsidian","lava"]);
        else if (weights[s+1] > .48) name = pick(["marble","quartz","slate"]);
        else if (weights[s+2] > .55) name = pick(["sandstone","gravel","limestone"]);
        else name = pick(["granite","granite","limestone","slate","gravel"]);
        stoneCount--;
      } else if (!grass) continue;
      else if (treeCount && warm && heights[j]-seaLevel < 10 && x>.36) {
        name = "palm";
        treeCount--;
      } else if (forest[j] > 0 && treeCount && noise(x*W, z*H, 29) > -.46) {
        if (z>.68 || heights[j]-seaLevel > 85) name = pick(["pine","fir","cedar","birch","pine"]);
        else if (x>.65) name = pick(["bamboo","bamboo","cherry","ginkgo","maple","cypress"]);
        else if (warm) name = pick(["oak","acacia","maple","apple","oak","cypress"]);
        else name = pick(["pine","birch","oak","oak","ginkgo","maple","cedar"]);
        treeCount--;
      } else if (forest[j] < 0 && fieldCount && noise(x*W, z*H, 53) > -.2) {
        if (warm) name = pick(["rye","meadow","lavender","sunflower","poppy","cosmos","clover"]);
        else name = pick(["meadow","fescue","daisy","bluebell","lily","fern","tulip","clover"]);
        fieldCount--;
      } else continue;
      plants.push({species:prototypes[name], x:x*width, z:z*height, yaw:draw()*360, scale:.72+draw()*.78, phase:draw()*Math.PI*2});
    }
    if (near) {
      plantGrove(model, center.x, center.z);
      plantShallows(model, 9952*width/12288, 2432*height/8192);
      plantShallows(model, 4652*width/12288, 4320*height/8192);
    }
  }

  function populate(model) {
    const {width,height,seaLevel,nx,nz,heights,weights,water,banks} = model;
    const dx = W/nx, dy = H/nz;
    const unit = Math.min(1, width/12288, height/8192);
    const coast = trace(model, land, 102, true);
    const trench = trace(model, [[475,215, 578,194, 626,177, 696,185, 741,190, 807,179,
      861,176, 897,157, 954,163, 1023,141, 1106,125, 1182,128]], 70);
    const desert = trace(model, sands, 29, true);
    const canyon = trace(model, [[132,667, 220,626, 311,605, 398,552, 460,512, 468,494]], 68);
    const forest = trace(model, woods, 25, true);
    const roads = trace(model, tracks, 9);
    const levels = new Float32Array(heights.length);
    const rivers = trace(model, streams.map(roundBends).map(roundBends), 40, false, levels);
    const minRiver = Math.min(9, Math.max(dx, dy)*.78);
    const rim = Math.max(6, Math.min(12, Math.hypot(dx,dy)));
    water.fill(NaN);
    banks?.fill(NaN);
    for (let row = 0; row <= nz; row++) {
      const y = row*dy;
      let i = (nz-row)*(nx+1);
      for (let col = 0; col <= nx; col++, i++) {
        const x = col*dx;
        const rough = noise(x,y,18);
        const fine = noise(x,y,6);
        const broad = noise(x,y,65);
        const shore = coast[i] + 3.1*rough + 1.7*fine;
        if (shore <= 0) {
          // 岸边有独立的浅礁带和出水前的沙床；远洋向北部海渊进一步下沉。
          const d = -shore;
          const reef = smooth(2,8,d) * smooth(39,17,d) * smooth(-.31,.53,rough+.36*fine+.42*broad);
          const abyss = smooth(54,0,trench[i]+10*rough+5*fine) * smooth(8,40,d)
            * smooth(481,663,x) * smooth(1185,974,x) * (382+65*rough);
          const depth = (.32*d + smooth(16,93,d)*(74+34*broad+7*rough))*(1-.57*reef);
          heights[i] = seaLevel - unit*(depth+abyss);
          const rock = smooth(18,57,d) * (1-reef);
          paint(weights, i, 0, 0, 1-reef-rock, 0, rock, reef);
          continue;
        }
        const ice = y < 150 && x < 1100;
        const shelf = y < 156 && x > 1350;
        // 曜烬沙海的三个聚落在泉井旁，绿洲的精确边缘仍待标定。
        const springs = desert[i] < 0 ? 0 : smooth(1.1,.4, .18*rough + Math.min(
          Math.hypot((x-290)/30,(y-503)/16), Math.hypot((x-246)/17,(y-520)/10),
          Math.hypot((x-335)/16,(y-502)/10)
        ));
        const dunes = smooth(-12,12,desert[i] + 8*rough) * (1-springs);
        const canopy = smooth(-12,12,forest[i] + 8*rough);
        const ridge = relief(x,y,rough);
        const mesa = canyon[i] + 6*rough + 1.5*fine + 5*broad;
        const cliff = dunes * smooth(12,21,mesa) * smooth(64,33,mesa);
        const plains = 30 + 13*broad + 6*rough + 1.7*fine + 27*canopy;
        const sand = 29 + 10*broad + 8*Math.sin(.22*y + x*.095 + 2*rough);
        let h = mix(plains, sand, dunes) + cliff*(115+33*broad+12*fine);
        h = h*smooth(0,59,shore) + (ridge+(ice ? 94 : 0))*smooth(0,22,shore);
        h += 7*smooth(0,18,shore);
        if (shelf) h += 211*smooth(0,11,shore);

        // 河床与水面分开。两岸保留一圈干燥的水位采样，三角形在岸线内插到零水深。
        let stage = levels[i];
        const halfRiver = Math.max(minRiver, 3.3 + .57*rough + .49*broad + .9*smooth(50,5,stage));
        let edge = rivers[i] - halfRiver;
        let depth = 3.7 * smooth(0,halfRiver,-edge);
        for (const lake of lakes) {
          if (Math.abs(x-lake[0]) > lake[2]+52 || Math.abs(y-lake[1]) > lake[3]+26) continue;
          const u = (x-lake[0])/lake[2], v = (y-lake[1])/lake[3];
          const r = Math.hypot(u + .08*Math.sin(5*v+lake[1]), v + .18*Math.sin(4*u+lake[0]));
          const bank = (r-1)*lake[3] + 1.2*rough + .67*fine;
          if (bank >= edge) continue;
          edge = bank;
          stage = lake[4];
          depth = lake[5] * smooth(0,lake[3],-edge);
        }
        const ground = h;
        if (edge < 24) {
          const bed = stage - depth + Math.max(0,edge)*.72;
          h = mix(bed, h, smooth(rim,24,edge));
          if (edge < rim && stage > 0) water[i] = seaLevel + stage*unit;
        }
        heights[i] = seaLevel + h*unit;
        if (banks && water[i] > heights[i]) banks[i] = seaLevel + ground*unit;

        const snow = ice ? .85 + .10*rough : x > 681 && x < 1160 && y < 386
          ? smooth(151,321,h + rough*46 + 17*fine) : 0;
        const beach = ice ? 0 : smooth(14,0,shore + rough*5);
        const stone = Math.max(smooth(45,159,ridge), cliff*.76, shelf ? .43 : 0);
        const road = smooth(4.6,.3,roads[i]) * .89;
        const bank = smooth(4,-.5,edge);
        const base = (1-bank) * (1-road);
        const lawn = (1-snow) * (1-stone) * (1-Math.max(beach,dunes));
        const soil = .05 + .27*canopy + .04*rough;
        paint(weights, i, base*lawn*(1-soil), base*snow,
          bank*.32 + base*(1-snow)*(1-stone)*Math.max(beach,dunes),
          bank*.14 + (1-bank)*road + base*lawn*soil,
          bank*.54 + base*(1-snow)*stone, 0);
      }
    }
    grow(model, forest);
    return model;
  }

  globalThis.TerrainAtlas = {populate,grove,plantGrove};
})();

