"use strict";

// 以米为单位的关卡草模。网页、GLB 和路线测试读取同一组带法线三角形。
window.empyreanMeshes = (() => {
  const palette = {
    grass: "#89be88", leaf: "#408b74", earth: "#bc956c", stone: "#99b0be", chalk: "#ffeed2",
    ash: "#5c728c", timber: "#865344", oak: "#d69b5d", path: "#eed7a5", water: "#51bcd9",
    blue: "#3c78b4", jade: "#259990", copper: "#c77d44", roof: "#c45b41", snow: "#eef8ff", glass: "#275771",
    gold: "#f0b750", plum: "#7957ac", banner: "#bb2d34", slate: "#706991", sand: "#edb774"
  };
  const plus = (a, b) => [a[0]+b[0], a[1]+b[1], a[2]+b[2]];
  const minus = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
  const scale = (a, s) => [a[0]*s, a[1]*s, a[2]*s];
  const dot = (a, b) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
  const cross = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]];
  const norm = v => scale(v, 1 / Math.hypot(...v));
  const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);

  function compile(id) {
    const collection = new Map();
    let current;
    function group(name) {
      if (!collection.has(name)) collection.set(name, { name, faces: [] });
      current = collection.get(name);
    }
    function face(mat, points) {
      if (!palette[mat] || !current) throw Error("白模材质或组名无效 " + mat);
      const a = points[0];
      for (let i = 2; i < points.length; i++) {
        const b = points[i - 1], c = points[i];
        const n = cross(minus(b, a), minus(c, a));
        if (dot(n, n) > 1e-16) current.faces.push({ mat, a, b, c, n: norm(n) });
      }
    }
    // 从截面沿 offset 拉伸。统一首尾绕序，侧墙法线朝外。
    function prism(mat, points, offset) {
      const normal = cross(minus(points[1], points[0]), minus(points[2], points[0]));
      const ring = dot(normal, offset) > 0 ? points.slice().reverse() : points;
      const end = ring.map(p => plus(p, offset));
      face(mat, ring);
      for (let i = 0; i < ring.length; i++) {
        const j = (i + 1) % ring.length;
        face(mat, [ring[i], end[i], end[j], ring[j]]);
      }
      face(mat, end.reverse());
    }
    function box(mat, x, y, z, width, height, depth, yaw = 0) {
      const c = Math.cos(yaw), s = Math.sin(yaw);
      const corner = (i, j) => [x + (i*width*c + j*depth*s)/2, y - height/2, z + (j*depth*c - i*width*s)/2];
      prism(mat, [corner(-1,-1), corner(1,-1), corner(1,1), corner(-1,1)], [0, height, 0]);
    }
    function beam(mat, start, end, width, height) {
      const axis = minus(end, start);
      const side = Math.hypot(axis[0], axis[2]) > 1e-8 ? norm(cross([0,1,0], axis)) : [1,0,0];
      const up = norm(cross(axis, side));
      const corner = (i, j) => plus(start, plus(scale(side, i*width/2), scale(up, j*height/2)));
      prism(mat, [corner(-1,-1), corner(1,-1), corner(1,1), corner(-1,1)], axis);
    }
    function frustum(mat, x, y, z, r0, r1, height, count = 12, angle = 0) {
      const bottom = [], top = [];
      for (let i = 0; i < count; i++) {
        const t = angle + 2*i*Math.PI/count, s = Math.sin(t), c = Math.cos(t);
        bottom.push([x + r0*c, y, z + r0*s]);
        top.push([x + r1*c, y + height, z + r1*s]);
      }
      if (r0) face(mat, bottom);
      for (let i = 0; i < count; i++) {
        const j = (i + 1) % count;
        face(mat, [bottom[i], top[i], top[j], bottom[j]]);
      }
      if (r1) face(mat, top.reverse());
    }
    function slab(mat, x, z1, z2, width, y1, y2, thickness) {
      const a = x - width/2, b = x + width/2;
      prism(mat, [[a,y1,z1],[b,y1,z1],[b,y2,z2],[a,y2,z2]], [0,-thickness,0]);
    }
    function arch(mat, x, y, z, span, rise, top, depth, segments = 12) {
      const a = z - depth/2, b = z + depth/2;
      const profile = t => [x - span/2*Math.cos(t), y + rise*Math.sin(t)];
      for (let i = 0; i < segments; i++) {
        const [l, lo] = profile(Math.PI*i/segments), [r, hi] = profile(Math.PI*(i+1)/segments);
        face(mat, [[l,lo,b],[r,hi,b],[r,top,b],[l,top,b]]);
        face(mat, [[l,top,a],[r,top,a],[r,hi,a],[l,lo,a]]);
        face(mat, [[l,lo,a],[r,hi,a],[r,hi,b],[l,lo,b]]);
      }
      const l = x - span/2, r = x + span/2;
      face(mat, [[l,top,b],[r,top,b],[r,top,a],[l,top,a]]);
      face(mat, [[l,y,a],[l,y,b],[l,top,b],[l,top,a]]);
      face(mat, [[r,y,b],[r,y,a],[r,top,a],[r,top,b]]);
    }
    const meta = window.empyreanStudies[id]({ group, face, prism, box, beam, frustum, slab, arch });
    const groups = [...collection.values()].filter(g => g.faces.length);
    const min = [Infinity, Infinity, Infinity], max = min.map(v => -v);
    for (const { faces } of groups) for (const { a, b, c } of faces) {
      for (const p of [a, b, c]) for (let i = 0; i < 3; i++) {
        min[i] = Math.min(min[i], p[i]);
        max[i] = Math.max(max[i], p[i]);
      }
    }
    return { ...meta, id, groups, min, max };
  }

  return { compile, palette, rgb, plus, minus, dot, cross, scale, norm };
})();
