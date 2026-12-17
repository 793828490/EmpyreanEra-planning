"use strict";

(window.empyreanStudies ??= {})["realm-5"] = function buildBellCourt(m) {
  const {group, box, prism, beam, arch, slab, frustum, face} = m;
  const {sin, cos, PI} = Math, sides = [-1, 1];
  const block = (mat, x, z, w, d, a, b) => box(mat, x, (a+b)/2, z, w, b-a, d);
  const series = (n, fn) => Array.from({length:n}, (_, i) => fn(i));
  // 侧墙拱券：拱脚间可完全敞开，或在窗台与券腹之间嵌玻璃。
  function sideArch(x, z, span, spring, rise, top, depth, sill = null) {
    const curve = series(11, i => [x-depth/2, spring+rise*sin(PI*i/10), z-span/2*cos(PI*i/10)]);
    for (let i=1; i<curve.length; i++) {
      const a=curve[i-1], b=curve[i];
      prism("chalk", [a,b,[b[0],top,b[2]],[a[0],top,a[2]]], [depth,0,0]);
    }
    if (sill == null) return;
    const pane = [[x,sill,z-span/2], ...curve.map(([,y,t])=>[x,y,t]), [x,sill,z+span/2]];
    prism("glass",pane,[.05,0,0]);
    block("gold",x,z,.16,.074,sill,spring+rise);
    block("stone",x,z,depth+.19,span+.16,sill-.14,sill);
  }
  function lantern(x,z) {
    block("chalk",x,z,.68,.68,-.08,.85);
    block("stone",x,z,.83,.83,.84,.99);
    frustum("gold",x,.99,z,.32,.41,.54,4,PI/4);
    for (const dx of sides) for (const dz of sides) block("copper",x+dx*.26,z+dz*.26,.065,.065,.95,1.54);
    frustum("copper",x,1.53,z,.51,.08,.27,4,PI/4);
    frustum("gold",x,1.79,z,.078,0,.17,8);
  }
  group("钟岩台地与石灯");
  const terrace = [[-16,21],[-11,26],[19,26],[30,13],[30,-16],[21,-22],[-10,-22],[-16,-16]];
  for (const [mat,y,h] of [["stone",-.35,1.45],["grass",-.06,.29]])
    prism(mat,terrace.map(([x,z])=>[x,y,z]),[0,-h,0]);
  block("path",0,16.9,6,18.2,-.1,0);
  block("path",10,6.15,27.6,3.3,-.1,0);
  lantern(-4.16,4.12); lantern(5.66,4.12);
  frustum("timber",-10,-.12,15,.85,.44,6.07,8);
  for (const [x,z,h,r] of [[-10,15,8,4.9],[-6.7,15,6.4,3.4],[-11.5,12.5,6.3,3.4],[-12,18,7.6,3.5]]) {
    beam("timber",[-10,3.44,15],[x,h-.9,z],.59,.62);
    frustum("leaf",x,h-1.76,z,r*.39,r,2.18,8);
    frustum("leaf",x,h+.42,z,r,r*.31,2.57,8);
  }
  for (const side of sides) {
    for (const z of [10,16,22]) lantern(side*3.34,z);
    block("chalk",side*3.34,16.9,.32,18.2,-.1,.13);
    for (const z of [-2,-8,-14]) {
      const x=side===1 ? 27 : -8.2;
      frustum("timber",x,-.09,z,.19,.15,1.48,7);
      frustum("leaf",x,.78,z,.84,.52,3.9,8);
      frustum("leaf",x,4.68,z,.52,0,2.88,8);
    }
  }
  block("chalk",6,-19.7,34,.52,-.1,1.04);
  for (let x=-11;x<=23;x+=4.25) block("stone",x,-19.7,.75,.75,-.12,1.27);

  group("礼堂与钟楼台基");
  block("stone",0,-8,12.6,20.6,-.14,.8);
  block("stone",10.725,-1.6,8.85,7.8,-.14,.8);
  block("stone",20,-4.575,9.7,13.75,-.14,.8);
  for (const [x,w] of [[.75,9.1],[18.05,4.35]]) {
    for (let j=0;j<5;j++) block("chalk",x,4.28-.44*j,w,.44,-.12,.16*(j+1));
  }
  for (const s of sides) slab("chalk",18.05+s*2.32,4.5,2.3,.34,.55,1.35,.7);
  group("白石礼堂");
  for (const s of sides) {
    block("chalk",s*4.2,0,3.8,.5,.8,8.3);
    if (s<0) block("chalk",-5.85,-1.85,.5,3.2,.8,8.3);
    else sideArch(5.85,-1.85,3.2,4.05,1.14,8.3,.5);
    for (let i=0; i<4; i++) {
      const z=-5.2-i*3.5, x=s*5.85;
      for (const d of sides) block("chalk",x,z+d*1.32,.5,.86,.8,8.3);
      block("chalk",x,z,.5,1.78,.8,2.35);
      sideArch(x,z,1.78,5.65,.94,8.3,.5,2.35);
      block("chalk",s*6.1,z-1.75,.48,.59,.8,7.86);
    }
    for (const z of [-17.7,0]) {
      const x=s*5.62;
      block("chalk",x,z,.83,1.02,.8,8.42);
      for (const y of [.81,7.78]) block("stone",x,z,.99,1.11,y,y+.28);
    }
    // 门扇绕铰链向外展开，门前的落脚面延伸到台阶以上。
    const leaf = (d,y) => [s*(2.32+.69*d),y,.25+.72*d];
    prism("oak",[leaf(0,.82),leaf(2.24,.82),leaf(2.24,5.74),leaf(1,5.44),leaf(0,4.11)],[s*.12,0,-.11]);
    for (const y of [1.36,3.82]) beam("timber",leaf(0,y),leaf(2.25,y),.19,.12);
  }
  arch("chalk",0,4.05,0,4.6,1.8,8.3,.5,18);
  block("chalk",0,-17.7,12.2,.5,.8,8.3);
  for (const z of [0,-17.7]) {
    prism("chalk",[[-6.1,8.3,z-.25],[6.1,8.3,z-.25],[0,13.25,z-.25]],[0,0,.5]);
    for (const s of sides) beam("gold",[0,13.56,z? -18.43:.73],[s*6.65,8.16,z? -18.43:.73],.12,.14);
  }
  group("蓝瓦屋架与花窗");
  for (const s of sides) prism("blue",[[0,13.25,-18.45],[s*6.68,7.83,-18.45],[s*6.68,8.19,-18.45],[0,13.61,-18.45]],[0,0,19.2]);
  block("gold",0,-8.85,.23,19.36,13.52,13.79);
  for (const z of [-18.39,.69]) frustum("gold",0,13.72,z,.17,0,.85,8);
  for (const z of [-3.45,-6.95,-10.45,-13.95]) {
    block("timber",0,z,11.66,.26,7.58,7.9);
    for (const s of sides) beam("timber",[s*5.72,7.77,z],[0,12.99,z],.23,.23);
  }
  for (const z of [.26,-.26,-17.43,-17.97]) {
    const direction=z === -.26 || z < -17.6 ? -1 : 1;
    const p=(r,t,offset=0)=>[r*cos(t),8.48+r*sin(t),z+offset*direction];
    for (const [r,d,mat] of [[1.98,.09,"stone"],[1.81,.12,"gold"],[1.7,.14,"blue"],[.32,.22,"gold"]])
      prism(mat,series(24,i=>p(r,PI*i/12,-.04)),[0,0,(d+.04)*direction]);
    for (let i=0; i<8; i++) {
      const a=i*PI/4;
      prism("plum",[p(.26,a,.13),p(1,a-.29,.13),p(1.56,a,.13),p(1,a+.29,.13)],[0,0,.04*direction]);
      beam("gold",p(.25,a+PI/8,.16),p(1.76,a+PI/8,.16),.055,.055);
    }
  }
  group("祈祷席与中道");
  for (const s of sides) for (let i=0;i<6;i++) {
    const x=s*3.55,z=-4.74-i*1.53;
    block("oak",x,z,3.1,.51,1.19,1.29);
    block("timber",x,z+.24,3.14,.1,.8,1.69);
    for (const d of sides) block("timber",x+d*1.29,z,.13,.46,.8,1.2);
  }
  block("chalk",0,-15.85,3.9,1,.8,1.68);
  block("gold",0,-15.85,4.13,1.14,1.68,1.81);

  group("通塔木廊");
  for (const z of [1.88,-5.04]) {
    block("timber",10.72,z,9.45,.37,4.47,4.86);
    slab("blue",10.72,z>0?2.43:-5.59,-1.58,9.39,5.01,6.36,.25);
    for (const x of [6.62,10.72,14.82]) {
      block("chalk",x,z,.7,.7,.8,1.43);
      block("timber",x,z,.39,.39,1.43,4.53);
      beam("timber",[x,4.82,z],[x,6.09,-1.58],.2,.23);
      for (const s of sides) if (x+s>6 && x+s<15.3)
        beam("timber",[x,3.57,z],[x+s*.99,4.52,z],.21,.24);
    }
  }
  block("gold",10.72,-1.58,9.37,.15,6.29,6.48);
  for (const x of [6.62,10.72,14.82]) block("timber",x,-1.58,.27,7.15,4.42,4.69);

  group("钟楼墙体与底门");
  block("chalk",15.875,0,1.15,.5,.8,9.44);
  block("chalk",22.175,0,5.05,.5,.8,9.44);
  arch("chalk",18.05,3.94,0,3.2,1.27,9.44,.5);
  sideArch(15.55,-1.85,3.2,4.05,1.14,9.44,.5);
  block("chalk",15.55,-7.09,.5,7.28,.8,9.44);
  block("chalk",24.45,-3.75,.5,7,.8,9.44);
  block("chalk",24.45,-9.74,.5,1.98,.8,9.44);
  block("chalk",24.45,-8,.5,1.5,.8,3.05);
  for (const h of [3.05,7.37]) sideArch(24.45,-8,1.5,h+1.12,.64,h>6 ? 9.44 : 7.37,.5,h);
  block("chalk",20,-10.98,9.4,.5,.8,9.44);
  for (const x of [15.65,24.35]) for (const z of [.12,-11.1]) block("chalk",x,z,.73,.67,.8,9.44);
  for (const y of [2.25,6.57]) {
    const window=series(9,i=>[22.46-.59*cos(i*PI/8),y+1.56+.58*sin(i*PI/8),.24]);
    prism("glass",[[21.87,y,.24],...window,[23.05,y,.24]],[0,0,.08]);
    block("gold",22.46,.35,.065,.11,y,y+2.12);
    block("stone",22.46,.35,1.5,.36,y-.09,y);
  }
  group("窗侧折返梯");
  const climb=[[0,.8,-1.85],[18.05,.8,-1.85]];
  for (let k=0;k<4;k++) {
    const dir=k%2 ? 1 : -1, x=20+dir*1.95, z=k%2 ? -7.53 : -3.45, y=.8+k*2.16;
    const tread=i=>[x,y+i*.18,z+dir*i*.34], end=tread(12);
    const edge = dir<0 ? 15.79 : 20.05;
    slab("stone",edge+2.08,z,end[2],4.16,y,end[1],.25);
    for (let i=0;i<12;i++) {
      const [,h,p]=tread(i);
      prism("chalk",[[edge,h,p],[edge,h+.18,p],[edge,h+.18,p+dir*.34]],[4.16,0,0]);
    }
    const rail=20+dir*.16;
    for (const i of [0,4,8,12]) block("timber",rail,tread(i)[2],.11,.12,tread(i)[1]-.06,tread(i)[1]+1.13);
    beam("oak",[rail,y+1.11,z],[rail,end[1]+1.11,end[2]],.14,.12);
    block("stone",20,end[2]+1.6*dir,8.4,3.2,end[1]-.31,end[1]);
    climb.push([x,y,z-dir*.34],[x,end[1],end[2]-dir*.34],[x,end[1],end[2]+dir*1.6],[20-dir*1.95,end[1],end[2]+dir*1.6]);
  }
  block("timber",17.95,-3.42,4.24,.13,10.37,10.49);
  for (let x=16;x<20;x+=.64) block("oak",x,-3.42,.088,.09,9.44,10.38);
  climb.push([16.85,9.44,-1.25]);

  group("承钟石券与柱座");
  for (const z of [0,-10.98]) {
    block("chalk",20,z,9.76,.87,9.44,10.12);
    arch("chalk",20,14.91,z,7.3,1.99,17.49,1.23);
    for (const x of [15.85,24.15]) {
      block("chalk",x,z,1,1.3,10.12,17.49);
      for (const y of [10.12,14.65]) block("stone",x,z,1.35,1.56,y,y+.26);
      for (const dx of [-.27,.27]) frustum("chalk",x+dx,10.38,z+(z?-.64:.64),.225,.205,4.27,10);
    }
  }
  for (const x of [15.81,24.19]) {
    block("chalk",x,-5.49,1.02,10,9.44,10.13);
    for (const z of [-3.695,-7.285]) block("chalk",x,z,1.05,1.09,10.13,17.49);
    for (const z of [-1.9,-5.49,-9.08]) sideArch(x,z,2.5,14.91,1.39,17.49,1.02);
  }
  group("吊梁与铜钟");
  const pivot=-3.695;
  block("timber",20,pivot,8.28,.78,15.91,16.56);
  for (const x of [16.43,19.67,20.33,23.57]) block("copper",x,pivot,.17,.88,15.81,16.63);
  const profile=[[.32,14.99],[.89,14.59],[1.11,13.42],[1.52,12.89],[1.77,12.89],[1.77,13.08],
    [1.59,13.14],[1.28,13.53],[1.14,14.63],[.89,14.97],[.39,15.17],[.39,15.5]];
  const rings=profile.map(([r,y])=>series(24,i=>[20+r*cos(PI*i/12),y+.45,pivot+r*sin(PI*i/12)]));
  for (let k=1;k<rings.length;k++) for (let i=0;i<24;i++) {
    const j=(i+1)%24,a=rings[k-1],b=rings[k];
    face(k<5 || k===8 ? "copper" : "gold",[a[i],b[i],b[j],a[j]]);
  }
  face("copper",rings[0]); face("gold",rings.at(-1).reverse());
  frustum("copper",20,12.84,pivot,.1,.12,2.75,10);
  frustum("gold",20,12.53,pivot,.13,.28,.21,12);
  frustum("gold",20,12.74,pivot,.28,.12,.25,12);
  block("chalk",20,-5.49,9.94,12.54,17.49,17.85);
  group("钟楼四坡蓝顶");
  const eaves=[[14.73,17.85,.99],[25.27,17.85,.99],[25.27,17.85,-11.97],[14.73,17.85,-11.97]];
  const tip=[20,23.22,-5.49];
  for (let i=0;i<4;i++) {
    face("blue",[eaves[i],eaves[(i+1)%4],tip]);
    beam("gold",eaves[i],tip,.13,.13);
  }
  face("blue",eaves.reverse());
  frustum("gold",20,23.08,-5.49,.2,0,1.02,10);
  return {
    title:"悬钟城", overview:{target:[6,5,0],eye:[28,30,53]},
    routes:[
      {name:"石灯道至祈祷席",points:[[0,0,25],[0,0,4.94],[0,.8,2.74],[0,.8,-14.1]]},
      {name:"木廊至钟室",points:climb},
      {name:"庭院至塔门",points:[[0,0,6.15],[18.05,0,6.15],[18.05,0,4.94],[18.05,.8,2.74],[18.05,.8,-1.85]]}
    ],
    views:[
      {name:"石灯夹道",eye:[0,1.65,25],target:[5,7.35,0]},
      {name:"晨祷礼堂",eye:[0,2.45,-1.85],target:[0,4.14,-15]},
      {name:"木廊下",eye:[6.91,2.45,-1.85],target:[16,3.38,-1.85]},
      {name:"钟楼上层",eye:[16.85,11.09,-1.25],target:[20,14.52,pivot]}
    ],
    notes:[
      "五级石阶登上 0.8 米高的台基。礼堂正门宽 4.6 米，右侧经木廊可进钟楼。",
      "楼梯分四段，每段 12 级，踏面深 34 厘米，级高 18 厘米。上层平台标高 9.44 米。",
      "铜钟口径约 3.54 米。试排只开放至上层平台，钟架与屋顶不设登临路线。"
    ]
  };
};
