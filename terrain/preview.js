// 立体校对视图。与分块网格共用西南原点、海拔和西南至东北的对角线。
// 场景以地图中心的海平面为原点，只有显示时放大地形起伏和植物符号。
(() => {
  "use strict";

  const clamp = (v, a, b) => Math.max(a, Math.min(v, b));
  const { items } = TerrainCatalog;
  const palette = [
    [143, 178, 90], [233, 242, 245], [230, 191, 123],
    [171, 116, 71], [140, 134, 120], [241, 148, 115]
  ];
  const stride = 7; // x、y、z、R、G、B、有符号水深（米）

  // 索引按 32×32 格分段。每段保存地表及水面的联合包围盒，近景只绘制视锥中的连续区间。
  function gridIndices(nx,nz,chunks,vertices,exaggeration) {
    const indices = new Uint32Array(nx*nz*6), columns = nx+1;
    let next = 0;
    for (let row=0; row<nz; row+=32) {
      const north = Math.min(row+32,nz);
      for (let col=0; col<nx; col+=32) {
        const east = Math.min(col+32,nx), start = next;
        for (let z=row; z<north; z++) {
          for (let x=col; x<east; x++) {
            const a=z*columns+x, b=a+columns;
            indices[next++] = a; indices[next++] = b; indices[next++] = b+1;
            indices[next++] = a; indices[next++] = b+1; indices[next++] = a+1;
          }
        }
        if (!chunks) continue;
        let low = Infinity, high = -Infinity;
        for (let z=row; z<=north; z++) for (let x=col; x<=east; x++) {
          const i=(z*columns+x)*stride;
          low = Math.min(low,vertices[i+1]);
          high = Math.max(high,vertices[i+1] + Math.max(0,vertices[i+6])*exaggeration);
        }
        const a=(row*columns+col)*stride, b=(north*columns+east)*stride;
        chunks.push({start, count:next-start, x:(vertices[a]+vertices[b])/2, y:(low+high)/2,
          z:(vertices[a+2]+vertices[b+2])/2, dx:(vertices[b]-vertices[a])/2, dy:(high-low)/2,
          dz:(vertices[b+2]-vertices[a+2])/2});
      }
    }
    return indices;
  }

  function visible(chunk,view) {
    const { matrix:m, center, radius } = view;
    const { dx,dy,dz } = chunk;
    const x=chunk.x-center[0], y=chunk.y-center[1], z=chunk.z-center[2];
    const along = radius + m[2]*x + m[5]*y + m[8]*z;
    const depth = Math.abs(m[2])*dx + Math.abs(m[5])*dy + Math.abs(m[8])*dz;
    if (radius && (along+depth < .059 || along-depth > 3001)) return false;
    const w = radius ? along+depth : 1;
    const horizontal = Math.abs(m[0]*x + m[6]*z);
    const elevation = Math.abs(m[1]*x + m[4]*y + m[7]*z);
    return horizontal <= w + Math.abs(m[0])*dx + Math.abs(m[6])*dz &&
      elevation <= w + Math.abs(m[1])*dx + Math.abs(m[4])*dy + Math.abs(m[7])*dz;
  }

  function buildSurface(model, exaggeration) {
    const { nx, nz, heights, weights, seaLevel, width, height } = model;
    const dx = width / nx, dz = height / nz, cols = nx + 1;
    const vertices = new Float32Array(heights.length * stride);
    const climate = new Uint8Array(heights.length * 3);
    const horizon = new Float32Array(cols).fill(-Infinity);
    const step = Math.hypot(dx, dz);
    let lowest = Infinity, highest = -Infinity;
    // 自西北向东南扫过高度场，以相邻采样点估算山脊投影和凹地遮蔽。
    for (let row = nz; row >= 0; row--) {
      let last = -Infinity;
      for (let col = 0; col <= nx; col++) {
        const i = row * cols + col, v = i * stride;
        const h = heights[i], y = (h - seaLevel) * exaggeration;
        const depth = TerrainModel.wet(model, i);
        vertices[v] = col * dx - width / 2;
        vertices[v + 1] = y;
        vertices[v + 2] = row * dz - height / 2;
        vertices[v + 6] = depth;
        lowest = Math.min(lowest, y);
        highest = Math.max(highest, y + Math.max(0, depth) * exaggeration);

        const east = col < nx ? heights[i + 1] : h;
        const west = col ? heights[i - 1] : h;
        const north = row < nz ? heights[i + cols] : h;
        const south = row ? heights[i - cols] : h;
        const sx = (east - west) * exaggeration / (dx * (col && col < nx ? 2 : 1));
        const sz = (north - south) * exaggeration / (dz * (row && row < nz ? 2 : 1));
        const sun = (0.72 + 0.5 * (sx - sz)) / Math.sqrt(1 + sx * sx + sz * sz);
        const shade = clamp((last - step * 0.94 - y) / (step * 1.8), 0, 1);
        const hollow = clamp((north + south + west + east - 4 * h) * exaggeration / step, 0, 1);
        const next = horizon[col];
        horizon[col] = Math.max(y, last - step * 0.94);
        last = next;
        const light = clamp(sun * 0.6 + 0.56 - 0.23 * shade - 0.09 * hollow, 0.28, 1.2);
        const cool = Math.max(0, 1 - light);
        climate[i*3] = 255 * clamp(weights[6*i], 0, 1);
        // 同一张图上，积雪偏向缓坡、草地和岩石。水下及珊瑚保留原色。
        climate[i*3+1] = 255 * clamp((1 - weights[6*i+5] - .68*weights[6*i+2]) /
          Math.sqrt(1 + .44 * (sx*sx + sz*sz)), 0, 1);
        climate[i*3+2] = 212 * light;
        for (let k = 0; k < 3; k++) {
          let color = 0;
          for (let j = 0; j < 6; j++) color += weights[6 * i + j] * palette[j][k];
          vertices[v + 3 + k] = Math.min(255, color * light + cool * (24 + 34 * k)) / 255;
        }
      }
    }
    const base = lowest - Math.min(width, height) * 0.018;
    const chunks = [];
    const indices = gridIndices(nx,nz,chunks,vertices,exaggeration);
    return { vertices, indices, chunks, base, highest, exaggeration, climate };
  }

  // 仅在画幅四周画剖面，便于区分海平面、床底与背景。剖面不参与导出。
  function buildSides(model, surface, wet) {
    const { nx, nz } = model, { vertices: grid, base, exaggeration } = surface;
    const ring = [];
    for (let x = 0; x < nx; x++) ring.push(x);
    for (let z = 0; z < nz; z++) ring.push(z * (nx + 1) + nx);
    for (let x = nx; x > 0; x--) ring.push(nz * (nx + 1) + x);
    for (let z = nz; z > 0; z--) ring.push(z * (nx + 1));
    const vertices = new Float32Array(ring.length * 3 * stride);
    const indices = new Uint32Array(ring.length * 12);
    ring.forEach((point, i) => {
      const v = point * stride, x = grid[v], y = grid[v + 1], z = grid[v + 2];
      const depth = wet ? Math.max(0, grid[v + 6]) : 0;
      const a = i * 3, b = ((i + 1) % ring.length) * 3;
      vertices.set([x, base, z, .04, .10, .14, 0,
        x, y, z, .26, .28, .24, 0,
        x, y + depth * exaggeration, z, .06, .35, .44, 0], a * stride);
      indices.set([a, a + 1, b, b, a + 1, b + 1, a + 1, a + 2, b + 1, b + 1, a + 2, b + 2], i * 12);
    });
    return { vertices, indices };
  }

  function plantGroups(model, surface) {
    const { width, height, plants } = model;
    const groups = items.map(() => []);
    for (const p of plants) {
      const { y, depth } = TerrainModel.sample(model, p.x, p.z);
      if (depth > 0 && items[p.species].group !== "stone") continue;
      const yaw = p.yaw * Math.PI / 180;
      // 石头无需风相位。这一分量改存局部水深，以免冬季给水下石面覆雪。
      const extra = items[p.species].group === "stone" ? depth : p.phase;
      groups[p.species].push(p.x - width / 2, (y - model.seaLevel) * surface.exaggeration, p.z - height / 2, p.scale,
        Math.sin(yaw), Math.cos(yaw), extra);
    }
    return groups.map(group => new Float32Array(group));
  }

  function seasonWeights(season) {
    const value = ((season % 4) + 4) % 4;
    const i = Math.floor(value), f = value - i;
    const weights = [0,0,0,0];
    weights[(i+1)%4] = f*f*(3-2*f);
    weights[i] = 1 - weights[(i+1)%4];
    return weights;
  }

  // 与 Unity 自动草坪共用 8 米单元、固定随机种子、坡度和草地权重。
  // 只缓存相机附近的单元，永不改写手动摆放的花草或方案实例数。
  function meadow(model, exaggeration) {
    const { nx, nz, width, height, heights, seaLevel } = model;
    const cells = new Map();
    function generate(cx, cz) {
      const instances = [];
      const hash = Math.imul(cx, 73856093) ^ Math.imul(cz, 19349663) ^ 731;
      let seed;
      function random() {
        seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
        return (seed & 0xffffff) / 16777216;
      }
      for (let i = 0; i < 196; i++) {
        seed = hash ^ Math.imul(i+1,2654435761);
        const x = cx * 8 + (i % 14 + .1 + .8*random()) * 8/14;
        const z = cz * 8 + (Math.floor(i/14) + .1 + .8*random()) * 8/14;
        if (x >= width || z >= height) continue;
        const sample = TerrainModel.sample(model,x,z);
        if (sample.depth > 0 || sample.weights[0] < .58) continue;
        const u = x / width * nx, v = z / height * nz;
        const a = Math.floor(v) * (nx+1) + Math.floor(u);
        const right = u - Math.floor(u) > v - Math.floor(v);
        const j = right ? a : a + nx + 1, k = right ? a + 1 : a;
        const sx = (heights[j+1] - heights[j]) * nx / width;
        const sz = (heights[k+nx+1] - heights[k]) * nz / height;
        if (sx*sx + sz*sz > .28272) continue;
        const yaw = random() * 2 * Math.PI;
        instances.push(x - width/2, (sample.y - seaLevel)*exaggeration, z - height/2,
          .8+.4*random(), Math.sin(yaw), Math.cos(yaw), random()*2*Math.PI);
      }
      return new Float32Array(instances);
    }
    return eye => {
      const col = Math.floor((eye[0]+width/2)/8), row = Math.floor((eye[2]+height/2)/8);
      const active = new Set();
      for (let x = Math.max(0,col-4); x <= col+4 && x*8 < width; x++) {
        for (let z = Math.max(0,row-4); z <= row+4 && z*8 < height; z++) {
          const key = x + z*Math.ceil(width/8);
          if (!cells.has(key)) cells.set(key, generate(x,z));
          active.add(key);
        }
      }
      for (const key of cells.keys()) if (!active.has(key)) cells.delete(key);
      return cells.values();
    };
  }

  function itemSize(item, view) {
    if (view.grove) return item.height;
    // 全图时保留易于辨识的符号高度；林间使用标称高度。
    const multiplier = item.group === "tree" ? 1.12 : item.group === "stone" ? .56 : .44;
    return Math.max(view.symbolSize * multiplier, item.height);
  }

  // 改变相机时才重分可见批次。只在十分靠近时启用带花瓣、叶片和枝桠的细网格。
  function batches(scene, view) {
    const out = new Map();
    const { matrix: m, center, radius, stretch, pixelScale } = view;
    // 先按投影高度排序档位，避免后加入画面的花树因编号偏大而始终使用远景模型。
    const buckets = [[],[],[],[]];
    function collect(instances, species, generated = false) {
      if (!instances.length) return;
      const size = itemSize(items[species],view);
      const tree = items[species].group === "tree";
      for (let i = 0; i < instances.length; i += stride) {
        const x = instances[i] - center[0], z = instances[i+2] - center[2];
        const extent = instances[i+3] * size;
        const y = instances[i+1] - center[1] + extent*.5/stretch;
        const w = radius ? radius + m[2]*x + m[5]*y + m[8]*z : 1;
        if (radius && (w < -extent || w > (generated ? 32 : tree ? 680 : 185))) continue;
        const right = Math.abs(m[0]*x + m[6]*z), up = Math.abs(m[1]*x + m[4]*y + m[7]*z);
        const padding = extent * (radius ? 3.8 : Math.abs(m[0])+Math.abs(m[6])+Math.abs(m[4])/stretch);
        if (right > w+padding || up > w+padding) continue;
        const height = extent * pixelScale / Math.max(.15,w);
        if (height < .45 && radius) continue;
        const ratio = height/(tree ? 74 : generated ? 26 : 15);
        const tier = ratio >= 2.2 ? 0 : ratio >= 1 ? 1 : height > (tree ? 13 : 4) ? 2 : 3;
        buckets[tier].push(instances,i,species);
      }
    }
    scene.groups.forEach((group, index) => collect(group, index));
    if (view.grove && scene.grass) for (const cell of scene.grass(view.eye)) collect(cell,0,true);
    let detail = 0, medium = 0;
    for (let t=0; t<buckets.length; t++) {
      const bucket = buckets[t];
      for (let j=0; j<bucket.length; j+=3) {
        const instances = bucket[j], i = bucket[j+1], species = bucket[j+2];
        const cost = items[species].group === "tree" ? 6 : species === 0 ? .14 : 1;
        let lod = 2;
        if (t < 2 && detail < 610) { lod = 0; detail += cost; }
        else if (t < 3 && medium < 1380) { lod = 1; medium += cost; }
        const key = species * 3 + lod;
        if (!out.has(key)) out.set(key,[]);
        const batch = out.get(key);
        for (let k=0; k<stride; k++) batch.push(instances[i+k]);
      }
    }
    return out;
  }

  const vertexShader = `#version 300 es
    precision highp float;
    precision highp int;
    layout(location=0) in vec3 position;
    layout(location=1) in vec3 tint;
    layout(location=2) in float depth;
    layout(location=3) in vec4 anchor;
    layout(location=4) in vec3 rotation;
    layout(location=5) in vec3 extra;
    layout(location=6) in vec2 uv;
    uniform mat3 projection;
    uniform vec3 center;
    uniform vec4 seasons;
    uniform vec2 fov;
    uniform float exaggeration, time, symbolSize, wind, stretch, radius;
    uniform int layer, species, family;
    out vec3 color, world, cover, outward;
    out vec2 tex;
    out float waterDepth;
    flat out int part;

    vec3 grow() {
      vec3 p = position;
      part = int(depth);
      float seed = fract(depth);
      float spring = seasons.x, summer = seasons.y, autumn = seasons.z, winter = seasons.w;
      float phase = rotation.z;
      float random = sin(phase * 15. + 1.7 * rotation.x);
      float tone = .85 + .21 * tint.g + .08 * random;
      if (part == 1) {
        // 落叶树的每簇叶片以不同速度收向枝梢。常绿树使用另一部位编号。
        vec3 blossom = species == 18 ? mix(vec3(.58,.75,.38),vec3(1.,.72,.79),smoothstep(.21,.87,seed))
                                    : vec3(.565,.746,.35);
        vec3 orange = species == 19 ? vec3(.96,.34,.14) :
                      species == 24 ? vec3(1.,.82,.18) :
                      species == 21 ? vec3(.83,.71,.28) : vec3(.96,.53,.16);
        vec3 seasonal = blossom*spring + orange*autumn + vec3(.65,.71,.79)*winter;
        color = tint*summer + seasonal*(.46 + tint.g*.61 + seed*.11);
        p = mix(extra, p, max(.16,1.-winter*(.39+seed*.57)-.09*spring));
      } else if (part == 2) {
        color *= vec3(1.+.11*spring+.084*autumn,1.+.08*spring,1.);
        color = mix(color,vec3(.27,.40,.42),.58*winter);
      } else if (part == 3 || part == 8) {
        color = mix(tint, tint*vec3(1.02,1.12,1.06), spring);
        color = mix(color, vec3(.91,.76,.42)*(.47+tint.g*.86),autumn);
        color = mix(color, vec3(.71,.71,.66)*(.64+tint.g*.49),winter);
        p.y *= 1. - winter*.48;
      } else if (part == 4 || part == 5 || part == 7) {
        float bloom = part == 7 ? .94*smoothstep(.09,.9,spring) : part == 5 ? smoothstep(.37,.93,autumn) : 1.-.54*autumn-winter;
        p = mix(extra,p,bloom);
        if (part == 4) p.y *= 1.-winter*.48;
      }
      mat2 turn = mat2(rotation.y, -rotation.x, rotation.x, rotation.y);
      outward = position - extra;
      outward.xz = turn * outward.xz;
      p.xz = turn * p.xz;
      if (family != 3) {
        // 树干与枝梢共享缓慢的弯曲，叶片叠加次级摆动。草坪含局部阵风和独立相位。
        bool tree = family == 2;
        float h = max(0.,p.y);
        float field = dot(anchor.xz,vec2(.364,.234));
        float sway = sin(time*(1.32+.13*random) + phase + field*.21);
        float gust = sin(time*1.65 + field);
        float wave = time * (3.4+.91*rotation.x) + phase;
        vec2 flow = vec2(.64 + .52*sway + .6*gust, .38*cos(wave*.63));
        float flex = tree ? .041 : .21;
        if (species == 21 || species == 29) flex *= 1.45;
        p.xz += h*h*wind*flex*flow;
        if (part != 0) {
          float flutter = sin(wave + dot(p.xz,vec2(8.7,6.3)) + p.y*13.);
          p.x += h*wind*flutter*(tree ? .011 : .078);
          p.y += h*wind*flutter*(tree ? .004 : .027);
        }
        color *= tone;
      }
      p.y /= stretch;
      return anchor.xyz + p * symbolSize * anchor.w;
    }

    void main() {
      color = tint;
      waterDepth = depth;
      cover = extra;
      outward = vec3(0.,1.,0.);
      tex = uv;
      part = 0;
      if (layer == 4) {
        vec2 q = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
        world = vec3(q*fov,1.);
        gl_Position = vec4(q,.99999,1.);
        return;
      }
      world = position;
      if (layer == 1) world.y += depth * exaggeration;
      if (layer == 3) {
        world = grow();
        if (family == 3) waterDepth = anchor.y + rotation.z*exaggeration - world.y;
      }
      vec3 clip = projection * (world - center);
      if (radius > 0.) {
        float d = clip.z + radius;
        // 近截面 6 cm、远截面 3000 m。地形的可视范围外渐隐到地平线。
        gl_Position = vec4(clip.xy, d*1.00004-.1200024,d);
      } else gl_Position = vec4(clip,1.);
    }
  `;

  const fragmentShader = `#version 300 es
    precision highp float;
    precision highp int;
    precision highp sampler2DShadow;
    in vec3 color, world, cover, outward;
    in vec2 tex;
    in float waterDepth;
    flat in int part;
    uniform int layer, species;
    uniform float time, radius;
    uniform vec2 extent;
    uniform vec3 center;
    uniform vec4 axes, seasons;
    uniform mat3 shadowBasis;
    uniform sampler2D shadows, grain, leaves, roots;
    uniform sampler2DShadow canopy;
    uniform bool plants, useCanopy;
    out vec4 pixel;
    const vec3 sun = vec3(-.512,.754,.411);
    float noiseAt(vec2 p) { return texture(grain,p/256.).r; }
    vec3 horizon() {
      return vec3(.906,.949,.926) + seasons.z*vec3(.07,.014,-.045) + seasons.w*vec3(.02,.016,.09);
    }
    vec3 sky() {
      float x = axes.x, z = axes.y, u = axes.z, v = axes.w;
      vec3 ray = normalize(vec3(x*world.x+z*(v*world.y+u),u*world.y-v,-z*world.x+x*(v*world.y+u)));
      float t = max(0.,ray.y);
      vec3 zenith = mix(vec3(.31,.646,.871), vec3(.45,.59,.77),seasons.w);
      vec3 c = mix(horizon(),zenith,smoothstep(0.,.75,t));
      vec2 uv = ray.xz*2.1/(.23+t) + vec2(.011*time,0.);
      float cloud = .58*noiseAt(uv) + .28*noiseAt(uv*3.7) + .14*noiseAt(uv*11.4);
      float opacity = smoothstep(.52,.675,cloud)*smoothstep(0.,.15,t);
      return mix(c,vec3(1.,.995,.96),opacity*.87);
    }
    float shadow() {
      if (!plants) return 0.;
      if (radius <= 0.) return texture(shadows,world.xz / extent + .5).r;
      if (!useCanopy) return 0.;
      vec3 p = shadowBasis * (world - center)*.5+.5;
      float fade = max(abs(p.x-.5),abs(p.y-.5));
      if (fade >= .5 || p.z <= 0. || p.z >= 1.) return 0.;
      p.z -= .0007;
      return (1.-texture(canopy,p))*(1.-smoothstep(.42,.5,fade));
    }
    float snow(vec2 coord) {
      if (seasons.w < .001) return 0.;
      float frost = .73*noiseAt(coord*.48) + .27*noiseAt(coord*3.9);
      float coverAmount = smoothstep(.59,.9,seasons.w + .84*(frost-.5));
      return mix(coverAmount,1.,smoothstep(.91,1.,seasons.w));
    }
    vec3 rock(vec3 tint, vec3 normal) {
      vec2 area = world.xz + world.y*vec2(.37,.52);
      float crag = noiseAt(area*6.);
      float fleck = noiseAt(area*41.);
      vec3 c = tint*(.86 + .13*crag + .15*fleck);
      float line = sin(world.y*24. + .54*world.x + crag*1.2);
      if (species == 30) c += (fleck-.5)*.18;
      if (species == 31 || species == 33) c *= .97 + .09*line;
      if (species == 35 || species == 37) {
        float shine = pow(abs(dot(normal,sun)),6.);
        c += vec3(.28,.32,.45) * shine;
      }
      if (species == 38) c = mix(vec3(.39,.39,.37)*(.7+.51*crag),
        vec3(.47,.61,.23)*(.74+.36*fleck),smoothstep(.25,.76,normal.y+crag-.51));
      if (species == 39) c *= 1. - .22*smoothstep(.84,.99,line);
      if (species == 41) c *= .79 + .23*smoothstep(.19,.3,fleck);
      return c;
    }
    void main() {
      if (layer == 4) {
        pixel = vec4(sky(),1.);
        return;
      }
      vec3 c = color;
      float alpha = 1.;
      bool foliage = layer == 3 && tex.x >= 0.;
      if (foliage) {
        vec4 card = texture(leaves,tex);
        if (card.a < .47) discard;
        c *= .39 + 1.21*card.r/card.a;
      }
      if (layer == 1) {
        float d = waterDepth;
        float bank = 1. - smoothstep(0., max(.15, fwidth(d)*1.1), d);
        if (d <= 0.) discard;
        c = mix(vec3(.23,.87,.80),vec3(.055,.52,.70),1.-exp(-d*.044));
        c = mix(c,vec3(.05,.23,.41),1.-exp(-d*.007));
        vec2 p = world.xz*(radius > 0. ? .95 : .013);
        float swell = sin(.7*p.x - .35*p.y + time*.4);
        float wave = sin(.91*p.x + 2.6*p.y + 1.7*swell + time*.67);
        float ripple = sin(1.2*p.x - 5.3*p.y + wave*3. + time*.57);
        c += vec3(.075,.15,.16)*pow(max(0.,ripple*wave*swell),3.);
        c = mix(c,vec3(.80,1.,.94),.64*bank);
        alpha = .38 + .43*(1.-exp(-d*.044)) + .20*bank;
      } else if (layer == 0) {
        float grass = cover.x;
        c = mix(c, c*vec3(1.1,1.08,1.06), grass*seasons.x);
        c = mix(c, vec3(.89,.695,.32)*cover.z*1.12, grass*seasons.z*.89);
        float scale = radius > 0. ? 1. : 72.;
        vec2 ground = world.xz / scale;
        float field = .6*noiseAt(ground*.21)+.26*noiseAt(ground*1.8)+.14*noiseAt(ground*15.);
        c *= .84 + .28*field;
        if (radius > 0.) {
          c *= 1. - grass*.095;
          c += grass*vec3(.17,.12,.04)*(field-.5);
        }
        if (waterDepth < .01) {
          vec3 ice = vec3(.94,.96,1.)*(.29+cover.z*.85);
          c = mix(c,ice,cover.y*snow(ground));
        }
        c *= 1.-vec3(.37,.29,.14)*shadow();
        if (plants && radius > 0.) {
          vec2 mask = (world.xz - floor(center.xz/8.)*8.)/64.;
          float border = max(abs(mask.x),abs(mask.y));
          c *= 1.-vec3(.36,.3,.19)*texture(roots,mask+.5).r*(1.-smoothstep(.4,.5,border));
        }
      } else if (layer == 3 && radius > 0.) {
        vec3 n = normalize(cross(dFdy(world),dFdx(world)));
        bool branch = part == 1 || part == 2 || part == 7;
        if (branch) {
          vec3 radial = normalize(outward + vec3(.00001,0.,0.));
          n = normalize(mix(n,radial,foliage ? .79 : .62));
          c *= .92 + .13*noiseAt(world.xy*3.4) + .06*radial.y;
        } else if (part == 0) {
          c *= .87+.26*noiseAt(world.xz*27.+world.y*.94);
        }
        float diffuse = dot(n,sun);
        float lit = smoothstep(-.34,.61,diffuse);
        if (part == 6) c = rock(c,n);
        if (part == 3 || part == 8) {
          float patchiness = noiseAt(world.xz*.33);
          c *= .84 + .22*patchiness;
          c += vec3(.031,.049,.062);
          c += vec3(.18,.09,0.)*(patchiness-.5);
          lit = .49 + .38*lit;
        }
        float top = smoothstep(-.32,.78,n.y);
        float snowCover = part == 0 ? top*.67 : part == 6 ? top : .29+.71*top;
        float snowAmount = snowCover * snow(world.xz + world.y*.62);
        if (part == 6) snowAmount *= 1.-smoothstep(-.05,.01,waterDepth);
        c = mix(c,vec3(.94,.965,1.),snowAmount);
        c *= mix(vec3(.727,.814,.92),vec3(1.106,1.07,1.026),lit);
        if (foliage && branch) c += vec3(.066,.079,.039)*(1.-seasons.w);
        c *= 1.-vec3(.31,.25,.15)*shadow();
      }
      if (radius > 0.) {
        float d = 1./gl_FragCoord.w;
        float mist = .28*smoothstep(15.,67.,d)+.25*smoothstep(36.,310.,d)+.36*smoothstep(206.,1380.,d)+.11*smoothstep(1200.,2650.,d);
        c = mix(c,horizon(),mist);
      } else {
        float haze = clamp(gl_FragCoord.z-.5,0.,.3);
        c = mix(c,vec3(.67,.86,.91),haze*.42);
      }
      pixel = vec4(c,alpha);
    }
  `;

  // 将树影投到地图的 XZ 平面，再按地表世界坐标取色。这样陡坡上的影子
  // 仍然贴合地面，不需给每株树另建阴影网格。
  function treeShadows(gl, scene) {
    const { width, height, groups } = scene;
    const trees = items.filter(item => item.group === 'tree');
    const count = trees.reduce((n,item) => n + groups[item.id].length / stride, 0);
    const n = count ? 1024 : 1;
    const maxSize = Math.min(width, height) / n * Math.sqrt(3e6 / (count || 1));
    const mask = new Uint8Array(n * n);
    for (const tree of trees) {
      const instances = groups[tree.id];
      for (let i = 0; i < instances.length; i += stride) {
        const size = Math.min(maxSize, instances[i + 3] * Math.max(tree.height * .56, .0032 * Math.min(width,height)));
        const cx = ((instances[i] + size * .32) / width + .5) * n;
        const cz = ((instances[i + 2] - size * .32) / height + .5) * n;
        const rx = size * n / width, rz = size * n / height;
        for (let z = Math.max(0, Math.floor(cz - rz)); z < Math.min(n, cz + rz); z++) {
          for (let x = Math.max(0, Math.floor(cx - rx)); x < Math.min(n, cx + rx); x++) {
            const dx = (x + .5 - cx) / rx, dz = (z + .5 - cz) / rz;
            const shade = 1 - dx * dx - dz * dz;
            if (shade > 0) mask[z*n+x] = Math.max(mask[z*n+x], shade * 255);
          }
        }
      }
    }
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, n, n, 0, gl.RED, gl.UNSIGNED_BYTE, mask);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  }

  // 柔和的接地暗部随观察窗口移动；不沿用远景的放大符号大小。
  function contacts(gl, scene) {
    const n = 384, span = 64, scale = n/span;
    const mask = new Uint8Array(n*n);
    let cx, cz;
    return center => {
      const x = Math.floor(center[0]/8)*8, z = Math.floor(center[2]/8)*8;
      if (cx === x && cz === z) return;
      cx = x; cz = z;
      mask.fill(0);
      let work = 0;
      for (const item of items) {
        const instances = scene.groups[item.id];
        const radius = item.height * (item.group === "tree" ? .37 : item.group === "stone" ? 1.2 : .71);
        for (let i = 0; i < instances.length && work < 2e6; i += stride) {
          const px = (instances[i]-x)*scale+n/2, pz = (instances[i+2]-z)*scale+n/2;
          const r = Math.min(72,scale*radius*instances[i+3]);
          if (px+r<0 || pz+r<0 || px-r>=n || pz-r>=n) continue;
          work += r*r*4;
          for (let row=Math.max(0,Math.floor(pz-r)); row<Math.min(n,pz+r); row++) {
            for (let col=Math.max(0,Math.floor(px-r)); col<Math.min(n,px+r); col++) {
              const d = ((row+.5-pz)**2 + (col+.5-px)**2)/(r*r);
              if (d < 1) {
                const k = row*n+col;
                mask[k] = Math.max(mask[k],(1-d)*(1-d)*255);
              }
            }
          }
        }
      }
      gl.activeTexture(gl.TEXTURE4);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,n,n,0,gl.RED,gl.UNSIGNED_BYTE,mask);
      gl.activeTexture(gl.TEXTURE0);
    };
  }

  // 一个深度通道为林间提供树影。地面与半透明水面复用同一张网格。
  function gpuRenderer(gl, scene) {
    const buffers = [], arrays = [], programs = [], textures = [];
    const params = ["layer","time","projection","center","exaggeration","symbolSize","wind",
      "extent","plants","stretch","seasons","species","family","radius","axes","fov",
      "shadows","grain","canopy","useCanopy","shadowBasis","leaves","roots"];

    function compile(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      return shader;
    }
    function program(fragment) {
      const handle = gl.createProgram();
      for (const shader of [compile(gl.VERTEX_SHADER, vertexShader), compile(gl.FRAGMENT_SHADER, fragment)]) {
        gl.attachShader(handle,shader);
        gl.deleteShader(shader);
      }
      gl.linkProgram(handle);
      if (!gl.getProgramParameter(handle,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(handle));
      const value = { handle };
      for (const key of params) value[key] = gl.getUniformLocation(handle,key);
      programs.push(handle);
      return value;
    }
    const main = program(fragmentShader);
    const depth = program(`#version 300 es
      precision highp float;
      in vec2 tex;
      uniform sampler2D leaves;
      void main() { if (tex.x >= 0. && texture(leaves,tex).a < .47) discard; }`);

    function buffer(target, data) {
      const handle = gl.createBuffer();
      buffers.push(handle);
      gl.bindBuffer(target,handle);
      if (data) gl.bufferData(target,data,gl.STATIC_DRAW);
      return handle;
    }
    function attr(id, n, offset, step = stride) {
      gl.enableVertexAttribArray(id);
      gl.vertexAttribPointer(id,n,gl.FLOAT,false,step*4,offset*4);
    }
    function layout(vertices, step) {
      const vao = gl.createVertexArray();
      arrays.push(vao);
      gl.bindVertexArray(vao);
      buffer(gl.ARRAY_BUFFER,vertices);
      attr(0,3,0,step); attr(1,3,3,step); attr(2,1,6,step);
      return vao;
    }
    function mesh({ vertices, indices, climate, chunks }) {
      const vao = layout(vertices,stride);
      const solid = buffer(gl.ELEMENT_ARRAY_BUFFER,indices);
      // 少量三角形被水面覆盖的地图只额外保留涉水索引。大面积海图直接共用地面索引。
      let liquid = solid;
      if (climate) {
        const wet = i => vertices[indices[i]*stride+6]>0 || vertices[indices[i+1]*stride+6]>0 || vertices[indices[i+2]*stride+6]>0;
        let n = 0;
        for (const chunk of chunks) {
          chunk.wetStart = n;
          for (let i=chunk.start; i<chunk.start+chunk.count; i+=3) if (wet(i)) n+=3;
          chunk.wetCount = n-chunk.wetStart;
        }
        if (n < indices.length*.43) {
          const list = new Uint32Array(n);
          for (let i=0, j=0; i<indices.length; i+=3) if (wet(i)) {
            list[j++] = indices[i]; list[j++] = indices[i+1]; list[j++] = indices[i+2];
          }
          liquid = buffer(gl.ELEMENT_ARRAY_BUFFER,list);
        } else {
          for (const chunk of chunks) {
            chunk.wetStart = chunk.start;
            if (chunk.wetCount) chunk.wetCount = chunk.count;
          }
        }
        buffer(gl.ARRAY_BUFFER,climate);
        gl.enableVertexAttribArray(5);
        gl.vertexAttribPointer(5,3,gl.UNSIGNED_BYTE,true,3,0);
      }
      let previousKey;
      const runs = [[],[]];
      const append = (list,start,count) => {
        if (!count) return;
        const last = list.length-2;
        if (last>=0 && list[last]+list[last+1]===start) list[last+1]+=count;
        else list.push(start,count);
      };
      return (layer,view) => {
        gl.uniform1i(main.layer,layer);
        gl.bindVertexArray(vao);
        if (!chunks) return gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_INT,0);
        if (view.key !== previousKey) {
          previousKey = view.key;
          runs[0].length = runs[1].length = 0;
          for (const chunk of chunks) if (visible(chunk,view)) {
            append(runs[0],chunk.start,chunk.count);
            append(runs[1],chunk.wetStart,chunk.wetCount);
          }
        }
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,layer === 1 ? liquid : solid);
        const list = runs[layer];
        for (let i=0; i<list.length; i+=2) gl.drawElements(gl.TRIANGLES,list[i+1],gl.UNSIGNED_INT,list[i]*4);
      };
    }
    const surface = mesh(scene.surface);
    const sides = scene.sides.map(side => mesh(side));
    const shapes = new Map();
    function instanceMesh(key) {
      const species = Math.floor(key/3), lod = key % 3;
      const item = items[species], family = {grass:0,flower:1,tree:2,stone:3}[item.group];
      const vertices = TerrainShapes.build(species,lod);
      const vao = layout(vertices,12);
      attr(5,3,7,12); attr(6,2,10,12);
      const anchors = buffer(gl.ARRAY_BUFFER);
      attr(3,4,0); attr(4,3,4);
      gl.vertexAttribDivisor(3,1); gl.vertexAttribDivisor(4,1);
      let count;
      return {
        cast: family >= 2 && lod < 2,
        set(group) {
          count = group.length / stride;
          gl.bindBuffer(gl.ARRAY_BUFFER,anchors);
          gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(group),gl.DYNAMIC_DRAW);
        },
        draw(prog, view) {
          gl.uniform1i(prog.species,species);
          gl.uniform1i(prog.family,family);
          gl.uniform1f(prog.symbolSize,itemSize(item,view));
          gl.bindVertexArray(vao);
          gl.drawArraysInstanced(gl.TRIANGLES,0,vertices.length/12,count);
        }
      };
    }
    let prior, active;
    function prepare(view) {
      if (prior === view.key) return;
      prior = view.key;
      active = [];
      if (view.grove) updateContacts(view.center);
      for (const [key, group] of batches(scene,view)) {
        if (!shapes.has(key)) shapes.set(key,instanceMesh(key));
        const model = shapes.get(key);
        model.set(group);
        active.push(model);
      }
    }

    // 静态纹理用于全图树影、世界坐标纹理和叶簇。近景深度、接触投影按需更新。
    gl.activeTexture(gl.TEXTURE0);
    textures.push(treeShadows(gl,scene));
    gl.activeTexture(gl.TEXTURE1);
    const grain = gl.createTexture();
    textures.push(grain);
    gl.bindTexture(gl.TEXTURE_2D,grain);
    const values = new Uint8Array(256*256);
    let state = 763821;
    for (let i = 0; i < values.length; i++) {
      state ^= state << 13; state ^= state >>> 17; state ^= state << 5;
      values[i] = state & 255;
    }
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,values);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    const updateContacts = contacts(gl,scene);
    gl.activeTexture(gl.TEXTURE4);
    const roots = gl.createTexture();
    textures.push(roots);
    gl.bindTexture(gl.TEXTURE_2D,roots);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,1,1,0,gl.RED,gl.UNSIGNED_BYTE,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.activeTexture(gl.TEXTURE3);
    const leaves = gl.createTexture();
    textures.push(leaves);
    gl.bindTexture(gl.TEXTURE_2D,leaves);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,TerrainShapes.leaves());
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.activeTexture(gl.TEXTURE2);
    const size = 1024;
    const canopy = gl.createTexture();
    textures.push(canopy);
    gl.bindTexture(gl.TEXTURE_2D,canopy);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,size,size,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    const shadowBuffer = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER,shadowBuffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,canopy,0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    const enabled = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.activeTexture(gl.TEXTURE0);
    gl.useProgram(depth.handle);
    gl.uniform1i(depth.leaves,3);
    gl.useProgram(main.handle);
    gl.uniform1i(main.leaves,3); gl.uniform1i(main.roots,4);
    gl.uniform1i(main.shadows,0); gl.uniform1i(main.grain,1); gl.uniform1i(main.canopy,2);
    gl.uniform2f(main.extent,scene.width,scene.height);
    gl.uniform1f(main.exaggeration,scene.surface.exaggeration);
    gl.enable(gl.DEPTH_TEST);
    gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ONE_MINUS_SRC_ALPHA);

    return {
      draw(view, options, seconds) {
        const weights = seasonWeights(options.season);
        function set(prog, matrix, radius) {
          gl.useProgram(prog.handle);
          gl.uniformMatrix3fv(prog.projection,false,matrix);
          gl.uniform3fv(prog.center,view.center);
          gl.uniform1f(prog.radius,radius);
          gl.uniform1f(prog.stretch,view.stretch);
          gl.uniform1f(prog.time,seconds);
          gl.uniform4fv(prog.seasons,weights);
          gl.uniform1f(prog.wind,options.wind);
        }
        if (options.plants) prepare(view);
        const cast = enabled && options.plants && view.grove;
        if (cast) {
          const r = clamp(view.radius*1.44,14,75);
          const light = [.625/r,.578/r,.512/122, 0,.657/r,-.754/122, .781/r,-.462/r,-.411/122];
          light[4] *= view.stretch; light[5] *= view.stretch;
          set(depth,light,0);
          gl.bindFramebuffer(gl.FRAMEBUFFER,shadowBuffer);
          gl.viewport(0,0,size,size);
          gl.clear(gl.DEPTH_BUFFER_BIT);
          gl.uniform1i(depth.layer,3);
          gl.enable(gl.POLYGON_OFFSET_FILL);
          gl.polygonOffset(1.25,2.);
          for (const shape of active) if (shape.cast) shape.draw(depth,view);
          gl.disable(gl.POLYGON_OFFSET_FILL);
          gl.bindFramebuffer(gl.FRAMEBUFFER,null);
          gl.useProgram(main.handle);
          gl.uniformMatrix3fv(main.shadowBasis,false,light);
        }
        set(main,view.matrix,view.radius);
        gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform1i(main.plants,options.plants);
        gl.uniform1i(main.useCanopy,cast);
        if (view.grove) {
          gl.bindVertexArray(null);
          gl.uniform1i(main.layer,4);
          gl.uniform2fv(main.fov,view.fov);
          gl.uniform4fv(main.axes,view.axes);
          gl.disable(gl.DEPTH_TEST);
          gl.drawArrays(gl.TRIANGLES,0,3);
          gl.enable(gl.DEPTH_TEST);
        } else sides[options.water ? 1 : 0](2);
        surface(0,view);
        if (options.plants) {
          gl.uniform1i(main.layer,3);
          for (const shape of active) shape.draw(main,view);
        }
        if (options.water) {
          gl.enable(gl.BLEND);
          surface(1,view);
          gl.disable(gl.BLEND);
        }
      },
      destroy() {
        gl.bindVertexArray(null);
        gl.bindBuffer(gl.ARRAY_BUFFER,null);
        gl.useProgram(null);
        arrays.forEach(array => gl.deleteVertexArray(array));
        buffers.forEach(handle => gl.deleteBuffer(handle));
        textures.forEach(texture => gl.deleteTexture(texture));
        programs.forEach(handle => gl.deleteProgram(handle));
        gl.deleteFramebuffer(shadowBuffer);
      }
    };
  }

  // 软件模式拖动大图时临时使用稀疏网格，停止操作后恢复逐格显示。
  function sparseGrid(scene) {
    const step = Math.ceil(Math.sqrt(scene.nx * scene.nz / 120000));
    if (step < 2) return scene;
    const nx = Math.ceil(scene.nx / step), nz = Math.ceil(scene.nz / step);
    const vertices = new Float32Array((nx + 1) * (nz + 1) * stride);
    const climate = new Uint8Array((nx+1)*(nz+1)*3);
    let offset = 0;
    for (let z = 0; z <= nz; z++) {
      for (let x = 0; x <= nx; x++) {
        const i = (Math.round(z * scene.nz / nz) * (scene.nx + 1) + Math.round(x * scene.nx / nx)) * stride;
        for (let k = 0; k < 3; k++) climate[offset/stride*3+k] = scene.surface.climate[i/stride*3+k];
        for (let k = 0; k < stride; k++) vertices[offset++] = scene.surface.vertices[i + k];
      }
    }
    const surface = { ...scene.surface, vertices, climate, indices: gridIndices(nx, nz) };
    return { surface, sides: [false, true].map(wet => buildSides({ nx, nz }, surface, wet)) };
  }

  // 没有 WebGL 2 的设备也使用相同网格。按屏幕像素插值高度、色彩和水深，
  // 深度缓冲负责山体遮挡；软件模式只在操作或尺寸变化时绘制静帧。
  function softwareRenderer(ctx, scene) {
    const { canvas } = ctx;
    const quick = sparseGrid(scene), meshes = new Map();
    let points = new Float32Array(Math.max(scene.surface.vertices.length, scene.sides[0].vertices.length) / stride * 3);
    let image, zbuffer;
    function draw(view, options) {
      const { surface, sides } = view.moving ? quick : scene;
      const { width, height } = canvas, { matrix: m, center } = view;
      if (!image || width !== image.width || height !== image.height) {
        image = ctx.createImageData(width, height);
        zbuffer = new Float32Array(width * height);
      }
      const data = image.data;
      const season = seasonWeights(options.season);
      data.fill(0);
      if (view.grove) for (let i=0; i<data.length; i+=4) {
        data[i] = 192; data[i+1] = 224; data[i+2] = 236; data[i+3] = 255;
      }
      zbuffer.fill(Infinity);
      function project(vertices, index, offset, water) {
        const x = vertices[index] - center[0], z = vertices[index + 2] - center[2];
        const y = vertices[index + 1] - center[1] + (water ? vertices[index + 6] * surface.exaggeration : 0);
        points[offset] = (.5 + .5 * (m[0] * x + m[3] * y + m[6] * z)) * width;
        points[offset + 1] = (.5 - .5 * (m[1] * x + m[4] * y + m[7] * z)) * height;
        points[offset + 2] = m[2] * x + m[5] * y + m[8] * z;
      }

      function raster({ vertices, indices, climate }, water=false) {
        if (points.length < vertices.length/stride*3) points = new Float32Array(vertices.length/stride*3);
        for (let i = 0, j = 0; i < vertices.length; i += stride, j += 3) project(vertices, i, j, water);
        for (let t = 0; t < indices.length; t += 3) {
          const a = indices[t], b = indices[t + 1], c = indices[t + 2];
          const i = a * stride, j = b * stride, k = c * stride;
          if (water && vertices[i + 6] <= 0 && vertices[j + 6] <= 0 && vertices[k + 6] <= 0) continue;
          const ax = points[a*3], ay = points[a*3+1], bx = points[b*3], by = points[b*3+1];
          const cx = points[c*3], cy = points[c*3+1];
          const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - .5));
          const x1 = Math.min(width - 1, Math.floor(Math.max(ax, bx, cx) - .5));
          const y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - .5));
          const y1 = Math.min(height - 1, Math.floor(Math.max(ay, by, cy) - .5));
          if (x1 < x0 || y1 < y0) continue;
          const area = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
          if (Math.abs(area) < 1e-8) continue;
          const du = (by - cy) / area, dv = (cy - ay) / area;
          for (let y = y0; y <= y1; y++) {
            let u = (x0 + .5 - cx) * du + (y + .5 - cy) * (cx - bx) / area;
            let v = (x0 + .5 - cx) * dv + (y + .5 - cy) * (ax - cx) / area;
            for (let x = x0; x <= x1; x++, u += du, v += dv) {
              const w = 1 - u - v;
              if (u < -1e-7 || v < -1e-7 || w < -1e-7) continue;
              const p = x + y * width, pixel = p * 4;
              const z = points[a*3+2] * u + points[b*3+2] * v + points[c*3+2] * w;
              if (z >= zbuffer[p]) continue;
              if (water) {
                const d = vertices[i + 6] * u + vertices[j + 6] * v + vertices[k + 6] * w;
                if (d <= 0) continue;
                const shallow = Math.exp(-d * .044), sea = Math.exp(-d * .007);
                const alpha = .89 - .49 * Math.exp(-d * .055);
                data[pixel] = data[pixel] * (1 - alpha) + alpha * (13 + 45 * shallow);
                data[pixel+1] = data[pixel+1] * (1 - alpha) + alpha * (59 + (75 + 87 * shallow) * sea);
                data[pixel+2] = data[pixel+2] * (1 - alpha) + alpha * (104 + (75 + 27 * shallow) * sea);
              } else {
                for (let channel = 0; channel < 3; channel++) {
                  const h = 3 + channel;
                  let color = vertices[i+h] * u + vertices[j+h] * v + vertices[k+h] * w;
                  if (climate) {
                    const grass = (climate[a*3]*u+climate[b*3]*v+climate[c*3]*w)/255;
                    const frozen = (climate[a*3+1]*u+climate[b*3+1]*v+climate[c*3+1]*w)/255;
                    color *= 1 + grass*(season[0]*.08 + season[2]*(channel===0 ? .31 : channel===2 ? -.14 : -.03));
                    const wet = vertices[i+6]*u + vertices[j+6]*v + vertices[k+6]*w;
                    if (wet <= 0) color += (.76 + .21*color + .022*channel - color) * frozen * season[3];
                  }
                  data[pixel + channel] = 255 * color;
                }
              }
              data[pixel + 3] = 255;
              zbuffer[p] = z;
            }
          }
        }
      }
      raster(sides[options.water ? 1 : 0]);
      raster(surface);
      if (options.plants) {
        const [spring,summer,autumn,winter] = season;
        for (const [key, group] of batches(scene,view)) {
          const id = Math.floor(key/3), item = items[id];
          const lod = view.moving || key%3 === 2 ? 2 : 1;
          const index = id*3 + lod;
          if (!meshes.has(index)) {
            const data = TerrainShapes.build(id,lod), count = data.length/12;
            const vertices = new Float32Array(count*stride);
            const indices = Uint32Array.from({length:count},(_,i)=>i).filter(i => data[i*12+10] < 0);
            meshes.set(index,{data,vertices,indices});
          }
          const mesh = meshes.get(index), { data, vertices } = mesh;
          const size = itemSize(item,view);
          for (let n = 0; n < group.length; n += stride) {
            const scale = size * group[n+3], sin = group[n+4], cos = group[n+5];
            for (let i=0, j=0; i<data.length; i+=12, j+=stride) {
              const part = Math.floor(data[i+6]);
              const growth = part===1 ? 1-winter*.69 : part===4 ? 1-winter : part===7 ? spring : part===5 ? autumn : 1;
              const x = data[i]*growth + data[i+7]*(1-growth);
              const y = data[i+1]*growth + data[i+8]*(1-growth);
              const z = data[i+2]*growth + data[i+9]*(1-growth);
              vertices[j] = group[n] + (x*cos+z*sin)*scale;
              vertices[j+1] = group[n+1] + y*scale/view.stretch;
              vertices[j+2] = group[n+2] + (z*cos-x*sin)*scale;
              for (let ch=0; ch<3; ch++) {
                const original = data[i+3+ch];
                const bloom = id===18 ? [1,.73,.81][ch] : original*1.12;
                const color = part===1 || part===3 ?
                  summer*original + spring*bloom + autumn*[.86,.54,.21][ch] + winter*(.6+.35*original) : original;
                vertices[j+3+ch] = color;
              }
            }
            raster(mesh);
          }
        }
      }
      if (options.water) raster(surface,true);
      ctx.putImageData(image,0,0);
    }
    return { draw, destroy() { ctx.clearRect(0,0,canvas.width,canvas.height); } };
  }

  function create(canvas, model, settings = {}) {
    const options = { water: true, plants: true, exaggeration: 1, season: model.season ?? 1, wind: model.wind ?? 1, ...settings };
    const gl = canvas.getContext("webgl2", { alpha: true, antialias: true });
    const ctx = gl ? null : canvas.getContext("2d");
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const listeners = new AbortController();
    const pointers = new Map();
    const original = { cursor: canvas.style.cursor, touch: canvas.style.touchAction,
      tab: canvas.getAttribute("tabindex") };
    const center = [0, 0, 0];
    const { width, height } = model;
    const span = Math.hypot(width, height);
    const homeYaw = -.14, homePitch = .93;
    let angle = homeYaw, pitch = homePitch, magnification = 1;
    let grove = false, distance = 15;
    let fitWidth, fitHeight, cssWidth, cssHeight, fitY, far;
    let renderer, surface, groups, frame, fullDetail, relight;
    let lastDraw = 0, dirty = true, lost = false, destroyed = false;

    function prepare() {
      renderer?.destroy();
      surface = buildSurface(model, options.exaggeration);
      groups = plantGroups(model, surface);
      const sides = [buildSides(model, surface, false), buildSides(model, surface, true)];
      const grass = model.autoGrass === false ? null : meadow(model,surface.exaggeration);
      const scene = { surface, groups, sides, grass, width, height, nx: model.nx, nz: model.nz };
      renderer = gl ? gpuRenderer(gl, scene) : softwareRenderer(ctx, scene);
      frameMap();
    }
    function frameMap() {
      // 用整图的实际投影包围框取景，避免峰值高的地图在首帧被截断。
      const stretch = options.exaggeration / surface.exaggeration;
      const sx = Math.sin(homeYaw), sz = Math.cos(homeYaw);
      const sp = Math.sin(homePitch), cp = Math.cos(homePitch);
      fitWidth = width * sz + height * Math.abs(sx);
      let bottom = surface.base * stretch * cp - sp * (Math.abs(sx) * width + sz * height) / 2;
      let top = -Infinity;
      const v = surface.vertices;
      for (let i = 0; i < v.length; i += stride) {
        const y = v[i + 1] * stretch + Math.max(0, v[i + 6]) * options.exaggeration;
        top = Math.max(top, (sx * v[i] + sz * v[i + 2]) * sp + y * cp);
      }
      // 小地图边缘的高树、巨石也要纳入复位取景，不能只测量脚下的地面。
      const symbols = {symbolSize:Math.min(width,height)*.008*1.4};
      for (const item of items) {
        const group = groups[item.id], size = itemSize(item,symbols);
        const spread = item.group === "tree" ? .63 : item.group === "stone" ? 1.6 : .81;
        for (let i=0; i<group.length; i+=stride) {
          const h = group[i+3]*size, r = h*spread;
          const along = sx*group[i] + sz*group[i+2];
          const side = sz*group[i] - sx*group[i+2];
          fitWidth = Math.max(fitWidth,2*(Math.abs(side)+r));
          top = Math.max(top,(along+r)*sp+(group[i+1]*stretch+1.1*h)*cp);
          bottom = Math.min(bottom,(along-r)*sp+group[i+1]*stretch*cp);
        }
      }
      fitHeight = top - bottom;
      fitY = (top + bottom) / (2 * cp * stretch);
      far = 2 * span + Math.abs(surface.base) + Math.abs(surface.highest);
      if (!grove) center[1] = fitY;
    }

    function setClimate(season,wind = options.wind) {
      if (destroyed || !Number.isFinite(season) || !Number.isFinite(wind)) return;
      options.season = season;
      options.wind = clamp(wind,0,2);
      invalidate();
    }
    function focusGrove(x,z,meters = 15) {
      if (destroyed) return;
      if (!Number.isFinite(x) || !Number.isFinite(z)) {
        const planted = globalThis.TerrainAtlas?.grove?.(model);
        const choice = planted || model.plants.find(p => items[p.species].group === "tree") || model.plants[0];
        x = choice?.x ?? width/2; z = choice?.z ?? height/2;
      }
      grove = true;
      center[0] = clamp(x,0,width) - width/2;
      center[2] = clamp(z,0,height) - height/2;
      distance = Number.isFinite(meters) ? clamp(meters,1.4,200) : 15;
      angle = z < distance ? Math.PI : 0;
      pitch = gl ? (distance < 10 ? .235 : -.063) : .41;
      options.onGroveChange?.(true);
      navigate();
    }
    const field = () => clamp(.56*cssHeight/cssWidth,.374,.91);
    function scale() {
      if (grove) return cssHeight/(2*field()*distance);
      return magnification * Math.min(cssWidth * .92 / fitWidth, cssHeight * .89 / fitHeight);
    }
    function projection() {
      const c = Math.cos(angle), s = Math.sin(angle), u = Math.cos(pitch), v = Math.sin(pitch);
      const radius = grove && gl ? distance : 0;
      const px = scale() * (radius || 1), x = px*2/cssWidth, y = px*2/cssHeight;
      const stretch = options.exaggeration / surface.exaggeration;
      const zScale = radius ? 1 : Math.max(1,stretch) * far;
      const matrix = [x*c, y*s*v, s*u/zScale, 0, y*u*stretch, -v*stretch/zScale, -x*s, y*c*v, c*u/zScale];
      const size = Math.min(width,height) * .008;
      const symbolSize = clamp(5/px,size*.6,size*1.4);
      const eye = [center[0]-distance*s*u, 0, center[2]-distance*c*u];
      if (grove) {
        const ground = point => {
          const p = TerrainModel.sample(model, point[0]+width/2, point[2]+height/2);
          return (p.y + (options.water ? p.depth : 0) - model.seaLevel)*surface.exaggeration;
        };
        const groundAtEye = ground(eye);
        center[1] = Math.max(ground(center) + clamp(distance*.177,.47,2.65)/stretch,
          groundAtEye + (.42 - distance*v)/stretch);
      }
      eye[1] = center[1] + distance*v/stretch;
      const key = [grove, ...center, angle, pitch, px, cssWidth, cssHeight, canvas.width, distance, stretch].join(",");
      return { matrix, key, grove, radius, center, eye, symbolSize, stretch, axes:[c,s,u,v], fov:[1/x,1/y],
        moving: !!fullDetail, pixelScale:px*canvas.width/cssWidth };
    }

    function draw(now) {
      frame = 0;
      if (destroyed || lost || document.hidden || !cssWidth || !cssHeight) return;
      const animate = gl && !motion.matches && (grove || (model.nx*model.nz <= 400000 && model.plants.length <= 16000)) &&
        (options.water || (options.plants && options.wind > 0 && (model.plants.length || grove)));
      const interval = 1000 / (grove ? 30 : 20);
      if (dirty || now - lastDraw >= interval - .65) {
        dirty = false;
        lastDraw = now;
        renderer.draw(projection(), options, animate ? now / 1000 : 0);
      }
      if (animate) frame = requestAnimationFrame(draw);
    }
    function invalidate() {
      dirty = true;
      if (!frame && !lost && !destroyed) frame = requestAnimationFrame(draw);
    }
    function navigate() {
      if (!gl && (model.nx * model.nz > 120000 || model.plants.length > 4000)) {
        clearTimeout(fullDetail);
        fullDetail = setTimeout(() => { fullDetail = 0; invalidate(); }, 140);
      }
      invalidate();
    }
    function resize() {
      if (destroyed) return;
      const rect = canvas.getBoundingClientRect();
      cssWidth = rect.width;
      cssHeight = rect.height;
      if (!cssWidth || !cssHeight) return;
      const ratio = Math.min(gl ? 2 : 1.25, devicePixelRatio || 1, 4096 / Math.max(cssWidth, cssHeight));
      const w = Math.max(1, Math.round(cssWidth * ratio)), h = Math.max(1, Math.round(cssHeight * ratio));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      invalidate();
    }
    function update(next) {
      if (destroyed) return;
      const previous = options.exaggeration;
      Object.assign(options, next);
      if (options.exaggeration === previous || lost) return invalidate();
      // 倍率滑动时只调整投影和取景。停下后按新坡度重算山影，
      // 避免大图的每次 input 都重建全部缓冲区。
      frameMap();
      clearTimeout(relight);
      if (options.exaggeration !== surface.exaggeration) {
        relight = setTimeout(() => {
          clearTimeout(fullDetail);
          fullDetail = 0;
          prepare();
          invalidate();
        }, 120);
      }
      navigate();
    }
    function reset() {
      if (destroyed) return;
      clearTimeout(fullDetail);
      fullDetail = 0;
      if (!lost && options.exaggeration !== surface.exaggeration) {
        clearTimeout(relight);
        prepare();
      }
      grove = false;
      options.onGroveChange?.(false);
      angle = homeYaw;
      pitch = homePitch;
      center[0] = center[2] = 0;
      center[1] = fitY;
      magnification = 1;
      options.onZoom?.(magnification);
      invalidate();
    }
    function orbit(dx, dy) {
      angle += dx * .006;
      pitch = clamp(pitch + dy * .006, grove && gl ? -.21 : .16, 1.56);
      navigate();
    }
    function pan(dx, dy) {
      const px = scale(), c = Math.cos(angle), s = Math.sin(angle);
      const along = dy / (grove ? Math.max(.49,Math.sin(pitch)) : Math.sin(pitch));
      const ex = grove ? width/2 : span, ez = grove ? height/2 : span;
      center[0] = clamp(center[0] + (along * s - dx * c) / px, -ex, ex);
      center[2] = clamp(center[2] + (along * c + dx * s) / px, -ez, ez);
      navigate();
    }
    function zoom(factor, clientX, clientY) {
      if (destroyed || !Number.isFinite(factor) || factor <= 0) return;
      if (grove) {
        distance = clamp(distance/factor,1.4,200);
        navigate();
        return;
      }
      const rect = canvas.getBoundingClientRect();
      const old = magnification;
      magnification = clamp(old * factor, .5, 128);
      options.onZoom?.(magnification);
      if (Number.isFinite(clientX) && rect.width && rect.height) {
        const k = 1 - magnification / old;
        pan((clientX - rect.left - rect.width / 2) * k, (clientY - rect.top - rect.height / 2) * k);
      }
      navigate();
    }

    function on(target, type, fn, params) {
      target.addEventListener(type, fn, { signal: listeners.signal, ...params });
    }
    prepare();
    canvas.style.touchAction = "none";
    canvas.style.cursor = "grab";
    if (original.tab === null) canvas.tabIndex = 0;
    on(canvas, "contextmenu", e => e.preventDefault());
    on(canvas, "dblclick", reset);
    on(canvas, "wheel", e => {
      e.preventDefault();
      const delta = e.deltaY * (e.deltaMode ? 18 : 1);
      zoom(Math.exp(-clamp(delta, -320, 320) * .002), e.clientX, e.clientY);
    }, { passive: false });
    on(canvas, "pointerdown", e => {
      if (e.button > 2 || pointers.size >= 2) return;
      canvas.focus({ preventScroll: true });
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = "grabbing";
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, pan: e.button !== 0 || e.shiftKey });
    });
    on(canvas, "pointermove", e => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      const other = [...pointers.values()].find(q => q !== p);
      if (other) {
        const before = Math.hypot(other.x - p.x, other.y - p.y);
        const after = Math.hypot(other.x - e.clientX, other.y - e.clientY);
        pan(dx / 2, dy / 2);
        if (before > 2 && after > 2) {
          zoom(after / before, (e.clientX + other.x) / 2, (e.clientY + other.y) / 2);
        }
      } else if (p.pan || e.shiftKey) pan(dx, dy);
      else orbit(dx, dy);
      p.x = e.clientX; p.y = e.clientY;
    });
    for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
      on(canvas, type, e => {
        pointers.delete(e.pointerId);
        if (!pointers.size) canvas.style.cursor = "grab";
      });
    }
    on(canvas, "keydown", e => {
      if (e.altKey || e.metaKey || e.ctrlKey) return;
      const dx = (e.key === "ArrowRight") - (e.key === "ArrowLeft");
      const dy = (e.key === "ArrowDown") - (e.key === "ArrowUp");
      if (dx || dy) {
        if (e.shiftKey) pan(36 * dx, 36 * dy);
        else orbit(18 * dx, 18 * dy);
      } else if (["+", "=", "-"].includes(e.key)) zoom(e.key === "-" ? .8 : 1.25);
      else if (e.key === "Home" || e.key === "0") reset();
      else if (grove && ["KeyA","KeyD","KeyW","KeyS"].includes(e.code)) {
        pan(42*((e.code==="KeyA") - (e.code==="KeyD")),24*((e.code==="KeyW") - (e.code==="KeyS")));
      }
      else return;
      e.preventDefault();
      e.stopPropagation();
    });
    on(canvas, "webglcontextlost", e => {
      e.preventDefault();
      lost = true;
      clearTimeout(relight);
      renderer = null;
    });
    on(canvas, "webglcontextrestored", () => {
      lost = false;
      prepare();
      resize();
    });
    on(motion, "change", ()=>{ invalidate(); options.onMotionChange?.(); });
    on(document, "visibilitychange", invalidate);
    on(window, "resize", resize);
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    return {
      reset, zoom, update, resize, focusGrove, setClimate,
      get windNotice() {
        if (!gl) return "此浏览器使用静态软件预览。可切换季节，风力会随方案保存并导出。";
        if (motion.matches) return "系统已开启减少动态效果，预览暂停风摆。风力会随方案保存并导出。";
        if (!grove && (model.nx*model.nz > 400000 || model.plants.length > 16000))
          return "大图远景暂停风摆。切到林间近景可查看局部风效。";
        return "";
      },
      get windNotice() {
        if (!gl) return "此浏览器使用静态软件预览。可切换季节，风力会随方案保存并导出。";
        if (motion.matches) return "系统已开启减少动态效果，预览暂停风摆。风力会随方案保存并导出。";
        if (!grove && (model.nx*model.nz > 400000 || model.plants.length > 16000))
          return "大图远景暂停风摆。切到林间近景可查看局部风效。";
        return "";
      },
      destroy() {
        if (destroyed) return;
        destroyed = true;
        listeners.abort();
        observer.disconnect();
        cancelAnimationFrame(frame);
        clearTimeout(fullDetail);
        clearTimeout(relight);
        for (const id of pointers.keys()) if (canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id);
        pointers.clear();
        renderer?.destroy();
        renderer = null;
        surface = null;
        groups = null;
        canvas.style.cursor = original.cursor;
        canvas.style.touchAction = original.touch;
        if (original.tab === null) canvas.removeAttribute("tabindex");
      }
    };
  }

  globalThis.TerrainPreview = { create };
})();
