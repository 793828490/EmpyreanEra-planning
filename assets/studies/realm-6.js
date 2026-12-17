// 苍穗城魔导学院。庭前石路为零标高，湖岸低 0.6 米，门厅与两翼共用一层台基。
(window.empyreanStudies ??= {})["realm-6"] = function buildAcademy(m) {
  const { group, box, beam, slab, arch, prism, frustum, face } = m;
  const { sin, cos, PI } = Math, sides = [-1, 1], floor = 1.12;
  const strip = (mat, x, z, w, d, base, top) => box(mat, x, (base+top)/2, z, w, top-base, d);
  const pairs = (p, fn) => p.slice(1).forEach((b,i) => fn(p[i], b, i));
  const ring = (a, r, y) => [r*cos(a), y, r*sin(a)];

  group("流霞湖浅岸与稻田");
  strip("earth",0,9,56,36,-2.16,-1.91);
  strip("water",0,25.5,56,3,-1.91,-1.01);
  strip("grass",0,-2,56,14,-1.91,-.08);
  for (const s of sides) {
    strip("water",s*9.5,14.5,2,19,-1.91,-1.01);
    strip("earth",s*19.25,14.5,17.5,19,-1.91,-.83);
    for (const x of [10.75, s<0 ? 20.3 : 17.5, 27.75]) strip("grass",s*x,14.5,.5,19,-.83,-.54);
    const banks = s<0 ? [5,11,18,24] : [5,13,18.5,24];
    pairs(banks, (a,b,i) => {
      strip("grass",s*19.25,a+.2,17.5,.4,-.83,-.55);
      for (const [l,r] of s<0 ? [[11,20.05],[20.55,27.5]] : [[11,17.25],[17.75,27.5]]) {
        const ripe = (i+(l>11?1:0)+(s>0?1:0))%3!==0;
        const n=Math.round(r-l);
        for (let j=0;j<n;j++) strip(ripe?"gold":"grass",s*(l+(j+.5)*(r-l)/n),(a+b+.4)/2,(r-l)/n-.062,b-a-.59,-.83,ripe?-.3:-.46);
      }
    });
    strip("earth",s*19.25,23.9,17.5,.2,-1.55,-.45);
  }
  group("堤渠石路与花圃");
  strip("grass",0,10.5,17,11,-1.91,-.08);
  strip("earth",0,20,17,8,-1.91,-.75);
  slab("grass",0,16,22,17,-.08,-.68,.71);
  strip("grass",0,23,17,2,-.75,-.68);
  for (const [a,b,h,k] of [[8.4,16,0,0],[16,22,0,-.6],[22,24,-.6,-.6]]) {
    slab("path",0,a,b,7.2,h,k,.15);
    for (const s of sides) slab("chalk",s*3.72,a,b,.24,h+.1,k+.1,.21);
  }
  for (const s of sides) {
    strip("stone",s*8.44,10.5,.24,11,-1.7,.04);
    slab("stone",s*8.44,16,22,.24,.04,-.56,1.25);
    strip("stone",s*8.44,23,.24,2,-1.75,-.56);
    for (const z of [6.6,9.1,11.6,14.1,16.6,19.1]) {
      const h = -.1*Math.max(0,z-16);
      strip("leaf",s*6.1,z,2.55,2.35,h-.23,h+.58);
      for (const dz of [-.68,.54]) {
        frustum("leaf",s*4.39,h-.2,z+dz,.34,.46,.62,6);
        frustum("plum",s*4.39,h+.42,z+dz,.29,.16,.21,6);
        frustum("gold",s*4.39,h+.63,z+dz,.09,.04,.07,6);
      }
    }
  }
  group("青晶魔导灯");
  for (const s of sides) {
    const x = s*3.65, z = 13.35, k = .85;
    strip("chalk",x,z,.86,.86,-.16,.66);
    strip("stone",x,z,.99,.99,.66,.99*k);
    const turn = (mat,y,r,t,h) => frustum(mat,x,y*k,z,r*k,t*k,h*k,8);
    turn("copper",.99,.36,.16,.36); turn("timber",1.35,.16,.11,1.05);
    turn("copper",2.4,.18,.48,.22); turn("gold",2.62,.48,.48,.09);
    turn("water",2.71,.18,.39,.48); turn("water",3.19,.39,.18,.47);
    for (let j=0;j<4;j++) strip("copper",x+.27*(j%2?1:-1),z+.27*(j<2?1:-1),.063,.063,2.71*k,3.66*k);
    turn("gold",3.66,.51,.51,.08); turn("copper",3.74,.51,.09,.33); turn("gold",4.07,.11,0,.24);
  }
  group("正阶与门廊");
  strip("stone",0,0,11.22,11.22,-.23,.95);
  strip("stone",0,7,8.1,2.8,-.18,.95);
  strip("path",0,0,11.24,11.24,.95,floor);
  strip("path",0,7.01,8.12,2.78,.95,floor);
  for (let i=0;i<7;i++) strip("chalk",0,11-i*.4,7.2,.4,-.03,.16*(i+1));
  for (const s of sides) {
    const x = s*3.82;
    prism("stone",[[x-.22,-.1,11.2],[x-.22,.56,11.2],[x-.22,1.68,8.4],[x-.22,-.1,8.4]],[.44,0,0]);
    slab("chalk",x,11.2,8.4,.5,.69,1.81,.13);
    strip("stone",x,7,.44,2.8,.95,1.68);
    strip("chalk",x,7,.5,2.8,1.68,1.81);
  }
  // 两扇木门向外打开，扇形高窗的下缘独立于门框。
  group("门厅厚墙与双扇门");
  strip("chalk",0,-5,10.8,.8,floor,9.96);
  for (const s of sides) {
    strip("chalk",s*3.95,5,2.9,.8,floor,9.96);
    strip("chalk",s*5,-2.5,.8,4.2,floor,9.96);
    strip("chalk",s*5,4,.8,1.2,floor,9.96);
    const corner = i => [s*4.6,4.27+1.43*sin(i*PI/12),1.5-1.9*cos(i*PI/12)];
    for (let j=0;j<12;j++) {
      const a=corner(j), b=corner(j+1);
      prism("chalk",[a,b,[b[0],9.96,b[2]],[a[0],9.96,a[2]]],[s*.8,0,0]);
    }
    for (const z of [-5.29,5.29]) {
      strip("chalk",s*4.9,z,.98,.61,floor,9.96);
      for (const h of [1.61,8.95,9.44]) strip("path",s*4.9,z,1.12,.72,h,h+.21);
    }
    strip("path",s*2.65,5.39,.36,.32,floor,5.63);
    strip("timber",s*2.4,5.26,.2,.33,floor,5.65);
    const start = [s*2.39,3.37,5.43], end = [s*2.91,3.37,7.77];
    beam("oak",start,end,.17,4.39);
    for (const y of [1.47,3.42,5.23]) beam("timber",[start[0],y,start[2]],[end[0],y,end[2]],.22,.13);
    for (const t of [.07,.94]) strip("timber",start[0]+s*.52*t,start[2]+2.34*t,.23,.15,1.21,5.47);
    strip("path",s*2.63,5.42,.77,.52,5.52,5.76);
  }
  arch("chalk",0,5.68,5,5,2.44,9.96,.8,20);
  const fan = (i,r,z) => [-r*cos(i*PI/20),5.68+.976*r*sin(i*PI/20),z];
  prism("water",Array.from({length:21},(_,i)=>fan(i,2.5,4.95)),[0,0,.1]);
  for (let i=0;i<20;i++) prism("path",[fan(i,2.5,5.4),fan(i,2.79,5.4),fan(i+1,2.79,5.4),fan(i+1,2.5,5.4)],[0,0,.16]);
  for (let i=2;i<20;i+=2) beam("timber",fan(0,0,5),fan(i,2.53,5),.18,.063);
  for (let i=0;i<20;i++) beam("oak",fan(i,1.72,5.02),fan(i+1,1.72,5.02),.19,.065);
  for (let i=-5;i<=5;i++) strip("path",i*.78,5.48,.3,.23,9.63,9.96);
  strip("timber",0,5,5.32,.98,5.55,5.73);
  strip("chalk",0,5.48,.44,.39,7.99,8.55);

  // 方墙收成圆孔，双层穹面与拱肋逐圈放样。内壁从门厅一直可见到顶心。
  group("穹顶、承托环与金属肋");
  const profile = [[5.31,10.34],[5.04,11.84],[4.45,13.14],[3.3,14.19],[1.77,14.87],[0,15.1]];
  for (let i=0;i<24;i++) {
    const a=i*PI/12, b=(i+1)*PI/12;
    const square = (angle,w,y) => ring(angle,w/Math.max(Math.abs(sin(angle)),Math.abs(cos(angle))),y);
    for (const [y,w,h,mat] of [[9.96,5.59,.18,"path"],[10.14,5.73,.2,"chalk"]]) {
      prism(mat,[square(a,w,y),square(b,w,y),ring(b,4.48,y),ring(a,4.48,y)],[0,h,0]);
    }
    pairs(profile,([r,y],[q,k])=>{
      face("plum",[ring(a,r,y),ring(a,q,k),ring(b,q,k),ring(b,r,y)]);
      const inside=(t,p,v)=>ring(t,p*4.48/5.31,v-.19);
      face("chalk",[inside(a,r,y),inside(b,r,y),inside(b,q,k),inside(a,q,k)]);
      if (i%3===0) beam("oak",inside(a,r,y),inside(a,q,k),.13,.14);
      if (i%2===0) beam("copper",ring(a,r,y),ring(a,q,k),.09,.1);
    });
  }
  frustum("copper",0,15.02,0,.58,.17,.39);
  frustum("gold",0,15.41,0,.17,.3,.28);
  frustum("gold",0,15.69,0,.3,0,.45);
  frustum("gold",0,14.54,0,.24,.76,.31);
  frustum("water",0,13.93,0,0,.24,.61,8);

  function windowBay(x,y,z,depth,shutters) {
    const top = y+1.67;
    const pane=[[x-.84,y,z-depth/2],[x+.84,y,z-depth/2]];
    for (let i=0;i<=8;i++) pane.push([x+.84*cos(i*PI/8),top+.7*sin(i*PI/8),z-depth/2]);
    prism("glass",pane,[0,0,depth]);
    strip("oak",x,z,.074,depth+.08,y,top+.7);
    strip("oak",x,z,1.7,depth+.09,top-.05,top+.04);
    strip("path",x,z,2,depth+.26,y-.14,y);
    if (shutters) for (const s of sides) strip("slate",x+s*1.15,z,.47,depth+.04,y,top+.05);
  }
  group("厅内高窗");
  for (const x of [-2.8,0,2.8]) for (const y of [1.96,6.63]) windowBay(x,y,-5,.92,false);
  for (const s of sides) {
    group(s<0?"西翼连拱与柱廊":"东翼连拱与柱廊");
    const x = s*15.52;
    strip("stone",s*15.74,-.72,20.24,10.62,-.23,.95);
    strip("path",s*15.74,-.72,20.24,10.62,.95,floor);
    strip("chalk",x,-.66,20.24,.48,floor,5.94);
    strip("chalk",x,-5.22,20.24,.44,floor,9.6);
    strip("chalk",s*25.44,-3.02,.4,4.36,floor,5.94);
    strip("stone",s*25.44,1.58,.32,4.21,floor,1.94);
    strip("chalk",s*25.44,1.58,.44,4.24,1.94,2.1);
    strip("path",x,-.72,20.24,9.8,5.94,6.18);
    for (let i=0;i<=5;i++) {
      const p=s*(5.4+i*4);
      strip("chalk",p,3.85,.62,.68,floor,5.94);
      for (const h of [1.12,4.04]) strip("path",p,3.85,.9,.94,h,h+.24);
      if (i===5) continue;
      arch("chalk",p+s*2,4.27,3.85,3.38,1.35,5.94,.68,10);
      windowBay(p+s*2,1.86,-.66,.56,false);
    }
    strip("stone",s*15.52,4.43,20.16,.22,floor,1.4);
    group(s<0?"西翼双坡屋与高窗":"东翼双坡屋与高窗");
    strip("chalk",x,3.86,20.24,.54,6.18,9.6);
    strip("chalk",s*25.44,-.63,.4,9.1,6.18,9.6);
    for (const end of [s*5.4,s*25.24]) prism("chalk",[[end,9.6,-5.44],[end,9.6,4.13],[end,11.4,-.65]],[s*.4,0,0]);
    for (const [y,z] of [[1.86,-3.06],[6.68,-3.06],[6.68,1.59]]) {
      strip("glass",s*25.44,z,.5,1.57,y,y+2.12);
      strip("oak",s*25.44,z,.56,.09,y,y+2.12);
      strip("path",s*25.44,z,.68,1.85,y-.14,y);
    }
    for (let i=0;i<5;i++) {
      const p=s*(7.4+4*i);
      windowBay(p,6.68,3.86,.63,true);
      for (const y of [1.86,6.68]) windowBay(p,y,-5.22,.54,false);
    }
    for (const d of sides) {
      const z=-.65+d*5.39;
      slab("slate",s*15.75,-.65,z,20.7,11.64,9.59,.27);
      strip("oak",s*15.75,z,20.7,.23,9.29,9.58);
    }
    strip("slate",s*15.75,-.65,20.76,.39,11.5,11.8);
  }
  const hall = [0,floor,1.5];
  return {
    title:"苍穗城",
    overview:{eye:[22,32,65],target:[0,2.6,6.8]},
    routes:[
      {name:"沿湖堤登阶进门厅",points:[[0,-.6,23.4],[0,-.6,22],[0,0,16],[0,0,11.6],[0,floor,8.8],hall]},
      ...sides.map(s=>({name:s<0?"门厅至西廊":"门厅至东廊",points:[hall,[s*23.4,floor,1.5]]}))
    ],
    views:[
      {name:"堤上望学院",eye:[0,1.05,23.4],target:[-6.85,5.02,3.25]},
      {name:"青晶灯下",eye:[0,1.46,17.9],target:[0,4.9,4]},
      {name:"门厅仰望穹顶",eye:[0,2.77,3.91],target:[0,10,-.1]},
      {name:"西廊望庭前",eye:[-17.95,2.77,1.5],target:[-1.9,3,8.25]}
    ],
    notes:[
      "湖岸至庭前石路的高差为 60 厘米，缓坡长 6 米。双灯之间接七级台阶，每级高 16 厘米、深 40 厘米。",
      "门厅四壁厚 80 厘米，顶上的承托环内径 8.96 米。两翼各有五跨连拱，柱身之间净宽 3.38 米。",
      "可走入穹顶下的门厅，转往东西两廊。教室、楼上和湖田不在本次通行范围内。"
    ]
  };
};
