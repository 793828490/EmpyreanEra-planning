// 从溪流南岸过桥，正对古树下的敞厅。平台、坡脚、桥头和两处民居以广场为零标高。
(window.empyreanStudies ??= {}).grove = function buildGrove(m) {
  const { group, box, beam, frustum, slab, arch, prism, face } = m;
  const { PI, sin, cos } = Math;
  const sides = [-1, 1];
  const pairs = (points, join) => points.slice(1).forEach((p,i) => join(points[i],p,i));
  const paving = (mat, plan, y, depth) => prism(mat, plan.map(([x,z]) => [x,y,z]), [0,-depth,0]);
  function meadow(plan) {
    paving("grass", plan, -.06, .29);
    paving("earth", plan, -.35, 2.45);
  }
  group("溪床与林地");
  meadow([[-23,10],[23,10],[23,-13],[17,-22],[-16,-22],[-23,-15]]);
  meadow([[-23,19],[23,19],[18,25],[-17,25]]);
  box("earth",0,-2.55,14.5,46,.5,9);
  box("water",0,-1.83,14.5,46,.94,9);

  // 桥面微拱，两岸桥台落到溪床。拱脚和拱顶的高差由椭圆截面确定。
  group("石拱桥与桥台");
  const bridgeX = 1.6, deck = z => .39 * (1 - ((z-14.5)/4.5)**2);
  const soffit = z => -1.59 + 1.37*Math.sqrt(Math.max(0,1-((z-14.5)/3.5)**2));
  const spans = [19,...Array.from({length:13}, (_,i) => 14.5+3.5*cos(i*PI/12)),10];
  pairs(spans, (a,b) => {
    const pier = a>18 || b<11, u = pier ? -2.6 : soffit(a), v = pier ? -2.6 : soffit(b);
    const x = bridgeX-2.65, h = deck(a), k = deck(b);
    prism("stone", [[x,u,a],[x,v,b],[x,k-.13,b],[x,h-.13,a]], [5.3,0,0]);
    slab("path",bridgeX,a,b,5.32,h,k,.13);
    for (const s of sides) {
      const r=bridgeX+s*2.65, wall=bridgeX+s*2.42;
      if (!pier) prism("chalk", [[r,u,a],[r,v,b],[r,v+.24,b],[r,u+.24,a]], [s*.09,0,0]);
      slab("stone",wall,a,b,.45,h+.73,k+.73,.73);
      slab("chalk",wall,a,b,.52,h+.86,k+.86,.13);
    }
  });
  for (const s of sides) for (const z of [10.39,18.61]) {
    box("ash",bridgeX+s*2.42,-.79,z,.72,3.54,.72);
    box("chalk",bridgeX+s*2.42,1.07,z,.82,.18,.82);
  }

  group("进村道与树前广场");
  const approach=[[-1.5,0,25],[.3,0,22.6],[1.4,0,20.6],[bridgeX,0,19]];
  pairs(approach, ([x,,z],[u,,v]) => paving("path", [[x-2.2,z],[x+2.2,z],[u+2.2,v],[u-2.2,v]],0,.14));
  slab("path",bridgeX,10,9,4.4,0,0,.16);
  paving("path",[[-5.5,-3],[8.2,-3],[8.2,9],[-5.5,9],[-7,5],[-7,.2]],0,.16);
  for (const s of sides) {
    const x=s*15.8, z=s*.8;
    paving("path",[[s*5,5.5],[s*12.5,5.5],[s*16,9],[s*5,9]],-.015,.16);
    paving("path",[[s*12.5,5.5],[s*14,3.5],[s*17.6,3.5],[s*17.6,7.4],[s*16,9]],-.015,.16);
    slab("path",x,3.5,z+1.24,3.6,-.015,-.015,.16);
    slab("path",x,z+1.24,z+.52,3.6,-.015,.04,.16);
  }

  group("石台基与双路入口");
  box("stone",0,.28,-8.15,16.54,1,10.3);
  box("chalk",0,.87,-8.15,16.7,.18,10.3);
  for (let i=0;i<6;i++) {
    const y=(i+1)*.16;
    box("path",0,y/2-.04,-.8-i*.4,6,y+.08,.4);
  }
  for (const s of sides) {
    const x=s*3.2;
    prism("stone",[[x-.2,-.1,-.6],[x-.2,.32,-.6],[x-.2,1.12,-3],[x-.2,-.1,-3]], [.4,0,0]);
    slab("chalk",x,-.6,-3,.44,.4,1.2,.08);
  }
  const rampX=5.55;
  prism("stone",[[3.85,-.14,5.64],[3.85,.82,-3],[3.85,-.14,-3]], [3.4,0,0]);
  slab("path",rampX,5.64,-3,3.4,0,.96,.14);
  for (const s of sides) slab("chalk",rampX+s*1.62,5.64,-3,.16,.12,1.08,.16);

  // 以共同的分段曲线放样两坡和山墙。正厅中央跨略高，两翼檐口处出挑。
  function roof(x,front,back,scale,base,hall) {
    const profile=[[0,11.2],[1.6,8.86],[3.55,6.98],[5.5,6.04],[7.55,5.62],[8.78,5.52]];
    const y=h => base+h*scale, a=front+.97*scale, b=back-.97*scale;
    for (const s of sides) {
      const dx=u => x+s*u*scale;
      pairs(profile, ([u,h],[v,k],i) => {
        const p=dx(u), q=dx(v);
        prism("jade",[[p,y(h),a],[q,y(k),a],[q,y(k),b],[p,y(h),b]], [0,-.25*scale,0]);
        for (const z of [a,b]) beam("oak",[p,y(h-.18),z],[q,y(k-.18),z],.26*scale,.41*scale);
        if (i===4) return;
        if (hall) for (const z of [front,(front+back)/2,back]) {
          prism("timber",[[p,y(h-.25),z-.17],[q,y(k-.25),z-.17],[q,y(k-.51),z-.17],[p,y(h-.51),z-.17]],[0,0,.34]);
        }
        const floor = y(hall && i<2 ? 6.64 : 5.25);
        for (const z of [front,back]) {
          prism("chalk",[[p,floor,z-.15],[q,floor,z-.15],[q,y(k-.25),z-.15],[p,y(h-.25),z-.15]], [0,0,.3]);
        }
      });
      box("timber",dx(7.55),y(5.29),(a+b)/2,.41*scale,.29*scale,a-b);
      // 檐槽向屋背落坡，落水管终点在台基外。
      beam("copper",[dx(8.78),y(5.38),a],[dx(8.78),y(5.22),b],.25*scale,.26*scale);
      box("copper",dx(8.78),y(5.22)/2,b+.18*scale,.19*scale,y(5.22)+.2,.19*scale);
      box("stone",dx(8.78),.01,b+.18*scale,.68,.23,.73);
    }
    box("oak",x,y(11.2),(a+b)/2,.32*scale,.26*scale,a-b+.25);
    frustum("copper",x,y(11.26),a,.26*scale,0,.87*scale,6);
    for (const z of [front,back]) {
      const point=(u,h) => [x+u*scale,y(h),z-.19];
      prism("glass",[point(0,6.85),point(1.46,7.65),point(0,10.1),point(-1.46,7.65)], [0,0,.38]);
      box("oak",x,y(8.75),z,.18*scale,4.3*scale,.45);
      for (const s of sides) {
        beam("oak",[x,y(7.12),z],[x+s*1.94*scale,y(8.21),z],.43,.16*scale);
        beam("oak",[x,y(8.12),z],[x+s*.95*scale,y(8.7),z],.41,.12*scale);
      }
    }
  }
  group("敞厅柱列与拱廊");
  const front=-4.25, mid=-8.25, back=-12.25;
  for (const s of sides) for (const u of [3.55,7.55]) {
    const x=s*u, h=u===3.55 ? 6.7 : 5.35;
    for (const z of [front,mid,back]) {
      box("stone",x,1.21,z,.89,.5,.89);
      box("oak",x,1.56,z,.73,.2,.73);
      box("chalk",x,(h+1.66)/2,z,.49,h-1.66,.49);
      box("oak",x,4.14,z,.73,.22,.73);
      for (const dir of sides) if (z+dir*1.35<=front && z+dir*1.35>=back) {
        beam("oak",[x,h-1.49,z],[x,h-.23,z+dir*1.35],.26,.25);
      }
    }
    box("timber",x,h-.16,mid,.37,.32,9.85);
  }
  function portico(x,span,rise,top,count) {
    arch("chalk",x,4.23,front,span,rise,top,.42,count);
    const rim=(i,h) => [x-span/2*cos(i*PI/count),4.23+h+rise*sin(i*PI/count),front+.21];
    for (let i=0;i<count;i++) {
      prism("oak",[rim(i,0),rim(i+1,0),rim(i+1,.15),rim(i,.15)],[0,0,.1]);
    }
    box("oak",x,top,front,span,.14,.52);
  }
  portico(0,7.1,2.09,6.64,16);
  for (const s of sides) portico(s*5.55,4,.82,5.25,12);
  box("timber",0,10.82,mid,.34,.33,9.74);
  box("timber",0,6.51,mid,7.5,.31,.27);

  group("敞厅侧壁与后墙");
  box("chalk",0,3.105,back,15.1,4.29,.36);
  box("chalk",0,5.945,back,7.1,1.39,.36);
  box("oak",0,5.25,back,15.2,.21,.42);
  for (const x of [-5.55,-1.98,0,1.98,5.55]) {
    box("glass",x,3.08,back,1.24,2.43,.43);
    box("oak",x,1.84,back,1.55,.19,.5);
    box("oak",x,3.08,back,.12,2.43,.49);
    box("oak",x,3.57,back,1.3,.13,.47);
  }
  for (const s of sides) {
    box("chalk",s*7.55,3.105,-10.25,.34,4.29,4);
    box("glass",s*7.55,3.1,-10.25,.42,2.28,1.52);
    box("stone",s*7.55,1.31,-6.25,.29,.7,4);
    box("oak",s*7.55,1.72,-6.25,.38,.12,4);
  }
  group("敞厅山墙与双坡屋面");
  roof(0,front,back,1,0,true);

  // 两处民居向溪流开门。穿过门洞可进入整间起居室。
  for (const s of sides) {
    group(s<0 ? "西侧民居" : "东侧民居");
    const x=s*15.8, z=s*.8, rear=z-6.5;
    box("stone",x,-.145,z-3,8.1,.37,7.04);
    box("chalk",x,1.9325,rear,7.55,3.785,.26);
    for (const q of sides) {
      const edge=x+q*3.775, pane=x+q*2.7;
      box("chalk",edge,1.9325,z-3.25,.25,3.785,6.5);
      box("chalk",pane,1.9325,z,2.15,3.785,.26);
      box("glass",pane,1.97,z,1.15,1.72,.33);
      box("oak",pane,1.1,z,1.36,.15,.46);
      for (const v of [z-1.56,z-4.94]) box("glass",edge,1.99,v,.33,1.66,1.25);
      for (const v of [z,z-3.25,rear]) box("timber",edge,1.96,v,.34,3.84,.34);
      box("timber",x+q*1.72,1.93,z,.24,3.78,.36);
      box("glass",x+q*1.85,1.98,rear,1.32,1.71,.34);
    }
    arch("chalk",x,3.17,z,3.25,.52,3.825,.26);
    for (const v of [z,rear]) box("timber",x,3.82,v,7.8,.19,.38);
    roof(x,z,rear,.5,1.2,false);
  }

  // 沿截面连接根盘和分枝，两端封口。根脊从房屋与台基之间的空地绕到屋背。
  group("古树与绕行板根");
  function loft(rings) {
    face("timber",rings[0]);
    pairs(rings,(a,b) => a.forEach((p,i) => {
      const j=(i+1)%a.length;
      face("timber",[p,b[i],b[j],a[j]]);
    }));
    face("timber",rings.at(-1).slice().reverse());
  }
  const branch = stations => loft(stations.map(([x,y,z,r]) => Array.from({length:10},(_,i) =>
    [x+r*cos(i*PI/5),y,z+r*sin(i*PI/5)])));
  branch([[0,-.3,-17.7,4.32],[.2,4,-17.6,3.2],[-.72,9.4,-17.5,2.6],[.7,14.2,-18.4,1.9]]);
  for (const s of sides) {
    const roots=[[10.15,2,.08,.24],[9.9,-1,.65,.86],[10.4,-5,1.75,1.12],[10.86,-10,2.38,1.28],
      [10.75,-15.05,3.28,1.46],[5.5,-16.5,4.9,2.26],[.9,-17.5,8.3,3.01]];
    loft(roots.map(([u,z,h,r],i) => {
      const a=roots[Math.max(0,i-1)], b=roots[Math.min(i+1,roots.length-1)];
      const t=Math.atan2(s*(b[0]-a[0]),a[1]-b[1]);
      return Array.from({length:7},(_,k) => {
        const d=r*cos(k*PI/6);
        return [s*u+d*cos(t),-.22+(h+.22)*sin(k*PI/6),z+d*sin(t)];
      });
    }));
    branch([[0,5.3,-17.6,2],[s*4.72,9,-17.4,1.66],[s*8.9,10.5,-16.7,1.14],[s*12.7,13+s,-15,.79]]);
    branch([[s*8.45,10.22,-16.8,.81],[s*9.16,12.52,-17.55,.65],[s*8.17,14.3,-18,.47]]);
    branch([[s*10.3,11+s*.5,-16,.69],[s*13.17,11.5+s,-16.9,.49],[s*16.6,12.9+s,-17.2,.33]]);
  }
  group("林冠与溪石");
  function crown(x,y,z,r) {
    frustum("leaf",x,y,z,.52*r,r,.47*r,8);
    frustum("leaf",x,y+.47*r,z,r,.41*r,.56*r,8);
  }
  crown(.76,12.7,-17.9,5.52);
  crown(-2.22,11.45,-17.96,4.12);
  for (const s of sides) {
    crown(s*12.7,11.8+s,-15,4.5);
    crown(s*8.55,12.35,-17.2,4.02+s*.61);
    crown(s*16.7,12.2+s,-17.2,2.65);
    for (const [x,z,r] of [[20,-10,2.8],[16,-13,2.55],[12.9,-11.7,1.65],[21,3,1.82],[16,22,2.09]]) {
      frustum("timber",s*x,-.12,z,.2*r,.12*r,1.84*r,7);
      crown(s*x,1.34*r,z,r);
    }
    for (const [x,z,r] of [[19.5,9,1.59],[17.4,9.6,.85],[10,9.6,.76],[6.5,9.8,.62],[5.9,20,1.22],
      [8.1,19.6,.93],[12,20,1.51],[20,19.7,.88],[9.38,-2,.91],[11.1,-3,1.35],[12.65,2,.92],
      [11.37,-.28,1.21],[8.96,.07,.88],[9.19,-7.44,1.42],[13.52,1.51,.62],[18.64,1.74,.94]]) {
      crown(s*x,-.35,z,r);
      if (z>8) frustum("stone",s*x,-2.38,z+(z<14 ? 1.04 : -1.04),1.35*r,.74*r,2+.28*r,6,x);
    }
  }

  const fork=[.84,0,7.25], hall=[0,.96,-9.6];
  return {
    title:"林中聚落",
    overview:{eye:[17,27,59],target:[0,1.3,0]},
    routes:[
      {name:"过桥登阶入厅",points:[[-.75,0,24],...approach.slice(1,-1),...spans.map(z => [bridgeX,deck(z),z]),
        fork,[0,0,4.6],[0,0,-.2],[0,.96,-2.6],hall]},
      {name:"沿侧坡进东廊",points:[fork,[4.52,0,7.25],[rampX,0,6.7],[rampX,0,5.64],
        [rampX,.96,-3],[rampX,.96,-5.46],[5.24,.96,-6.03],[4.64,.96,-6.25],
        [1.85,.96,-6.25],[.68,.96,-6.66],[0,.96,-7.63],hall]},
      ...sides.map(s => ({name:s<0 ? "广场往西屋" : "广场往东屋",points:[fork,[s*11,-.015,7.25],
        [s*13.57,-.015,6.9],[s*15.21,-.015,5.38],[s*15.8,-.015,3.5],[s*15.8,-.015,s*.8+1.24],
        [s*15.8,.04,s*.8+.52],[s*15.8,.04,s*.8-3.2]]}))
    ],
    views:[
      {name:"溪桥望树",eye:[.3,1.65,22.6],target:[0,4.6,-4.25]},
      {name:"广场望厅",eye:[.84,1.65,7.25],target:[0,4.85,-4.25]},
      {name:"侧坡看拱廊",eye:[rampX,1.97,2.76],target:[2.5,3.05,-5]},
      {name:"厅中回望",eye:[0,2.61,-9.6],target:[0,2.1,5.4]}
    ],
    notes:[
      "石桥长 9 米，拱净跨 7 米，桥心比两岸高 39 厘米。常水面距拱顶下缘 1.14 米。",
      "正阶宽 6 米，共 6 级，每级高 16 厘米、深 40 厘米。东侧缓坡水平长 8.64 米，坡度为 1∶9。",
      "敞厅台基高 96 厘米。正面三跨共用柱列，古树板根从厅堂和民居之间穿过，屋面雨水沿两侧檐槽引至屋后。",
      "两条入厅路线在厅中会合。广场东西两侧的民居可从正门进入，树冠和屋面未设通路。"
    ]
  };
};
