// 湖畔城镇试排。沿街房屋各有独立台基，坡地和路面共享标高函数。
// 站在桥头面朝 -Z，风车在左。主楼以 x = 7 为轴，错开城门以留出转弯空间。
(window.empyreanStudies ??= {}).lakeside = function buildLakeside(m) {
  const { group, box, beam, frustum, slab, arch, prism } = m;
  const { PI, cos, sin, tan } = Math;
  const sides = [-1, 1];
  const pairs = (points, join) => points.slice(1).forEach((p, i) => join(points[i], p));
  const bank = z => .37 + (14 - z) * .65 / 6.55;
  const meadow = z => .37 - (z - 28) * .24 / 14;
  const hill = z => 1.02 + (-11 - z) * 2.5 / 17;
  const deck = z => 1.12 - .75 * ((z - 21) / 7) ** 2;

  function land(plan, level) {
    const top = plan.map(([x, z]) => [x, level(z) - .08, z]);
    prism("grass", top, [0, -.26, 0]);
    prism("earth", top.map(([x, y, z]) => [x, y - .26, z]), [0, -3.6, 0]);
  }
  function road(points, width, edging=false) {
    pairs(points, ([x, y, z], [a, b, c]) => {
      const r = width / 2;
      prism("path", [[x-r,y,z], [x+r,y,z], [a+r,b,c], [a-r,b,c]], [0,-.13,0]);
      if (edging) for (const s of sides) {
        const inner=s*r, outer=s*(r+.18);
        prism("stone", [[x+inner,y+.035,z], [x+outer,y+.035,z],
          [a+outer,b+.035,c], [a+inner,b+.035,c]], [0,-.18,0]);
      }
    });
  }
  group("湖汊与岸坡");
  box("water", -1, -2.06, 21, 88, 1.24, 40);
  land([[-23,28],[13,28],[19,32],[24,42],[-24,42],[-28,34]], meadow);
  land([[-39,7.45],[39,7.45],[33,11.8],[20,14],[-23,14],[-36,10.4]], bank);
  land([[-39,7.45],[39,7.45],[39,-11],[-39,-11]], () => 1.02);
  land([[-39,-11],[39,-11],[37,-28],[-35,-28]], hill);
  land([[-35,-28],[37,-28],[34,-41],[29,-45],[-24,-45],[-31,-39]], () => 3.52);

  group("草坡道与木栏");
  const approach = [[-13,42],[-8,37],[-6.6,33],[-5,30],[-5,28]].map(([x,z]) => [x,meadow(z),z]);
  road(approach, 4.7);
  const fence = [[-16,41],[-13.5,38.6],[-11.3,36.5],[-10.6,34.6],[-10,32.6],[-9.2,30.7]];
  for (const [x,z] of fence) box("timber", x, meadow(z)+.38, z, .19, 1.03, .19);
  pairs(fence, ([x,z],[a,c]) => beam("oak", [x,meadow(z)+.59,z], [a,meadow(c)+.59,c], .14, .22));

  // 桥轴沿 Z。桥台之间的实腹侧墙、拱券、栏板与面层共用同一组分段点。
  group("石桥与桥台");
  const stations = [28,27, ...Array.from({length:13}, (_,i) => 21+5*cos(i*PI/12)),15,14];
  const intrados = z => -1.7 + 2.24 * Math.sqrt(Math.max(0, 1 - ((z - 21) / 5) ** 2));
  pairs(stations, (a,b) => {
    const topA = deck(a), topB = deck(b), pier = a > 26 || b < 16;
    const lowA = pier ? -2.95 : intrados(a), lowB = pier ? -2.95 : intrados(b);
    prism("stone", [[-7.67,topA-.16,a],[-7.67,topB-.16,b],[-7.67,lowB,b],[-7.67,lowA,a]], [5.34,0,0]);
    slab("path", -5, a, b, 5.38, topA, topB, .16);
    for (const side of sides) {
      const edge = -5 + side * 2.67;
      if (!pier) prism("chalk", [[edge,lowA,a],[edge,lowB,b],[edge,lowB+.29,b],[edge,lowA+.29,a]], [side*.12,0,0]);
      const x = -5 + side * 2.44;
      slab("chalk", x, a, b, .44, topA+.72, topB+.72, .72);
      slab("stone", x, a, b, .52, topA+.84, topB+.84, .12);
    }
  });
  for (const z of [14,28]) for (const x of [-7.44,-2.56]) {
    box("stone", x, -.73, z, .81, 4.54, .81);
    box("chalk", x, 1.63, z, .93, .18, .93);
  }
  const bridge = stations.map(z => [-5,deck(z),z]);

  group("门前缓坡与长街");
  const entry = [[-5,14],[-4.2,11.8],[-1.5,9.15],[0,7.45]].map(([x,z]) => [x,bank(z),z]);
  road(entry, 4.7);
  slab("path", 0, 7.45, 2.25, 4.7, 1.02, 1.02, .13);
  box("path", -1, .955, .525, 60, .13, 3.45);
  const street = [[0,1.02,-1.2],[0,1.02,-5.5],[1.35,1.02,-9],[2.7,1.02,-11],
    ...[[4.8,-14.6],[7.6,-18.5],[8.7,-22],[8.1,-25],[7,-28]].map(([x,z]) => [x,hill(z),z])];
  road(street, 4.7, true);

  function banner(x, y, z) {
    prism("blue", [[x-.67,y,z],[x+.67,y,z],[x+.67,y-2.57,z],[x,y-3.26,z],[x-.67,y-2.57,z]], [0,0,.09]);
    box("oak", x,y+.04,z+.05,1.67,.14,.17);
    prism("chalk", [[x,y-.6,z+.09],[x+.31,y-1.42,z+.09],[x,y-2.24,z+.09],[x-.31,y-1.42,z+.09]], [0,0,.04]);
  }
  // 八边形底层。省去一面，保留可进入的门洞。角度 0 为南，向东递增。
  function octagon(x, y, z, radius, door) {
    frustum("stone", x,y-.32,z, radius+.22,radius+.12,.32,8,PI/8);
    for (let i=0; i<8; i++) {
      if (i === door) continue;
      const a = i*PI/4, r = radius*cos(PI/8);
      const corner = (d,s) => [x+d*(sin(a)+s*tan(PI/8)*cos(a)), y, z+d*(cos(a)-s*tan(PI/8)*sin(a))];
      prism("chalk", [corner(r,-1),corner(r,1),corner(r-.35,1),corner(r-.35,-1)], [0,3.35,0]);
      prism("stone", [corner(r+.15,-1),corner(r+.15,1),corner(r-.03,1),corner(r-.03,-1)], [0,.43,0]);
    }
  }
  function tower(x, y, z, r, h, spire, door, flag) {
    octagon(x,y,z,r,door);
    const tier = (mat,base,a,b,rise) => frustum(mat,x,y+base,z,a,b,rise,8,PI/8);
    tier("chalk",3.35,r,r,h-5.62);
    tier("stone",h-2.27,r,r+.26,.38);
    tier("chalk",h-1.89,r+.26,r+.26,1.89);
    tier("ash",h,r+.46,r+.46,.16);
    tier("blue",h+.16,r+.68,r*.61,spire*.37);
    tier("blue",h+.16+spire*.37,r*.61,.095,spire*.63);
    tier("copper",h+.16+spire,.12,0,.62);
    for (let i=0; i<8; i++) {
      const a = i*PI/4, d=(r+.26)*cos(PI/8);
      box("glass", x+d*sin(a), y+h-.95, z+d*cos(a), .43, 1.05, .09, a);
      if (i%2 && h>8) {
        const axis=r*cos(PI/8);
        box("glass",x+axis*sin(a),y+4.58,z+axis*cos(a),.36,1.26,.10,a);
      }
    }
    if (flag) banner(x,y+h-2.72,z+r*cos(PI/8)+.03);
  }

  group("双塔城门");
  for (const s of sides) {
    tower(s*5.3,1.05,5,2.72,9.7,3.6,4,true);
    box("chalk", s*2.91,4.08,5,.92,6.16,3.24);
    box("stone", s*2.77,4.38,5,.78,.27,3.55);
  }
  arch("chalk",0,4.5,5,4.9,2.05,7.16,3.18,14);
  for (const z of [3.33,6.67]) arch("stone",0,4.5,z,4.9,2.05,6.91,.19,14);
  box("stone",0,7.27,5,6.85,.22,3.52);
  for (const z of [3.56,6.44]) for (let i=-2;i<=2;i++) box("chalk",i*1.27,7.76,z,.82,.76,.58);

  group("岸墙与角楼");
  for (const s of sides) {
    const end = s*35.4;
    tower(end,1.03,5,2.42,6.6,2.75,4,false);
    box("chalk",s*20.54,3.01,5,25.76,4.18,1.18);
    box("stone",s*20.54,1.25,5,25.86,.69,1.42);
    box("stone",s*20.54,5.2,5,25.86,.2,1.35);
    for (let k=0;k<14;k++) if (k%5!==3) box("chalk",s*(8.8+1.8*k),5.64,5,1.02,.68,1.02);
    for (const x of [14,23,32]) {
      box("chalk",s*x,3.37,5.10,1.3,4.9,1.65);
      box("stone",s*x,5.9,5.10,1.52,.16,1.87);
    }
    const flank = s*37.18;
    box("chalk",flank,2.96,-4.14,1.14,4.06,15.2);
    box("stone",flank,5.08,-4.14,1.31,.18,15.2);
    for (let i=0;i<8;i++) box("chalk",flank,5.48,1.63-i*1.78,.96,.62,1.03);
  }

  // 双坡顶由局部山墙截面放样，横放时屋脊沿 X，纵放时屋脊沿 Z。
  function gable(x, y, z, width, depth, rise, front = false) {
    const half = (front ? width : depth)/2, run = (front ? depth : width)/2;
    const point = (u,v,h) => front ? [x+u,y+h,z+v] : [x+v,y+h,z+u];
    const ridge = rise-.24, eave = -.46*rise/half;
    for (const s of sides) {
      const edge=s*(half+.46), stop=s*(run-.02);
      prism("blue", [point(edge,-run-.41,eave),point(0,-run-.41,rise),
        point(0,run+.41,rise),point(edge,run+.41,eave)], [0,-.24,0]);
      prism("chalk",[point(-half,stop,-.22),point(half,stop,-.22),point(0,stop,ridge)],
        front ? [0,0,-s*.25] : [-s*.25,0,0]);
      for (const end of [-run-.26,run+.26]) {
        beam("timber",point(edge,end,eave-.28),point(0,end,ridge-.04),.18,.21);
      }
    }
    beam("ash",point(0,-run-.48,rise),point(0,run+.48,rise),.22,.17);
  }
  function windowBay(x,y,z,w=1,h=1.43,wall=0) {
    box("glass",x,y,z-wall/2,w,h,wall+.092);
    box("stone",x,y-h/2,z+.01,w+.24,.14,.24);
  }
  function chimney(x,y,z) {
    box("chalk",x,y,z,.75,2.64,.75);
    box("stone",x,y+1.34,z,.92,.22,.92);
  }
  function house(x,y,z,front) {
    // 正门连到廊下，后门通后巷。门面、屋檐和上层地板分别咬入侧墙。
    box("stone",x,y-.12,z-2.16,7.68,.24,7.8);
    for (const s of sides) {
      box("chalk",x+s*3.55,y+3.40,z-3,.30,6.80,6);
      for (const u of [-1.63,-4.37]) box("glass",x+s*3.70,y+5.18,z+u,.09,1.43,.97);
      const f = z-3+s*2.84;
      for (const q of sides) {
        box("chalk",x+q*2.22,y+1.61,f,2.36,3.22,.32);
        box("glass",x+q*2.25,y+1.73,f,1.15,1.30,.414);
      }
      box("chalk",x,y+5.01,f,6.8,3.58,.32);
      if (s>0) for (const dx of [-2.2,0,2.2]) windowBay(x+dx,y+5.26,z);
      else for (const dx of [-1.65,1.65]) box("glass",x+dx,y+5.26,z-6,1,1.43,.1);
    }
    box("timber",x,y+3.45,z-3,7.58,.23,6.22);
    // 廊檐后端嵌墙，前端落在通梁上。梁下净高 3.06 米。
    for (const dx of [-3.37,-1.22,1.22,3.37]) {
      box("timber",x+dx,y+1.53,z+1.4,.20,3.06,.20);
      box("stone",x+dx,y+.17,z+1.4,.36,.34,.36);
    }
    box("timber",x,y+3.18,z+1.4,7.45,.24,.28);
    slab("blue",x,z-.03,z+1.84,7.61,y+3.91,y+3.33,.17);
    gable(x,y+6.99,z-3,7.4,6,2.87,front);
    if (front) {
      box("timber",x,y+8.21,z+.015,.21,2.89,.18);
      box("timber",x,y+6.8,z+.01,7.72,.21,.19);
      for (const s of sides) {
        beam("timber",[x+s*1.25,y+6.78,z+.02],[x+s*.1,y+8.08,z+.02],.16,.16);
        box("glass",x+s*1.78,y+7.41,z,.54,.84,.11);
      }
    } else {
      // 前坡老虎窗埋入主屋面，后端在屋内收口。
      for (const s of sides) {
        const wx=x+s*1.86;
        box("chalk",wx,y+7.61,z-.62,1.28,1.46,1.02);
        gable(wx,y+8.53,z-.62,1.28,1.02,.83,true);
        windowBay(wx,y+7.84,z-.11,.59,.85);
      }
    }
    chimney(x+2.27,y+(front ? 8.6 : 9.55),z-3.43);
  }
  group("门内长街与民居");
  for (const x of [-17.4,-8.8,8.8,17.4,26]) house(x,1.06,-3.1,x===-8.8 || x===17.4);
  box("path",4.3,.92,-10.02,46.8,.16,1.98);
  group("坡地民居与石阶");
  for (const x of [-12.6,22.5]) {
    box("stone",x,2.09,-19,9.6,1.42,8.4);
    house(x,2.84,-16.62,x<0);
    box("path",x,.975,-10.4,3.42,.15,1.6);
    for (let k=0;k<10;k++) {
      const top=1.05+(k+1)*.175, bottom=hill(-11.2-k*.36)-.12;
      box("path",x,(top+bottom)/2,-11.38-k*.36,3.42,top-bottom,.36);
    }
  }

  group("磨坊与轮轴");
  const millX=-29.8, axis=9.35, heading=PI/6;
  const axle=(x,y,z) => [millX+x*cos(heading)+z*sin(heading),axis+y,-6.7+z*cos(heading)-x*sin(heading)];
  slab("path",millX,-1.2,-4.26,3.52,1.02,1.02,.13);
  octagon(millX,1.06,-6.7,2.95,0);
  frustum("timber",millX,4.41,-6.7,3.05,3.05,.28,8,PI/8);
  frustum("chalk",millX,4.69,-6.7,2.95,1.98,6.5,8,PI/8);
  frustum("timber",millX,11.19,-6.7,2.19,2.19,.28,8,PI/8);
  frustum("blue",millX,11.47,-6.7,2.63,0,2.88,8,PI/8);
  for (let i=0;i<8;i++) {
    const a=(i+.5)*PI/4;
    beam("timber",[millX+2.95*cos(a),4.6,-6.7+2.95*sin(a)],
      [millX+1.98*cos(a),11.23,-6.7+1.98*sin(a)],.17,.19);
  }
  box("glass",millX,6.51,-4.24,.78,1.23,.27);
  beam("timber",axle(0,0,1.6),axle(0,0,4.42),.57,.57);
  group("风车四叶");
  // 以 axle(0,0,4.27) 为轴心，沿 (sin(heading),0,cos(heading)) 旋转。
  const forward = d => [d*sin(heading),0,d*cos(heading)];
  const hub = Array.from({length:8},(_,i) => axle(.64*cos(i*PI/4),.64*sin(i*PI/4),4.12));
  prism("copper",hub,forward(.48));
  for (let i=0;i<4;i++) {
    const a=PI/4+i*PI/2;
    const blade = (u,v=0,z=4.27) => axle(u*cos(a)-v*sin(a),u*sin(a)+v*cos(a),z);
    beam("timber",blade(.28),blade(5.88),.23,.22);
    prism("chalk",[blade(1.47,.06),blade(5.76,.06),blade(5.76,1.12),blade(1.47,.91)],forward(.08));
    beam("oak",blade(1.38,.91),blade(5.84,1.12),.16,.13);
    for (const u of [1.47,2.91,4.34,5.76]) beam("oak",blade(u,.02,4.36),blade(u,.89+u*.046,4.36),.12,.11);
  }

  // 高台与两侧的耳厅。耳厅向内通主厅，向外接角楼的敞口。
  group("宫前高台与侧廊");
  const cx=7, base=3.56, storey=4.2;
  box("path",cx,3.42,-35.93,41.1,.2,15.86);
  box("stone",cx,3.46,-37,34.8,.2,10.28);
  for (const s of sides) {
    const wing = cx+s*12.79;
    tower(cx+s*17.4,base+.02,-37,2.93,10.68,4.95,s<0 ? 2 : 6,false);
    for (const q of sides) {
      box("chalk",wing,base+3.16,-37+q*2.16,9.22,6.32,.34);
      for (const u of [-2,0,2]) {
        box("glass",wing+u,base+2.26,-37+q*2.16,.70,1.58,.435);
        box("glass",wing+u,base+5.30,-37+q*2.33,.63,.79,.10);
      }
    }
    box("stone",wing,base+4.22,-37,9.22,.23,4.84);
    // 内端嵌入主墙，外端在塔身内收口。
    for (const q of sides) slab("blue",cx+s*12.60,-37+q*2.77,-37,9.34,base+6.3,base+8.23,.28);
  }

  group("宫楼主厅");
  box("chalk",cx,base+6.3,-41.8,15.56,12.6,.4);
  for (const s of sides) {
    const sideX=cx+s*7.98;
    // 留出跨向两侧走廊的门洞。
    for (const q of sides) box("chalk",sideX,base+2.1,-37+q*3.35,.40,4.2,3.3);
    box("chalk",sideX,base+8.4,-37,.40,8.4,10);
    box("chalk",cx+s*4.99,base+6.30,-32.2,5.58,12.6,.40);
    for (const h of [2.12,6.24,10.38]) for (const dx of [3.42,6.72]) {
      windowBay(cx+s*dx,base+h,-32,.99,1.95,.4);
      box("glass",cx+s*dx,base+h,-41.8,.99,1.95,.504);
    }
    for (const z of [-40,-37,-34]) box("glass",sideX,base+10.37,z,.488,2.01,1.13);
    const post=cx+s*2.89;
    box("stone",post,base+2.15,-31.24,.86,4.3,1.55);
    box("chalk",post,base+2.62,-31.21,1.04,.24,1.72);
    box("stone",cx+s*5.14,base+6.27,-31.91,1.74,12.54,.26);
    banner(cx+s*5.14,base+11.76,-31.76);
    chimney(cx+s*5.62,base+17.34,-37.58);
  }
  arch("chalk",cx,base+2.6,-32.2,4.4,1.18,base+4.2,.40);
  arch("stone",cx,base+2.6,-31.25,4.93,1.40,base+4.30,1.50);
  box("chalk",cx,base+6.30,-32.2,4.4,4.20,.40);
  box("chalk",cx,base+12.14,-32.2,4.4,.92,.40);
  for (const dx of [-1.36,0,1.36]) windowBay(cx+dx,base+6.17,-32,.74,1.68,.4);
  for (const h of [2.12,6.24,10.38]) box("glass",cx,base+h,-41.8,.93,1.91,.50);
  gable(cx,base+12.81,-37,16.36,10,5.27);
  box("chalk",cx,base+14.28,-33.62,1.5,1.64,1.50);
  gable(cx,base+15.29,-33.62,1.50,1.50,1.12,true);
  windowBay(cx,base+14.46,-32.87,.73,1.06);
  for (const s of sides) {
    const x=cx+s*5.14;
    box("chalk",x,base+12.93,-32.24,1.84,1.31,1.4);
    gable(x,base+13.78,-32.24,1.84,1.40,1.55,true);
    box("glass",x,base+13.45,-31.54,.57,1.14,.10);
  }

  // 北墙内两跑楼梯，每跑 24 级。平台和主厅地板都绕开楼梯井。
  group("主厅楼梯与层板");
  const stairZ=-40.39;
  for (let level=0;level<2;level++) {
    const y=base+level*storey;
    box("oak",cx,y+storey-.12,-35.79,15.56,.24,6.78);
    for (const s of sides) {
      box("oak",cx+s*6.05,y+storey-.12,stairZ,3.46,.24,2.42);
      beam("timber",[11.32,y-.27,stairZ+s*.98],[2.68,y+storey-.27,stairZ+s*.98],.18,.30);
      for (const z of [-34.36,-38.85]) box("chalk",cx+s*4.27,y+1.98,z,.42,3.96,.42);
      box("timber",cx+s*4.27,y+3.83,-35.79,.46,.26,6.78);
    }
    for (let k=0;k<24;k++) box("oak",11.14-k*.36,y+.175*(k+1)-.10,stairZ,.36,.20,2.42);
    for (const k of [0,5,11,17,23]) {
      const x=11.14-k*.36, step=.175*(k+1);
      box("timber",x,y+step+.45,stairZ+.98,.12,.90,.12);
      if (!level && k>0) box("timber",x,y+(step-.3)/2,stairZ+.98,.19,step-.3,.19);
    }
    beam("timber",[11.32,y+1,stairZ+.98],[2.68,y+storey+1,stairZ+.98],.14,.13);
    for (let i=-2;i<=2;i++) box("timber",cx+i*2.11,y+storey+.47,-39.06,.12,.94,.12);
    box("timber",cx,y+storey+.99,-39.06,8.62,.10,.12);
  }

  group("主楼瞭台");
  const top=base+2*storey;
  box("stone",cx,top-.17,-30.76,5.4,.34,2.48);
  for (const s of sides) {
    beam("stone",[cx+s*2.18,top-2.4,-32.11],[cx+s*2.18,top-.25,-29.86],.38,.40);
    box("chalk",cx+s*2.58,top+.46,-30.82,.24,.92,2.36);
  }
  for (let i=-3;i<=3;i++) box("chalk",cx+i*.86,top+.43,-29.64,.24,.86,.24);
  box("stone",cx,top+.91,-29.64,5.42,.10,.26);

  group("坡地树丛与岸石");
  for (const [x,z,y,r] of [[-34,-8.6,1,1.45],[-18.9,8.8,bank(8.8),1.42],[16,8.9,bank(8.9),1.52],
    [29,8.8,bank(8.8),1.7],[31.2,-6,1,1.68],[-5.3,-17,hill(-17),1.44],[14,-22,hill(-22),1.66],
    [-24,-21,hill(-21),2.04],[27.9,-26,hill(-26),1.81],[-18,-34,3.52,2.17],[18,36,meadow(36),1.67]]) {
    frustum("timber",x,y-.25,z,.26,.18,1.64*r,6);
    frustum("leaf",x,y+.72*r,z,.52*r,r,r,7);
    frustum("leaf",x,y+1.72*r,z,r,r*.32,1.01*r,7);
  }
  for (const [x,z,r] of [[-24.9,6.94,1.16],[-23.4,7.43,1.42],[-21.8,7.18,.9],[-12.2,7.23,1.15],
    [-10.61,7.38,1.46],[8.83,7.57,1.22],[10,7.28,1.04],[18.8,7.6,1.59],[20.52,7.63,1.05],
    [25.7,7.05,1.17],[-11.66,12.35,.86],[-10.5,12.71,1.10],[6,12.6,.95],
    [-13.65,30.78,1.37],[-12.3,31.5,1.18],[.29,30.94,.93],[1.16,31.85,1.32],
    [-4.3,-15.76,1.04],[-3.42,-16.91,1.27],[14.22,-17.2,1.26],[12.91,-16.9,.95]]) {
    const y=(z>=28 ? meadow(z) : z>7.45 ? bank(z) : z< -11 ? hill(z) : 1.02)-.42;
    frustum("leaf",x,y,z,.88*r,r,.80*r,6);
    frustum("leaf",x,y+.80*r,z,r,.46*r,.47*r,6);
  }
  for (const [x,z,r] of [[-26,13.5,1],[-15,14.3,1.37],[-12.9,14.5,.83],[7,14.1,1.29],
    [9,14.2,.81],[20.6,14.3,1.1],[22,13.9,.88],[-21,27.6,1.23],[-19.7,27.8,.74],[3,27.6,1.13]]) {
    frustum("stone",x,-2,z,r*1.32,.63*r,1.76*r,5,.28*x);
  }

  const climb = floor => [[12.53,floor,-36.8],[12.53,floor,stairZ],[11.68,floor,stairZ],
    [3.04,floor+storey,stairZ],[1.51,floor+storey,stairZ],[1.51,floor+storey,-36.8]];
  return {
    title:"湖畔城镇",
    overview:{eye:[40,56,83], target:[0,4,-4.5]},
    routes:[
      {name:"过桥入城至主厅", points:[[-12,meadow(41),41],...approach.slice(1,-1),...bridge,...entry.slice(1),
        [0,1.02,.52],...street,[cx,3.52,-30]]},
      {name:"长街至风车", points:[[0,1.02,.52],[millX,1.02,.52],[millX,1.02,-3.7],[millX,1.06,-6.7]]},
      {name:"穿廊至坡上民居", points:[[0,1.02,.52],[-8.8,1.02,.52],[-8.8,1.06,-1.54],
        [-8.8,1.06,-9.1],[-8.8,1,-10.19],[-12.6,1.05,-10.19],[-12.6,1.05,-10.84],
        [-12.6,2.8,-14.44],[-12.6,2.84,-15.6],[-12.6,2.84,-19.4]]},
      {name:"主厅登楼远望", points:[[cx,3.52,-30],[cx,3.56,-33],[cx,3.56,-36.8],
        ...climb(base),...climb(base+storey),[cx,top,-36.8],[cx,top,-30.3]]}
    ],
    views:[
      {name:"草坡望城", eye:[-8,meadow(37)+1.65,37],target:[0,6.6,4]},
      {name:"长街望高台", eye:[0,2.67,-4.2],target:[6.3,9.1,-28]},
      {name:"街口看风车", eye:[-20.4,2.67,.52],target:axle(0,-.55,4.27)},
      {name:"主楼回望", eye:[cx,top+1.65,-30.3],target:[0,4.2,4.9]}
    ],
    notes:[
      "石桥长 14 米，拱净跨 10 米，栏间净宽 4.44 米。桥面从两岸的 0.37 米升至桥心的 1.12 米。",
      "双塔门洞宽 4.9 米，长街标高 1.02 米。内街顺坡上升 2.5 米，抵达主厅前的高台。",
      "主厅每层高 4.2 米，每跑 24 级，踏步高 17.5 厘米、深 36 厘米。穿过三层门洞可走上瞭台。",
      "七栋民居、磨坊和城墙塔楼只试排底层通道。上层仅展示外形，尚未铺设楼梯或检修通道。"
    ]
  };
};
