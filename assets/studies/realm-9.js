(window.empyreanStudies ??= {})["realm-9"] = function buildAmber(m) {
  const {group,box,beam,frustum,prism,arch,face} = m;
  const {PI,cos,sin} = Math;
  const polar = (x,y,z,r,t) => [x+r*sin(t),y,z+r*cos(t)];
  // 从正南面开始砌筑环墙，门洞一侧单独起拱。
  function masonry(mat,x,y,z,ri,ro,h,n,door=false,shift=0) {
    for(let i=+door;i<n;i++) {
      const a=(2*i-1)*PI/n+shift, b=a+2*PI/n;
      prism(mat,[polar(x,y,z,ri,a),polar(x,y,z,ro,a),polar(x,y,z,ro,b),polar(x,y,z,ri,b)],[0,h,0]);
    }
  }
  group("断日驼道与井前铺地");
  const wx=1,wz=10;
  function paving(mat,l,r,n,s,y,h) {
    // 井口贯穿地坪与路基，边框压在井壁之下。
    const hole=1.1;
    for(const [a,b,c,d] of [[l,wx-hole,n,s],[wx+hole,r,n,s],[wx-hole,wx+hole,n,wz-hole],[wx-hole,wx+hole,wz+hole,s]]) {
      box(mat,(a+b)/2,y-h/2,(c+d)/2,b-a,h,d-c);
    }
  }
  paving("sand",-17,17,-18.5,18.5,0,.92);
  box("earth",0,-.96,0,34,.08,37);
  box("path",-6,-.045,0,6.2,.13,36.98);
  paving("path",-2.9,13.54,-5.57,18.47,.02,.12);
  for(const x of [-8.87,-3.13]) box("oak",x,.02,0,.15,.06,36.94);
  for(let i=0;i<13;i++) {
    const z=1.16+i*1.35, l=Math.abs(z-wz)<1.6?2.55:-2.86;
    box("sand",(11.6+l)/2,.021,z,11.6-l,.018,.065);
  }
  for(const x of [3.91,8.99]) box("sand",x,.025,9.42,.13,.03,18.12);
  group("城外沙丘");
  for(const [x,z,w,d,h] of [[-15,-11.8,1.96,6.45,2.1],[-15.3,-16.3,1.64,2.11,2.65],[14.93,-11.1,2.03,7.3,2.38],[15.37,-6.07,1.53,4,1.54]]) {
    for(let i=0;i<10;i++) {
      const a=i*PI/5,b=(i+1)*PI/5;
      const toe=t=>[x+w*sin(t),-.04,z+d*cos(t)];
      const crest=t=>[x+w*(.3*sin(t)-.28),h*(.86+.12*cos(t)),z+d*(.54*cos(t)-.18)];
      face("earth",[toe(a),toe(b),crest(b),crest(a)]);
      face("sand",[crest(a),crest(b),[x-.3*w,h,z-.12*d]]);
    }
  }
  group("驼道石拱门");
  const gateZ=-4.2;
  arch("sand",-6,3.5,gateZ,6,3,7.12,2.1,18);
  for(const x of [-10.25,-1.75]) {
    box("sand",x,3.56,gateZ,2.5,7.12,2.1);
    box("earth",x,.35,gateZ,2.72,.7,2.36);
    box("path",x,3.39,gateZ,2.7,.22,2.35);
  }
  for(const s of [-1,1]) {
    const z=gateZ+s*1.045;
    for(let i=0;i<15;i++) {
      const p=(r,k)=>[-6-r*cos(k*PI/15),3.5+r*sin(k*PI/15),z];
      const r=i===7?3.58:3.4;
      prism(i%2 ? "path" : "oak",[p(2.98,i),p(2.98,i+1),p(r,i+1),p(r,i)],[0,0,s*.16]);
    }
    for(const x of [-9.21,-2.79]) box("path",x,2,z,.42,2.62,.29);
  }
  box("oak",-6,7.27,gateZ,11.36,.3,2.48);
  box("path",-6,7.52,gateZ,11.64,.2,2.65);
  for(let i=0;i<10;i++) box("sand",-10.95+1.1*i,7.91,gateZ,.64,.58,2.09);
  box("earth",-14.23,2.24,gateZ,5.46,4.48,1.65);
  box("sand",-14.21,4.61,gateZ,5.56,.26,1.88);
  box("earth",-.24,2.8,-4.15,.55,5.6,1.91);
  group("三跨商廊");
  for(const z of [.64,-4.7]) for(let i=0;i<4;i++) {
    const x=4.3*i;
    box("earth",x,.22,z,.9,.44,.9);
    frustum("chalk",x,.44,z,.36,.3,2.58,8,PI/8);
    frustum("oak",x,3.02,z,.31,.48,.2,8,PI/8);
    box("path",x,3.31,z,.87,.18,.89);
    box("sand",x,4.55,z,.6,2.3,.68);
    if(i<3) arch("sand",x+2.15,3.4,z,3.7,1.72,5.7,.68);
    if(z>0) box("earth",x,5.4,-2.03,.57,.6,4.66);
  }
  box("oak",6.45,5.83,-2.03,14.16,.26,6.63);
  box("path",6.45,6.08,-2.03,14.42,.24,6.92);
  box("sand",6.45,6.42,1.13,14.11,.44,.4);
  // 主穹内外两层共用分圈，圆厅内部仰视也能读出拱壳。
  function cupola(x,y,z,r,h,n) {
    const cross=[[r,0],[r*.94,.36*h],[r*.76,.68*h],[r*.42,.92*h],[.12,h],[.12,h-.15],[r*.4,.92*h-.15],[r*.71,.68*h-.15],[r*.87,.36*h-.15],[r*.91,0]];
    for(let i=0;i<n;i++) {
      const point=(k,j)=>polar(x,y+cross[k][1],z,cross[k][0],j*2*PI/n);
      for(let k=0;k<cross.length;k++) {
        const b=(k+1)%cross.length;
        face(k<4?"jade":"chalk",[point(k,i),point(k,i+1),point(b,i+1),point(b,i)]);
      }
    }
    frustum("gold",x,y+h-.19,z,.27,.15,.32,8);
    frustum("copper",x,y+h+.13,z,.14,0,r*.12,8);
  }
  group("小穹顶和廊顶基座");
  for(const x of [1.53,11.37]) {
    box("sand",x,6.97,-2.03,3.3,1.54,3.28);
    box("path",x,7.84,-2.03,3.59,.2,3.57);
    for(const s of [-1,1]) box("glass",x+s*.59,7.01,-.387,.45,.8,.05);
    cupola(x,7.94,-2.03,1.55,1.24,12);
  }
  group("穹厅环墙及南门");
  const cx=6.45,cz=-11.54;
  masonry("path",cx,0,cz,5.94,6.47,10.48,10,true);
  masonry("oak",cx,0,cz,5.8,6.61,.64,10,true);
  const doorwayZ=cz+6.205*cos(PI/10);
  arch("path",cx,3.34,doorwayZ,3.65,1.73,10.48,.504,14);
  for(const s of [-1,1]) {
    box("sand",cx+s*1.92,5.24,doorwayZ,.21,10.48,.54);
    box("oak",cx+s*1.91,1.66,doorwayZ,.27,3.32,.72);
    box("oak",cx+s*1.91,3.33,doorwayZ,.39,.22,.78);
  }
  for(let i=0;i<14;i++) {
    const p=(k,u)=>[cx-(1.825+u)*cos(k*PI/14),3.34+(1.73+u)*sin(k*PI/14),doorwayZ-.32];
    prism(i%2?"sand":"oak",[p(i,-.03),p(i+1,-.03),p(i+1,.25),p(i,.25)],[0,0,.64]);
  }
  masonry("oak",cx,7.44,cz,5.88,6.61,.23,10);
  for(let i=0;i<10;i++) {
    const [x,y,z]=polar(cx,0,cz,5.83,(2*i+1)*PI/10);
    frustum("sand",x,y,z,.24,.18,7.49,8);
    frustum("oak",x,7.18,z,.21,.37,.27,8);
  }
  for(let i=0;i<10;i++) for(const offset of [-.87,.87]) {
    const t=i*PI/5;
    for(const [r,mat,w,h] of [[6.16,"oak",1.07,1.68],[6.195,"glass",.77,1.39],[5.64,"oak",1.06,1.68],[5.6,"glass",.78,1.4]]) {
      const [x,y,z]=polar(cx,8.98,cz,r,t);
      box(mat,x+offset*cos(t),y,z-offset*sin(t),w,h,.05,t);
    }
  }
  frustum("path",cx,-.02,cz,6,6,.052,10);
  box("sand",cx,0,-5.73,3.6,.056,.38);
  group("青釉穹顶");
  masonry("gold",cx,10.22,cz,5.67,6.64,.34,10);
  masonry("jade",cx,10.56,cz,5.63,6.57,.2,10);
  cupola(cx,10.76,cz,6.21,4.36,20);
  group("汲水井台");
  masonry("earth",wx,-.85,wz,1.05,1.59,.87,14);
  for(const [mat,y,h,shift] of [["earth",.02,.32,0],["sand",.34,.33,PI/14],["copper",.67,.24,0]]) masonry(mat,wx,y,wz,1.18,1.62,h,14,false,shift);
  masonry("chalk",wx,.91,wz,1.12,1.7,.22,14,false,PI/14);
  frustum("water",wx,-.8,wz,1.08,1.08,.64,16);
  for(const s of [-1,1]) {
    const x=wx+s*1.4;
    box("timber",x,2.15,wz,.21,2.04,.23);
    box("oak",x,1.28,wz,.33,.3,.33);
    beam("timber",[x,2.51,wz],[x-s*.54,3.09,wz],.15,.14);
  }
  box("timber",wx,3.18,wz,3.52,.22,.28);
  box("ash",wx,2.98,wz,.16,.51,.18);
  beam("oak",[wx-.18,2.72,wz],[wx+.18,2.72,wz],.46,.43);
  box("timber",wx,1.24,wz-.18,.046,3,.05);
  function jar(x,y,z,r) {
    frustum("roof",x,y,z,r*.72,r,r*1.24,8);
    frustum("copper",x,y+r*1.24,z,r,r*.45,r*.63,8);
    frustum("timber",x,y+r*1.87,z,r*.57,r*.58,r*.24,8);
  }
  jar(2.84,.02,10.68,.34);
  group("市集木架与棚布");
  function stall(x,z,s,color) {
    for(const j of [-1,1]) {
      const edge=x+j*s*1.55, h=3.96+j*.39;
      for(const k of [-1,1]) {
        box("timber",edge,h/2,z+k*2.29,.16,h,.16);
        beam("oak",[edge,h-.57,z+k*2.29],[edge,h-.07,z+k*1.7],.12,.12);
      }
      box("timber",edge,h,z,.21,.19,4.84);
      beam("timber",[x-s*1.64,3.58,z+j*2.29],[x+s*1.64,4.41,z+j*2.29],.14,.19);
    }
    for(const [a,b,c,d] of [[-1.86,3.68,0,4.15],[0,4.15,1.83,4.6]]) {
      prism(color,[[x+s*a,b,z-2.44],[x+s*c,d,z-2.44],[x+s*c,d,z+2.44],[x+s*a,b,z+2.44]],[0,-.065,0]);
    }
    box(color,x-s*1.83,3.53,z,.06,.3,4.88);
    box("gold",x-s*1.838,3.37,z,.08,.08,4.91);
    box("oak",x-s*.45,.48,z,1.15,.96,3.47);
    box("timber",x-s*.45,1,z,1.35,.13,3.61);
    jar(x-s*.47,1.065,z-.74,.34);
    for(const j of [.23,1.11]) frustum(j<1?"gold":"path",x-s*.5,1.065,z+j,.39,.16,.45,8);
  }
  box("earth",16.16,2.36,9.27,.52,4.72,17.85);
  box("sand",16.16,4.8,9.27,.75,.16,18);
  ["banner","chalk","gold"].forEach((color,i)=>stall(14.05,3.91+i*5.4,1,color));
  for(const s of [-1,1]) for(let i=0;i<2;i++) stall(-6+s*4.12,-8.4-i*5.59,s,["chalk","roof","gold"][i+(s>0)]);
  group("枣椰树与花圃");
  function palm(x,y,z,h) {
    frustum("timber",x,y,z,.37,.23,h,8);
    for(let i=0;i<12;i++) {
      const t=i*PI/6, r=i%2?2.78:2.19;
      const tip=polar(x,y+h+(i%2?-.87:.28),z,r,t), base=[x,y+h-.15,z];
      const l=polar(x,y+h+.64,z,r*.56,t-.28), b=polar(x,y+h+.64,z,r*.56,t+.28);
      const u=polar(x,y+h+.5,z,r*.83,t-.12),v=polar(x,y+h+.5,z,r*.83,t+.12);
      for(const p of [[base,l,b],[l,u,v,b],[u,tip,v]]) prism(i%2?"leaf":"grass",p,[0,-.093,0]);
    }
    frustum("gold",x,y+h-.62,z,.26,.51,.52,7);
  }
  box("earth",-13.72,.71,7.54,6.51,1.42,21.73);
  box("path",-13.72,1.5,7.54,6.55,.16,21.82);
  box("leaf",-13.77,1.67,7.54,6.13,.18,21.39);
  for(let i=0;i<4;i++) palm(-13.85+(i%2)*.71,1.76,-.52+i*5.12,i%2?6.62:5.32);
  for(let i=0;i<15;i++) {
    frustum("grass",-11.69,1.76,-2.2+i*1.38,.92,.58,.5+.2*(i%3),6);
    if(i%2) frustum("banner",-11.35,2.23+.2*(i%3),-2.2+i*1.38,.15,.21,.23,5);
  }
  box("sand",.58,.23,4.77,4.47,.46,3.2);
  box("path",.58,.51,4.77,4.66,.14,3.41);
  box("leaf",.58,.66,4.77,4.33,.18,3.08);
  palm(-.55,.75,4.77,4.87);
  for(let i=0;i<11;i++) {
    const [x,y,z]=polar(.58,.75,4.77,1,i*2*PI/11), a=.58+(x-.58)*1.62;
    frustum("grass",a,y,z,.54,.32,.52,6);
    frustum(i%2?"banner":"gold",a,y+.52,z,.14,.19,.18,5);
  }
  return {
    title:"日珀城", overview:{eye:[-17,31,48],target:[0,2.95,0]},
    routes:[
      { name:"绕井穿拱入市",points:[[-2.15,.02,17.75],[-2.15,.02,16.85],[-1.38,.02,13.42],[-2.5,.02,10.7],[-2.52,.02,8.5],[-6,.02,5.4],[-6,.02,-16.52]] },
      { name:"井台至穹厅",points:[[-2.15,.02,16.85],[2.8,.02,16.6],[5.58,.02,12.16],[6.45,.02,9.3],[6.45,.02,-5.54],[6.45,.032,-5.83],[6.45,.032,-15.31]] },
      { name:"商廊与东棚市",points:[[-6,.02,-1.42],[.5,.02,-1.42],[3,.02,-2.03],[10.75,.02,-2.03],[10.75,.02,1.6],[9.05,.02,5.76],[9.05,.02,13.7]] }
    ],
    views:[
      {name:"井前望城",eye:[-2.15,1.67,17.75],target:[-.14,3.89,.32]},
      {name:"穿市回望",eye:[-6,1.67,-16.52],target:[-6,3.11,-1.52]},
      {name:"市集长廊",eye:[-1.4,1.67,-1.42],target:[10.5,2.41,-2.07]},
      {name:"穹厅仰望",eye:[6.45,1.682,-15.31],target:[6.15,7.98,-3.9]}
    ],
    notes:["石拱门跨 6 米，拱顶净高约 6.5 米。驼道从井台西侧穿过。","棚口净高约 3.3 米。穹厅由十边环墙承重，南门接三跨商廊。","仅试排日珀城一处井台与市集，井筒、廊顶及城外沙丘不开放。"]
  };
};
