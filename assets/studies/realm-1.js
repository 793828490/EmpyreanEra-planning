// 洛瑟兰城王庭试排。南面接古树根道，主殿通高，两翼由屋后的二层内廊相连。
(window.empyreanStudies ??= {})["realm-1"] = function buildCrown(m) {
  const {group,box,beam,frustum,slab,arch,prism,face}=m;
  const {sin,cos,PI}=Math, signs=[-1,1], floor=1.76, upper=6.16;
  const pairs=(list,join) => list.slice(1).forEach((b,i) => join(list[i],b,i));
  const stack=(x,z,parts) => parts.forEach(([mat,y,w,h,d])=>box(mat,x,y,z,w,h,d));
  const grade=z => Math.min(0,(10-z)*.05);
  const curve=[[-17,34,5],[-15.8,30,5],[-13.3,26,5.55],[-9,22,6.4],[-4.6,19,6.2],[-1.8,16.1,5.7],[-.45,13,5.9],[0,10,6.6],[0,8,7]];
  group("根盘石路与护栏");
  const land=plan => prism("grass",plan.map(([x,z])=>[x,grade(z)-.33,z]),[0,-2,0]);
  land([[-43,10],[-43,-19],[-34,-31],[-17,-36],[17,-36],[34,-31],[43,-19],[43,10]]);
  land([[-43,10],[43,10],[43,16],[28,34],[-28,34],[-43,16]]);
  pairs(curve,([x,z,r],[u,v,t]) => {
    const y=grade(z), h=grade(v);
    prism("path",[[x-r,y,z],[x+r,y,z],[u+t,h,v],[u-t,h,v]],[0,-.24,0]);
    prism("timber",[[x-r-.33,y-.24,z],[x+r+.33,y-.24,z],[u+t+.33,h-.24,v],[u-t-.33,h-.24,v]],[0,-.46,0]);
    for (const s of signs) {
      const a=x+s*r,b=u+s*t;
      beam("chalk",[a,y,z],[b,h,v],.35,.36);
      if (s<0) continue;
      beam("chalk",[a,y+.88,z],[b,h+.88,v],.28,.17);
      for (const k of [.24,.5,.76,1]) box("chalk",a+(b-a)*k,y+(h-y)*k+.48,z+(v-z)*k,k===1 ? .42 : .14,.97,k===1 ? .42 : .14);
    }
  });
  box("chalk",-12,-.69,34,.42,1.02,.42);
  group("浅石台基与朝阶");
  for (const [x,w,front] of [[0,17,4],[-20.65,24.3,1],[20.65,24.3,1]]) {
    const d=front+14.8,z=front-d/2;
    stack(x,z,[["timber",-.23,w+.36,.74,d+.34],["chalk",.84,w,1.4,d],["path",1.65,w,.22,d]]);
  }
  for (let i=0;i<10;i++) {
    const y=(i+1)*.176;
    box("path",0,(y-.44)/2,7.8-i*.4,14,y+.44,.4);
  }
  for (const s of signs) {
    const x=s*7.27;
    prism("chalk",[[x-.27,-.5,8],[x-.27,.32,8],[x-.27,2.08,4],[x-.27,-.5,4]],[.54,0,0]);
    slab("path",x,8,4,.62,.46,2.22,.14);
  }
  group("王庭大门与挑空厅");
  arch("chalk",0,6.36,2,8.2,2.65,9.42,.53,16);
  box("oak",0,9.38,2,16.24,.29,.65);
  box("chalk",0,5.59,-14,16,7.66,.39);
  for (const s of signs) {
    arch("chalk",s*6.05,7.02,2,3.9,2.02,9.42,.49,10);
    for (const x of [s*4.1,s*8]) {
      const top=Math.abs(x)<6 ? 15.74 : 12.96;
      stack(x,2,[["oak",(floor+top)/2,.65,top-floor,.69],["chalk",2.15,1,.78,.98],
        ["gold",2.61,.87,.14,.85],["chalk",6.33,.78,.27,.8]]);
    }
    // 入口两侧的收束帷幔，中央留足通行宽度。
    prism("jade",[[s*3.84,8.4,1.81],[s*2.96,8.4,1.81],[s*3.46,3.51,1.81],[s*3.84,3.51,1.81]],[0,0,.32]);
    prism("jade",[[s*3.84,3.51,1.81],[s*3.46,3.51,1.81],[s*3.07,1.8,1.81],[s*3.84,1.8,1.81]],[0,0,.32]);
    box("gold",s*3.64,3.5,1.96,.57,.14,.39);
    box("oak",s*8,7.39,1,.36,11.26,2);
    box("chalk",s*8,9.62,-4.7,.37,6.92,9.4);
    box("chalk",s*8,11.62,-11.7,.37,2.92,4.6);
    box("timber",s*8,5.97,-7,.51,.38,14.34);
    stack(s*8,-2.33,[["glass",8.22,.45,2.82,2.45],["gold",8.22,.49,2.93,.14]]);
    for (const z of [0,-4.6,-9.4,-14]) box("oak",s*8,7.37,z,.6,11.22,.58);
    for (const x of [s*1.98,s*5.96]) stack(x,-14,[["glass",5.53,2.13,6.18,.47],["gold",5.53,.13,6.22,.51]]);
  }
  group("叶脉花窗与抱架");
  const roof=[[0,19.65],[5.8,14.67],[8,13.25],[9.5,12.92]];
  const leaf=[[0,16.36],[1.68,15.17],[2.95,13.5],[3.56,11.82],[3.65,9.61]];
  for (const z of [2,-14]) {
    const ring=[...leaf,...leaf.slice(1).reverse().map(([x,h])=>[-x,h])];
    prism("glass",ring.map(([x,y])=>[x,y,z-.25]),[0,0,.5]);
    box("gold",0,13,z,.17,6.94,.59);
    for (const s of signs) {
      pairs(leaf,([x,y],[u,v])=>beam("gold",[s*x,y,z],[s*u,v,z],.58,.17));
      for (let i=0;i<3;i++) {
        const y=9.63+i*1.63,u=s*[3.51,3.04,2.1][i];
        const petal=[[0,0],[.3,.96],[.64,1.53],[1,1.73],[.83,.78],[.45,.36]];
        prism("jade",petal.map(([k,h])=>[u*k,y+h,z-.265]),[0,0,.53]);
        pairs([...petal,[0,0]],([k,h],[l,t])=>beam("gold",[u*k,y+h,z],[u*l,y+t,z],.574,.107));
      }
    }
  }
  group("翠瓦主屋与金脊");
  for (const s of signs) pairs(roof,([x,y],[u,v],i)=>{
    const a=s*x,b=s*u;
    prism("jade",[[a,y,3.35],[b,v,3.35],[b,v,-15.35],[a,y,-15.35]],[0,-.28,0]);
    for (const z of [3.35,-15.35]) beam("gold",[a,y-.12,z],[b,v-.12,z],.28,.43);
    if (i===2) return;
    for (const z of [2,-14]) prism("chalk",[[a,9.42,z-.2],[b,9.42,z-.2],[b,v-.28,z-.2],[a,y-.28,z-.2]],[0,0,.4]);
    for (const z of [2,-4.6,-9.4,-14]) prism("oak",[[a,y-.28,z-.23],[b,v-.28,z-.23],[b,v-.62,z-.23],[a,y-.62,z-.23]],[0,0,.46]);
  });
  for (const z of [-4.6,-9.4]) {
    stack(0,z,[["oak",12.76,16,.42,.42],["oak",15.94,.38,6.51,.38]]);
    for (const s of signs) beam("oak",[0,12.8,z],[s*4.37,15.51,z],.29,.36);
  }
  box("gold",0,19.69,-6,.34,.22,18.78);
  for (const z of [3.35,-15.35]) for (const x of [0,9.5,-9.5]) {
    const y=x ? 12.87 : 19.55;
    prism("gold",[[x,y,z-.19],[x+.25,y+.53,z-.19],[x,y+1.46,z-.19],[x-.25,y+.53,z-.19]],[0,0,.38]);
  }
  group("二层内廊与楼板");
  box("oak",0,5.97,-11.7,16,.38,4.6);
  for (const x of [-4,4]) box("oak",x,3.77,-9.55,.47,4.02,.49);
  box("timber",0,5.65,-9.59,16,.29,.36);
  for (let x=-7.5;x<8;x+=1.25) box("oak",x,6.63,-9.57,.17,.94,.17);
  box("gold",0,7.16,-9.57,16,.15,.2);
  for (const s of signs) {
    group("二层内廊与楼板");
    for (const z of [-2.24,-11.76]) box("oak",s*20.13,5.97,z,24.26,.38,5);
    box("oak",s*26.53,5.97,-7,11.46,.38,4.52);
    for (const z of [-4.58,-9.42]) {
      box("timber",s*20,5.62,z,24,.32,.38);
      for (const x of [12,16,20,24,28]) box("oak",s*x,3.61,z,.38,3.7,.38);
    }
    group(s<0 ? "西翼登廊梯" : "东翼登廊梯");
    for (let i=0;i<25;i++) {
      const h=.176*(i+1);
      box("oak",s*(11+i*.4),floor+h/2,-7,.4,h,3.54);
    }
    for (const q of signs) {
      const z=-7+q*1.69;
      for (let k=0;k<=24;k+=4) box("timber",s*(11+k*.4),floor+(k+1)*.176+.47,z,.15,.94,.15);
      beam("gold",[s*11,2.88,z],[s*20.6,7.105,z],.13,.14);
    }
    box("oak",s*14.4,7.12,-9.43,12.8,.17,.18);
    for (let k=0;k<=8;k++) box("oak",s*(8+k*1.6),6.64,-9.43,.16,.96,.16);
    group(s<0 ? "西翼双层木廊" : "东翼双层木廊");
    box("chalk",s*20,6.02,-14,24,8.52,.36);
    box("chalk",s*32,6.02,-7,.38,8.52,14);
    for (const [x,w] of [[16,16],[30,4]]) box("chalk",s*x,8.22,-4.6,w,4.12,.28);
    for (const z of [0,-4.6,-9.4,-14]) box("timber",s*20,10.23,z,24.45,.24,.43);
    for (let k=0;k<=6;k++) {
      const x=s*(8+4*k), c=x+s*2;
      if (k) {
        stack(x,0,[["oak",6.02,.49,8.52,.49],["chalk",2.07,.79,.62,.77],["gold",5.81,.67,.21,.7]]);
        for (const z of [-4.6,-9.4,-14]) box("oak",x,8.21,z,.39,4.1,.41);
        for (const q of signs) beam("oak",[x,10.21,-7+q*7],[x,12.13,-7],.31,.29);
      }
      if (k===6) continue;
      arch("chalk",c,4.57,0,4,1,5.78,.37,8);
      for (const q of signs) beam("oak",[c+q*2,9.22,0],[c+q*1.07,10.2,0],.28,.24);
      stack(c,0,[["chalk",7.04,4,.16,.27],["chalk",2.01,2.94,.5,.68],["leaf",2.38,2.72,.33,.56]]);
      for (const u of [-1.2,-.4,.4,1.2]) box("oak",c+u,6.56,0,.13,.8,.16);
      for (const y of [3.94,8.2]) box("glass",c,y,-14,2.15,2.68,.43);
      if (k!==4) stack(c,-4.6,[["glass",8.29,2.43,2.78,.35],["gold",8.29,.11,2.83,.39]]);
    }
    for (const z of [-2.3,-7,-11.7]) for (const y of [3.94,8.2]) box("glass",s*32,y,z,.46,2.61,2.35);
    group("两翼横脊屋面");
    for (const q of signs) {
      const z=-7+q*7.96;
      prism("jade",[[s*8,12.52,-7],[s*33,12.52,-7],[s*33,10.29,z],[s*8,10.29,z]],[0,-.26,0]);
      beam("gold",[s*33,12.48,-7],[s*33,10.23,z],.25,.31);
      box("oak",s*20.5,10.21,z,25,.26,.31);
    }
    prism("chalk",[[s*31.81,10.28,-14],[s*31.81,10.28,0],[s*31.81,12.26,-7]],[s*.38,0,0]);
    box("gold",s*20.5,12.54,-7,25,.18,.23);
  }
  group("初冠古树与王庭根盘");
  function loft(ribs) {
    face("timber",ribs[0]);
    pairs(ribs,(a,b)=>a.forEach((p,i)=>{
      const j=(i+1)%a.length;
      face("timber",[p,b[i],b[j],a[j]]);
    }));
    face("timber",ribs.at(-1).slice().reverse());
  }
  function root(path) {
    loft(path.map(([x,z,h,r],i)=>{
      const a=path[Math.max(i-1,0)],b=path[Math.min(i+1,path.length-1)],t=Math.atan2(b[0]-a[0],a[1]-b[1]);
      return Array.from({length:9},(_,k)=>[x+cos(t)*r*cos(k*PI/8),grade(z)-.71+(h+.71)*sin(k*PI/8),z+sin(t)*r*cos(k*PI/8)]);
    }));
  }
  frustum("timber",0,-.46,-25.6,10.54,7.14,24.46,14);
  root([[-23,30,.05,.56],[-20.8,24,.86,1.86],[-17.8,18,1.98,2.61],[-18.5,12,2.91,3.55],
    [-24,7,3.66,3.97],[-33,5.6,3.74,3.2],[-37.8,.2,3.6,3.2],[-37.55,-7,3.18,3.27]]);
  root([[6,32,0,1],[9.5,26,1.61,2.2],[12,20,1.95,2.8],[17,14,2.36,3.2],[26,8,2.18,3.58],[37.9,1.3,2.2,3.2]]);
  for (const s of signs) {
    root([[s*14,3,.08,.51],[s*26,3.1,1.14,1.87],[s*37.3,1.86,2.31,2.65],
      [s*38,-9,3.17,3.35],[s*35.6,-19,4.62,3.4],[s*22,-24,5.31,4.9],[0,-25,11.2,7.1]]);
    const limb=[[0,5.2,-25,5.9],[s*6.2,12.5,-25,4.3],[s*12.7,16.2,-23.1,3],[s*18,20.85,-25,1.68]];
    loft(limb.map(([x,y,z,r])=>Array.from({length:10},(_,k)=>[x+r*cos(k*PI/5),y,z+r*sin(k*PI/5)])));
    for (const [x,z,r,y] of [[13,-23,6.3,17],[21,-26,6.9,18.8],[17,-21,5.3,19.1]]) {
      frustum("leaf",s*x,y,z,r*.44,r,r*.61,8);
      frustum("leaf",s*x,y+.61*r,z,r,r*.5,r*.57,8);
    }
    for (const [x,z,r] of [[11,5,1.12],[18,4.54,1.85],[26,6.25,2.2],[33,5.26,1.19],[38,4,2.35],[13,9,1.3],
      [19,15,2.8],[31,18,3.7],[25,26,2.3],[14,17,1.64],[23,20,2.7],[22,9,2.73],[12,14,1.13]]) {
      frustum("leaf",s*x,grade(z)-.64,z,r*1.27,r*.69,1.1*r,8);
    }
  }
  const center=[0,floor,-7], gallery=[26,upper,-2.38];
  return {
    title:"洛瑟兰城",overview:{eye:[-39,43,95],target:[0,5,0]},
    routes:[
      {name:"沿根道入王庭",points:[[-16.6,grade(33),33],...curve.slice(1,-1).map(([x,z])=>[x,grade(z),z]),
        [0,0,8.4],[0,floor,4.4],center]},
      {name:"东梯登廊",points:[center,[10.4,floor,-7],[20.4,upper,-7],[24.5,upper,-7],[26,upper,-5.8],gallery,[12,upper,-2.38]]},
      {name:"过内廊下西梯",points:[gallery,[26,upper,-10.5],[24.8,upper,-11.7],[-23.7,upper,-11.7],
        [-25,upper,-10.4],[-25,upper,-8.3],[-23.7,upper,-7],[-20.4,upper,-7],[-10.4,floor,-7],center,[0,floor,2.7]]}
    ],
    views:[
      {name:"循根见王庭",eye:[-15.8,grade(30)+1.65,30],target:[-7.9,7.12,2]},
      {name:"阶前看花窗",eye:[-4.6,grade(19)+1.65,19],target:[0,8.05,2]},
      {name:"二层长廊",eye:[26,upper+1.65,-2.38],target:[12,upper+1.46,1.15]},
      {name:"内廊望大门",eye:[0,upper+1.65,-11.7],target:[0,8.4,2]}
    ],
    notes:[
      "石路绕过根盘，14 米宽的正阶共 10 级，通往标高 1.76 米的石台。",
      "两翼各有一跑 25 级楼梯，每级高 17.6 厘米、深 40 厘米。二层木廊比大殿地面高 4.4 米。",
      "试排范围为大殿、两翼木廊和庭前石路。古树仅示意根盘和下段树干，王庭以外的城区未开放。"
    ]
  };
};
