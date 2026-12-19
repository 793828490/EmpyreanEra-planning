// 三维校对原型。每个品种的同级网格只生成一份，按米制标称高度缩放。
// 顶点携带部位及局部生长点，让花瓣、叶簇的四季变化不改变原始实例。
// 几何不写回方案，也不作为 Blender / Unity 的网格数据。
(() => {
  "use strict";
  const TAU = Math.PI * 2;
  const wood = 0, leaf = 1, needle = 2, blade = 3, petal = 4, fruit = 5, stone = 6, bud = 7, spike = 8;
  const color = hex => [1,3,5].map(i => parseInt(hex.slice(i, i+2), 16) / 255);
  const add = (a, x, y, z) => [a[0] + x, a[1] + y, a[2] + z];
  const radial = (a, angle, r, y) => add(a, r * Math.cos(angle), y, r * Math.sin(angle));
  const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const tint = (a, f) => [a[0] * f, a[1] * f, a[2] * f];
  const unit = a => tint(a, 1 / (Math.hypot(...a) || 1));
  const cross = ([x,y,z], [a,b,c]) => [y*c-z*b, z*a-x*c, x*b-y*a];
  const origin = [0, 0, 0];
  const bark = color("#80573c"), green = color("#649746");

  const cache = new Map();
  function build(id, lod) {
    const index = id*3 + lod;
    if (cache.has(index)) return cache.get(index);
    const { key, group, color: hex } = TerrainCatalog.items[id];
    const base = color(hex), near = lod === 0, far = lod === 2;
    const data = [];
    let state = id * 9703 + 125261;
    function random() {
      state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
      return (state >>> 0) / 4294967296;
    }
    function point(p, rgb, role, pivot, u = -1, v = -1) {
      data.push(...p, ...rgb, role, ...pivot, u, v);
    }
    function face(a, b, c, rgb, role, pivot = origin) {
      point(a, rgb, role, pivot); point(b, rgb, role, pivot); point(c, rgb, role, pivot);
    }

    // 在叶团表面依不同方位布置叶簇。每片在世界中固定取向，可从任意方位绕览。
    function spray(at, angle, pitch, w, h, rgb, role, pivot, tile = 0) {
      const tx = (tile%2)*.5, ty = Math.floor(tile/2)/3;
      const x = radial(origin,angle+Math.PI/2,w,0);
      const y = radial(origin,angle,-Math.sin(pitch)*h,Math.cos(pitch)*h);
      const vertex = (u,v) => {
        const p = at.map((f,i) => f + (u*2-1)*x[i] + (1-v*2)*y[i]);
        point(p, rgb, role, pivot, tx+.005+u*.49, ty+.003+v*.327);
      };
      vertex(0,0); vertex(1,0); vertex(0,1);
      vertex(1,0); vertex(1,1); vertex(0,1);
    }

    // 圆台沿枝条的真实轴线铺设，分叉时两端半径可不同。
    function tube(a, b, r, s, rgb, role = wood, sides = near ? 6 : 4) {
      const d = unit(b.map((v, i) => v - a[i]));
      const u = unit(cross(d, Math.abs(d[2]) > .9 ? [1,0,0] : [0,0,1])), v = cross(d, u);
      function ring(p, i, radius) {
        const t = TAU * i / sides;
        return p.map((f, k) => f + (u[k]*Math.cos(t) + v[k]*Math.sin(t))*radius);
      }
      for (let j = 0; j < sides; j++) {
        const p = ring(a, j, r), q = ring(a, j+1, r), t = ring(b, j, s);
        const shade = tint(rgb, j % 2 ? 1.04 : .95);
        face(p, q, t, shade, role);
        if (s) face(q, t, ring(b, j+1, s), shade, role);
      }
    }
    // 以不规则环带组成不同轮廓。石层、树冠、花心均共享此构造。
    function hull(o, size, rgb, role, profile, sides, rough = .15, pivot = o) {
      const phase = random() * TAU;
      let prev, prevRadius;
      for (const [y, radius] of profile) {
        const ring = [];
        for (let i = 0; i < sides; i++) {
          const t = phase + i * TAU / sides;
          const r = radius * (1 + rough * (2 * random() - 1));
          ring.push(add(o, size[0] * r * Math.cos(t), size[1] * (y + radius*rough*(random()-.5)), size[2] * r * Math.sin(t)));
        }
        if (prev) {
          for (let i = 0; i < sides; i++) {
            const j = (i + 1) % sides;
            const shade = tint(rgb, .88 + .15 * y + random() * .12);
            if (prevRadius) face(prev[i], prev[j], ring[i], shade, role, pivot);
            if (radius) face(ring[i], ring[j], prev[j], shade, role, pivot);
          }
        }
        prev = ring;
        prevRadius = radius;
      }
    }
    const round = [[-1,0],[-.46,.91],[.27,1],[.78,.62],[1,0]];
    const simple = [[-.9,0],[0,1],[1,0]];
    function frond(a, t, radius, y, width, rgb, role, pivot = a, bend = 0) {
      const mid = radial(a, t, radius * .56, y * .56 + bend);
      const p = radial(mid, t + Math.PI / 2, width, -.2 * width);
      const q = radial(mid, t - Math.PI / 2, width, .1 * width);
      const b = radial(a, t, radius, y);
      face(a, p, q, tint(rgb, .91), role, pivot);
      face(p, q, b, rgb, role, pivot);
    }

    function rock() {
      const piece = (x,z,h,w,d,sides,profile,shade=1,rough=.21) =>
        hull([x,0,z], [w,h,d], tint(base, shade), stone, profile, sides, rough);
      const angular = [[-.28,0],[.02,.88],[.35,1],[.84,.73],[.96,.40],[1,0]];
      const slab = [[-.13,0],[.04,1],[.84,.93],[1,.71],[1,0]];
      if (key === "basalt" || key === "quartz") {
        const crystal = key === "quartz";
        const profile = [[-.1,1],[crystal ? .72 : .95,.88],[1,0]];
        const count = far ? 2 : !near ? 3 : crystal ? 7 : 5;
        for (let i = 0; i < count; i++) {
          const a = i * 2.4, r = i ? .21 + random() * .17 : 0, w = crystal ? .115 : .19;
          piece(r*Math.cos(a),r*Math.sin(a),i ? .32+random()*.46 : 1,w,w,far ? 4 : 6,profile,.82+.22*random(),.035);
        }
      } else if (key === "gravel") {
        for (let i = 0; i < (far ? 3 : near ? 23 : 9); i++) {
          const [x,,z] = radial(origin, i * 2.4, 1.33 * Math.sqrt(random()), 0);
          const r = .64 - .24*Math.hypot(x,z);
          piece(x,z,r*(.83+random()),r*1.2,r,near ? 6 : 4,near ? angular : simple,.68+.55*random());
        }
      } else if (key === "slate") {
        for (let i = 0; i < (far ? 2 : near ? 4 : 3); i++) {
          const r = 1.46 - i*.16;
          hull([i*.12,i*.22,0], [r,.31,.79*r], tint(base,.82+i*.066), stone, slab, far ? 4 : 6,.13);
        }
      } else {
        const smooth = key === "pebble" || key === "mossrock";
        const sharp = key === "obsidian";
        const r = smooth ? 1.03 : sharp ? .54 : .83;
        const profile = smooth ? round : sharp ? [[-.2,.63],[.38,1],[1,0]] : key === "marble" ? slab : angular;
        const detail = far ? [[-.2,.86],[.55,1],[1,0]] : profile;
        piece(0,0,1,r*1.24,r,far ? 5 : !near ? 6 : smooth ? 12 : 8,detail,1,smooth ? .07 : .19);
      }
    }

    function grass() {
      const tall = ["reed","pampas","rye"].includes(key);
      const fern = key === "fern", clover = key === "clover";
      const color = tall ? green : base;
      const count = far ? 6 : key === "meadow" ? (near ? 10 : 6) : near ? 17 : 10;
      if (key === "meadow" && !far) {
        for (let j=0; j<(near ? 4 : 3); j++) {
          const foot = radial([0,.38,0],j*2.4,.24,0);
          spray(foot,j*2.4,0,.55,.417,tint(base,.83+.11*random()),blade,origin,4);
        }
      }
      for (let i = 0; i < count; i++) {
        const angle = i * 2.4, r = Math.sqrt((i+.7)/count);
        const foot = radial(origin, angle, r * (tall ? .19 : fern ? .22 : clover ? 1.1 : .53), -.03);
        const h = (1.05-.5*r*r) * (.69+.32*random()) * (tall ? .68 : 1);
        const tinting = tint(color, .8 + .39 * random());
        if (fern && !far) {
          const b = radial(foot, angle, .68, h);
          frond(foot, angle, .75, h*1.07, .035, tinting, blade);
          const n = near ? 6 : 3;
          for (let k = 0; k < n; k++) {
            const pos = mix(foot,b,.19 + k*.73/n);
            for (const sign of [-1,1]) frond(pos, angle+sign*1.12, .22*(1-.6*k/n), .095, .041, tinting, blade);
          }
        } else if (clover && !far) {
          const top = radial(foot,angle,.17,h*.8);
          frond(foot,angle,.18,h*.86,.037,tinting,blade);
          for (let k=0; k<3; k++) frond(top,angle+k*TAU/3,.51,.1,.24,tinting,blade,top,.08);
        } else {
          const w = key === "fescue" ? .029 : key === "meadow" ? .048 : tall ? .047 : .072;
          const bend = r * (tall ? .27 : .51);
          const tip = radial(foot,angle,bend,h);
          const a = radial(foot,angle+1.05,w,0), b = radial(foot,angle-1.05,w,0);
          if (near) {
            const m = radial(foot,angle,bend*.31,h*.62);
            const c = radial(m,angle+1.05,w*.67,0), d = radial(m,angle-1.05,w*.67,0);
            face(a,b,c,tint(tinting,.63),blade);
            face(b,c,d,tint(tinting,.89),blade);
            face(c,d,tip,tint(tinting,1.04),blade);
          } else face(a,b,tip,tinting,blade);
        }
        if (tall && i < (far ? 2 : 5)) {
          const bloom = radial(foot,angle,.19,.70+.19*random());
          if (!far) tube(foot,bloom,.007,.004,color,blade,3);
          const size = key === "pampas" ? .102 : key === "reed" ? .064 : .047;
          const core = far ? .032 : .014;
          hull(bloom,[core,.143,core],base,spike,near ? round : simple,near ? 4 : 3);
          if (!far) for (let j=0; j<3; j++)
            spray(bloom,angle+j*2.09,.12,size,.179,base,spike,bloom,5);
        }
      }
    }
    function flowers() {
      const sun = key === "sunflower", spike = key === "lavender", bell = key === "bluebell";
      const count = far || sun ? 2 : !near ? 2 : key === "lily" ? 3 : 5;
      for (let i = 0; i < count; i++) {
        const t = i * 2.4, r = Math.sqrt(i / count) * (sun ? .29 : .49);
        const start = radial(origin,t,r,-.024);
        const h = .9 - .23*r - .14*random();
        const head = radial(start,t,.14,h);
        tube(start,head,.015,far ? 0 : .009,green,blade,3);
        if (!far)
          for (let j=0; j<(near ? 6 : 3); j++) frond(mix(start,head,.08+j*.12),t+j*2.35,.23,.19,sun ? .076 : .052,green,blade);
        const shade = tint(base,.94+.14*random());
        if (spike || far) {
          const w = spike ? .043 : .131;
          hull(head,[w,spike ? .17 : .071,w],shade,petal,near ? round : simple,near ? 6 : 4);
          if (near) for (let j=0; j<8; j++) {
            const at = radial(head,j*2.4,.04,-.13+j*.032);
            frond(at,j*2.4,.052,.059,.035,shade,petal,head);
          }
        } else if (bell) {
          const profile = [[-1,.97],[-.59,.79],[.06,.82],[.61,.57],[.92,0]];
          for (let j=0; j<(near ? 3 : 2); j++) {
            const a = t+j*2.4;
            const o = radial(head,a,.063,.058-j*.107);
            hull(o,[.059,.102,.059],tint(shade,1.15-j*.12),petal,profile,near ? 8 : 5,.06,head);
            if (near) {
              for (let k = 0; k < 5; k++) {
                const b = radial(o,k*TAU/5,.033,-.07);
                frond(b,k*TAU/5,.042,-.054,.031,tint(shade,1.31),petal,head);
              }
            }
          }
        } else {
          const n = sun ? 15 : key === "tulip" ? 6 : key === "daisy" ? 10 : 7;
          const gold = sun ? color("#694529") : color("#ffbd31");
          hull(head,[.056,.043,.056],gold,petal,simple,7);
          for (let j=0; j<n; j++) {
            const angle = t + j*TAU/n;
            const cup = key === "tulip", lily = key === "lily";
            const w = sun ? .03 : key === "poppy" || cup ? .064 : .044;
            const y = cup ? .16 : lily ? .079 : .043;
            if (sun) {
              const point = (a, r, d) => add(head,Math.cos(a)*r,Math.sin(a)*r,d+Math.sin(a)*r*.24);
              const p=point(angle,.026,0), q=point(angle-.29,.087,-.018), r=point(angle+.29,.087,-.018);
              face(p,q,r,tint(shade,.91),petal,head); face(q,r,point(angle,.14,0),shade,petal,head);
            } else frond(head,angle,cup ? .079 : lily ? .21 : .155,y,w,shade,petal,head,cup ? -.04 : lily ? .049 : .014);
          }
        }
      }
    }

    // 阔叶树中层为不规则叶团，近层补充外轮廓的叶片，冬季收向各自的枝梢。
    function broadleaf() {
      const willow = key === "willow", birch = key === "birch", apple = key === "apple";
      const cherry = key === "cherry", acacia = key === "acacia", slender = birch || key === "ginkgo";
      const leaves = cherry ? color("#74a451") : key === "maple" ? color("#689446") : base;
      const trunk = birch ? color("#e1daca") : willow ? color("#6a5841") : bark;
      if (far) {
        const r = slender ? .211 : acacia ? .493 : .383;
        tube([0,-.04,0],[0,.86,0],.051,0,trunk,wood,3);
        hull([0,acacia ? .81 : .67,0],[r,acacia ? .198 : .391,r],leaves,leaf+.23,simple,5,.16);
        return;
      }
      const radius = slender ? .019 : apple ? .044 : .035;
      const fork = [.025,acacia ? .52 : .32,0], crown = [-.028,.91,.02];
      tube([0,-.08,0],fork,radius*1.42,radius,trunk);
      tube(fork,crown,radius,0,trunk);
      if (near) {
        for (let i = 0; i < 5; ++i)
          tube([0,.093,0],radial(origin, i*2.38,radius*3.42,-.019),radius*.94,radius*.48,trunk);
        if (birch) {
          for (let i = 0; i < 8; ++i) {
            const at = mix(origin,fork,(i+.13)/8);
            tube(at,add(at,0,.009,0),radius*(1.6-i*.048),radius*1.06,bark);
          }
        }
      }
      function tuft(at, r, height, light, droop) {
        const role = leaf + random()*.98;
        const shade = tint(leaves, light);
        const f = near ? .83 : .92;
        const size = [r*f,height*f,r*f*.94];
        const shape = near ? round : [[-1,0],[-.34,.86],[.42,.98],[1,0]];
        hull(at,size,shade,role,shape,near ? 8 : 5,.14);
        // 球面上错落分布叶簇，冠顶色浅，靠近树干的层次更深。
        const count = near ? 26 : 11;
        for (let j = 0; j < count; j++) {
          const v = 1.8*(j+.5)/count - .9, t = j*2.4 + at[0], arc = Math.sqrt(1-v*v);
          const edge = radial(at,t,arc*r*(.79+.19*random()),height*v);
          const cluster = tint(shade,.91 + .18*v + .17*random());
          const width = r*(.38+.19*random());
          spray(edge,t,Math.asin(v)*.79,width,width,cluster,role,at);
          if ((cherry || apple) && j%2 === 0) {
            const pos = radial(edge,t,.016,.011);
            const tint = color(cherry ? "#ffc6d6" : "#fff1ed");
            spray(pos,t,Math.asin(v)*.74,width*.88,width*.88,tint,bud,at,1);
            if (apple && near && v < -.04)
              hull(add(edge,0,-.019,0),[.025,.027,.025],color("#de582f"),fruit,round,6,.04);
          }
          if (willow && droop && j < count*.54) {
            const length = .19+.29*random();
            const fall = radial(edge,t,.025,-length*.42);
            spray(fall,t+.4*random(),-.06,r*.39,length*.63,cluster,role,at,2);
            if (near) spray(fall,t+1.8,.16,r*.27,length*.62,tint(cluster,1.14),role,at,2);
          }
        }
      }
      const rc = slender ? .125 : acacia ? .238 : .192;
      tuft(crown,rc*.9,acacia ? .078 : .14,1.13,false);
      const n = acacia ? 7 : 9;
      for (let i = 0; i < n; i++) {
        const t = i * 2.4 + .27*Math.sin(i*5 + id), f = i/n;
        const len = slender ? .123 : acacia ? .395 : willow ? .318 : .28;
        const from = mix(fork,crown,f*.83);
        const end = radial(origin,t,len*(1-f*.55),acacia ? .79+f*.113 : .52+f*.35);
        const joint = radial(mix(from,end,.53), t+1.35, .039, -.046);
        tube(from,joint,radius*.62,radius*.39,trunk,wood,4);
        tube(joint,end,radius*.44,.004,trunk,wood,4);
        if (near) {
          for (const sign of [-1,1]) {
            const twig = radial(joint,t+sign*.8,.14,.061+random()*.067);
            tube(joint,twig,.008,.002,trunk,wood,3);
            tube(twig,radial(twig,t,.055,.069),.003,0,trunk,wood,3);
          }
        }
        tuft(end,rc*(.91+random()*.22),acacia ? .092 : slender ? .141 : .17,.79+f*.32,willow);
      }
    }

    function conifer() {
      const thin = key === "cypress", cedar = key === "cedar", fir = key === "fir";
      const n = far ? 2 : thin ? 6 : 7;
      tube([0,-.06,0],[0,.98,0],.035,0,bark);
      for (let i = 0; i < n; i++) {
        const f = i/n, y = (thin ? .21 : .28) + f*.69;
        const r = (thin ? .12 : cedar ? .36 : fir ? .215 : .293)*(1-f*(thin ? .46 : .69));
        const h = (cedar ? .193 : .275)*(1-f*.49);
        const shade = tint(base,.79+.41*f);
        const o = [0,y,0];
        const profile = far ? [[-.12,1],[1,0]] : [[-.28,0],[-.13,.97],[.23,.71],[1,0]];
        hull(o,[r,h,r],shade,needle,profile,near ? 8 : 5,.16);
        if (!far) for (let j=0; j<(near ? 12 : 8); j++) {
          const a = i+j*TAU/(near ? 12 : 8);
          const tip = radial(o,a,r*(.9+.25*random()),-.027);
          const branch = mix(o,tip,.82);
          spray(branch,a,.28,r*.59,r*.37,shade,needle,o,3);
          if (near) {
            tube(o,tip,.009,0,bark,wood,3);
            for (let k=-2; k<3; k++) frond(branch,a+k*.63,.079,-.028,.022,shade,needle,branch,.025);
          }
        }
      }
    }

    function tropics() {
      if (key === "palm") {
        const top = [.14,.92,0];
        tube([0,-.03,0],top,.036,.019,bark);
        const n = far ? 7 : 15;
        for (let i=0; i<n; ++i) {
          const t = i*2.4, r = .29+random()*.145, drop = -.33+i*.021;
          frond(top,t,r,drop,.068,base,needle,top,.155);
          if (near) for (let j=1; j<10; j++) {
            const f = j/10, p = radial(top,t,f*r,f*drop+.155*(1-Math.abs(2*f-1)));
            for (const sign of [-1,1]) frond(p,t+sign*1.08,.13,-.095,.026,tint(base,.81+.24*random()),needle);
          }
        }
      } else {
        for (let i=0; i<(far ? 2 : 6); i++) {
          const root = radial(origin,i*2.4,.12,-.03);
          const tip = radial(root,i*2.4,.094,.73+.29*random());
          tube(root,tip,.016,.012,tint(base,.82),wood,4);
          for (let j = 0; j < (far ? 3 : 9); j++) {
            const p = mix(root,tip,.49+j*(far ? .16 : .059)), a = j*2.4 + i;
            if (near) tube(p,add(p,0,.007,0),.019,.019,tint(base,.67),wood,5);
            for (let k = 0; k < (near ? 5 : 2); k++)
              frond(p,a+(k-2)*.47,.167,.19*random()-.1,.023,tint(base,.74+.41*random()),needle,p,.07);
          }
        }
      }
    }

    if (group === "stone") rock();
    else if (group === "grass") grass();
    else if (group === "flower") flowers();
    else if (["pine","fir","cedar","cypress"].includes(key)) conifer();
    else if (key === "palm" || key === "bamboo") tropics();
    else broadleaf();
    const vertices = new Float32Array(data);
    cache.set(index,vertices);
    return vertices;
  }

  // 在离线页面生成四种树叶、细草和芦苇穗的明度 / 镂空图。同一纹理复用在所有同类树木上，
  // 叶色、落叶、积雪与枝梢摆动仍由网格和着色器按季节驱动。
  let atlas;
  function leaves() {
    if (atlas) return atlas;
    atlas = document.createElement("canvas");
    atlas.width = 768;
    atlas.height = 1152;
    const c = atlas.getContext("2d");
    c.scale(1.5,1.5);
    let seed = 188013;
    const random = () => (seed = (Math.imul(seed,1664525)+1013904223)>>>0) / 4294967296;
    const gray = value => "rgb("+value+","+value+","+value+")";
    const rotate = (x,y,a,fn) => {
      c.save();
      c.translate(x,y); c.rotate(a);
      fn();
      c.restore();
    };
    function paint(x,y,a,h,w,l) {
      rotate(x,y,a,() => {
        c.fillStyle = gray(l);
        c.beginPath();
        c.moveTo(0,0);
        c.bezierCurveTo(-w,-.29*h,-.74*w,-.66*h,0,-h);
        c.bezierCurveTo(.29*w,-.74*h,w,-.27*h,0,0);
        c.fill();
        c.beginPath();
        c.moveTo(0,-h); c.quadraticCurveTo(-.14*w,-.52*h,0,0);
        c.bezierCurveTo(-w,-.29*h,-.74*w,-.66*h,0,-h);
        c.fillStyle = gray(l+29); c.fill();
        c.beginPath();
        c.moveTo(0,0); c.quadraticCurveTo(-.09*w,-.29*h,0,-.84*h);
        c.lineWidth = 1;
        c.strokeStyle = gray(l+61); c.stroke();
      });
    }
    for (let i = 0; i < 33; ++i) {
      const t = i*2.4+random()*.16, r = 1-i/35;
      paint(128+33*r*Math.cos(t),128+33*r*Math.sin(t),t+Math.PI/2,54*r+24+random()*11,15+random()*12,80+random()*49+i*1.4);
    }
    for (let i = 0; i < 15; ++i) {
      const t = i*2.4, r = Math.sqrt(i)*21;
      const x = 384+r*Math.cos(t), y = 128+r*Math.sin(t);
      const size = 13+random()*20;
      for (let j = 0; j < 5; ++j) rotate(x,y,t+j*TAU/5,() => {
        c.beginPath(); c.moveTo(0,0);
        c.bezierCurveTo(-size,-.43*size,-.54*size,-size,0,-size*.89);
        c.bezierCurveTo(.54*size,-size,size,-.43*size,0,0);
        c.fillStyle = gray(114+random()*64); c.fill();
      });
      c.fillStyle = gray(99); c.beginPath();
      c.arc(x,y,size*.22,0,TAU); c.fill();
    }
    for (let j = -2; j <= 2; ++j) {
      const x = 128+j*35;
      for (let i = 0; i < 12; i++) {
        const y = 280+i*(12+random()*3);
        const t = Math.PI+(i%2 ? .46 : -.42) + .16*Math.cos(i);
        paint(x+j*2*Math.sin(i),y,t,32+random()*26,8+random()*5,87+random()*65);
      }
    }
    for (let i = 0; i < 8; ++i) {
      const t = i*TAU/8;
      for (let j = 0; j < 13; ++j) {
        const a = t+(j%2 ? .6 : -.6);
        paint(384+6*j*Math.sin(t),384-6*j*Math.cos(t),a,29+random()*11,4+random()*6,98+random()*55);
      }
    }
    // 近处的草丛保留几何草叶，穿插细叶簇填充根部和弧形轮廓。
    c.save();
    c.beginPath(); c.rect(2,514,252,251); c.clip();
    for (let j = 0; j < 33; j++) {
      const x = 35+186*random(), h = 104+132*random();
      const tilt = (x-128)/410 + random()*.31-.155;
      rotate(x,764,tilt,() => {
        const w = 4+random()*7, offset = (random()-.5)*h*.46;
        const shade = c.createLinearGradient(0,0,0,-h);
        shade.addColorStop(0,gray(76)); shade.addColorStop(1,gray(146+46*random()));
        c.fillStyle = shade;
        c.beginPath();
        c.moveTo(-w,0);
        c.quadraticCurveTo(-w*.77,-h*.63,offset,-h);
        c.quadraticCurveTo(w,-h*.55,w,0);
        c.closePath(); c.fill();
      });
    }
    c.restore();
    c.save();
    c.beginPath(); c.rect(258,514,252,251); c.clip();
    for (let i=0; i<74; i++) {
      const y=729-2.32*i, d=1-i/80;
      const h=36+random()*58*d;
      paint(384,y,(i%2 ? 1 : -1)*(.35+random()*.51),h,4+random()*8,97+random()*79);
    }
    c.restore();
    return atlas;
  }

  globalThis.TerrainShapes = { build, leaves };
})();
