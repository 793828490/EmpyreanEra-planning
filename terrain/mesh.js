// 网页、离线包和 Node 校验共用。只在请求某一块时构建该块的顶点和索引。
(() => {
  "use strict";

  const surfaces = ["grass", "snow", "sand", "dirt", "rock", "reef"];
  const species = TerrainCatalog.items.map(item => item.key);
  const plantsByTile = new WeakMap();
  const round = (n, precision = 10000) => Math.round(n * precision) / precision + 0;
  const cells = (start, end, size, n) => Math.ceil(end * n / size) - Math.floor(start * n / size);

  function maxTileCells(model) {
    function max(size, span, n) {
      if (![span, size, n].every(v => Number.isSafeInteger(v) && v > 0)) throw Error("请检查世界、分块和采样尺寸。");
      let count = 0;
      for (let start = 0; start < size; start += span) {
        count = Math.max(count, cells(start, Math.min(start + span, size), size, n));
      }
      return count;
    }
    return max(model.width, model.tileWidth, model.nx) * max(model.height, model.tileHeight, model.nz);
  }

  function manifest(model) {
    const { name, width, height, seaLevel, tileWidth, tileHeight } = model;
    const cols = Math.ceil(width / tileWidth), rows = Math.ceil(height / tileHeight);
    if (!(cols > 0 && rows > 0 && cols * rows <= 4096)) throw Error("分块总数应为 1 到 4096。");
    const tiles = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const x = col * tileWidth, z = row * tileHeight;
        const entry = {
          file: `tiles/t_${col}_${row}.json`, col, row, x, z,
          width: Math.min(tileWidth, width - x), height: Math.min(tileHeight, height - z)
        };
        tiles.push(entry);
        plantsByTile.set(entry, []);
      }
    }
    // 每次导出使用新清单，按左闭右开分桶，东北外边界上的实例归最后一块。
    for (const plant of model.plants) {
      if (!(plant.x >= 0 && plant.x <= width && plant.z >= 0 && plant.z <= height)) continue;
      const col = Math.min(cols - 1, Math.floor(plant.x / tileWidth));
      const row = Math.min(rows - 1, Math.floor(plant.z / tileHeight));
      plantsByTile.get(tiles[row * cols + col]).push(plant);
    }
    return {
      format: "EmpyreanTerrain", version: 1, name, width, height, seaLevel, tileWidth, tileHeight,
      season: model.season ?? 1, wind: model.wind ?? 1, autoGrass: model.autoGrass ?? true,
      cols, rows, lodHeights: [0.55, 0.24, 0.09, 0], surfaces: [...surfaces], species: [...species], tiles
    };
  }

  // 块边界不必对齐采样线。沿用全图采样线，只在两端补齐边界，窄尾块也有两个端点。
  function axis(start, span, size, n) {
    const length = cells(start, start + span, size, n);
    const first = Math.floor(start * n / size);
    const coords = [], indices = [], fractions = [];
    for (let j = 0; j <= length; j++) {
      const p = j === 0 ? start * n / size : j === length ? (start + span) * n / size : first + j;
      const coord = j === 0 ? 0 : j === length ? span : round(p * size / n - start, 100000);
      // 极宽块上的尾格可能小于单精度可表示的间距，直接使用共享块边。
      if (j < length && Math.fround(coord) === Math.fround(span)) continue;
      const base = Math.min(n - 1, Math.floor(p));
      indices.push(base);
      fractions.push(p - base);
      coords.push(coord);
    }
    return { coords, indices, fractions };
  }

  // 原网格和各块统一沿西南—东北对角线切分。法线由全图差分计算，块边不单独求导。
  function ground(model, xs, zs) {
    const { nx, nz, width, height, heights, water, seaLevel, weights } = model;
    const stride = nx + 1, cols = xs.coords.length, rows = zs.coords.length, count = cols * rows;
    const positions = new Array(3 * count), normals = new Array(3 * count);
    const layers = new Array(6 * count), depths = new Array(count), signed = new Float64Array(count);
    const triangles = [];
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const i = row * cols + col, u = xs.fractions[col], v = zs.fractions[row];
        const sw = zs.indices[row] * stride + xs.indices[col];
        let y = 0, level = 0, dx = 0, dz = 0;
        layers.fill(0, 6 * i, 6 * i + 6);
        for (let corner = 0; corner < 3; corner++) {
          const amount = corner === 0 ? 1 - Math.max(u, v) : corner === 1 ? Math.min(u, v) : Math.abs(u - v);
          if (amount === 0) continue;
          const p = corner === 0 ? sw : corner === 1 ? sw + stride + 1 : sw + (v > u ? stride : 1);
          const x = p % stride;
          const west = x === 0 ? p : p - 1, east = x === nx ? p : p + 1;
          const south = p < stride ? p : p - stride, north = p >= nz * stride ? p : p + stride;
          dx += amount * (heights[east] - heights[west]) * nx / ((east - west) * width);
          dz += amount * (heights[north] - heights[south]) * nz * stride / ((north - south) * height);
          y += amount * heights[p];
          level += amount * (Number.isFinite(water[p]) ? Math.max(water[p], seaLevel) : seaLevel);
          for (let k = 0; k < 6; k++) layers[6 * i + k] += amount * weights[6 * p + k];
        }
        if (![y, level, dx, dz].every(Number.isFinite)) throw Error("地形包含无效海拔或水位。");
        positions[3 * i] = xs.coords[col];
        positions[3 * i + 1] = round(y);
        positions[3 * i + 2] = zs.coords[row];
        const length = Math.sqrt(dx * dx + dz * dz + 1);
        normals[3 * i] = round(-dx / length, 100000);
        normals[3 * i + 1] = round(1 / length, 100000);
        normals[3 * i + 2] = round(-dz / length, 100000);
        signed[i] = round(round(level) - positions[3 * i + 1]);
        depths[i] = Math.max(0, signed[i]);
        // 最大权重吸收量化尾差，避免浮点累加使六层之和偏离 1。
        let largest = i * 6, sum = 0;
        for (let k = i * 6; k < i * 6 + 6; k++) {
          if (layers[k] > layers[largest]) largest = k;
          sum += layers[k];
        }
        if (!(sum > 0 && Number.isFinite(sum))) throw Error("地表权重无效。");
        let left = 10000;
        for (let k = i * 6; k < i * 6 + 6; k++) {
          if (k === largest) continue;
          const part = Math.round(10000 * layers[k] / sum);
          layers[k] = part / 10000;
          left -= part;
        }
        layers[largest] = left / 10000;
        if (col && row) triangles.push(i - cols - 1, i - 1, i, i - cols - 1, i, i - cols);
      }
    }
    return { mesh: { positions, normals, weights: layers, triangles, depths }, signed };
  }

  // 用有符号水深裁切每个三角形。共边交点只生成一次，零深度的水边沿真实床底收口。
  function waterMesh(mesh, signed, indices) {
    const positions = [], triangles = [], depths = [], points = new Int32Array(signed.length);
    const edges = new Map(), p = mesh.positions;
    function point(i) {
      if (!points[i]) {
        const depth = Math.max(0, signed[i]);
        positions.push(p[i * 3], round(p[i * 3 + 1] + depth), p[i * 3 + 2]);
        points[i] = depths.push(depth);
      }
      return points[i] - 1;
    }
    function cut(a, b) {
      if (!signed[a]) return point(a);
      if (!signed[b]) return point(b);
      if (a > b) [a, b] = [b, a];
      const key = a * signed.length + b;
      if (edges.has(key)) return edges.get(key);
      // 留一个 float32 间距。离原点很远的极浅岸线否则会在转换时压成重叠的点。
      const margin = k => {
        const u = p[3 * a + k], v = p[3 * b + k];
        return u === v ? 0 : Math.max(u, v) * 2 ** -23 / Math.abs(u - v);
      };
      const epsilon = Math.min(0.49, Math.max(margin(0), margin(2)));
      const t = Math.min(1 - epsilon, Math.max(epsilon, signed[a] / (signed[a] - signed[b])));
      const mix = k => p[3 * a + k] + (p[3 * b + k] - p[3 * a + k]) * t;
      const x = round(mix(0), 1e9), z = round(mix(2), 1e9);
      // 极浅水边在 Unity 和 Blender 的 float32 坐标下可能收缩到一个端点。
      for (const k of [a, b]) {
        if (Math.fround(x) === Math.fround(p[k * 3]) && Math.fround(z) === Math.fround(p[k * 3 + 2])) return point(k);
      }
      // 若单精度修正把交点推入干岸，用水位截顶，让多出的一线水面藏在岸下。
      const y = mix(1) + Math.min(0, signed[a] * (1 - t) + signed[b] * t);
      positions.push(x, round(y, 1e6), z);
      edges.set(key, depths.length);
      return depths.push(0) - 1;
    }
    let collapsed = false;
    function valid(a, b, c) {
      const x = i => Math.fround(positions[3 * i]), z = i => Math.fround(positions[3 * i + 2]);
      return (z(b) - z(a)) * (x(c) - x(a)) > (x(b) - x(a)) * (z(c) - z(a));
    }
    function clippedTriangle(a, b, c) {
      if (valid(a, b, c)) triangles.push(a, b, c);
      else collapsed = true;
    }
    for (let j = 0; j < indices.length; j += 3) {
      const a = indices[j], b = indices[j + 1], c = indices[j + 2];
      if (Math.max(signed[a], signed[b], signed[c]) <= 0) continue;
      if (Math.min(signed[a], signed[b], signed[c]) >= 0) {
        triangles.push(point(a), point(b), point(c));
        continue;
      }
      const polygon = [];
      let prev = c;
      for (const i of [a, b, c]) {
        if ((signed[prev] > 0) !== (signed[i] > 0)) polygon.push(cut(prev, i));
        if (signed[i] > 0) polygon.push(point(i));
        prev = i;
      }
      // 裁切后的四边形若有近共线边，切换对角线以保留整片水面。
      const [a1, a2, a3, a4] = polygon;
      if (polygon.length === 4 && (!valid(a1, a2, a3) || !valid(a1, a3, a4))
          && valid(a1, a2, a4) && valid(a2, a3, a4)) {
        polygon.push(polygon.shift());
      }
      clippedTriangle(polygon[0], polygon[1], polygon[2]);
      if (polygon.length === 4) clippedTriangle(polygon[0], polygon[2], polygon[3]);
    }
    if (collapsed) {
      const remap = new Int32Array(depths.length);
      for (const i of triangles) remap[i] = 1;
      let count = 0;
      for (let i = 0; i < depths.length; i++) {
        if (!remap[i]) continue;
        remap[i] = count;
        depths[count] = depths[i];
        positions.copyWithin(3 * count, 3 * i, 3 * i + 3);
        count++;
      }
      depths.length = count;
      positions.length = 3 * count;
      for (let i = 0; i < triangles.length; i++) triangles[i] = remap[triangles[i]];
    }
    return { positions, triangles, depths };
  }

  // 自适应四叉分区。保留整圈块边、局部峰谷和河床/岸线单元，深海与内陆按层级简化。
  function buildMeshes(mesh, signed, cols, rows, occupied) {
    const pinned = new Uint8Array(cols * rows), lockCell = new Uint8Array(cols * rows);
    const { positions, depths } = mesh;
    const bed = 1, surface = 2;
    let hasDeep = false, hasWater = false;
    for (let z = 0; z < rows; z++) {
      for (let x = 0; x < cols; x++) {
        const i = z * cols + x;
        if (!z || !x || z === rows - 1 || x === cols - 1) pinned[i] = 1;
        if (!z || !x) continue;
        const corners = [i - cols - 1, i - cols, i - 1, i];
        // 窄泥路只有一两格宽。锁住笔画边缘，防止粗网格跳过道路，整片泥地仍可简化。
        const road = corners.map(k => mesh.weights[k * 6 + 3]);
        const strongest = Math.max(...road);
        if (strongest > 0.38 && strongest - Math.min(...road) > 0.1) lockCell[corners[0]] |= bed;
        if (!corners.some(k => depths[k] > 0)) continue;
        hasWater = true;
        const level = round(positions[i * 3 + 1] + depths[i]);
        if (corners.some(k => !depths[k] || round(positions[k * 3 + 1] + depths[k]) !== level)) {
          lockCell[corners[0]] = bed | surface;
        } else if (corners.some(k => depths[k] < 30)) {
          // 深度衰减尺度为 7.5 米。浅水保留完整水色梯度，深处水平面可共用更稀疏的网格。
          lockCell[corners[0]] |= surface;
        } else hasDeep = true;
      }
    }
    const waterPins = pinned.slice();
    const roots = [];
    for (let z = 0; z < rows - 1; z += 8) {
      for (let x = 0; x < cols - 1; x += 8) {
        const right = Math.min(cols - 1, x + 8), top = Math.min(rows - 1, z + 8);
        roots.push([x, z, right, top]);
        let high = z * cols + x, low = high;
        for (let v = z; v <= top; v++) {
          for (let u = x; u <= right; u++) {
            const i = v * cols + u;
            if (positions[3 * i + 1] > positions[3 * high + 1]) high = i;
            if (positions[3 * i + 1] < positions[3 * low + 1]) low = i;
          }
        }
        pinned[high] = pinned[low] = 1;
      }
    }
    function triangulate(step, mask, pins) {
      const keep = pins.slice(), leaves = [];
      // 植物共用一个世界变换。有根系的单元只在近似共面时合并，避免切换后悬空或埋入坡面。
      function planar(x, z, right, top) {
        const sw = 3 * (z * cols + x), se = 3 * (z * cols + right), nw = 3 * (top * cols + x);
        const y = positions[sw + 1];
        const dx = (positions[se + 1] - y) / (positions[se] - positions[sw]);
        const dz = (positions[nw + 1] - y) / (positions[nw + 2] - positions[sw + 2]);
        for (let v = z; v <= top; v++) {
          for (let u = x; u <= right; u++) {
            const i = 3 * (v * cols + u);
            const expected = y + (positions[i] - positions[sw]) * dx + (positions[i + 2] - positions[sw + 2]) * dz;
            if (Math.abs(expected - positions[i + 1]) > 0.005) return false;
          }
        }
        return true;
      }
      function needsSplit(x, z, right, top) {
        if (right - x > step || top - z > step) return true;
        if (right - x === 1 && top - z === 1) return false;
        let planted = false;
        for (let v = z; v < top; v++) {
          for (let u = x; u < right; u++) {
            const i = v * cols + u;
            if ((lockCell[i] & mask) || (v > z && u > x && pins[i])) return true;
            if (occupied[i]) planted = true;
          }
        }
        return mask === bed && planted && !planar(x, z, right, top);
      }
      function split(x, z, right, top) {
        if (!needsSplit(x, z, right, top)) {
          const sw = z * cols + x, ne = top * cols + right;
          keep[sw] = keep[ne] = keep[z * cols + right] = keep[top * cols + x] = 1;
          leaves.push(sw, ne);
          return;
        }
        const midX = (x + right) >> 1, midZ = (z + top) >> 1;
        if (midX > x && midZ > z) split(x, z, midX, midZ);
        if (midZ > z) split(midX, z, right, midZ);
        if (midX > x) split(x, midZ, midX, top);
        split(midX, midZ, right, top);
      }
      for (const root of roots) split(...root);
      // 先收齐相邻分区的边点，再沿分区边界接成三角扇，避免粗细网格间的 T 形裂缝。
      const triangles = [];
      function fan(first, last, delta, apex) {
        let prev = first;
        for (let i = first; i !== last; ) {
          i += delta;
          if (keep[i]) {
            triangles.push(prev, i, apex);
            prev = i;
          }
        }
      }
      for (let j = 0; j < leaves.length; j += 2) {
        const sw = leaves[j], ne = leaves[j + 1], w = (ne - sw) % cols, h = (ne - sw - w) / cols;
        const nw = ne - w, se = sw + w;
        if (w === 1) {
          fan(sw, nw, cols, ne);
          fan(ne, se, -cols, sw);
        } else if (h === 1) {
          fan(nw, ne, 1, sw);
          fan(se, sw, -1, ne);
        } else {
          let extra = false;
          for (let k = 1; k < w; k++) if (keep[sw + k] || keep[nw + k]) extra = true;
          for (let k = 1; k < h; k++) if (keep[sw + cols * k] || keep[se + cols * k]) extra = true;
          if (!extra) {
            triangles.push(sw, nw, ne, sw, ne, se);
            continue;
          }
          const center = sw + (h >> 1) * cols + (w >> 1);
          keep[center] = 1;
          fan(sw, nw, cols, center);
          fan(nw, ne, 1, center);
          fan(ne, se, -cols, center);
          fan(se, sw, -1, center);
        }
      }
      return { keep, triangles };
    }
    function reduce(step) {
      const { keep, triangles } = triangulate(step, bed, pinned);
      const remap = new Int32Array(keep.length);
      const lod = { positions: [], normals: [], weights: [], triangles, depths: [] };
      for (let i = 0; i < keep.length; i++) {
        if (!keep[i]) continue;
        remap[i] = lod.depths.length;
        lod.depths.push(depths[i]);
        for (let k = i * 3; k < i * 3 + 3; k++) {
          lod.positions.push(positions[k]);
          lod.normals.push(mesh.normals[k]);
        }
        for (let k = i * 6; k < i * 6 + 6; k++) lod.weights.push(mesh.weights[k]);
      }
      for (let j = 0; j < triangles.length; j++) triangles[j] = remap[triangles[j]];
      return lod;
    }
    const waterIndices = !hasWater ? [] : hasDeep ? triangulate(8, surface, waterPins).triangles : mesh.triangles;
    return { lods: [mesh, reduce(2), reduce(4), reduce(8)], water: waterMesh(mesh, signed, waterIndices) };
  }

  function placePlants(model, entry, xs, zs, mesh, signed, occupied) {
    function interval(axis, pos) {
      let lo = 0, hi = axis.length - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (axis[mid] > pos) hi = mid;
        else lo = mid;
      }
      return lo;
    }
    const plants = [], cols = xs.length;
    const endX = entry.x + entry.width, endZ = entry.z + entry.height;
    for (const plant of plantsByTile.get(entry) ?? model.plants) {
      if (!(plant.x >= entry.x && plant.z >= entry.z && plant.x <= endX && plant.z <= endZ) ||
          (plant.x === endX && endX < model.width) || (plant.z === endZ && endZ < model.height)) continue;
      if (!Number.isInteger(plant.species) || !species[plant.species] || !(plant.scale > 0) ||
          ![plant.yaw, plant.scale, plant.phase].every(Number.isFinite)) throw Error("花草树石的实例参数无效。");
      const x = round(plant.x - entry.x, 100000), z = round(plant.z - entry.z, 100000);
      const col = interval(xs, x), row = interval(zs, z);
      const u = (x - xs[col]) / (xs[col + 1] - xs[col]), v = (z - zs[row]) / (zs[row + 1] - zs[row]);
      const sw = row * cols + col, ne = sw + cols + 1, side = sw + (v > u ? cols : 1);
      const a = 1 - Math.max(u, v), b = Math.min(u, v), c = Math.abs(u - v);
      const depth = a * signed[sw] + b * signed[ne] + c * signed[side];
      if (depth > 0 && TerrainCatalog.items[plant.species].group !== "stone") continue;
      const p = mesh.positions, y = a * p[sw * 3 + 1] + b * p[ne * 3 + 1] + c * p[side * 3 + 1];
      occupied[sw] = 1;
      plants.push({ species: plant.species, x, y: round(y), z, ...(depth>0 ? {depth:Math.max(.0001,round(depth))} : {}),
        yaw: round(plant.yaw), scale: round(plant.scale), phase: round(plant.phase, 100000) });
    }
    return plants;
  }

  function tile(model, entry) {
    const { col, row, x, z, width, height } = entry;
    const xs = axis(x, width, model.width, model.nx), zs = axis(z, height, model.height, model.nz);
    const { mesh, signed } = ground(model, xs, zs);
    const occupied = new Uint8Array(signed.length);
    const plants = placePlants(model, entry, xs.coords, zs.coords, mesh, signed, occupied);
    return {
      col, row, x, z, width, height,
      ...buildMeshes(mesh, signed, xs.coords.length, zs.coords.length, occupied), plants
    };
  }

  globalThis.TerrainMesh = { manifest, tile, maxTileCells };
})();
