// 艾维斯城内港。岸道标高为零，两座石阶沿岸分开，横穿集市可直达船舷边。
(window.empyreanStudies ??= {})["realm-8"] = function buildSail(m) {
  const { group, box, beam, frustum, prism, face } = m, { PI, cos, sin } = Math, sides = [-1, 1];
  const deck = -.96, bay = 4.2, hall = 7.8, frames = Array.from({ length: 6 }, (_,i) => 8 - i*bay);
  group("海床与石砌驳岸");
  box("ash",-10.9,-3.65,0,14.2,.3,36);
  box("water",-10.9,-2.59,0,14.2,1.82,36);
  box("stone",6.6,-2,0,20.8,3.6,36);
  box("chalk",6.6,-.1,0,20.8,.2,36);
  box("path",-.9,.005,0,4.2,.03,35.98);
  for (const z of [-15,-10.1,-3.2,1.6,5.1,11.8,15.8]) {
    box("stone",-3.44,.04,z,.68,.1,.68);
    frustum("timber",-3.44,.09,z,.2,.2,.52,8);
    frustum("ash",-3.44,.61,z,.24,.24,.11,8);
  }
  group("岸上石堤与林坡");
  box("stone",15.78,1.15,0,2.44,2.3,35.96);
  box("chalk",14.66,2.36,0,.52,.16,35.98);
  box("grass",15.94,2.39,0,2.1,.18,35.95);
  for (const z of [-17,-11,-5,1,7,13,17]) {
    box("chalk",14.49,1.11,z,.27,2.22,.55);
    const h=2.35+.51*sin(z);
    frustum("timber",15.85,2.48,z,.21,.11,h,8);
    frustum("leaf",15.85,2.15+h,z,.46,1.19,1.52,8);
    frustum("leaf",15.85,3.67+h,z,1.19,.24,1.95,8);
  }
  // 码头贴靠低一级的石岸。阶梯荷载经台基传给海床，不落在木板上。
  group("低岸与双向登岸石阶");
  box("stone",-4.88,-2.38,0,2.16,2.84,25.2);
  for (const z of [8.5,-6.7]) {
    for (let i=0;i<6;i++) {
      const h = (i+1)*.16;
      box("chalk",-5.78+i*.36,deck+h/2,z,.36,h,4);
    }
    for (const s of sides) {
      const a=z+s*2.15-.15;
      prism("stone",[[-5.96,deck,a],[-3.8,deck,a],[-3.8,.27,a],[-5.96,-.69,a]],[0,0,.3]);
      beam("chalk",[-5.96,-.69,a+.15],[-3.8,.27,a+.15],.34,.12);
    }
  }
  group("木栈桥与交叉桩撑");
  for (let z=-12;z<=12;z+=3) {
    for (const x of [-9.95,-6.3]) {
      const outer = x < -8;
      box("timber",x,-2.49,z,.31,2.22,.31);
      if (!outer) continue;
      box("timber",-10.22,-2.02,z,.24,3.18,.26);
      box("ash",-10.22,-.46,z,.29,.11,.31);
      if (z<12) for (const s of sides) beam("oak",[-10.01,-2.68,z+1.5-s*1.5],[-10.01,-1.33,z+1.5+s*1.5],.13,.16);
    }
    box("timber",-8.08,-1.35,z,4.24,.27,.29);
  }
  for (const x of [-10,-8.08,-6.15]) box("timber",x,-1.155,0,.23,.17,25.2);
  box("timber",-8.08,-1.06,0,4.24,.04,25.2);
  for (let i=0;i<60;i++) box("oak",-8.08,-1,-12.39+i*.42,4.24,.08,.404);

  group("鱼市石墩与木桁架");
  for (const z of frames) {
    box("timber",hall,4.16,z,8.55,.32,.38);
    box("oak",hall,5.61,z,.29,2.87,.29);
    for (const s of sides) {
      const x = hall+s*4;
      box("stone",x,.35,z,.8,.7,.8);
      box("chalk",x,.77,z,.85,.14,.85);
      box("timber",x,2.54,z,.42,3.4,.42);
      box("oak",x,3.98,z,.56,.31,.54);
      beam("timber",[x,3.08,z],[x-s,4.15,z],.27,.25);
      for (const d of sides) if (z+d*bay>=-13 && z+d*bay<=8) beam("timber",[x,3.12,z],[x,4.27,z+d*1.05],.24,.26);
      beam("oak",[hall,4.25,z],[hall+s*2.04,5.82,z],.24,.22);
      beam("timber",[hall,7.02,z],[hall+s*4.93,3.96,z],.35,.28);
    }
  }
  group("赤瓦双坡与檐口");
  for (const s of sides) {
    // 两坡沿屋脊相接，檩条横跨五个开间，坡脚悬出柱列一米。
    for (const r of [1.35,2.75,4]) box("timber",hall+s*r,6.96-.62*r,-2.5,.25,.37,22.5);
    const roof = [[hall,7.37,8.9],[hall+s*5,4.27,8.9],[hall+s*5,4.27,-13.9],[hall,7.37,-13.9]];
    prism("roof",roof,[0,-.24,0]);
    for (const z of [8.94,-13.94]) beam("oak",[hall,7.2,z],[hall+s*5.05,4.07,z],.19,.25);
    box("timber",hall+s*4.96,4.04,-2.5,.18,.21,22.94);
    for (let j=1;j<10;j++) box("copper",hall+s*j*.5,7.37-.31*j,-2.5,.075,.07,22.79);
  }
  box("copper",hall,7.37,-2.5,.28,.25,23.22);
  // 靠船的一坡开出三道小山花。屋面交线与主坡重合，檐下仍可通车。
  for (const z of [5.9,-2.5,-10.9]) {
    const peak = [2.59,5.41,z];
    for (const s of sides) {
      const foot = [2.59,4.28,z+s*1.65];
      prism("roof",[peak,foot,[2.83,4.28,foot[2]],[4.68,5.41,z]],[0,-.15,0]);
      beam("oak",peak,foot,.13,.17);
    }
    box("timber",2.64,4.25,z,.19,.18,3.47);
    box("oak",2.64,4.77,z,.12,1.06,.14);
  }

  group("蓝白布篷与开敞鱼摊");
  for (const s of sides) for (let i=0;i<5;i++) {
    if (i===3 || (s>0 && i===1)) continue;
    const z = frames[i]-bay/2, x = hall+s*4, a = x-s*1.91, counter = x-s*1.28;
    const cloth = (i+(s>0 ? 1 : 0))%2 ? "blue" : "snow";
    for (const d of sides) {
      box("timber",x,1.61,z+d*1.4,.12,3.22,.14);
      beam("oak",[x,1.8,z+d*1.4],[a,2.54,z+d*1.4],.1,.13);
      beam("timber",[x,3.19,z+d*1.4],[a,2.54,z+d*1.4],.12,.13);
      for (const a of sides) box("timber",counter+a*.23,.42,z+d*1.38,.12,.84,.15);
    }
    box("oak",x,3.25,z,.14,.15,4.2);
    box("timber",a,2.55,z,.12,.1,3.12);
    prism(cloth,[[x,3.3,z-1.6],[a,2.67,z-1.6],[a,2.67,z+1.6],[x,3.3,z+1.6]],[0,-.08,0]);
    box(cloth,a,2.55,z,.06,.19,3.22);
    box("oak",counter,.89,z,.97,.11,3.12);
    box("timber",counter-s*.38,.55,z,.08,.62,2.96);
    for (const d of sides) {
      const b=z+d*.75;
      box("timber",counter,1.02,b,.85,.16,1.34);
      for (let j=-1;j<=1;j++) {
        box(i%2 ? "ash" : "glass",counter,1.13,b+j*.33,.69,.1,.2,d*.14);
        box("snow",counter,1.19,b+j*.33,.51,.04,.11,d*.14);
      }
    }
  }
  group("岸旁卸货车");
  const cart = 2.18;
  for (const s of sides) {
    const x = cart+s*.75, p = k => [x,.58+.54*cos(k*PI/6),.54*sin(k*PI/6)];
    for (let j=0;j<12;j++) {
      beam("ash",p(j),p(j+1),.11,.085);
      if (j%2===0) beam("oak",[x,.58,0],p(j),.07,.08);
    }
    box("oak",cart+s*.46,.76,1.03,.12,.14,4.24);
    box("timber",cart+s*.56,1.12,0,.09,.44,2.14);
  }
  box("timber",cart,.58,0,1.84,.19,.19);
  box("oak",cart,.87,0,1.22,.13,2.15);
  for (const z of [-.7,0,.7]) box("sand",cart,1.25,z,.92,.64,.62);
  box("timber",cart,.35,-.96,.23,.7,.17);
  for (const [x,y,z] of [[11.3,0,9.35],[12.3,0,9.4],[12.1,.8,9.37],[-6.59,deck,1.3],[-6.6,deck,2.15]]) {
    box("oak",x,y+.4,z,.89,.8,.8);
    for (const s of sides) box("timber",x+s*.31,y+.4,z,.09,.805,.82);
  }

  group("木帆船与系缆");
  const mast=-13.12, stem=-4.7;
  // 按吃水线、舷带和甲板的尺度放样。船首收尖，船尾保留舱室宽度。
  const ring = (y,k) => [[-1.44,-6],[-2.05,-4],[-2.18,.9],[-1.55,3.76],[0,6.4],
    [1.55,3.76],[2.18,.9],[2.05,-4],[1.44,-6]].reverse().map(([x,z])=>[mast+x*k,y,stem+z*k]);
  let prev = ring(-2.86,.47);
  face("ash",prev);
  for (const [mat,h,k] of [["ash",-1.19,.91],["blue",-.94,.94],["oak",-.2,.99],["timber",.01,1]]) {
    const next = ring(h,k);
    prev.forEach((p,i) => { const j=(i+1)%prev.length; face(mat,[p,next[i],next[j],prev[j]]); });
    prev = next;
  }
  face("oak",prev.slice().reverse());
  prev.forEach((p,i) => {
    const q=prev[(i+1)%prev.length];
    beam("timber",p,[p[0],.53,p[2]],.11,.12);
    beam("oak",[p[0],.52,p[2]],[q[0],.52,q[2]],.13,.13);
  });
  box("timber",mast,.65,-8.65,2.83,1.28,2.95);
  box("oak",mast,1.37,-8.65,3.15,.19,3.23);
  for (const s of sides) {
    for (let j=-1;j<=1;j++) box("glass",mast+s*1.42,.93,-8.65+j*.89,.07,.54,.68);
    const [x,,z] = prev[s>0 ? 3 : 1];
    beam("timber",[x,.48,z],[-10.22,-.53,s>0?3:-12],.055,.055);
    beam("timber",[mast+s*2.18,.52,stem+.9],[mast,8.75,stem],.045,.045);
  }
  group("桅杆与白帆");
  frustum("timber",mast,.01,stem,.18,.09,9.94,10);
  beam("oak",[mast,.37,.13],[mast,1.12,2.58],.16,.16);
  const peak=[mast,8.5,stem], bow=[mast,1.12,2.58], gaff=[mast+1.51,6.5,-9.6];
  for (const s of sides) {
    const head = s>0 ? peak : [mast,9.37,stem], tack=[mast,s>0 ? 2.23 : 1.95,stem];
    const end = s>0 ? bow : [mast+1.73,2.42,-10.35];
    const rim = t => [mast+t*(end[0]-mast)+.44*sin(PI*t),tack[1]+t*(end[1]-tack[1]),stem+t*(end[2]-stem)];
    for (let i=0;i<6;i++) {
      const a=rim(i/6), b=rim((i+1)/6);
      prism(s>0 ? "snow" : "chalk",[head,a,b],[.04,0,0]);
      beam("oak",a,b,.1,.1);
    }
    if (s<0) {
      prism("chalk",[head,end,gaff],[.04,0,0]);
      beam("timber",head,gaff,.11,.12);
    }
  }
  beam("timber",peak,bow,.06,.06);
  prism("banner",[[mast,9.85,stem],[mast,9.2,stem],[mast,9.54,stem-1.75]],[.05,0,0]);

  return {
    title:"艾维斯城", overview:{ eye:[-27,26,47],target:[0,1.25,0] },
    routes:[
      { name:"桩桥登岸入市",points:[[-8,deck,-4.2],[-8,deck,6.9],[-7.6,deck,7.9],[-6.8,deck,8.5],
        [-6.32,deck,8.5],[-4.16,0,8.5],[-1,.02,8.5],[1.3,0,10.3],[4.5,0,11.4],[6.5,0,11.2],[7.8,0,9.6],[7.8,0,3]] },
      { name:"车道与后场",points:[[-1,.02,17],[-1,.02,-11.6],[.1,.02,-13.5],[2.4,0,-15.4],[10.5,0,-15.4]] },
      { name:"穿棚回泊位",points:[[7.8,0,12],[7.8,0,-4.9],[7.4,0,-6],[6.2,0,-6.7],[1.2,.02,-6.7],[-4.16,0,-6.7],
        [-6.32,deck,-6.7],[-7.6,deck,-6.7],[-8.2,deck,-5.65],[-8.2,deck,-1.5]] }
    ],
    views:[
      { name:"沿岸望市",eye:[-1,1.67,17],target:[.25,4,-1] },
      { name:"栈桥看帆",eye:[-8,.69,6.85],target:[-11.74,3.8,-4.6] },
      { name:"棚下鱼市",eye:[7.8,1.65,9.6],target:[7.8,3,-4] },
      { name:"石阶望岸",eye:[-7.6,.69,-6.7],target:[5,3.6,-4.2] }
    ],
    notes:[
      "桩桥长 25.2 米，桥面高出常水面 72 厘米。两处登岸石阶各宽 4 米，分 6 级，每级高 16 厘米、深 36 厘米。",
      "沿岸车道宽 4.2 米。鱼市木架横跨 8 米，纵向每隔 4.2 米设一道。靠泊位的一跨留作横向卸货通道。",
      "仅试排内港鱼市和岸道。帆船用于比对泊位尺度，未开放登船、舱内和城内街区。"
    ]
  };
};
