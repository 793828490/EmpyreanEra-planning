"use strict";

// 白模使用离线深度缓冲渲染。只在视图改变时绘制，未打开白模时不创建场景。
window.empyreanPreview = (() => {
  const { plus, minus, scale, dot, cross, norm, palette, rgb } = window.empyreanMeshes;
  const up = [0,1,0], sun = norm([-0.66, 1, .55]);
  const lampU = norm(cross(up, sun)), lampV = cross(sun, lampU);
  const size = 1152, near = .09;

  // 投影坐标中第三项是反深度（平行光投影中则是沿光轴的高度）。
  function fill(w, h, depth, indices, id, [x0,y0,d0], [x1,y1,d1], [x2,y2,d2]) {
    const minX = Math.max(0, Math.ceil(Math.min(x0,x1,x2)));
    const maxX = Math.min(w-1, Math.floor(Math.max(x0,x1,x2)));
    const minY = Math.max(0, Math.ceil(Math.min(y0,y1,y2)));
    const maxY = Math.min(h-1, Math.floor(Math.max(y0,y1,y2)));
    if (maxX < minX || maxY < minY) return;
    const ax = x1-x0, ay = y1-y0, bx = x2-x0, by = y2-y0;
    const det = ax*by - ay*bx;
    if (Math.abs(det) < 1e-7) return;
    const du = by/det, dv = -ay/det, da = (d1-d0)*du + (d2-d0)*dv;
    for (let y = minY; y <= maxY; y++) {
      let u = (minX-x0)*du - (y-y0)*bx/det;
      let v = (minX-x0)*dv + (y-y0)*ax/det;
      let d = d0 + u*(d1-d0) + v*(d2-d0);
      for (let x = minX, p = y*w+minX; x <= maxX; x++, p++, u += du, v += dv, d += da) {
        if (u < -1e-7 || v < -1e-7 || u+v > 1.0000001 || depth[p] >= d) continue;
        depth[p] = d;
        if (indices) indices[p] = id;
      }
    }
  }

  function castShadow(model, faces) {
    const depth = new Float32Array(size * size).fill(-Infinity);
    const center = scale(plus(model.min, model.max), .5);
    const unit = (size-4) / Math.hypot(...minus(model.max,model.min));
    const project = v => [dot(v,lampU)*unit, dot(v,lampV)*unit, dot(v,sun)];
    const map = v => plus(project(minus(v,center)), [size/2,size/2,0]);
    for (const { a,b,c,n } of faces) {
      if (dot(n,sun) > 0) fill(size,size,depth,null,0,map(a),map(b),map(c));
    }
    return { depth, map, project, unit };
  }

  function material({ mat, n }) {
    const base = rgb(palette[mat]);
    const light = dot(sun,n);
    const sky = n[1]*.12 + n[0]*.03, diffuse = Math.max(0,light)*.48;
    const shade = base.map((c,i) => 255*c*(.57 + sky + i*.064));
    const color = shade.map((s,i) => s + 255*base[i]*diffuse*(1 - i*.115));
    return { shade, color, light };
  }

  // 位于玩家身后的面必须先在近裁面处截断，避免贴着建筑观察时整面消失。
  function clip(poly) {
    if (poly.every(v => v[2] >= near)) return poly;
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i+1)%poly.length];
      if (a[2] >= near) out.push(a);
      if ((a[2] >= near) !== (b[2] >= near)) {
        out.push(plus(a,scale(minus(b,a),(near-a[2])/(b[2]-a[2]))));
      }
    }
    return out;
  }

  function scene(model) {
    const faces = model.groups.flatMap(g => g.faces);
    const tones = faces.map(material);
    const shadow = castShadow(model, faces);

    return function draw({ w, h, eye, target, fov, routes }) {
      const depth = new Float32Array(w*h), indices = new Uint32Array(w*h);
      const pixels = new Uint8ClampedArray(w*h*4);
      const focal = h / (2*Math.tan(fov * Math.PI / 360));
      const forward = norm(minus(target,eye));
      const right = norm(cross(forward,up)), down = cross(forward,right);
      const camera = v => {
        const p = minus(v,eye);
        return [dot(p,right),dot(p,down),dot(p,forward)];
      };
      const project = ([x,y,z]) => [w*.5+focal*x/z,h*.5+focal*y/z,1/z];
      for (let i = 0; i < faces.length; i++) {
        const { a, b, c, n } = faces[i];
        if (dot(minus(eye,a),n) <= 0) continue;
        const vertices = clip([camera(a),camera(b),camera(c)]).map(project);
        for (let j = 2; j < vertices.length; j++) {
          fill(w,h,depth,indices,i+1,vertices[0],vertices[j-1],vertices[j]);
        }
      }

      // 由屏幕反深度反求光源视图坐标。接触边缘加细线，便于看清梁柱与台阶。
      const O = shadow.map(eye), D = shadow.project(forward);
      const U = shadow.project(scale(right,1/focal)), V = shadow.project(scale(down,1/focal));
      for (let y = 0; y < h; y++) {
        const v = y-h*.5, sky = Math.min(1,Math.max(0,.55+forward[1]*-1.7+v/focal*1.5));
        const A = D[0]+V[0]*v, B = D[1]+V[1]*v, C = D[2]+V[2]*v;
        for (let x = 0, p = y*w; x < w; x++, p++) {
          const k = p*4;
          pixels[k+3] = 255;
          if (!indices[p]) {
            pixels[k] = 121+108*sky; pixels[k+1] = 191+52*sky; pixels[k+2] = 231+21*sky;
            continue;
          }
          const { light, color, shade } = tones[indices[p]-1];
          const z = 1/depth[p], u = x-w*.5;
          let lit = 0;
          if (light > .02) {
            const sx = Math.round(O[0] + (A+U[0]*u)*z);
            const sy = Math.round(O[1] + (B+U[1]*u)*z);
            const d = O[2] + (C+U[2]*u)*z;
            if (shadow.depth[sy*size+sx] <= d + .8/(light*shadow.unit)) lit = 1;
          }
          const edge = x > 0 && y > 0 && Math.max(depth[p-1],depth[p-w])*z > 1.025;
          const tint = lit ? color : shade;
          const contrast = edge ? .76 : 1;
          pixels[k] = tint[0]*contrast;
          pixels[k+1] = tint[1]*contrast;
          pixels[k+2] = tint[2]*contrast;
        }
      }
      // 把线路作为略高于路面的描边标记绘入深度缓冲，墙体和屋顶仍能正确遮住线路。
      if (routes) for (const { points } of routes) {
        for (let i = 1; i < points.length; i++) {
          const a = camera(plus(points[i-1],[0,.12,0])), b = camera(plus(points[i],[0,.12,0]));
          if (a[2] < near && b[2] < near) continue;
          const [start,end] = clip([a,b]);
          stroke(project(start),project(end),depth,pixels,w,h,focal);
        }
      }
      return pixels;
    };
  }

  function stroke(a,b,depth,pixels,w,h,focal) {
    const dx = b[0]-a[0], dy = b[1]-a[1], length = Math.max(1, Math.ceil(Math.hypot(dx,dy)));
    const base = Math.max(1.9,h/215);
    for (let i = 0; i <= length; i++) {
      const t = i/length, x = a[0]+t*dx, y = a[1]+t*dy, d = a[2]+(b[2]-a[2])*t;
      const radius = Math.min(base*1.9, Math.max(base, focal*d*.17));
      if (x < -radius || x > w+radius || y < -radius || y > h+radius) continue;
      for (let j = Math.max(0,Math.ceil(y-radius)); j <= Math.min(h-1,y+radius); j++) {
        for (let k = Math.max(0,Math.ceil(x-radius)); k <= Math.min(w-1,x+radius); k++) {
          const p = j*w+k, r = (k-x)**2+(j-y)**2;
          if (r > radius*radius || depth[p]*(1/d-.32) > 1) continue;
          const off = p*4;
          if (r > radius*radius*.44 && pixels[off+1] !== 208) {
            pixels[off] = 135; pixels[off+1] = 56; pixels[off+2] = 13;
          } else {
            pixels[off] = 255; pixels[off+1] = 208; pixels[off+2] = 58;
          }
        }
      }
    }
  }
  return scene;
})();
