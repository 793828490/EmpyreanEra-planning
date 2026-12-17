// 天晷城斗兽场试排。按四个主券、二十八个浅龛分跨，统一在局部切向和径向上放样。
(window.empyreanStudies ??= {})["realm-3"] = function buildArena(m) {
  const {group,box,beam,frustum,prism,face} = m;
  const {PI,sin,cos} = Math, deg=PI/180, stretch=1.16, sides=[-1,1];
  const range = n => Array.from({length:n},(_,i)=>i);
  const bays = range(4).flatMap(i=>[0,15,25,35,45,55,65,75].map(a=>a+i*90));
  const edges = bays.map(a=>a+(a%90 ? 5 : 10));
  const frame = a => {
    const s=sin(a*deg), c=cos(a*deg);
    return (x,y,r)=>[stretch*(x*c+r*s), y, r*c-x*s];
  };
  const axis = (a,r,y=0) => frame(a)(0,y,r);
  const block = (p,mat,l,r,b,t,i,o) => prism(mat,[p(l,b,i),p(r,b,i),p(r,b,o),p(l,b,o)],[0,t-b,0]);

  // 券洞两端同一截面。环廊内的横券用斜顶承接上方逐排抬升的坐席。
  function vault(p,mat,w,spring,rise,cap,i,o,n=8) {
    const top = typeof cap==="function" ? cap : ()=>cap;
    const knot = k => [-w*cos(k*PI/n),spring+rise*sin(k*PI/n)];
    for (let k=0;k<n;k++) {
      const [x,y]=knot(k), [u,v]=knot(k+1);
      face(mat,[p(x,y,o),p(u,v,o),p(u,top(u),o),p(x,top(x),o)]);
      face(mat,[p(x,top(x),i),p(u,top(u),i),p(u,v,i),p(x,y,i)]);
      face(mat,[p(x,y,i),p(u,v,i),p(u,v,o),p(x,y,o)]);
      if (typeof cap==="function") face(mat,[p(x,top(x),o),p(u,top(u),o),p(u,top(u),i),p(x,top(x),i)]);
    }
    if (typeof cap==="number") face(mat,[p(-w,cap,o),p(w,cap,o),p(w,cap,i),p(-w,cap,i)]);
    for (const s of sides) face(mat,[p(s*w,spring,s>0?o:i),p(s*w,spring,s>0?i:o),
      p(s*w,top(s*w),s>0?i:o),p(s*w,top(s*w),s>0?o:i)]);
  }

  group("广场与场地");
  prism("chalk",edges.map(a=>axis(a,39)),[0,-.86,0]);
  const rim=[-40,-30,-20,-10,10,20,30,40].map(a=>axis(a,39));
  for (const [k,A] of rim.slice(0,-1).entries()) {
    const B=rim[k+1];
    prism("chalk",[A,B,[B[0],0,58],[A[0],0,58]],[0,-.86,0]);
  }
  prism("sand",edges.map(a=>axis(a,13.43,.025)),[0,-.11,0]);
  for (const r of [6.5,12.2,18.2]) for (let k=-9;k<9;k++) {
    const step=(93+.55*r)*deg/9, pave=(b,d)=>[d*sin(b*step),.018,34.8+d*cos(b*step)];
    prism("roof",[pave(k,r),pave(k+1,r),pave(k+1,r+.56),pave(k,r+.56)],[0,-.05,0]);
  }
  group("广场树池");
  frustum("path",-20,0,47,4.12,4.12,.44,16);
  frustum("grass",-20,.44,47,3.81,3.81,.09,16);
  frustum("timber",-20,.53,47,.89,.51,5.8,7);
  for (const [x,h,z,r] of [[-21,7.2,49,3.3],[-17,6.1,47,3],[-22.6,6.8,45,3.8],[-19.7,9.2,46,3.9]]) {
    beam("timber",[-20,3,47],[x,h+.6,z],.45,.49);
    frustum("leaf",x,h-.94,z,r*.52,r,1.54,7);
    frustum("leaf",x,h+.60,z,r,r*.36,r*.55,7);
  }

  for (const a of bays) {
    const main=a%90===0, stair=a%90===45, p=frame(a);
    const h=(main?10:5)*deg, S=sin(h), C=cos(h);
    const wedge=(mat,i,o,low,high)=>prism(mat,[p(-i*S,low,i*C),p(i*S,low,i*C),
      p(o*S,low,o*C),p(-o*S,low,o*C)],[0,high-low,0]);
    const cheeks=(mat,w,i,o,base,top)=>{
      for(const s of sides) prism(mat,[p(s*w,base,i*C),p(s*i*S,base,i*C),
        p(s*o*S,base,o*C),p(s*w,base,o*C)],[0,top-base,0]);
    };
    group("双层石券与浅龛");
    wedge("sand",33.1,33.9,main?6.3:0,11.93);
    for (const upper of [false,true]) {
      const w=main?3.57:1.94;
      const base=upper?6.3:0, cap=upper?11.93:6.3;
      const spring=upper?8.78:3.07, rise=main?2.43:1.89;
      const start=main&&!upper?33.1:33.9;
      cheeks("chalk",w,start,35,base,cap);
      vault(p,"chalk",w,spring,rise,cap,start*C,35*C,main?12:8);
      if (main) {
        for (const s of sides) block(p,"path",s*w-.29,s*w+.29,spring-.13,spring+.14,35*C-.05,35*C+.26);
        const rim=(j,d,r)=>p(-(w+d)*cos(j*PI/12),spring+(rise+d)*sin(j*PI/12),35*C+r);
        for(let j=0;j<12;j++) {
          face("path",[rim(j,0,.17),rim(j+1,0,.17),rim(j+1,.27,.17),rim(j,.27,.17)]);
          face("path",[rim(j,0,0),rim(j+1,0,0),rim(j+1,0,.17),rim(j,0,.17)]);
          face("path",[rim(j,.27,.17),rim(j+1,.27,.17),rim(j+1,.27,0),rim(j,.27,0)]);
        }
        block(p,"path",-.24,.24,spring+rise-.08,spring+rise+.38,35*C-.02,35*C+.26);
      }
    }
    wedge("path",33.05,35.32,6.13,6.46);
    wedge("path",33.05,35.34,11.93,12.32);
    if (main || stair) {
      group("席后垂旗");
      const r=33.1*C-.13;
      block(p,"gold",-1.24,1.24,11.32,11.46,r-.09,r+.17);
      for (const s of sides) prism("banner",[p(0,11.36,r),p(s,11.36,r),p(s,7.96,r),p(0,8.84,r)],
        [stretch*sin(a*deg)*.07,0,cos(a*deg)*.07]);
    }

    // 四条径向入口让出前排，门洞上方接回最后六排。每个主券内还有一道落柱横券。
    if (main) {
      group("四向入场券洞");
      cheeks("path",2.53,24.4,26,0,4.2);
      vault(p,"path",2.53,2.54,1.23,4.2,24.4*C,26*C,10);
      wedge("chalk",25.2,26,4.2,4.55);
      wedge("chalk",24.4,24.71,4.2,5.07);
      for (const s of sides) {
        block(p,"chalk",s*3.65-.4,s*3.65+.4,0,5.65,28.69,29.49);
        const g=frame(a+s*10), rail=(r,y)=>g(0,y+.24,r);
        const ends=[rail(13.6,.35),rail(20.8,3.15),rail(22.8,3.15),rail(24.4,3.85)];
        for(let k=0;k<3;k++) beam("chalk",ends[k],ends[k+1],.29,1.22);
      }
      vault(p,"chalk",3.25,3.05,1.92,5.65,28.72,29.46);
    }

    // 坐席和楼梯共用一条连续断面。最外五排底面按斜度放样，压在环廊横券上。
    group(stair?"四处登席石阶":"分区看台");
    const q=(r,y,s)=>p(s*r*S,y,r*C);
    const strip=(mat,r,y,u,v)=>face(mat,[q(r,y,-1),q(u,v,-1),q(u,v,1),q(r,y,1)]);
    const soffit=r=>r<=26?4.04:Math.min(5.65,4.04+(r-26)*.4025);
    let last=main?4.04:0;
    function tread(mat,i,o,y) {
      const solid=o<26.001;
      const u=solid?0:soffit(i), v=solid?0:soffit(o);
      strip(mat,i,last,i,y);
      strip(mat,i,y,o,y);
      for (const s of sides) {
        // 相邻坐席的断面一致，仅在进场口和楼梯两侧封边。
        const edge=a%90+s*5;
        const openSide=stair || edge===40 || edge===50 || (solid && (edge===10 || edge===80));
        if (o>30.01 || !openSide) continue;
        const end=[q(i,u,s),q(i,y,s),q(o,y,s),q(o,v,s)];
        face(mat,s>0?end:end.reverse());
      }
      last=y;
    }
    const count=stair?18:9, step=7.2/count;
    for(const tier of [0,1]) for(let j=0;j<count;j++) {
      const r=(tier?22.8:13.6)+j*step, y=tier*3.15+(j+1)*3.15/count;
      if (main && r<25.99) continue;
      if (tier && !j) tread("path",20.8,22.8,3.15);
      tread(stair?"stone":j%3===0?"path":"chalk",r,r+step,y);
    }
    if (!main) {
      strip("path",26,0,13.6,0);
      strip("path",26,4.04,26,0);
    }
    strip("chalk",30,5.65,26,4.04);
    tread("path",30,33.1,6.3);
    strip("path",33.1,6.3,33.1,5.65);
    strip("path",33.1,5.65,30,5.65);
  }

  for (const [k,a] of edges.entries()) {
    const p=frame(a);
    group("环廊承重横券");
    const transverse=(u,y,r)=>p(r,y,29.56-u);
    const cap=u=>Math.min(5.81,4.32+(3.56-u)*.4375);
    block(p,"chalk",-.34,.34,0,4.68,25.85,26.83);
    block(p,"chalk",-.34,.34,0,5.81,32.29,33.21);
    vault(transverse,"chalk",2.73,2.91,1.34,cap,-.31,.31,6);

    group("外墙扶壁与檐带");
    block(p,"chalk",-.51,.51,0,12.44,34.58,35.52);
    for (const y of [0,6.06,11.99]) block(p,"path",-.69,.69,y,y+.58,34.68,35.69);
    block(p,"chalk",-.39,.39,6.3,11.93,32.79,33.38);
    if (a%90===10 || a%90===80 || a%90===30 || a%90===60) {
      group("朱红长旗");
      block(p,"gold",-.99,.99,8.53,8.65,35.58,35.77);
      block(p,"gold",-.13,.13,8.42,8.74,35.48,35.79);
      for (const s of sides) for(const gold of [true,false]) {
        const w=s*(gold?.86:.75), bottom=gold?2.48:2.76, r=gold?35.61:35.67;
        prism(gold?"gold":"banner",[p(0,8.54,r),p(w,8.54,r),p(w,bottom,r),p(0,bottom+.99,r)],
          [stretch*sin(a*deg)*.06,0,cos(a*deg)*.06]);
      }
    }
    if (k%4===0) {
      group("檐顶风旗");
      block(p,"copper",-.069,.069,12.57,14.97,35.04,35.18);
      prism("banner",[p(0,14.79,35.1),p(2.95,14.15,35.1),p(0,14.02,35.1)],
        [stretch*sin(a*deg)*.06,0,cos(a*deg)*.06]);
    }
  }

  const stairs = (r,y)=>axis(45,r*cos(5*deg),y);
  return {
    title:"天晷城",
    overview:{eye:[52,79,109],target:[0,3,8]},
    routes:[
      {name:"朱旗下贯穿斗兽场",points:[[-9,0,55],[0,0,44],[0,0,35],[0,0,13.6],[0,.025,0],[0,0,-13.6],[0,0,-37]]},
      {name:"环廊至东门",points:[...range(10).map(k=>axis(k*10,31.2)),axis(90,37)]},
      {name:"场心登上看台",points:[[0,.025,0],stairs(13.2,0),stairs(20.4,3.15),stairs(22.4,3.15),
        stairs(29.6,6.3),...[45,35,25,15,5,0].map(a=>axis(a,31.4,6.3))]}
    ],
    views:[
      {name:"广场望朱旗",eye:[-9,1.65,55],target:[-4,6.02,32]},
      {name:"穿券入场",eye:[0,1.65,38.9],target:[0,3.9,20]},
      {name:"环廊转角",eye:axis(30,31.2,1.65),target:axis(54,30,2.45)},
      {name:"高席回望",eye:axis(25,31.4,7.95),target:[0,2,0]}
    ],
    notes:[
      "正门与广场齐平。底层四道主券通向场心，其余二十八处浅拱龛保留实墙。",
      "看台分上下两区，各九排。每排对应两级踏步，级高 17.5 厘米，登顶标高 6.3 米。",
      "试排范围含广场、底层环廊与露天看台。上层拱龛和檐顶未设通路。"
    ]
  };
};
