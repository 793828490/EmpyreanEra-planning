// 以高度、六层权重和水深实时生成晕渲图。外部参考图只在最后叠印，不参与取样和保存。
(() => {
  "use strict";
  const { clamp, sample, wet } = globalThis.TerrainModel;
  const { items } = globalThis.TerrainCatalog;
  const colors = [[143,178,90],[233,242,245],[230,191,123],[171,116,71],[140,134,120],[241,148,115]];
  const levels = [
    [-600,13,41,78],[-180,27,99,133],[-20,58,162,175],[0,160,209,188],
    [10,101,160,109],[75,177,193,106],[200,228,196,126],[420,181,118,75],[640,137,95,86],[900,248,244,233]
  ];
  const frac = v => v - Math.floor(v);
  const mix = (a,b,t) => a + (b-a)*t;
  const hash = (x,y) => {
    let n = Math.imul(x, 15731) ^ Math.imul(y, 789221);
    n = Math.imul(n ^ n >>> 13, 1376312589);
    return ((n ^ n >>> 16) & 65535) / 65536 - 0.5;
  };
  function noise(x,y) {
    const u = frac(x), v = frac(y);
    const i = Math.floor(x), j = Math.floor(y);
    return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v);
  }
  function reliefColor(z, array, offset) {
    let k = 1;
    while (k < levels.length - 1 && z > levels[k][0]) k++;
    const a = levels[k-1], b = levels[k], t = clamp((z - a[0]) / (b[0] - a[0]), 0, 1);
    for (let c = 0; c < 3; c++) array[offset+c] = mix(a[c+1], b[c+1], t);
  }

  class Relief {
    constructor(m, target = 1280) {
      // 限制上采样带来的内存峰值。高精度世界始终至少保留每格一个像素。
      const cap = Math.floor(Math.sqrt(2560000 / (m.nx*m.nz)));
      const detail = clamp(Math.ceil(target / Math.max(m.nx, m.nz)), 1, Math.min(8,cap));
      this.w = m.nx * detail;
      this.h = m.nz * detail;
      this.detail = detail;
      const surface = this.canvas = document.createElement("canvas");
      surface.width = this.w;
      surface.height = this.h;
      this.ctx = surface.getContext("2d", {alpha:false});
      this.image = this.ctx.createImageData(this.w, this.h);
      this.mask = new Uint8ClampedArray(this.w*this.h*4);
      this.values = new Float32Array(m.heights.length * 5);
      this.grain = new Int8Array(this.w*this.h);
      for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
        this.grain[y*this.w+x] = 19*hash(x,y) + 23*noise(x/4,y/4) + 18*noise(x/15,y/15);
      }
    }

    update(m, options, rect) {
      const { nx, nz, heights, weights, seaLevel } = m;
      const { w, h, detail, values, grain, mask } = this;
      const q = nx + 1, pixels = this.image.data;
      const x0 = rect ? Math.max(0, Math.floor(rect.x0 * nx / m.width) - 2) : 0;
      const x1 = rect ? Math.min(nx, Math.ceil(rect.x1 * nx / m.width) + 2) : nx;
      const z0 = rect ? Math.max(0, Math.floor(rect.z0 * nz / m.height) - 2) : 0;
      const z1 = rect ? Math.min(nz, Math.ceil(rect.z1 * nz / m.height) + 2) : nz;
      const high = options.mode === "height";
      // 海平面固定在同一色带。整笔结束后扩展图例，保留高山与深海的明暗差别。
      if (high && !rect) {
        let low = 0, top = 0;
        for (const h of heights) {
          low = Math.min(low,h-seaLevel);
          top = Math.max(top,h-seaLevel);
        }
        this.lowScale = Math.max(0.1,Math.ceil(-low/60)/10);
        this.highScale = Math.max(0.1,Math.ceil(top/90)/10);
      }
      const dx = nx/m.width, dz = nz/m.height;

      for (let j = z0; j <= z1; j++) for (let i = x0; i <= x1; i++) {
        const k = j*q+i, offset = k*5;
        const east = (heights[k+(i<nx?1:0)] - heights[k-(i?1:0)]) * dx * 0.74;
        const north = (heights[k+(j<nz?q:0)] - heights[k-(j?q:0)]) * dz * 0.74;
        const light = (0.62 + east*0.64 - north*0.56) / Math.hypot(1,east,north);
        const shade = clamp(0.62 + 0.62 * light, 0.44, 1.27);
        if (high) {
          const relative = heights[k]-seaLevel;
          reliefColor(relative / (relative<0 ? this.lowScale : this.highScale), values, offset);
        }
        else for (let c = 0; c < 3; ++c) {
          let v = 0;
          for (let t = 0; t < 6; t++) v += colors[t][c] * weights[k*6+t];
          values[offset+c] = v;
        }
        values[offset+3] = wet(m,k);
        values[offset+4] = shade;
      }

      const start = h-z1*detail, end = h-z0*detail;
      for (let y = start; y < end; ++y) {
        const v = (h-y-0.5)/detail, j = Math.floor(v), fz = v - j;
        for (let x = x0*detail; x < x1*detail; ++x) {
          const u = (x + 0.5)/detail, i = Math.floor(u), fx = u-i;
          const k = j*q+i, a = k*5, b = a + (fx > fz ? 5 : 5*q), c = a + (q+1)*5;
          const f = 1-Math.max(fx,fz), g = Math.abs(fx-fz), t = Math.min(fx,fz);
          const p = y*w+x, offset = p*4;
          const depth = values[a+3]*f + values[b+3]*g + values[c+3]*t;
          const shade = values[a+4]*f + values[b+4]*g + values[c+4]*t;
          const texture = grain[p];
          let r = (values[a]*f + values[b]*g + values[c]*t) * shade + texture;
          let green = (values[a+1]*f + values[b+1]*g + values[c+1]*t) * shade + texture;
          let blue = (values[a+2]*f + values[b+2]*g + values[c+2]*t) * shade + texture;
          if (depth > 0 && options.water && !high) {
            const fade = 1 - Math.exp(-depth/50);
            const opacity = 0.45 + 0.49 * (1 - Math.exp(-depth/17));
            const glow = (1-fade)*Math.max(0,1-depth/1.35)*45;
            const tint = 0.61 + 0.4 * shade - Math.min(0.4, depth/970);
            const d = texture*0.32 + glow;
            r = mix(r,(39-19*fade)*tint + d,opacity);
            green = mix(green,(188-92*fade)*tint + d,opacity);
            blue = mix(blue,(187-54*fade)*tint + d,opacity);
          }
          let line = 1;
          if (options.contours || high) {
            const z = heights[k]*f + heights[k+(fx>fz?1:q)]*g + heights[k+q+1]*t;
            const interval = options.interval;
            const diff = Math.abs(z - Math.round(z/interval)*interval);
            const steep = Math.abs(heights[k+1]-heights[k]) + Math.abs(heights[k+q]-heights[k]);
            const ink = steep > 0.05 ? Math.max(0, 1 - diff/Math.min(interval*0.23,steep/detail*0.62)) : 0;
            line = 1 - ink * (depth > 0 ? 0.17 : 0.33);
            r *= line; green *= line; blue *= line;
          }
          if (!high && depth <= 0) {
            // 道路、裸岩和沙洲上积雪较薄，水下永不染上季节色。
            const u = k*6, v = u+(fx>fz ? 6 : q*6), z = u+(q+1)*6;
            const lawn = weights[u]*f + weights[v]*g + weights[z]*t;
            const sand = weights[u+2]*f + weights[v+2]*g + weights[z+2]*t;
            const snow = weights[u+1]*f + weights[v+1]*g + weights[z+1]*t;
            mask[offset] = 180 * lawn * shade;
            mask[offset+1] = 113 + 118*lawn - 92*sand - 94*snow;
            mask[offset+2] = (222 * shade + texture*.6) * line;
            mask[offset+3] = 124 + 4*texture + 95*noise(x/28,y/28);
          } else mask[offset+1] = 0;
          pixels[offset] = r;
          pixels[offset+1] = green;
          pixels[offset+2] = blue;
          pixels[offset+3] = 255;
        }
      }
      this.tint(high ? 1 : m.season, [x0*detail,start,(x1-x0)*detail,end-start]);
    }

    // 四季只改变显示。复用笔画产生的颜色和遮罩，播放时不重算光照、水深或等高线。
    tint(season = 1, dirty) {
      if (season !== this.season) dirty = [0,0,this.w,this.h];
      if (!dirty) return;
      this.season = season;
      if (season === 1) {
        this.ctx.putImageData(this.image,0,0,...dirty);
        return;
      }
      const spring = Math.max(0,1-season,season-3), autumn = Math.max(0,1-Math.abs(season-2));
      const frost = Math.max(0,1-Math.abs(season-3));
      const dr = (12*spring + 58*autumn + 34*frost)/180;
      const dg = (24*spring - 11*autumn - 27*frost)/180;
      const db = (17*spring - 18*autumn - 13*frost)/180;
      const base = this.image.data, m = this.mask;
      this.tinted ??= this.ctx.createImageData(this.w, this.h);
      const pixels = this.tinted.data, [x,y,w,h] = dirty;
      for (let j=y; j<y+h; j++) {
        let i = (j*this.w+x)*4;
        const end = i+w*4;
        pixels.set(base.subarray(i,end),i);
        for (; i<end; i+=4) {
          if (!m[i+1]) continue;
          const grass = m[i], light = m[i+2];
          const snow = clamp(frost*2.1 - m[i+3]/230,0,1) * m[i+1]/255;
          pixels[i]   = mix(base[i]   + dr*grass, light, snow);
          pixels[i+1] = mix(base[i+1] + dg*grass, light+10, snow);
          pixels[i+2] = mix(base[i+2] + db*grass, light+21, snow);
        }
      }
      this.ctx.putImageData(this.tinted,0,0,...dirty);
    }
  }

  // 四张透明图集同时用于画笔、地图和方案缩略图。小图沿用世界中的品种编号。
  const sw = 64, sh = 76, columns = 7;
  const spriteX = id => id % columns * sw;
  const spriteY = id => Math.floor(id/columns)*sh;
  function tone(color, t) {
    const rgb = parseInt(color.slice(1),16);
    const channel = n => Math.round(mix(rgb >> n & 255, t>0 ? 255 : 0, Math.abs(t)));
    return "rgb(" + channel(16) + "," + channel(8) + "," + channel(0) + ")";
  }
  function paintSymbol(ctx, item, season) {
    const {key, group, color} = item;
    const winter = season === 3;
    const path = (d, fill, stroke, width = 1.5) => {
      const brush = new Path2D(d);
      if (fill) { ctx.fillStyle=fill; ctx.fill(brush); }
      if (stroke) { ctx.strokeStyle=stroke; ctx.lineWidth=width; ctx.stroke(brush); }
    };
    const dot = (x,y,w,h,fill,angle=0) => {
      ctx.beginPath();
      ctx.ellipse(x,y,w,h,angle,0,Math.PI*2);
      ctx.fillStyle = fill;
      ctx.fill();
    };
    const stem = (x,y,u,v,c,w) => {
      ctx.strokeStyle = c;
      ctx.lineWidth = w;
      ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(u,v); ctx.stroke();
    };
    const at = (x,y,angle,fn) => {
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(angle);
      fn();
      ctx.restore();
    };
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    dot(33,63,group==="tree" ? 17 : 23,5,"#183b3848");
    if (group === "tree") {
      const evergreen = ["cedar","fir","pine","cypress","bamboo","palm"].includes(key);
      const spring = {cherry:"#f3adbf",apple:"#bec776",maple:"#95ba49"};
      const summer = {cherry:"#73a254",maple:"#578d47",ginkgo:"#8caa4e"};
      const autumn = {cherry:"#ce6e41",apple:"#b0a542",maple:"#cc5132",ginkgo:"#dfb32e",willow:"#bdac54",birch:"#d0aa45"};
      const canopy = winter ? (evergreen ? "#709c98" : "#b8cad6") :
        evergreen ? color : [spring[key] ?? "#96c258",summer[key] ?? color,autumn[key] ?? "#c5863c"][season];
      const dark = tone(canopy,-.38), light = tone(canopy,.35);
      const bark = key==="birch" ? "#efe6cd" : "#795332";
      if (key==="bamboo") {
        for (let i=0; i<3; i++) {
          at(26+i*6,64,(i-1)*.21,() => {
            const h = [48,58,42][i];
            stem(0,0,0,-h,dark,4.7);
            stem(-.7,-1,-.7,-h,light,1.5);
            for (let y=8; y<h; y+=10) {
              stem(-2,-y,2,-y,dark,1.9);
              const side = y%20>10 ? 1 : -1;
              dot(side*6,-y-1,9,2.5,canopy,side*.38);
              dot(-side*4,-y-4,7,2,dark,side*.77);
            }
          });
        }
        return;
      }
      path("M27 65Q31 49 30 25L35 23Q33 54 38 65Z",bark,"#5f4e3c");
      if (key==="birch") for (let y=44;y<64;y+=5) stem(30,y,33,y+1,"#5f4e3c",1.8);
      if (key==="palm") {
        for (let y=34; y<63; y+=6) stem(30,y,35,y+1,"#513e33",2);
        for (let i=-2; i<=2; i++) at(32,24,i*.85,() => {
          path("M0 0Q-11-13 3-22Q1-18 4-15L2-12L6-12L3-7L5-6Z",i%2 ? dark : canopy);
          path("M0 0Q-4-10 3-22L2-9Z",light);
        });
        dot(29,26,3.6,4,"#75462d"); dot(35,28,3.5,4,"#a87540");
        return;
      }
      if (key==="cypress") {
        path("M32 4C28 14 12 54 32 57Q56 52 32 4Z",dark);
        path("M31 10Q14 49 31 51Q27 41 32 37L30 33L34 29L31 24Z",canopy);
        path("M30 15L24 37L29 30L26 42Q21 35 30 15Z",light);
        return;
      }
      if (evergreen) {
        const tiers = key==="fir" ? 5 : key==="cedar" ? 4 : 3;
        for (let n=tiers; n>=1; n--) {
          const r = n/tiers, half = (key==="fir" ? 17 : 26)*(.28 + .72*r);
          const top = 4+(n-1)*40/tiers, base = top + 10+34/tiers;
          ctx.save(); ctx.translate(32,top); ctx.scale(half/24,(base-top)/24);
          path("M0 0Q-8 16-24 21L-13 21L-18 24L-5 23L0 26L5 23L18 24L13 21L24 21Q9 16 0 0Z",dark);
          path("M0 0Q-9 16-19 19L-7 18L-10 21L0 18L11 20L9 16L16 17Z",canopy);
          path("M0 0Q-6 11-15 16L-8 15L-9 17L0 12L6 13Z",winter ? "#effaff" : light);
          ctx.restore();
        }
        return;
      }
      const droop = key==="willow", flat = key==="acacia", thin = key==="birch";
      const r = thin ? .67 : 1, ty = flat ? 3 : 0;
      const crown = {
        acacia:[[16,24,13],[44,26,15],[30,18,15]],
        cherry:[[15,36,10],[28,33,12],[45,30,13],[18,25,10],[40,17,10],[26,21,10],[51,21,6]],
        ginkgo:[[20,42,10],[43,40,11],[31,33,13],[23,24,10],[41,22,8],[31,13,9]],
        maple:[[18,34,12],[44,35,14],[32,26,16],[20,22,9],[42,19,9],[29,15,11]],
        apple:[[30,43,12],[19,37,12],[43,38,13],[18,28,9],[42,28,10],[30,23,12]]
      }[key] ?? [[20,36,13],[43,36,14],[32,25,17],[18,25,10],[43,22,10],[30,15,11]];
      const branches = () => {
        for (const [x,y] of crown) {
          const u = 32+(x-32)*r;
          stem(32,flat ? 46 : 48, u,y+ty,bark,3);
          stem(u,y+ty,u+(x<32?-6:6),y-5+ty,bark,1.8);
        }
      };
      branches();
      for (const [x,y,s] of crown) {
        const u = 32+(x-32)*r, v=y+ty;
        const size = (winter ? .66 : 1)*s;
        if (droop) for (let i=-1; i<=1; i++) {
          const dx=u+i*7;
          dot(dx,v+10,5,11+s*.8,i===1 ? dark : canopy,-i*.13);
          dot(dx-1,v+8,2,9+s*.6,light,-i*.13);
        }
        if (key==="maple" || key==="ginkgo") {
          at(u,v,(u-32)/37,() => {
            ctx.scale(size/12,size/12);
            if (key==="maple") {
              path("M0 12L-9 9L-8 5L-14 0L-10-2L-12-7L-5-5L-6-10L-3-9L0-13L4-9L6-11L6-4L12-8L10-2L14-1L8 5L10 8Z",canopy,dark,2.5);
              path("M0-12L1 4L-12-6L-4-4Z",light);
            } else {
              path("M0 12Q-8 8-13-6Q-9-14-1-12L0-5L2-12Q9-13 13-5Q10 7 0 12Z",canopy,dark,2.4);
              path("M-12-5Q-8-11-1-11L0 9Z",light);
            }
          });
        } else {
          dot(u,v,size*r,size*(flat ? .68 : 1),dark);
          dot(u-1,v-2,size*r*.94,size*(flat ? .57 : .83),canopy);
          dot(u-3,v-size*.44,size*r*.56,size*.32,light,-.38);
        }
        if (!winter && (key==="apple" || key==="cherry" && season===0 || flat)) {
          const bloom = key==="apple" ? ["#fff3ed","#d0d84c","#b33a21"][season] : flat ? "#fbd34a" : "#fff3ed";
          dot(u+size*.4,v+1,2.6,2.7,bloom);
          dot(u-3,v+size*.3,1.7,1.8,bloom);
        }
      }
      if (winter) {
        stem(32,51,31,30,"#735f52",3.8);
        for (const [x,y] of crown.slice(0,3)) stem(32,47,32+(x-32)*r,y+3,"#735f52",2.6);
      }
      return;
    }

    const leaf = ["#93be57","#6f994c","#ad8b40","#aa9c80"][season];
    const stemColor = winter ? "#77674e" : "#47643c";
    if (group === "grass") {
      const base = season===1 ? color : season===0 ? (key==="fescue" ? color : "#87bf56") :
        season===2 ? (key==="reed" ? "#d3a662" : "#c7a761") : "#c5c5b0";
      const high = tone(base,.35), low = tone(base,-.38);
      const spike = ["rye","reed","pampas"].includes(key);
      if (key==="clover" || key==="fern" || spike) {
        const fern = key==="fern";
        for (let i=-2; i<=2; i++) {
          at(32+i*2,63,i*(fern ? .335 : .225),() => {
            const height = (spike ? 43 : 49) - Math.abs(i)*6;
            stem(0,0,0,-height,low,2);
            if (fern) {
              for (let j=0; j<6; j++) for (const side of [-1,1]) {
                dot(side*3,-height+5*j,8-.75*(5-j),2.9,j%2 ? base : low,-side*.72);
              }
              dot(0,-height-3,2.8,6,base);
            } else if (spike) {
              const head = key==="rye" ? "#d09b39" : key==="pampas" ? "#f9e5b4" : "#a97438";
              if (key==="reed") dot(0,-height-5,3.6,10,head);
              else for (let j=0;j<5;j++) for (const side of [-1,1]) {
                dot(side*1.9,-height+3*j-11,2.2,key==="pampas"?9:5,head,side*.4);
              }
              dot(-1.3,-height-6,1.1,7,"#fff6d881");
            } else {
              for (let n=0;n<3;n++) {
                const a=n*Math.PI*2/3;
                dot(Math.sin(a)*5,-height-Math.cos(a)*5,6,7,n===2?low:base,a);
              }
              dot(-.5,-height,2.6,2.7,high);
            }
          });
        }
        if (!spike) return;
      }
      if (key==="sedge") {
        for (let i=-3; i<=3; i++) at(32+i*1.5,64,i*.15,() => {
          const dir = i%2 ? -1 : 1;
          ctx.scale(dir,1-.1*Math.abs(i));
          path("M-2 0Q-2-54 15-50Q21-48 19-23Q17-46 14-42Q5-40 3 0Z",i%3 ? base : low);
          path("M0 0Q-2-54 15-50Q3-43 0 0Z",high);
        });
        return;
      }
      const blades = key==="fescue" ? 17 : 7;
      for (let n=0; n<blades; n++) {
        const f = (2*((n*5)%blades)/(blades-1)-1);
        const h = (spike ? 28 : key==="fescue" ? 43 : 51)-Math.abs(f)*15;
        at(32+f*7,64,f*.43,() => {
          ctx.scale((8/blades)**.8,h/40);
          path("M-4 0Q-1-32-8-40Q4-32 3 0Z",n%3 ? base : low);
          path("M0 0Q0-28-8-40Q2-27 2 0Z",high);
        });
      }
      return;
    }

    if (group === "flower") {
      const petals = winter ? (key==="cosmos" ? "#b98c9b" : "#d1c5b0") : color;
      const centre = key==="poppy" || key==="sunflower" ? "#693e32" : "#e9ab33";
      const heads = key==="sunflower" ? [[32,24,20]] : [[15,34,11],[47,30,11],[29,18,13]];
      for (const [x,y,s] of heads) {
        stem(32,64,x,y,stemColor,2.8);
        dot(x<32 ? 23:41,52,5,13,leaf,x<32 ? -.91:.87);
        at(x,y,(x-32)/46,() => {
          const factor = s/13*(winter ? .48 : 1);
          ctx.scale(factor,factor);
          if (key==="lavender") {
            stem(0,-8,0,18,stemColor,1.4);
            for (let i=0; i<5; i++) for (const side of [-1,1]) {
              dot(side*3,12-i*5,3,5,side===1 ? tone(petals,-.24) : petals,side*.66);
            }
          } else if (key==="bluebell") {
            path("M-11 9Q-7 6-7-2Q-6-15 0-11Q8-10 7 0Q8 7 12 9L6 8L4 11L0 9L-5 11L-7 8Z",petals,tone(petals,-.32));
            stem(0,7,0,12,centre,2);
            stem(-3,-6,-5,4,tone(petals,.37),2.5);
          } else if (key==="tulip") {
            path("M0 12Q-14 9-10-11L-5-7L0-13L5-7L11-11Q13 9 0 12Z",petals,tone(petals,-.3));
            path("M0 12Q-7 3-10-11Q-2-7 0 0L7-8Q8 5 0 12Z",tone(petals,.35));
          } else {
            const count = key==="poppy" ? 5 : key==="lily" ? 6 : key==="sunflower" ? 12 : 8;
            for (let n=0;n<count;n++) {
              const a = n*Math.PI*2/count;
              dot(Math.sin(a)*7,-Math.cos(a)*7, key==="poppy" ? 7 : key==="lily" ? 3 : 3.8,
                key==="lily" ? 8 : 6.8,n%2 ? petals : tone(petals,-.12),a);
            }
            dot(0,0,key==="sunflower"?7:4.6,key==="sunflower"?7:4.6,centre);
            dot(-1,-1,2,2,tone(centre,.37));
          }
        });
      }
      return;
    }

    const edge = tone(color,-.48), shade = tone(color,-.24), lit = winter ? "#e8f6fc" : tone(color,.39);
    if (key==="basalt" || key==="quartz" || key==="obsidian") {
      const basalt = key==="basalt";
      const shards = basalt ? [[27,58,0,53],[44,62,0,41],[15,63,0,28]] :
        [[29,58,-.1,53],[41,60,.32,36],[22,64,-.49,32],[32,65,.04,23]];
      for (const [x,y,a,h] of shards) at(x,y,a,() => {
        ctx.scale(basalt?1:.8,h/50);
        path(basalt ? "M-10-46L0-50L10-46V-3L1 0L-10-4Z" : "M-10-33L1-50L10-32V-3L1 0L-10-4Z",shade,edge);
        path(basalt ? "M-10-46L0-50L10-46L0-41Z" : "M-10-33L1-50L10-32L-1-29Z",lit);
        path(basalt ? "M-10-46L0-41L1 0L-10-4Z" : "M-10-33L-1-29L1 0L-10-4Z",color);
        stem(-6,-29,-6,-9,lit,1.5);
      });
    } else if (key==="pebble" || key==="gravel") {
      const round = key==="pebble";
      const pieces = [[25,40,20],[46,48,13],[17,56,12],[33,59,10]];
      for (const [x,y,s] of pieces) at(x,y,-.25,() => {
        if (round) {
          dot(0,0,s,s*.76,edge); dot(-1,-2,s*.93,s*.59,color); dot(-2,-6,s*.67,s*.3,lit);
        } else {
          ctx.scale(s/20,s/20);
          path("M-17 5L-10-18L8-12L18 6L6 14L-10 11Z",shade,edge,2);
          path("M-17 5L-10-18L8-12L0 0Z",lit); path("M0 0L8-12L18 6L6 14Z",color);
        }
      });
    } else if (key==="slate" || key==="limestone" || key==="sandstone") {
      const layered = key==="slate";
      for (let n=0; n<3; n++) at(32+[-1,3,-3][n],62-(layered?8:13)*n,layered?-.16:.03,() => {
        ctx.scale(1-.12*n,layered?.63:1);
        path("M-26-2L-23-13L-3-22L22-19L26-6L8 1Z",shade,edge);
        path("M-23-13L-3-22L22-19L7-9Z",lit);
        path("M-26-2L-23-13L7-9L8 1Z",color);
        stem(-21,-6,0,-3,lit,1.1);
      });
    } else {
      path("M4 54L12 29L31 15L49 20L59 47L53 59L27 65L12 62Z",shade,edge,2);
      path("M4 54L12 29L37 32L27 65L12 62Z",color);
      path("M12 29L31 15L49 20L37 32Z",lit);
      path("M49 20L59 47L43 42L37 32Z",color);
      if (key==="mossrock") {
        path("M6 47Q7 28 15 23Q16 14 32 16Q52 9 56 31L47 29L41 43L29 35L20 45L15 40Z",winter?"#e0eee7":"#82aa3f","#546b37");
        dot(27,23,12,4,"#c2d770",-.23);
      } else if (key==="marble") {
        path("M10 48L26 44L33 32L41 30L48 20M13 59L25 51L28 57L40 47L45 49L53 43",null,"#87898e",1.7);
      } else for (let i=0;i<17;i++) dot(14+i*7%31,34+i*13%22,key==="lava"?2.6:1.2,key==="lava"?3.6:1.3,i%3 ? edge:lit,-.5);
    }
  }

  // 中间季节只混合两张图集，不在每一株上重复画路径。
  const sheets = [];
  let blend, lastTime;
  function sheet(season = 1) {
    const year = Math.round(season*64)/64 % 4;
    const index = Math.floor(year);
    if (!sheets[index]) {
      const canvas = document.createElement("canvas");
      canvas.width = columns*sw;
      canvas.height = Math.ceil(items.length/columns)*sh;
      const ctx = canvas.getContext("2d");
      for (const item of items) {
        const x = spriteX(item.id), y = spriteY(item.id);
        ctx.save();
        ctx.translate(x,y);
        ctx.beginPath(); ctx.rect(0,0,sw,sh); ctx.clip();
        paintSymbol(ctx,item,index);
        ctx.restore();
      }
      sheets[index] = canvas;
    }
    const base = sheets[index], amount = year-index;
    if (!amount) return base;
    if (year !== lastTime) {
      if (!blend) blend = base.cloneNode();
      const ctx = blend.getContext("2d");
      ctx.globalCompositeOperation = "copy";
      ctx.globalAlpha = 1-amount;
      ctx.drawImage(base,0,0);
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = amount;
      ctx.drawImage(sheet(index+1),0,0);
      lastTime = year;
    }
    return blend;
  }
  function vegetation(ctx,m,x,y,w,h,screenW,screenH,radius,season,water) {
    if (!m.plants.length) return;
    const sprites = sheet(season);
    ctx.save();
    ctx.imageSmoothingQuality = "medium";
    // 远景中相邻标记共用小格，避免大型草场或近景样林形成墨团。
    const budget = m.plants.length > 20000 ? 8500 : 19000;
    const cell = Math.max(radius*.84, Math.sqrt(screenW*screenH/budget));
    const cols = Math.ceil(screenW/cell)+40, rows = Math.ceil(screenH/cell)+40;
    const used = new Uint8Array(cols*rows);
    const firstX = Math.floor(-x/cell)-20, firstY = Math.floor(-y/cell)-20;
    for (const p of m.plants) {
      const u = p.x*w/m.width, v = (1-p.z/m.height)*h;
      const a = x+u, b = y+v;
      if (a < -radius*3 || b < -radius*3 || a > screenW+radius*3 || b > screenH+radius*5) continue;
      const index = (Math.floor(v/cell)-firstY)*cols + Math.floor(u/cell)-firstX;
      if (used[index]) continue;
      const item = items[p.species];
      const depth = sample(m,p.x,p.z).depth;
      if (depth > 0 && item.group !== "stone") continue;
      used[index] = 1;
      const size = item.group==="tree" ? 1 : item.group==="stone" ? .55+Math.min(.5,item.height*.116) : .74;
      const f = clamp(p.scale,.45,2.2)*radius*size/24;
      if (depth>0 && water) ctx.globalAlpha = .36 + .48*Math.exp(-depth/3);
      ctx.drawImage(depth>0 ? sheet(1) : sprites, spriteX(p.species),spriteY(p.species),sw,sh,
        a-32*f,b-49*f,sw*f,sh*f);
      if (depth>0 && water) ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  class TerrainMap {
    constructor(canvas, m, opts) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.reference = new Image();
      this.reference.onload = () => this.draw();
      this.reference.src = "./assets/map/晴空纪-地形.png";
      this.opts = opts;
      this.load(m);
    }
    load(m) {
      this.m = m;
      this.relief = new Relief(m);
      this.relief.update(m,this.opts);
      this.reset();
    }
    resize() {
      const {clientWidth:w, clientHeight:h} = this.canvas;
      if (!w || !h) return;
      const ratio = Math.min(2,devicePixelRatio || 1);
      this.canvas.width = Math.round(w*ratio);
      this.canvas.height = Math.round(h*ratio);
      this.ctx.setTransform(ratio,0,0,ratio,0,0);
      this.w = w; this.h = h;
      const edge = w > 650 ? 44 : 16;
      this.fit = Math.max(0.00001,Math.min((w-edge)/this.m.width,(h-edge)/this.m.height));
      this.draw();
    }
    reset() {
      this.cx = this.m.width/2;
      this.cz = this.m.height/2;
      this.zoom = 1;
      this.resize();
    }
    get scale() { return this.fit * this.zoom; }
    project(x,z) { return { x:(x-this.cx)*this.scale+this.w/2, y:(this.cz-z)*this.scale+this.h/2 }; }
    world(x,y) { return { x:(x-this.w/2)/this.scale+this.cx, z:(this.h/2-y)/this.scale+this.cz }; }
    magnify(factor,x=this.w/2,y=this.h/2) {
      const p = this.world(x,y);
      this.zoom = clamp(this.zoom * factor,0.5,128);
      const next = this.world(x,y);
      this.pan((next.x-p.x)*this.scale,(p.z-next.z)*this.scale);
    }
    pan(dx,dy) {
      this.cx = clamp(this.cx-dx/this.scale,0,this.m.width);
      this.cz = clamp(this.cz+dy/this.scale,0,this.m.height);
      this.draw();
    }
    draw() {
      if (!this.w) return;
      const {m,opts,ctx,w,h,scale:s} = this;
      const {x,y} = this.project(0,m.height), W=m.width*s, H=m.height*s;
      ctx.clearRect(0,0,w,h);
      ctx.save();
      ctx.shadowColor = "#04192466"; ctx.shadowBlur = 24; ctx.shadowOffsetY = 7;
      ctx.fillStyle = "#284959"; ctx.fillRect(x,y,W,H);
      ctx.restore();
      ctx.save();
      ctx.beginPath(); ctx.rect(x,y,W,H); ctx.clip();
      const season = opts.mode==="height" ? 1 : m.season;
      this.relief.tint(season);
      ctx.drawImage(this.relief.canvas,x,y,W,H);
      if (opts.plants) {
        const radius = clamp(3.5 * Math.pow(this.zoom,0.58) * Math.min(1,W/850),1.5,16);
        vegetation(ctx,m,x,y,W,H,w,h,radius,season,opts.water);
      }
      if (opts.reference && this.reference.naturalWidth) {
        ctx.globalAlpha = opts.opacity / 100;
        ctx.drawImage(this.reference,x,y,W,H);
        ctx.globalAlpha = 1;
      }
      if (opts.grid) {
        ctx.save();
        ctx.lineWidth = 1;
        ctx.strokeStyle = "#f5ffe77a";
        ctx.setLineDash([5,4]);
        ctx.beginPath();
        for (let u = m.tileWidth; u < m.width; u += m.tileWidth) {
          ctx.moveTo(x+u*s,y); ctx.lineTo(x+u*s,y+H);
        }
        for (let v = m.tileHeight; v < m.height; v += m.tileHeight) {
          ctx.moveTo(x,y+H-v*s); ctx.lineTo(x+W,y+H-v*s);
        }
        ctx.stroke();
        if (m.tileWidth*s > 52 && m.tileHeight*s > 40) {
          ctx.font = "11px Consolas,monospace"; ctx.fillStyle="#fffeef";
          ctx.shadowColor = "#062830"; ctx.shadowBlur=3;
          for (let r=0; r*m.tileHeight<m.height; r++) for (let c=0; c*m.tileWidth<m.width; c++)
            ctx.fillText(c+" · "+r,x+6+c*m.tileWidth*s,y+H-r*m.tileHeight*s-6);
        }
        ctx.restore();
      }
      if (opts.sites) {
        ctx.save();
        ctx.font = '600 12px "Microsoft YaHei",sans-serif';
        ctx.textAlign = "center"; ctx.lineJoin = "round";
        for (const a of globalThis.JOURNEY_ATLAS.sites) {
          const X = x + a.x*W/100, Y = y + a.y*H/100, major = a.kind === "capital";
          ctx.strokeStyle = "#112f3ade"; ctx.lineWidth = 3.2;
          ctx.fillStyle = major ? "#ffe7a2" : "#fffde8";
          if (W > 1320 || major && W > 470) {
            ctx.strokeText(a.name,X,Y-10); ctx.fillText(a.name,X,Y-10);
          }
          ctx.beginPath(); ctx.arc(X,Y,major ? 4.3 : 2.4,0,Math.PI*2);
          ctx.stroke(); ctx.fill();
        }
        ctx.restore();
      }
      ctx.restore();
      ctx.strokeStyle = "#d1c097bf"; ctx.lineWidth = 1;
      ctx.strokeRect(x-0.5,y-0.5,W+1,H+1);
      this.onDraw?.();
    }
    static symbol(id, season = 1) {
      const result = document.createElement("canvas");
      result.width = sw;
      result.height = sh;
      result.getContext("2d").drawImage(sheet(season),spriteX(id),spriteY(id),sw,sh,0,0,sw,sh);
      return result;
    }
    // 保存完整地形和实例。立体预览、海拔模式和可选图层不会改变方案卡片。
    static thumbnail(model, relief) {
      if (!relief) {
        relief = new Relief(model,640);
        relief.update(model,{mode:"map",water:true});
      }
      relief.tint(model.season);
      const thumb = document.createElement("canvas");
      const w = thumb.width = 512, h = thumb.height = 328;
      const ctx = thumb.getContext("2d");
      const f = Math.min(w/model.width,h/model.height);
      const W = model.width*f, H = model.height*f, x = (w-W)/2, y = (h-H)/2;
      ctx.fillStyle = "#173c48"; ctx.fillRect(0,0,w,h);
      ctx.beginPath(); ctx.rect(x,y,W,H); ctx.clip();
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(relief.canvas,x,y,W,H);
      vegetation(ctx,model,x,y,W,H,w,h,clamp(Math.min(W/240,H/160),1,3),model.season,true);
      return thumb.toDataURL("image/jpeg",.9);
    }
    thumbnail() {
      const ready = this.opts.mode!=="height" && this.opts.water && !this.opts.contours;
      return TerrainMap.thumbnail(this.m,ready ? this.relief : null);
    }
  }
  globalThis.TerrainMap = TerrainMap;
})();
