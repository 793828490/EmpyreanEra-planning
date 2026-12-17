// 天砧堡。南侧石坡接门前平地，入堡后车道两旁分出柱间步廊。
(window.empyreanStudies ??= {})["realm-2"] = function buildAnvil(m) {
  const {group,box,beam,frustum,prism} = m;
  const sides = [-1,1], pi = Math.PI;
  const range = n => Array.from({length:n},(_,i)=>i);
  const height = z => Math.min(0,(14-z)/10);
  const bend = z => -.02*Math.max(0,z-14)**2;
  const lane = (x,z) => [bend(z)+x,height(z),z];
  const wall = (mat,x,b,t,z,w,d) => box(mat,x,(b+t)/2,z,w,t-b,d);
  const relief = (mat,x,y,z,r) => prism(mat,range(8).map(i=>[x+r*Math.cos(i*pi/4),y+r*Math.sin(i*pi/4),z]),[0,0,.09]);
  group("雪垭台地");
  wall("snow",0,-3,-.12,-5,34,38);
  prism("snow",[[-17,-3,14],[-17,-.12,14],[-17,-1.72,30],[-17,-3,30]],[34,0,0]);
  group("车辙石坡");
  // 每两米放一对横断面，按同一弯道铺毛石路基、错缝板和两道低路缘。
  for(let z=-24;z<30;z+=2) {
    const strip = (mat,l,r,h,t,g=0) => {
      const p = (x,u)=>[bend(z)+x+(bend(z+2)-bend(z))*(u-z)/2,height(u)+h,u];
      prism(mat,[p(l,z+g),p(r,z+g),p(r,z+2-g),p(l,z+2-g)],[0,-t,0]);
    };
    strip("ash",-4.52,4.52,-.03,.18);
    const seams = z%4 ? [-4.4,-2.2,0,2.2,4.4] : [-4.4,-3.3,-1.1,1.1,3.3,4.4];
    for(let i=1;i<seams.length;i++) strip("stone",seams[i-1]+.014,seams[i]-.014,0,.07,.023);
    for(const s of sides) strip("path",4.4*s,4.68*s,.025,.19);
  }
  for(const s of sides) wall("stone",s*6.9,-.19,-.04,-10,5,24);
  wall("stone",9,-.18,-.03,9.76,9.2,10);

  group("矿谷岩壁与积雪");
  for(const s of sides) {
    const heights=s===1?[15,19,16,11,7,3,4,3]:[9,10,6,4,3,5,5,3];
    heights.forEach((h,i)=>{
      const x=s*(17.9+i%3*.52), z=-19+6.3*i, a=i*1.71, r=2.2+i%3*.38, base=-2.98+i*.028;
      frustum(i%2?"stone":"ash",x,base,z,4.92,r,h-base,6,a);
      frustum("snow",x,h-.21,z,r+.16,r-.23,.47,6,a);
      frustum("ash",x-s*2.3,base+.24,z-2.1,2.94,1.44,.49*h-base-.24,5,a);
      frustum("snow",x-s*2.3,.49*h-.18,z-2.1,1.57,1.18,.4,5,a);
    });
    for(const [x,z,h] of [[8.2,24,2],[9.7,19,2.8],[7.1,28,1.1],[12,-20,2.6]]) {
      const y=height(z), cx=bend(z)+s*x;
      frustum("stone",cx,y-.49,z,2.55,1.27,h,6,z);
      frustum("snow",cx,y+h-.65,z,1.57,.96,.51,6,z);
    }
  }
  for(const [x,z,h,r] of [[-11,-23,10,4.68],[-6.8,-24,6,3.09],[8,-23.7,12,4.95],[13.3,-22.9,18,4.6]]) {
    frustum("ash",x,-2.74+x*.005,z,r,r*.49,h+2.74-x*.005,6,x);
    frustum("snow",x,h-.18,z,r*.54,r*.41,.48,6,x);
  }
  group("垭口雪杉");
  for(const [x,z,h] of [[-10.6,15,5.7],[-10,12.5,4.5],[7,21,4.8],[9.6,22,3.5],[-10,-20,6]]) {
    const y=height(z)-.18;
    frustum("timber",x,y,z,.21,.11,h*.7,7);
    for(let i=0;i<3;i++) {
      const r=h*(.28-i*.053), p=y+h*(.14+i*.21);
      frustum("leaf",x,p,z,r,0,.43*h,7,i);
      frustum("snow",x,p+.084*h,z,r*.85,0,.38*h,7,i);
    }
  }

  // 塔脚收分，双层铜箍锁住塔身。上部角室为中空，不设登塔线。
  for(const s of sides) {
    group(s<0?"西侧铜箍塔":"东侧铜箍塔");
    const x=s*10.55;
    const collar = (mat,b,t,w) => wall(mat,x,b,t,0,w,w);
    collar("ash",-.25,1.44,8.74); collar("stone",1.44,1.77,8.83); collar("copper",1.77,2.19,8.68);
    frustum("slate",x,2.19,0,4.03*Math.SQRT2,3.22*Math.SQRT2,5.12,4,pi/4);
    for(const a of sides) {
      const u=x+2.14*a;
      prism("ash",[[u-.69,2.19,3.05],[u-.69,2.19,4.3],[u-.69,7.31,3.53],[u-.69,7.31,3.05]],[1.38,0,0]);
    }
    collar("copper",7.31,8.1,7.18); collar("slate",8.1,8.77,6.86);
    for(let i=-3;i<=3;i++) {
      relief("gold",x+i,7.7,3.57,.135);
      relief("gold",x+i*1.23,1.98,4.32,.108);
    }
    for(const a of sides) {
      for(const b of sides) {
        wall("slate",x+a*2.42,8.77,10.42,b*3.03,2.02,.8);
        wall("slate",x+a*3.03,8.77,10.42,b*1.46,.8,2.34);
      }
      wall("slate",x,8.77,10.42,a*3.03,1.92,.8);
    }
    collar("slate",10.42,11.13,6.86); collar("copper",11.13,11.4,7.39);
    collar("ash",11.4,11.87,7.62); collar("snow",11.87,11.93,7.53);
    for(const a of sides) {
      for(const [u,z,w,d] of [[0,3.28,7.28,.78],[3.28,0,.78,5.78]]) {
        wall("slate",x+a*u,11.88,12.57,a*z,w,d);
        for(const b of w>d?[-3,-1,1,3]:[-1,1]) {
          const cx=x+a*u+(w>d?b:0), cz=a*z+(w>d?0:b);
          wall("slate",cx,12.57,13.65,cz,1.24,.99);
          wall("gold",cx,13.65,13.8,cz,1.29,1.05);
        }
      }
    }
  }
  group("切角门与铜嵌边");
  const portal = (z,depth,mat,r) => {
    const fill = points=>prism(mat,points.map(([u,v])=>[u,v,z-depth/2]),[0,0,depth]);
    const solid=mat==="slate", edge=solid?7.47:6.42+r, end=solid?7.47:3.69+r;
    for(const s of sides) {
      const side = (a,b,c,d)=>fill([a,b,c,d].map(([u,v])=>[s*u,v]));
      side([5.6+r,-.14],[edge,-.14],[edge,2],[5.6+r,2]);
      side([5.6+r,2],[edge,2],[end,7.45+r],[3.22+r,7.45+r]);
    }
    fill([[-end,7.45+r],[end,7.45+r],[end,8.19+r],[-end,8.19+r]]);
  };
  portal(.64,2.8,"slate",0); portal(2.16,.25,"ash",-.06); portal(2.43,.34,"copper",-.28);
  for(const s of sides) for(let i=0;i<4;i++) relief("gold",s*(5.41-i*.599),2.69+i*1.23,2.57,.16);
  for(let i=-2;i<=2;i++) relief("gold",i*1.33,7.55,2.57,.18);
  wall("ash",0,8.06,8.8,2.22,14.83,.82);
  wall("copper",0,8.31,9,2.64,7.13,.26);
  for(let i=-2;i<=2;i++) relief("gold",i*1.33,8.63,2.75,.15);

  group("门内方柱与过梁");
  for(const s of sides) {
    const x=s*5.47;
    for(const z of [-2,-6,-10,-14]) {
      for(const [b,t,w,mat] of [[-.17,.84,1.68,"ash"],[.84,1.15,1.51,"stone"],[1.15,5.8,1.19,"slate"],
        [2.18,2.82,1.31,"copper"],[5.8,6.23,1.47,"copper"],[6.23,6.73,1.76,"stone"]]) wall(mat,x,b,t,z,w,w);
      for(const a of sides) beam("ash",[x,5.46,z],[x+a*1.76,7.7,z],.73,.54);
    }
    wall("ash",x,6.73,7.57,-8,1.57,16);
    for(const [b,t] of [[-.15,1.27],[5.7,8.19]]) wall("ash",s*9.61,b,t,-10.12,.97,12.16);
    for(const z of [-4.56,-8,-12,-15.68]) {
      wall("ash",s*9.61,1.27,5.7,z,.97,1.1);
      wall("slate",s*10.25,-.19,8.08,z,.92,1.26);
    }
  }
  for(const z of [-2,-6,-10,-14]) wall("stone",0,7.57,8.16,z,19.65,1.22);
  wall("stone",0,7.36,8.16,-15.86,19.86,.89);
  group("城门顶台");
  wall("slate",0,8.14,9.03,-10.21,20.38,12.62);
  wall("slate",0,8.16,9.03,-.95,14.94,5.9);
  for(const s of sides) wall("ash",s*9.72,9.03,10,-10.34,.84,12.3);
  for(const z of [1.62,-16]) {
    const n=z>0?4:5;
    wall("ash",0,9.03,9.75,z,z>0?14.37:19.31,.85);
    for(let i=-n;i<=n;i++) wall("slate",i*1.64,9.75,10.58,z,1,.93);
  }
  group("沿街炉坊木架");
  wall("stone",10.1,-.21,.08,10,7.6,9.6);
  wall("ash",13.55,.08,3.78,10,.6,9.27);
  for(const x of [6.64,13.49]) wall("timber",x,3.46,3.8,10,.34,10.3);
  for(const z of [5.65,8.05,11.95,14.35]) {
    wall("stone",6.64,.08,.84,z,.66,.66); wall("oak",6.64,.84,3.49,z,.33,.33);
    wall("timber",10.08,3.59,3.84,z,7.67,.32);
    wall("oak",10,3.84,5.47,z,.22,.27);
    for(const s of sides) {
      beam("timber",[10,5.45,z],[10+s*4.08,3.34,z],.29,.22);
      beam("oak",[10,4.99,z],[10+s*1.6,3.77,z],.21,.18);
    }
    beam("oak",[6.64,2.79,z],[7.61,3.6,z],.19,.21);
  }
  group("积雪双坡屋面");
  for(const s of sides) {
    const plane = (mat,y,t,w)=>prism(mat,[[10,y,4.86],[10+s*w,y-.517*w,4.86],
      [10+s*w,y-.517*w,15.14],[10,y,15.14]],[0,-t,0]);
    plane("blue",5.75,.22,4.19);
    plane("snow",5.84,.1,4.08);
  }
  wall("timber",10,5.42,5.86,10,.32,10.56);
  group("拱口炉膛与烟道");
  wall("ash",12.35,.08,.74,10,2.1,2.72);
  wall("copper",12.26,.74,.91,10,2.23,2.83);
  wall("roof",12.47,.91,2.61,10,1.89,2.62);
  for(const [q,h] of [[-.42,1.61],[0,2.14],[.42,1.48]]) {
    prism("gold",[[11.36,.91,9.76+q],[11.36,.91,10.24+q],[11.36,h,10.09+q]],[.23,0,0]);
  }
  for(const s of sides) wall("slate",12.27,.91,1.65,10+1.11*s,2.15,.58);
  const arc=i=>[11.19,1.65+.82*Math.sin(i*pi/10),10+.82*Math.cos(i*pi/10)];
  for(let i=0;i<10;i++) {
    const a=arc(i), b=arc(i+1);
    prism("slate",[a,b,[11.19,2.67,b[2]],[11.19,2.67,a[2]]],[.55,0,0]);
  }
  for(const s of sides) wall("slate",12.27,1.65,2.67,10+1.11*s,2.15,.58);
  const archPoint=(j,r)=>[11.09,1.65+r*Math.sin(j*pi/9),10+r*Math.cos(j*pi/9)];
  for(let i=0;i<=8;i++) {
    prism(i===4?"gold":"copper",[archPoint(i,.82),archPoint(i+1,.82),archPoint(i+1,1.1),archPoint(i,1.1)],[.16,0,0]);
  }
  for(const s of sides) wall("copper",11.16,.88,1.65,10+.96*s,.17,.28);
  wall("stone",12.18,2.61,2.8,10,2.34,2.92);
  wall("ash",12.54,2.8,6.78,10,1.46,1.67);
  wall("stone",12.54,6.78,7.05,10,1.79,2.04); wall("glass",12.54,7.05,7.07,10,1.02,1.17);
  group("炉旁料台");
  for(const z of [6.82,13.18]) {
    for(const x of [9.56,11.84]) wall("ash",x,.08,.82,z,.46,1.21);
    wall("timber",10.7,.82,1,z,3.08,1.32);
    for(let i=0;i<4;i++) wall("copper",9.83+i*.58,1,1.32,z,.52,.97);
  }

  return {
    title:"天砧堡",overview:{eye:[-22,32,72],target:[0,3.3,2]},
    routes:[
      {name:"石坡穿门进堡",points:[...range(9).map(i=>lane(0,29-i*2)),lane(0,-21)]},
      {name:"入棚至炉前",points:[lane(0,12),lane(1.3,11.4),[4.6,.025,10],[6.4,.08,10],[9.2,.08,10]]},
      {name:"转入西侧步廊",points:[lane(0,-8),[-7.38,-.04,-8],[-7.38,-.04,-17.6],[-4.8,-.04,-18.8],lane(0,-21)]}
    ],
    views:[
      {name:"坡下望城门",eye:[bend(26),.45,26],target:[-2.1,6.15,2]},
      {name:"街边望炉坊",eye:[1.3,1.65,11.4],target:[10.4,3.1,9.3]},
      {name:"门内方柱",eye:[0,1.65,.4],target:[-1.3,3.06,-13]},
      {name:"柱后回望",eye:[-4.8,1.61,-18.8],target:[-1.86,2.6,-6]}
    ],
    notes:[
      "石板路宽 8.8 米。坡脚比门前低 1.6 米，纵坡为 10%，炉坊门前留平地供车队转弯。",
      "切角门中部净高 7.17 米。两列方柱前后间距 4 米，行人可在柱间转进步廊。",
      "试排包括门外炉坊和入堡通道。双塔上层、顶台和深处矿道未开放。"
    ]
  };
};
