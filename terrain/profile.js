// 剖面切过网格线或西南—东北对角线时插入采样点，避免稀疏等距采样漏掉窄河或山峰。
(() => {
  "use strict";
  const { sample, clamp } = TerrainModel;
  function section(m,a,b) {
    const times = new Set([0,1]);
    function cuts(u,v) {
      for(let i=Math.floor(Math.min(u,v))+1;i<Math.max(u,v);i++) times.add((i-u)/(v-u));
    }
    const x0=a.x/m.width*m.nx, x1=b.x/m.width*m.nx, z0=a.z/m.height*m.nz, z1=b.z/m.height*m.nz;
    cuts(x0,x1); cuts(z0,z1); cuts(x0-z0,x1-z1);
    const points = [];
    let low=Infinity, high=-Infinity, top=-Infinity, deep=0, previous;
    for (const t of [...times].sort((u,v)=>u-v)) {
      const x=a.x+(b.x-a.x)*t, z=a.z+(b.z-a.z)*t;
      const {y,depth,signed}=sample(m,x,z);
      // 正负水深相交处补一个零深度点，让剖面的水边与模型裁切位置一致。
      if (previous && signed*previous.signed<0) {
        const f=previous.signed/(previous.signed-signed);
        points.push({t:previous.t+(t-previous.t)*f,y:previous.y+(y-previous.y)*f,depth:0});
      }
      previous={t,y,signed};
      low=Math.min(low,y); high=Math.max(high,y); top=Math.max(top,y+depth); deep=Math.max(deep,depth);
      points.push({t,y,depth});
    }
    return {points,low,high,top,deep,length:Math.hypot(a.x-b.x,a.z-b.z)};
  }
  function bind(map,root=document) {
    const line = root.querySelector("#transect"), box = root.querySelector("#profile");
    const chart = box.querySelector("svg"), info = box.querySelector(".readout");
    const number = n => n.toLocaleString("zh-CN",{maximumFractionDigits:1});
    let a, b, along, last, chartWidth;
    const at = t=>({x:a.x+(b.x-a.x)*t, z:a.z+(b.z-a.z)*t});
    const projected = p=>map.project(p.x,p.z);
    function clear() {
      a=b=along=last=undefined;
      line.setAttribute("hidden",""); box.hidden=true;
    }
    function overlay() {
      if(!a || !b) return;
      const start=projected(a), end=projected(b);
      box.classList.toggle("top",(start.y+end.y)>map.h);
      const span = `M${start.x} ${start.y}L${end.x} ${end.y}`;
      const dot = (p,r)=>`<circle cx="${p.x}" cy="${p.y}" r="${r}" stroke="#15363e" stroke-width="1.5" fill="#ffe9ad"/>`;
      line.innerHTML = `<path d="${span}" stroke="#15363e" stroke-width="4"/><path d="${span}" stroke="#ffecaf" stroke-width="2"/>${dot(start,4)}${dot(end,4)}${along!==undefined?dot(projected(at(along)),6):""}`;
    }
    function summary() {
      const s=last;
      info.textContent = `长 ${number(s.length)} m　高差 ${number(s.high-s.low)} m`+(s.deep ? `　最深 ${number(s.deep)} m` : "");
    }
    function draw() {
      if (!a || !b) return;
      overlay();
      if (Math.hypot(b.x-a.x,b.z-a.z)*map.scale<2) {box.hidden=true;return;}
      box.hidden=false;
      const {low,top,points}=last=section(map.m,a,b);
      summary();
      const w=chartWidth=Math.max(60,chart.clientWidth-62);
      const y=n=>10+62*(top-n)/Math.max(1,top-low);
      const path = surface=>points.map(p=>`${(p.t*w).toFixed(2)},${y(p.y+(surface?p.depth:0)).toFixed(2)}`).join(" ");
      const fill = (surface,color)=>`<polygon points="0,82 ${path(surface)} ${w},82" fill="${color}"/>`;
      chart.setAttribute("viewBox",`0 0 ${w+62} 84`);
      chart.innerHTML = `<path d="M0 10h${w}M0 72h${w}" stroke="#fff4dc42" stroke-dasharray="4 4"/>
        ${fill(true,"#69cbde")}${fill(false,"#869a65")}
        <polyline points="${path(false)}" fill="none" stroke="#ffe8a8" stroke-width="1.5"/>
        <g fill="#fffaec" font-size="11" text-anchor="end"><text x="${w+61}" y="14">${number(top)} m</text><text x="${w+61}" y="76">${number(low)} m</text></g>
        <path id="probe" stroke="#fff" stroke-width="1.2"/>`;
    }
    chart.onpointermove = e=>{
      if (!last) return;
      along=clamp((e.clientX-chart.getBoundingClientRect().left)/chartWidth,0,1);
      const p=at(along), {y,depth}=sample(map.m,p.x,p.z);
      info.textContent = `${number(last.length*along)} m 处　海拔 ${number(y)} m`+(depth ? `　水深 ${number(depth)} m` : "");
      chart.querySelector("#probe").setAttribute("d",`M${along*chartWidth} 2v80`);
      overlay();
    };
    chart.onpointerleave=()=>{
      if (!last) return;
      along=undefined; summary(); overlay();
      chart.querySelector("#probe")?.removeAttribute("d");
    };
    function begin(p) {
      clear(); a=p; b=p; line.removeAttribute("hidden"); overlay();
    }
    function move(p) {
      if (!a) return;
      b={x:clamp(p.x,0,map.m.width),z:clamp(p.z,0,map.m.height)};
      draw();
    }
    return { begin, move, clear, draw, overlay };
  }
  globalThis.TerrainProfile={ section, bind };
})();
