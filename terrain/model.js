// 西南角为原点。地表、海拔和河湖共用一套格点，植物保持独立的世界坐标。
(() => {
  "use strict";
  const defaults = { name: "晴空大陆 · 地形草案", width: 12288, height: 8192, tileWidth: 1024,
    tileHeight: 1024, seaLevel: 0, nx: 384, nz: 256 };
  const surfaces = ["草地", "雪地", "沙漠", "泥路", "山石", "珊瑚礁"];
  const { items } = TerrainCatalog;
  const species = items.map(item => item.name);
  const maxPlants = 100000;
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const elevation = v => clamp(v, -12000, 12000);
  const grid = m => Math.hypot(m.width / m.nx, m.height / m.nz);
  const wet = (m, i) => (Number.isNaN(m.water[i]) ? m.seaLevel : Math.max(m.seaLevel, m.water[i])) - m.heights[i];
  const settings = m => ({ ...Object.fromEntries(Object.keys(defaults).map(k => [k, m[k]])),
    autoGrass: m.autoGrass ?? true, season: m.season ?? 1, wind: m.wind ?? 1 });

  function validate(s) {
    if (s.autoGrass !== undefined && typeof s.autoGrass !== "boolean") throw Error("草坪设置无效。");
    if (s.season !== undefined && !(Number.isFinite(s.season) && s.season >= 0 && s.season <= 4)) throw Error("季节进度应在 0 至 4 之间。");
    if (s.wind !== undefined && !(Number.isFinite(s.wind) && s.wind >= 0 && s.wind <= 2)) throw Error("风力应在 0 至 2 之间。");
    if (typeof s.name !== "string" || !s.name.trim() || s.name.length > 60) throw Error("请填写 1 至 60 字的方案名。");
    const check = (key, a, b, label) => {
      if (!Number.isInteger(s[key]) || s[key] < a || s[key] > b) throw Error(label + "应为 " + a + " 至 " + b + " 的整数。");
    };
    check("width", 64, 1e6, "世界宽度");
    check("height", 64, 1e6, "世界高度");
    check("tileWidth", 1, 1e6, "块宽");
    check("tileHeight", 1, 1e6, "块高");
    check("nx", 16, 1536, "东西格数");
    check("nz", 16, 1536, "南北格数");
    if (!Number.isFinite(s.seaLevel) || Math.abs(s.seaLevel) > 10000) throw Error("海平面应在 −10,000 至 10,000 米之间。");
    if (s.nx * s.nz > 1572864) throw Error("采样总格数超过 1,572,864，请降低分辨率。");
    if (Math.ceil(s.width / s.tileWidth) * Math.ceil(s.height / s.tileHeight) > 4096) throw Error("地图块超过 4096 块，请增大块宽或块高。");
    return settings(s);
  }

  function create(s, template = "flat") {
    const m = validate(s);
    const n = (m.nx + 1) * (m.nz + 1);
    m.heights = new Float32Array(n).fill(m.seaLevel + (template === "sea" ? -32 : 12));
    m.weights = new Float32Array(6 * n);
    m.water = new Float32Array(n).fill(NaN);
    m.banks = new Float32Array(n).fill(NaN);
    m.plants = [];
    for (let i = template === "sea" ? 2 : 0; i < m.weights.length; i += 6) m.weights[i] = 1;
    if (template === "atlas") globalThis.TerrainAtlas.populate(m);
    return m;
  }

  // 与导出三角形共用西南至东北的对角线。
  function sample(m, x, z) {
    const u = clamp(x / m.width, 0, 1) * m.nx, v = clamp(z / m.height, 0, 1) * m.nz;
    const c = Math.min(Math.floor(u), m.nx - 1), r = Math.min(Math.floor(v), m.nz - 1);
    const dx = u - c, dz = v - r, a = r * (m.nx + 1) + c;
    const b = a + (dx > dz ? 1 : m.nx + 1), d = a + m.nx + 2;
    const f = 1 - Math.max(dx, dz), g = Math.abs(dx - dz), h = Math.min(dx, dz);
    const y = m.heights[a] * f + m.heights[b] * g + m.heights[d] * h;
    const signed = wet(m, a) * f + wet(m, b) * g + wet(m, d) * h;
    const depth = Math.max(0, signed);
    const weights = [];
    for (let k = 0; k < 6; ++k) weights.push(m.weights[a*6+k]*f + m.weights[b*6+k]*g + m.weights[d*6+k]*h);
    return { y, depth, signed, weights, surface: weights.indexOf(Math.max(...weights)) };
  }

  // 尺度变化保持地图上的相对位置。调整格数才重采样，避免多次改分块损失原始精度。
  function resize(m, config) {
    const s = validate(config);
    const out = { ...m, ...s };
    if (s.width !== m.width || s.height !== m.height) {
      out.plants = m.plants.map(p => ({ ...p, x: p.x / m.width * s.width, z: p.z / m.height * s.height }));
    }
    if (s.nx === m.nx && s.nz === m.nz) return out;
    const next = create(s);
    next.plants = out.plants;
    for (let j = 0; j <= s.nz; j++) for (let i = 0; i <= s.nx; i++) {
      const k = j * (s.nx + 1) + i;
      const p = sample(m, i / s.nx * m.width, j / s.nz * m.height);
      const nearest = Math.round(j / s.nz * m.nz) * (m.nx + 1) + Math.round(i / s.nx * m.nx);
      next.heights[k] = p.y;
      next.weights.set(p.weights, k * 6);
      if (p.depth > 0 && p.y + p.depth > m.seaLevel + 0.001) next.water[k] = p.y + p.depth;
      else if (m.water[nearest] <= p.y) next.water[k] = m.water[nearest];
      if (Number.isFinite(next.water[k])) next.banks[k] = m.banks[nearest];
    }
    return next;
  }

  // 按 32×32 采样区保留笔画前的数据。撤销和重做交换同一份快照，内存按修改范围增长。
  function stroke(m, tool, start) {
    const patches = new Map();
    const fields = tool.mode === "paint" ? ["weights"] :
      ["river", "eraseWater"].includes(tool.mode) ? ["heights", "water", "banks"] : ["heights"];
    let oldPlants, bytes = 0, prev, limit = false;
    const R = tool.radius, stepX = m.width / m.nx, stepZ = m.height / m.nz;
    const source = sample(m, start.x, start.z);
    const riverStart = tool.autoLevel ? source.y + (source.depth > 0 ? source.depth : -1) : tool.level;
    let level = Math.max(m.seaLevel, riverStart);
    const planting = tool.mode === "plant" || tool.mode === "erasePlant";
    const spacing = R * (tool.mode === "plant" ? 0.85 : 0.28);
    let leftover = 0;

    function capture(c, r) {
      const col = c - c % 32, row = r - r % 32, key = row * (m.nx + 1) + col;
      if (patches.has(key)) return;
      const w = Math.min(32, m.nx - col + 1), h = Math.min(32, m.nz - row + 1);
      patches.set(key, fields.map(field => {
        const n = field === "weights" ? 6 : 1;
        const data = new Float32Array(w * h * n);
        bytes += data.byteLength;
        for (let j = 0; j < h; ++j) {
          const offset = (key + j * (m.nx + 1)) * n;
          data.set(m[field].subarray(offset, offset + w*n), j*w*n);
        }
        return {field, data, key, w: w*n, stride: (m.nx+1)*n, offset: key*n};
      }));
    }

    function swap() {
      if (oldPlants) [m.plants, oldPlants] = [oldPlants, m.plants];
      for (const list of patches.values()) for (const {field, data, w, offset, stride} of list) {
        const arr = m[field];
        for (let a = 0, b = offset; a < data.length; a += w, b += stride) {
          for (let j = 0; j < w; j++) {
            const tmp = data[a+j];
            data[a+j] = arr[b+j];
            arr[b+j] = tmp;
          }
        }
      }
      return m;
    }

    function flora(x, z) {
      if (tool.mode === "erasePlant") {
        const keep = m.plants.filter(p => (tool.onlySpecies && p.species !== tool.species)
          || (tool.onlyGroup && items[p.species].group !== items[tool.species].group)
          || (p.x - x)**2 + (p.z - z)**2 > R*R);
        if (keep.length !== m.plants.length) {
          oldPlants ??= m.plants;
          m.plants = keep;
        }
        return;
      }
      const count = tool.single ? 1 : tool.density;
      for (let n = 0; n < count; ++n) {
        if (m.plants.length >= maxPlants) { limit = true; break; }
        const d = n === 0 ? 0 : Math.sqrt(Math.random()) * R;
        const a = Math.random() * 2 * Math.PI;
        const px = x + d * Math.cos(a), pz = z + d * Math.sin(a);
        if (px < 0 || pz < 0 || px > m.width || pz > m.height) continue;
        if (items[tool.species].group !== "stone" && sample(m, px, pz).depth > 0) continue;
        if (!oldPlants) { oldPlants = m.plants; m.plants = oldPlants.slice(); }
        const jitter = tool.single ? 0 : (Math.random() - 0.5) * tool.variation / 50;
        m.plants.push({species:tool.species, x:px, z:pz, scale:tool.scale * (1 + jitter),
          yaw:tool.single ? tool.yaw : Math.random() * 360, phase:Math.random() * Math.PI * 2});
      }
    }

    function stamp(x, z) {
      if (planting) return flora(x, z);
      const { heights, water, weights, banks, nx, nz } = m;
      const reach = tool.mode === "river" ? R + grid(m) : R;
      const left = Math.max(0, Math.ceil((x - reach) / stepX)), right = Math.min(nx, Math.floor((x + reach) / stepX));
      const south = Math.max(0, Math.ceil((z - reach) / stepZ)), north = Math.min(nz, Math.floor((z + reach) / stepZ));
      const smooth = [];
      for (let r = south; r <= north; r++) for (let c = left; c <= right; c++) {
        const d = Math.hypot(c * stepX - x, r * stepZ - z);
        if (d > reach) continue;
        const i = r * (nx + 1) + c;
        const y = heights[i];
        const t = clamp((1 - d/R) / Math.max(0.001, tool.softness / 100), 0, 1);
        const f = t * t * (3 - 2 * t);
        if (tool.mode === "river") {
          // 河岸外多标一圈干点，防止高地水面在岸边直接折向海平面。
          if (d >= R && (y <= level || wet(m, i) > 0)) continue;
          capture(c, r);
          if (d < R) {
            if (!Number.isFinite(banks[i])) banks[i] = y;
            const bed = level - tool.depth * (1 - (d/R)**2);
            heights[i] = elevation(Math.min(y, bed));
          }
          water[i] = level;
          continue;
        }
        if (tool.mode === "eraseWater") {
          if (Number.isNaN(water[i])) continue;
          capture(c, r);
          if (tool.fill && Number.isFinite(banks[i])) heights[i] = banks[i];
          water[i] = banks[i] = NaN;
          continue;
        }
        if (!f) continue;
        capture(c, r);
        if (tool.mode === "paint") {
          const mix = f * tool.strength / 100;
          for (let k = 0; k < 6; ++k) weights[i*6+k] = weights[i*6+k]*(1-mix) + (k === tool.surface ? mix : 0);
        } else if (tool.mode === "smooth") {
          let sum = 0, n = 0;
          for (let a = Math.max(0,r-1); a <= Math.min(nz,r+1); a++)
            for (let b = Math.max(0,c-1); b <= Math.min(nx,c+1); b++) { sum += heights[a*(nx+1)+b]; n++; }
          smooth.push(i, y + (sum/n - y) * f * tool.strength / 100);
        } else if (tool.mode === "flatten") {
          heights[i] = elevation(y + (tool.target - y) * f);
        } else {
          heights[i] = elevation(y + (tool.mode === "raise" ? 1 : -1) * tool.delta * f);
        }
      }
      for (let k = 0; k < smooth.length; k += 2) heights[smooth[k]] = smooth[k+1];
    }

    // 按沿线距离而非鼠标事件数量盖章，触控和不同帧率下保持相同密度。
    function move(point) {
      if (prev) {
        if (tool.mode==="plant" && tool.single) return;
        const dx = point.x - prev.x, dz = point.z - prev.z;
        const distance = Math.hypot(dx, dz);
        for (let s = spacing - leftover; s <= distance; s += spacing) {
          if (tool.autoLevel && tool.mode === "river") level = Math.max(m.seaLevel, level - tool.slope * spacing / 1000);
          stamp(prev.x + dx * s/distance, prev.z + dz * s/distance);
        }
        leftover = (leftover + distance) % spacing;
      } else stamp(point.x, point.z);
      prev = point;
    }
    move(start);
    return { move, swap, get limit() { return limit; },
      get changed() { return !!oldPlants || patches.size > 0; },
      get bytes() { return bytes + (oldPlants ? 8 * (oldPlants.length + m.plants.length) + Math.abs(oldPlants.length - m.plants.length) * 112 : 0); }
    };
  }

  globalThis.TerrainModel = {defaults, surfaces, species, maxPlants, grid, clamp, wet, settings, validate, create, sample, resize, stroke};
})();
