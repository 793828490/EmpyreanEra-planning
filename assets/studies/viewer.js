"use strict";

// 仅打开相应白模时载入几何数据，支持直接从本机 index.html 浏览。
window.bindStudies = function bindStudies() {
  const dialog = document.getElementById("study-dialog");
  const select = s => dialog.querySelector(s);
  const canvas = select("canvas");
  const context = canvas.getContext("2d", { alpha: false });
  const status = select('[role="status"]'), panel = select(".study-panel"), tools = select(".study-tools");
  const views = select("#study-views"), rail = select("#study-route"), distance = select("#study-distance");
  const overlay = select("#study-overlay"), readout = select("#study-meters");
  const scripts = new Map();
  function load(file) {
    if (!scripts.has(file)) scripts.set(file, new Promise((resolve, reject) => {
      const tag = document.createElement("script");
      tag.src = "./assets/studies/" + file + ".js";
      tag.onload = resolve;
      tag.onerror = () => { scripts.delete(file); reject(new Error("缺少 " + file)); };
      document.head.append(tag);
    }));
    return scripts.get(file);
  }

  const clamp = (n, min, max) => Math.max(min,Math.min(n,max));
  let model, render, vec, corners, frame, refine, token = 0;
  let orbit, origin, yaw, pitch, zoom, visible, preset, drag;
  function camera(w,h) {
    const { plus, minus, dot, scale, cross, norm } = vec;
    const dir = [Math.sin(yaw)*Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw)*Math.cos(pitch)];
    const fov = orbit ? 42 : clamp(64/zoom, 25, 100);
    if (!orbit) return { eye: origin, target: plus(origin,dir), fov };
    // 在相机坐标中分别求出容纳所有顶点的左右、上下界，桥头和山脚都留出安全边。
    const right = norm(cross(dir,[0,1,0])), up = cross(right,dir);
    const ky = .9*Math.tan(fov*Math.PI/360), kx = ky*w/h;
    let l = -Infinity, r = -Infinity, b = -Infinity, t = -Infinity;
    for (const v of corners) {
      const x = dot(v,right), y = dot(v,up), z = dot(v,dir);
      l = Math.max(l,-x-kx*z);
      r = Math.max(r, x-kx*z);
      b = Math.max(b,-y-ky*z);
      t = Math.max(t, y-ky*z);
    }
    const center = plus(origin,plus(scale(right,(r-l)/2),scale(up,(t-b)/2)));
    const radius = Math.max((l+r)/kx, (t+b)/ky)/2;
    const eye = minus(center,scale(dir,radius/zoom));
    return { eye, target: center, fov };
  }

  function paint(quick) {
    frame = 0;
    if (!dialog.open || !render) return;
    const width = canvas.clientWidth, height = canvas.clientHeight;
    if (!width || !height) return;
    const dpr = Math.min(2, Math.max(1.5, devicePixelRatio));
    const s = Math.min(dpr, Math.sqrt((quick ? 275000 : 2060000)/(width*height)));
    const w = Math.round(width*s), h = Math.round(height*s);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const routes = visible ? preset === -1 ? [model.routes[rail.selectedIndex]] : model.routes : null;
    const image = render({ w, h, ...camera(w,h), routes });
    context.putImageData(new ImageData(image, w, h), 0, 0);
  }
  function request(quick = false) {
    clearTimeout(refine);
    if (frame) cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => paint(quick));
    if (quick) refine = setTimeout(() => request(), 105);
  }
  const resize = new ResizeObserver(() => { if (render && dialog.open) request(); });
  resize.observe(canvas);

  function orient({ eye,target }, index, quick = false) {
    const dir = vec.norm(vec.minus(target,eye));
    orbit = index === 0;
    origin = orbit ? target : eye;
    yaw = Math.atan2(dir[0],-dir[2]);
    pitch = Math.asin(dir[1]);
    if (index !== -1 || preset !== -1) zoom = 1;
    preset = index;
    Array.from(views.children).forEach((button, i) => button.setAttribute("aria-pressed", String(i === preset)));
    request(quick);
  }

  function prepareTrack() {
    const route = model.routes[rail.selectedIndex];
    distance.max = route.length.toFixed(1);
    distance.value = "0";
    meters(route);
  }
  function meters(route) {
    readout.textContent = Number(distance.value).toFixed(1) + " / " + route.length.toFixed(1) + " 米";
    distance.setAttribute("aria-valuetext", readout.textContent);
  }
  function walk() {
    const route = model.routes[rail.selectedIndex], t = Number(distance.value);
    const { points,length,stations } = route;
    function at(s) {
      s = clamp(s,0,length);
      const i = stations.findIndex((d,i) => i > 0 && d >= s);
      const fraction = (s-stations[i-1])/(stations[i]-stations[i-1]);
      return points[i-1].map((v,k) => v + (points[i][k]-v)*fraction);
    }
    const eye = vec.plus(at(t),[0,1.65,0]);
    const forward = vec.minus(at(t+2),at(t-1));
    forward[1] *= .6;
    orient({ eye, target: vec.plus(eye,forward) },-1,true);
    meters(route);
  }
  distance.addEventListener("input",walk);
  distance.addEventListener("pointerdown",() => { if (preset !== -1) walk(); });
  rail.addEventListener("change", () => { prepareTrack(); walk(); });

  function magnify(amount) {
    zoom = clamp(zoom*amount, .6, orbit ? 3.5 : 2.56);
    request(true);
  }
  function rotate(x,y) {
    yaw += x;
    pitch = clamp(pitch+y, -1.54, orbit ? -.035 : 1.4);
    request(true);
  }
  select("#study-in").addEventListener("click",() => magnify(1.21));
  select("#study-out").addEventListener("click",() => magnify(1/1.21));
  function showRoute(value) {
    visible = value;
    overlay.setAttribute("aria-pressed",String(value));
    request();
  }
  overlay.addEventListener("click",() => showRoute(!visible));
  canvas.addEventListener("pointerdown",e => {
    if (!render || !e.isPrimary || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    drag = e;
  });
  canvas.addEventListener("pointermove",e => {
    if (drag?.pointerId !== e.pointerId) return;
    rotate((e.clientX-drag.clientX)*.009, (drag.clientY-e.clientY)*.007);
    drag = e;
  });
  canvas.addEventListener("lostpointercapture",() => { drag = null; });
  canvas.addEventListener("wheel",e => {
    if (!render || e.ctrlKey) return;
    e.preventDefault();
    magnify(Math.exp(-clamp(e.deltaY,-120,120)*.002));
  },{ passive:false });
  canvas.addEventListener("keydown",e => {
    if (!render) return;
    const arrows = { ArrowLeft:[-.12,0], ArrowRight:[.12,0], ArrowUp:[0,.09], ArrowDown:[0,-.09] };
    if (arrows[e.key]) rotate(...arrows[e.key]);
    else if (["+", "=", "-"].includes(e.key)) magnify(e.key === "-" ? 1/1.2 : 1.2);
    else if (e.key === "Home") orient(model.overview,0);
    else return;
    e.preventDefault();
  });

  function configure() {
    const vertices = new Set();
    for (const g of model.groups) for (const { a,b,c } of g.faces) vertices.add(a).add(b).add(c);
    corners = Array.from(vertices,v => vec.minus(v,model.overview.target));
    for (const route of model.routes) {
      const lengths = [0];
      for (let i = 1; i < route.points.length; i++) {
        lengths.push(lengths.at(-1)+Math.hypot(...vec.minus(route.points[i],route.points[i-1])));
      }
      route.stations = lengths;
      route.length = lengths.at(-1);
    }
    rail.replaceChildren(...model.routes.map(r => new Option(r.name)));
    prepareTrack();
    views.replaceChildren(...[model.overview,...model.views].map((view,i) => {
      const button = document.createElement("button");
      button.textContent = view.name || "全景";
      button.addEventListener("click",() => orient(view,i));
      return button;
    }));
    select(".study-specs ul").replaceChildren(...model.notes.map(note => {
      const li = document.createElement("li");
      li.textContent = note;
      return li;
    }));
    select(".study-specs").open = false;
    canvas.hidden = panel.hidden = tools.hidden = false;
    status.hidden = true;
    showRoute(true);
    orient(model.overview,0);
  }

  async function open(button) {
    const id = button.dataset.study;
    const current = ++token;
    const name = button.dataset.title || button.parentElement.querySelector("h3").textContent;
    select("#study-title").textContent = name + " · 路线白模";
    select("#study-file").href = "./assets/studies/" + id + ".glb";
    canvas.hidden = panel.hidden = tools.hidden = true;
    status.textContent = "正在搭建白模…";
    status.hidden = false;
    dialog.showModal();
    dialog.scrollTop = 0;
    try {
      await Promise.all([load("mesh").then(() => load("render")),load(id)]);
      if (current !== token || !dialog.open) return;
      vec = window.empyreanMeshes;
      model = vec.compile(id);
      render = window.empyreanPreview(model);
      configure();
    } catch (error) {
      status.textContent = "白模载入失败。可下载 GLB 文件在建模软件中查看。";
      console.error(error);
    }
  }
  dialog.addEventListener("close",() => {
    if (dialog.open) return;
    token++;
    clearTimeout(refine);
    cancelAnimationFrame(frame);
    frame = 0;
    model = render = drag = corners = null;
    canvas.width = canvas.height = 1;
  });
  document.querySelectorAll("[data-study]").forEach(button => button.addEventListener("click",() => open(button)));
};
