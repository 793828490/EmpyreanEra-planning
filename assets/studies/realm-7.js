// 听风城西风台。面向城内时北岬驮道从左侧并入，右侧断崖下是海面。
(window.empyreanStudies ??= {})["realm-7"] = function buildWindPass(m) {
  const {group, box, beam, prism, frustum, slab, arch} = m;
  const sides = [-1,1], square = Math.SQRT2, pi = Math.PI;
  const block = (mat,x,z,w,d,lo,hi) => box(mat,x,(lo+hi)/2,z,w,hi-lo,d);
  const terrace = (mat,pts,lo,hi) => prism(mat,pts.map(([x,z])=>[x,hi,z]),[0,lo-hi,0]);
  const pyramid = (mat,x,y,z,a,b,h) => frustum(mat,x,y,z,a*square,b*square,h,4,pi/4);
  group("风台与海岬");
  block("water",24,0,26,56,-5.98,-4.25);
  block("earth",-6,0,40,56,-6,-.28);
  block("grass",-6,0,40,56,-.28,0);
  const coast = [[17,28],[16,19],[18,14],[15,6],[15,-3],[17,-10],[16,-16],[23,-23],[26,-28]];
  for (let k=1;k<coast.length;k++) {
    const a=coast[k-1], b=coast[k], pts=[[14,a[1]],a,b,[14,b[1]]];
    terrace(k%2?"stone":"ash",pts,-5.9,-.34);
    terrace("grass",pts,-.34,0);
    frustum("stone",b[0]+.74,-5.55,b[1]+1.56,1.96,1.09,2.27+k%3*.57,6,k);
  }
  for (const [x,z,r,h] of [[-19,6,6,3.6],[-12,5,5,1.8],[-20,24,4,1.75],[11,15,5,1.6],[18.5,-24,3.8,3.35],[17,-20,2.56,2.1]]) {
    frustum("grass",x,-.12,z,r,r*.32,h,8,.23);
  }
  for (const [x,z,r,h] of [[26,-22,2.2,4.6],[28,-19,1.86,3.28],[22,-12,1.32,2.59]]) {
    frustum("stone",x,-5.72,z,r,r*.48,h,6,.31);
  }
  group("唤风古道与北岬驮道");
  terrace("path",[[-3.1,28],[3.1,28],[3.1,14],[2.5,7],[-2.5,7],[-3.1,14]],-.1,.03);
  terrace("path",[[-26,16.7],[-26,21.3],[-3.1,14],[-2.5,7]],-.1,.03);
  block("path",0,1.5,5,11,-.12,.03);
  block("path",0,-13.75,8,19.5,-.12,.03);
  block("path",8.6,-21,9.2,5,-.13,.03);
  block("path",-5.35,-16.5,2.7,16,-.15,.03);
  block("path",5.35,-11,2.7,8,-.15,.03);
  for (const x of [-1.3,1.3]) block("earth",x,17.52,.17,20.85,.023,.042);
  function fence(x,z,dx,dz,count,base=0) {
    for (let i=0;i<=count;i++) block("timber",x+dx*i,z+dz*i,.18,.18,base,base+1.19);
    for (const y of [base+.4,base+.94]) beam("oak",[x,y,z],[x+dx*count,y,z+dz*count],.12,.16);
  }
  group("坡篱与驿道老树");
  fence(-5,27,-.42,-2.1,5);
  fence(13.6,-25.5,0,2.25,4);
  function tree(x,z,s) {
    frustum("timber",x,0,z,.67*s,.35*s,5.6*s,8);
    for (const [u,v,h,r] of [[-1.7,1,5.9,2.96],[1.9,.1,5.2,2.8],[-1,-1.71,5.84,2.7],[0,0,7.1,3.05]]) {
      const X=x+u*s,Z=z+v*s;
      beam("timber",[x,2.7*s,z],[X,h*s,Z],.43*s,.5*s);
      frustum("leaf",X,(h-1.35)*s,Z,r*s*.39,r*s,1.3*s,7);
      frustum("leaf",X,(h-.05)*s,Z,r*s,.6*r*s,1.66*s,7);
    }
  }
  tree(-9,17,.98); tree(-17,-15,.85); tree(11,-25,.71); tree(6.08,-25.61,.79); tree(21,-25,.73);

  group("石券与拱心石");
  arch("stone",0,3.23,0,6.4,3.2,7.46,4.8,18);
  for (const s of sides) {
    block("stone",3.75*s,0,1.1,4.8,0,7.46);
    const arc=(a,r)=>[r*Math.cos(a),3.23+r*Math.sin(a),s*2.39];
    for (let i=0;i<15;i++) {
      const a=i*pi/15, b=(i+1)*pi/15, r=i===7?3.92:3.71;
      prism(i===7?"chalk":"path",[arc(a,3.19),arc(b,3.19),arc(b,r),arc(a,r)],[0,0,s*(i===7?.29:.18)]);
    }
    for (const j of sides) {
      block("path",j*3.45,s*2.43,.52,.28,0,3.24);
      block("chalk",j*3.45,s*2.45,.72,.37,3.06,3.31);
    }
  }
  group("城墙与门顶走道");
  for (const [x,w,d] of [[-17.75,16,2.7],[0,8.3,4.8],[11.93,4.4,4.8]]) {
    if (x) block("stone",x,0,w,d,0,7.46);
    const i=x?10.165:0, o=x<0?25.75:x>0?14.13:3.735;
    const center=Math.sign(x)*(o+i)/2, span=x?o-i:2*o;
    block("ash",center,0,span,d+.15,7.46,7.65);
    for (const s of sides) {
      if (x>0 && s<0) {
        fence(10.09,-2.22,1.92,0,2,7.65);
        fence(13.95,-.79,0,1.43,2,7.65);
        continue;
      }
      block("stone",center,s*(d/2-.22),span,.48,7.65,8.3);
      const n=Math.round(span/2.04);
      for (let i=0;i<n;i++) block("stone",center+span*((i+.5)/n-.5),s*(d/2-.22),1.24,.5,8.3,8.82);
    }
  }
  for (const y of [8.05,8.59]) beam("oak",[13.95,y,-.79],[13.95,y,-2.22],.12,.16);
  block("stone",-25.55,0,.4,2.4,7.65,8.73);
  for (const x of [-23,-17,-12]) pyramid("ash",x,0,1.15,.89,.52,6.98);
  for (const s of sides) {
    const x=s*6.95;
    group(s<0?"北侧石台与值房":"海侧石台与值房");
    pyramid("ash",x,0,0,3.57,3.48,.54);
    pyramid("stone",x,.54,0,3.48,2.86,6.62);
    pyramid("ash",x,5.8,0,3.06,3.04,.15);
    beam("glass",[x,3.09,3.25],[x,4.31,3.14],.24,.08);
    block("path",x,3.14,.66,.24,4.3,4.47);
    pyramid("ash",x,7.16,0,2.87,3.05,.2);
    block("oak",x,0,6.43,6.43,7.36,7.65);
    for (const j of sides) {
      // 南北向贯通两座值房，北房后方预留登城梯入口。
      const z=j*2.96, entry=s<0 && j<0;
      for (const k of sides) {
        const p=x+2.95*k;
        block("chalk",p,2.25*j,.22,1.46,7.65,11.1);
        block("timber",p,j*1.63,.27,.22,7.65,11.1);
        block("timber",p,z,.32,.32,7.65,11.13);
        beam("timber",[p,9.31,z+j*.12],[x+2.18*k,11,z+j*.12],.17,.18);
        for (const y of [8.22,10.91]) block("oak",x+k*(entry?2.27:1.47),z,entry?1.48:2.94,.34,y,y+.15);
        if (entry) block("chalk",x+k*2.26,z,1.48,.21,7.65,11.1);
        block("timber",x+k*(entry?1.62:.77),z,.18,.29,7.65,11.1);
      }
      if (!entry) {
        block("chalk",x,z,5.89,.21,7.65,11.1);
        for (const u of [-1.54,0,1.54]) {
          const X=x+u, Z=z+.16*j;
          block("glass",X,Z-j*.02,.85,.1,8.39,9.97);
          arch("oak",X,9.46,Z+j*.05,.85,.43,10.04,.12,8);
          for (const k of sides) block("oak",X+k*.435,Z,.087,.15,8.36,10.03);
          block("oak",X,Z+j*.05,.075,.1,8.38,9.89);
          block("oak",X,Z+j*.06,.88,.11,9.02,9.1);
        }
      }
      block("timber",x,z,6.11,.35,10.79,11.12);
      block("timber",x+j*2.95,0,.34,6.03,10.83,11.12);
      for (const u of [-2.6,-1.3,0,1.3,2.6]) block("timber",x+u,j*2.89,.26,1.02,7.02,7.38);
    }
    block("timber",x,0,7.12,7.12,11.1,11.33);
    pyramid("plum",x,11.33,0,3.68,.15,1.88);
    group("双尾风旗");
    frustum("copper",x,13.2,0,.085,.065,2.68,8);
    frustum("gold",x,15.86,0,.145,0,.25,8);
    const hem=(u,v)=>[x+u,15.68+v,.19*Math.sin(1.3*u)];
    for (let i=0;i<5;i++) {
      const edge=a=>hem(a,-.06*a+.13*Math.sin(a*1.32));
      const a=edge(i),b=edge(i+1),drop=([x,y,z])=>[x,y-.92,z];
      prism("plum",[a,b,drop(b),drop(a)],[0,0,.05]);
      if (i===4) for(const k of sides) prism("plum",[k>0?b:drop(b),drop([b[0],b[1]+.46,b[2]]),hem(6.45,k*.51-.75)],[0,0,.05]);
    }
  }

  group("北梯与休整台");
  for (let i=0;i<45;i++) block("stone",-23.9+.34*(i+.5),-4.8,.34,3.4,0,.17*(i+1));
  block("ash",-6.65,-4.67,3.9,3.71,0,7.41);
  block("stone",-6.65,-4.87,3.9,3.31,7.41,7.65);
  for(const z of [-6.46,-3.14]) {
    beam("ash",[-23.9,.54,z],[-8.6,8.19,z],.2,1.19);
    beam("path",[-23.9,1.12,z],[-8.6,8.77,z],.26,.13);
  }
  block("stone",-6.65,-6.44,3.9,.22,7.65,8.78);
  block("stone",-4.84,-4.72,.22,3.44,7.65,8.78);

  // 铺面沿街敞开，二层楼面由后墙、边墙与木梁共同承托。
  function shop(s,z,awning) {
    const x=s*9.94;
    group("商街铺面与货台");
    block("stone",x,z,6.89,7.72,0,.14);
    block("chalk",s*13.15,z,.32,7.68,.14,3.81);
    for (const j of sides) {
      block("chalk",x,z+j*3.69,6.64,.23,.14,3.83);
      for(const u of [3.08,6.54,12.81]) block("timber",s*u,z+j*3.63,.29,.29,0,u===3.08?3.31:3.98);
      beam("timber",[s*3.08,3.22,z+j*3.63],[s*6.55,3.96,z+j*3.63],.21,.21);
      block("oak",x,z+j*2.43,3.8,.97,.14,1.01);
      for (let k=0;k<3;k++) block("sand",x+s*(k-1),z+j*2.43,.85,.71,1.01,1.49);
    }
    for(const k of [-1,0,1]) {
      block("glass",s*12.96,z+k*1.96,.1,1.28,1.22,2.91);
      block("oak",s*12.9,z+k*1.96,.24,1.46,1.13,1.28);
      block("timber",s*12.875,z+k*1.96,.08,.08,1.27,2.92);
      block("timber",s*9.75,z+k*2.52,6.46,.26,3.52,3.92);
    }
    block("timber",s*6.55,z,.3,7.57,3.52,3.91);
    block("timber",s*3.08,z,.26,7.62,3.16,3.43);
    for(let i=0;i<10;i++) prism(i%2?"chalk":awning,[[s*2.85,3.31,z-3.86+i*.772],[s*6.83,4.21,z-3.86+i*.772],
      [s*6.83,4.06,z-3.86+i*.772],[s*2.85,3.16,z-3.86+i*.772]],[0,0,.772]);
    group("商行阁楼");
    block("timber",x,z,7.22,7.74,3.81,4.09);
    block("chalk",x,z,6.97,7.48,4.09,7.01);
    prism("chalk",[[s*6.46,7,z-3.74],[s*6.46,9.82,z],[s*6.46,7,z+3.74]],[s*6.96,0,0]);
    for(const j of sides) {
      slab("slate",x,z+j*3.99,z,7.72,7.06,9.95,.21);
      block("timber",x,z+j*3.68,7.21,.23,4.09,7.04);
      for(const u of [-2,0,2]) {
        block("glass",x+j*3.51,z+u,.12,1,4.82,6.29);
        block("oak",x+j*3.53,z+u,.26,1.19,4.72,4.86);
        block("glass",x+u,z+j*3.75,.86,.13,4.8,6.28);
      }
      for(const v of [-3.6,0,3.6]) block("timber",x+j*3.5,z+v,.26,.25,4.09,v?7.1:9.77);
      block("timber",x+j*3.5,z,.24,7.58,6.72,6.99);
    }
  }
  shop(-1,-12.5,"gold"); shop(-1,-20.5,"plum"); shop(1,-11,"gold");
  group("商街尽头换驮棚");
  block("stone",-1.1,-25.5,7.2,4,0,.12);
  for (const j of sides) {
    for (const x of [-4.43,-1.1,2.23]) block("timber",x,-25.5+j*1.79,.27,.27,.12,4.08);
    block("oak",-1.1,-25.5+j*1.79,7.36,.26,3.82,4.22);
    slab("plum",-1.1,-25.5+j*2.45,-25.5,7.72,4.04,5.45,.23);
    block("chalk",-1.1+j*3.33,-25.5,.19,3.5,.12,3.96);
  }
  block("chalk",-1.1,-27.31,6.63,.16,.12,3.93);
  block("oak",-1.1,-26.25,6.5,.75,.12,.88);
  return {
    title:"听风城",
    overview:{eye:[36,45,66],target:[0,1.8,0]},
    routes:[
      {name:"唤风古道入商街",points:[[0,.03,26],[0,.03,10],[0,.03,0],[0,.03,-21],[11,.03,-21]]},
      {name:"北岬驮道至商行",points:[[-23,.03,18],[-6,.03,12],[-2,.03,10],[0,.03,7],[0,.03,-6],[-4.85,0,-8],[-4.85,.03,-8.5],[-4.85,.03,-20.5],[-6.5,.14,-20.5],[-10,.14,-20.5]]},
      {name:"北梯上风台",points:[[-4.85,0,-8],[-15,0,-7.55],[-24.8,0,-7.55],[-24.8,0,-4.8],[-24.24,0,-4.8],[-8.94,7.65,-4.8],[-6.95,7.65,-4.8],[-6.95,7.65,0],[12,7.65,0],[12.85,7.65,-1.74]]}
    ],
    views:[
      {name:"驮道望门楼",eye:[0,1.68,26],target:[-3,5.5,0]},
      {name:"石拱下望商街",eye:[0,1.68,1.81],target:[-2,3.2,-14]},
      {name:"廊下看铺面",eye:[-4.85,1.68,-19],target:[-12,2,-20.5]},
      {name:"风台眺海岬",eye:[12.85,9.3,-1.74],target:[22,0,-15]}
    ],
    notes:[
      "门外两道合流，过门铺道宽 5 米。拱洞跨 6.4 米，拱顶距路面 6.4 米。",
      "沿北梯上行 45 级，每级高 17 厘米、深 34 厘米。两座值房与门顶走道同在 7.65 米标高。",
      "商行底层与檐廊可进入，阁楼封闭。海岬只试排近岸轮廓，未延伸至岬灯镇。"
    ]
  };
};
