"use strict";

// 从苍雪河西岸望向东岸的城门。渡道压入河床，岸上街道与两侧的场地共用坡度。
(window.empyreanStudies ??= {})["realm-4"] = function buildMorningFord(m) {
  const {group, box, beam, prism, slab, frustum, arch, face} = m;
  const {PI, sin, cos} = Math, sides = [-1, 1];
  const block = (mat,x,z,w,d,b,t) => box(mat,x,(b+t)/2,z,w,t-b,d);
  const street = z => .5 + Math.min(10,Math.max(0,-4-z))*.06;
  const channel = [[17,.35],[12.5,.35],[9,-.05],[6,-.05],[2,.5]];
  const axis = [[0,2],[0,-1],[-.45,-4],[.2,-8],[1.55,-14],[1.55,-23]];
  const path = axis.map(([x,z])=>[x,street(z),z]);

  group("苍雪河与高岸");
  block("earth",0,-3,36,40,-1.45,-.8);
  block("water",0,7.25,36,10.5,-.8,0);
  for (const s of sides) block("grass",s*10.25,14.75,15.5,4.5,-.8,.31);
  // 酒窖下方切出水平基槽，坡土沿窖外墙抬高。
  for (const [a,b,left,right] of [[2,-4,-18,18],[-4,-10.15,-18,7.3],[-4,-10.15,15.7,18],[-10.15,-14,-18,18],[-14,-23,-18,18]]) {
    const top = z => [left,street(z)-.05,z];
    prism("grass",[top(a),top(b),[left,-.8,b],[left,-.8,a]],[right-left,0,0]);
  }
  block("earth",11.5,-7.075,8.4,6.15,-.8,.43);
  for (const z of [2,12.5]) for (const s of sides) for (let i=0; i<14; i++) {
    const r=.39+(i*7%5)*.097;
    frustum(i%3?"stone":"ash",s*(3.2+i*1.07),-.8,z+sin(i)*.19,r*1.4,r*.73,1+r*.46,6,i);
  }

  group("下沉式石铺浅渡");
  for (let i=1; i<channel.length; i++) {
    const [a,u]=channel[i-1], [b,v]=channel[i];
    prism("path",[[-2.5,u,a],[-2.5,v,b],[-2.5,-.8,b],[-2.5,-.8,a]],[5,0,0]);
    // 两侧较高的大卵石露出水面，中央车辙随水位被淹。
    for (const s of sides) for (let j=0; j<6; j++) {
      const t=(j+.5)/6, y=u+(v-u)*t;
      block(j%3?"stone":"chalk",s*2.34,a+(b-a)*t,.32,(a-b)/6-.03,y-.19,y+.093);
    }
  }
  group("果车道与两侧铺地");
  for (let i=1; i<path.length; i++) {
    const [x,y,z]=path[i-1], [a,b,c]=path[i];
    for (const [l,r,mat] of [[-2.5,-2.25,"stone"],[-2.25,2.25,"path"],[2.25,2.5,"stone"]])
      prism(mat,[[x+l,y,z],[x+r,y,z],[a+r,b,c],[a+l,b,c]],[0,-.14,0]);
  }
  for (const [a,b] of [[1,-4],[-4,-14]])
    slab("chalk",-8.35,a,b,13.7,street(a)-.02,street(b)-.02,.13);
  block("chalk",9.4,-.85,14.8,4.9,.35,.48);

  // 以拱脚标高和净宽放出城门、窖门的券石。拱背依托实墙，券脚落在石垛上。
  function arcade(x,z,y,w,d,span,spring,rise,top) {
    const pier=(w-span)/2, n=12;
    for (const s of sides) {
      block("chalk",x+s*(w-pier)/2,z,pier,d,y-.08,top);
      block("stone",x+s*(w-pier)/2,z,pier+.08,d+.19,y-.1,y+.46);
      block("sand",x+s*(span/2+.18),z,.39,d+.21,y+.45,spring);
      block("path",x+s*(span/2+.2),z,.58,d+.31,spring-.16,spring+.03);
    }
    arch("chalk",x,spring,z,span,rise,top,d,n);
    for (const s of sides) for (let i=0; i<n; i++) {
      const p=(j,r)=>[x-(span/2+r)*cos(j*PI/n),spring+(rise+r)*sin(j*PI/n),z+s*d/2];
      prism(i%2?"sand":"path",[p(i,0),p(i+1,0),p(i+1,.39),p(i,.39)],[0,0,s*.14]);
    }
  }
  function windowBay(x,y,z,s,side=false) {
    const pane=(mat,u,v,w,h,offset)=>box(mat,x+(side?s*offset:u),y+v,z+(side?u:s*offset),
      side ? .095 : w,h,side?w:.095);
    pane("timber",0,0,1.19,1.65,.025);
    pane("glass",0,0,.96,1.43,.07);
    pane("oak",0,0,.075,1.47,.101);
    pane("oak",0,.19,1,.078,.11);
    pane("sand",0,-.86,1.37,.15,.15);
  }
  group("东岸拱门与门楼");
  const gate=1.55;
  arcade(gate,-17,1.08,10,5.6,5.6,4.35,2.28,9.45);
  for (const s of sides) {
    for (const k of sides) {
      windowBay(gate+k*1.87,7.98,-17+s*2.8,s);
      block("sand",gate+k*4.79,-17+s*2.62,.55,.59,1.48,9.4);
    }
    const edge=s*18, wall=gate+s*5, x=(edge+wall)/2, width=Math.abs(edge-wall);
    block("chalk",x,-17,width,1.38,1.01,6.16);
    for (const k of sides) slab("roof",x,-17,-17+k*.99,width,6.52,6.13,.19);
    for (let i=1;i<=3;i++) block("sand",wall+(edge-wall)*(i-.18)/3,-17,.76,1.92,1.01,5.94);
  }
  block("timber",gate,-17,10.48,6.05,9.29,9.57);
  const rim=[[-1,-1],[-1,1],[1,1],[1,-1]].map(([x,z])=>[gate+x*5.5,9.57,-17+z*3.28]);
  const peak=s=>[gate+s*2.22,11.53,-17];
  for (const s of sides) {
    const i=s===1?1:3;
    face("roof",[rim[i],rim[(i+1)%4],peak(s),peak(-s)]);
    face("roof",[rim[(i+1)%4],rim[(i+2)%4],peak(s)]);
  }
  face("timber",rim.reverse());
  beam("copper",peak(-1),peak(1),.18,.17);

  group("酒窖与木梁双坡顶");
  const cellar=11.5;
  block("stone",cellar,-6.3,8.5,7.8,.39,.53);
  arcade(cellar,-2.8,.53,8,.55,3.6,2.87,1.43,4.91);
  block("chalk",cellar,-9.8,8,.52,.52,4.91);
  for (const s of sides) {
    block("chalk",cellar+s*3.77,-6.3,.46,6.54,.52,4.88);
    // 门扇沿券脚向内转开，保留中间搬桶的净宽。
    const door=(z,y)=>[cellar+s*1.78,y,-3.15-z];
    const curve=Array.from({length:7},(_,i)=>door(1.77*(1-cos(i*PI/12)),2.85+1.4*sin(i*PI/12)));
    prism("oak",[door(0,.56),door(1.77,.56),...curve.reverse()],[s*.09,0,0]);
    for (const y of [1.03,2.62]) beam("timber",door(0,y),door(1.7,y),.07,.13);
    const x=cellar+s*4.39;
    prism("roof",[[cellar,6.97,-10.46],[x,4.92,-10.46],[x,4.92,-2.14],[cellar,6.97,-2.14]],[0,-.21,0]);
    block("timber",cellar+s*3.8,-6.3,.36,7.82,4.63,4.99);
  }
  for (const z of [-2.8,-9.8])
    prism("chalk",[[cellar-4,4.91,z-.26],[cellar+4,4.91,z-.26],[cellar,6.82,z-.26]],[0,0,.52]);
  for (const z of [-2.4,-5.1,-7.5,-10.19]) {
    block("timber",cellar,z,8.24,.22,4.55,4.83);
    for (const s of sides) beam("timber",[cellar,6.69,z],[cellar+s*4,4.79,z],.18,.23);
    block("timber",cellar,z,.2,.21,4.81,6.69);
  }
  group("酒桶与窖内陈列");
  function cask(x,y,z) {
    for (const [a,b,r,t,mat] of [[0,.57,.42,.5,"oak"],[.57,1.14,.5,.42,"oak"],[.18,.26,.47,.48,"ash"],[.88,.96,.48,.47,"ash"]])
      frustum(mat,x,y+a,z,r,t,b-a,10);
  }
  for (const s of sides) for (const z of [-4.4,-5.68,-6.96,-8.24]) cask(cellar+s*2.72,.53,z);
  for (const x of [8.02,9.06]) cask(x,.48,-1.83);

  group("沿街果市与商屋");
  for (const z of [-4,-10.7]) {
    const base=street(z), x=-12.35, eave=base+7.1;
    block("stone",x,z,7.48,6.08,.28,base+.19);
    block("path",-8.33,z,.56,2.5,base-.15,base+.09);
    block("chalk",x-3.3,z,.39,5.88,base+.18,eave);
    for (const s of sides) {
      block("chalk",x,z+s*2.78,7,.32,base+.18,eave);
      for (const dx of [-2.05,0,2.05]) windowBay(x+dx,eave-1.74,z+s*2.94,s);
      for (const k of sides) {
        windowBay(x+k*1.58,base+1.73,z+s*2.94,s);
        beam("timber",[x+k*3.36,base+5.42,z+s*2.96],[x+k*2.36,base+3.5,z+s*2.96],.14,.15);
      }
      slab("roof",x,z,z+s*3.27,7.72,eave+1.98,eave-.06,.21);
      for (const k of sides) block("timber",x+k*3.42,z+s*2.84,.26,.28,base+.16,eave);
      prism("chalk",[[x+s*3.54,eave,z-2.94],[x+s*3.54,eave,z+2.94],[x+s*3.54,eave+1.84,z]],[-s*.28,0,0]);
    }
    block("chalk",x+3.31,z,.38,5.75,base+3.54,eave);
    for (const k of [-1,0,1]) windowBay(x+3.5,eave-1.72,z+k*1.87,1,true);
    for (const y of [base+3.54,eave]) block("timber",x,z,7.28,6.04,y-.18,y+.01);
    for (const dz of [-2.8,0,2.8]) block("timber",x+3.52,z+dz,.21,.2,base+.17,eave);
    block("chalk",x-2.34,z-.94,.73,.75,eave+.94,eave+2.46);
    block("sand",x-2.34,z-.94,.92,.92,eave+2.45,eave+2.67);
    for (const s of sides) {
      slab("gold",-7,z,z+2.35*s,3.85,base+3.51,base+2.76,.11);
      for (const k of sides) block("timber",-7+k*1.65,z+s*2.14,.115,.115,base-.2,base+2.76);
    }
    block("oak",-5.8,z,.92,3.84,base-.18,base+.92);
    for (let i=-2;i<=2;i++) {
      block("timber",-5.8,z+i*.75,.87,.71,base+.92,base+1.04);
      for (const s of sides) frustum(["gold","banner","plum"][Math.abs(i)],-5.8+s*.185,base+1.04,z+i*.75,.17,.11,.21,6);
    }
  }

  group("果园石墙与树列");
  function tree(x,y,z,r,fruit) {
    frustum("timber",x,y-.1,z,.27*r,.16*r,2.43*r,7);
    for (const s of sides) {
      beam("timber",[x,y+1.29*r,z],[x+s*.72*r,y+2.65*r,z],.19*r,.19*r);
      frustum("leaf",x+s*.65*r,y+2.16*r,z,.65*r,1.06*r,.98*r,7);
      frustum("leaf",x+s*.65*r,y+3.14*r,z,1.06*r,.44*r,1.08*r,7);
      for (const j of sides) frustum(fruit,x+.78*r*s,y+2.78*r,z+.91*r*j,.19*r,.13*r,.28*r,6);
    }
  }
  tree(-4.08,.31,12.86,1.52,"banner");
  for (let i=0;i<4;i++) {
    const z=-3.65-i*2.85, x=3.25+i*.31;
    tree(5.25+i*.12,street(z)-.05,z,.95+i%2*.08,i%2?"gold":"banner");
    const a=[x,street(z+1.425)-.05,z+1.425], b=[x+.31,street(z-1.425)-.05,z-1.425];
    for (const [h,w,d,mat] of [[.34,.36,.81,"path"],[1.07,.15,.14,"oak"]])
      beam(mat,[a[0],a[1]+h,a[2]],[b[0],b[1]+h,b[2]],w,d);
    block("sand",a[0],a[2],.52,.52,a[1]-.09,a[1]+1.3);
    if (i===3) block("sand",b[0],b[2],.52,.52,b[1]-.09,b[1]+1.3);
  }
  for (const x of [10,13.25,16.46]) tree(x,.93,-12.67,1.09,x===13.25?"gold":"banner");

  return {
    title:"晨关城",
    overview:{eye:[20,28,45],target:[0,1.8,-3]},
    routes:[
      {name:"石渡入城",points:[...channel.slice(0,-1).map(([z,y])=>[0,y,Math.min(16.6,z)]),...path.slice(0,-1),[gate,1.1,-21.8]]},
      {name:"果市摊前",points:[[0,.5,-1],[-3.3,.48,-1],[-3.3,.48,-4],[-3.3,.9,-11]]},
      {name:"穿拱入窖",points:[[0,.5,.32],[cellar,.48,.32],[cellar,.48,-2.35],[cellar,.53,-2.55],[cellar,.53,-8.05]]}
    ],
    views:[
      {name:"西岸望浅渡",eye:[0,2,16.6],target:[.4,2.1,-11]},
      {name:"果市檐下",eye:[-1.8,2.15,-1],target:[-7,3.1,-6]},
      {name:"果园望城门",eye:[-.45,2.15,-4],target:[3,4.12,-13.65]},
      {name:"窖内望渡口",eye:[cellar,2.18,-8.05],target:[cellar,1.8,-1]}
    ],
    notes:[
      "石渡宽 5 米，河床最低一段长 3 米。按退水后水深 5 厘米试排，东岸坡面上升 55 厘米。",
      "市街从果市向城门抬高 60 厘米。城门拱跨 5.6 米，酒窖拱跨 3.6 米，酒桶贴内墙排放。",
      "试排到城门后的落脚地。商屋楼上与门楼不开放，汛期水位及封渡时机待定。"
    ]
  };
};
