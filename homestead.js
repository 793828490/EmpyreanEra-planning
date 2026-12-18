// 技术方案的本地演示。仅在当前文档内保留进度，不写入游戏或浏览器存档。
(() => {
  "use strict";

  // 示例区域以左上角为 (0, 0)，本地格号只用于这张图。
  const terrain = ["tt..s.cc", "t....tcc", ".......s", ".s......", "ss....tt"];
  const width = terrain[0].length;
  const height = terrain.length;
  const quota = 16;
  const labels = { ".": "平地", t: "树木", s: "斜坡", c: "城镇", farm: "耕地", house: "小屋" };
  const drawings = {
    t: '<path fill="#a0b893" d="M3 33 14 12l10 21z"/><path stroke="#655837" stroke-width="3" d="M23 30v7"/><path fill="#387461" d="M23 3 12 20h4L8 32h29l-8-12h4z"/><path fill="#24594e" d="M23 3v29h14l-8-12h4z"/><path stroke="#b0c895" stroke-width="2" d="m15 21 8-4"/>',
    s: '<path fill="#94816a" d="M1 32 12 13l6 8 7-14 14 25z"/><path fill="#c4b599" d="M1 32 12 13l-1 19zm11 0L25 7l-2 18 7 7z"/><path fill="#fffae8" d="m20 17 5-10 6 11-5-3-2 3z"/>',
    c: '<path fill="#967761" d="M4 6h5v5h4V6h5v5h4V6h5v5h4V6h5v29H4z"/><path fill="#c8ad85" d="M4 14h32v4H4zm3 7h5v5H7zm21 0h5v5h-5z"/><path fill="#584538" d="M15 35v-8a5 5 0 0 1 10 0v8z"/>',
    farm: '<path fill="#e6bb74" d="M2 2h36v36H2z"/><path stroke="#986233" stroke-linecap="round" stroke-width="4" d="M7 7h26M7 16h26M7 25h26M7 34h26"/>',
    house: '<path fill="#d8c193" stroke="#70492f" d="M8 17h24v18H8z"/><path fill="#795540" d="M26 6h5v11h-5zM16 35V25a4 4 0 0 1 8 0v10z"/><path fill="#ad5133" stroke="#713829" stroke-width="1.5" d="M20 3 2 19h36z"/><path fill="#ffe2a3" d="m20 7-9 9h18z"/>'
  };
  const icon = kind => drawings[kind]
    ? `<svg viewBox="0 0 40 40" aria-hidden="true">${drawings[kind]}</svg>` : "";
  const position = i => `(${i % width}, ${Math.floor(i / width)})`;
  const inside = (x, z) => x >= 0 && x < width && z >= 0 && z < height;
  const neighbors = [[0,-1], [1,0], [0,1], [-1,0]];

  function initial() {
    const land = new Set();
    for (let z = 1; z <= 3; z++) {
      for (let x = 1; x <= 5; x++) land.add(z * width + x);
    }
    return { land, mode: "claim", placements: [] };
  }
  let state = initial();

  window.mountHomesteadGrid = function (root) {
    root.innerHTML = `<div class="plot-layout">
      <div>
        <div class="plot-board" role="group" aria-label="家园地块，方向键移格，回车操作"></div>
        <div class="plot-key">
          <span><i></i>家园边界</span>
          ${["t", "s", "c"].map(kind => `<span>${icon(kind)}${labels[kind]}</span>`).join("")}
        </div>
      </div>
      <div class="plot-panel">
        <div class="plot-bar"><strong></strong><span class="plot-coord"></span><button type="button" data-action="reset">重置示例</button></div>
        <div class="plot-area"></div>
        <div class="plot-actions">
          <button type="button" data-action="confirm">确认设置家园</button>
          <button type="button" data-action="clear">清空圈选</button>
          <button type="button" data-action="farm">开垦耕地</button>
          <button type="button" data-action="house">放置小屋</button>
          <button type="button" data-action="undo">撤销上一步</button>
        </div>
        <div class="plot-info" role="status" aria-live="polite"></div>
      </div>
    </div>`;
    const board = root.querySelector(".plot-board");
    const info = root.querySelector(".plot-info");
    const coord = root.querySelector(".plot-coord");
    const actions = Object.fromEntries(Array.from(root.querySelectorAll("[data-action]"),
      button => [button.dataset.action, button]));
    board.style.setProperty("--columns", width);
    const ground = [...terrain.join("")];
    const cells = ground.map((kind, i) => {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.cell = i;
      button.tabIndex = i === width + 2 ? 0 : -1;
      board.append(button);
      return button;
    });

    // 记录整次操作，每个占地格均引用同一实例。撤销时直接按操作回退。
    const occupied = new Map();
    function render(message, invalid = false) {
      const { land, placements, mode } = state;
      const choosing = mode === "claim";
      occupied.clear();
      for (const entry of placements) {
        for (const index of entry.tiles) occupied.set(index, entry);
      }
      cells.forEach((cell, i) => {
        const x = i % width, z = Math.floor(i / width);
        const entry = occupied.get(i);
        const kind = entry?.kind || ground[i];
        const owned = land.has(i);
        cell.className = "plot-cell";
        cell.dataset.kind = kind;
        cell.classList.toggle("in-plot", owned);
        cell.classList.toggle("plot-anchor", entry?.kind === "house" && i === entry.tiles[0]);
        cell.innerHTML = !entry || i === entry.tiles[0] ? icon(kind) : "";
        const status = owned ? (choosing ? "已圈选" : "自有") : "范围外";
        cell.setAttribute("aria-label", `格 ${position(i)}，${labels[kind]}，${status}`);
        if (choosing) cell.setAttribute("aria-pressed", String(owned));
        else cell.removeAttribute("aria-pressed");
        const edge = neighbors.map(([dx,dz]) => owned &&
          (!inside(x+dx,z+dz) || !land.has(i + dz*width + dx)) ? "var(--edge)" : "transparent");
        cell.style.borderColor = edge.join(" ");
      });
      board.classList.toggle("plot-draft", choosing);
      root.querySelector(".plot-bar strong").textContent = choosing ? "圈地预览" : "已设置家园";
      const farms = placements.filter(entry => entry.kind === "farm").length;
      root.querySelector(".plot-area").innerHTML = choosing
        ? `已选 <b>${land.size}</b> / ${quota} 格`
        : `产权 <b>${land.size}</b> 格 · 耕地 ${farms} 格 · 建筑 ${occupied.size - farms} 格`;
      actions.confirm.hidden = actions.clear.hidden = !choosing;
      actions.confirm.disabled = actions.clear.disabled = !land.size;
      actions.farm.hidden = actions.house.hidden = actions.undo.hidden = choosing;
      actions.undo.disabled = !placements.length;
      for (const tool of ["farm","house"]) actions[tool].setAttribute("aria-pressed", String(mode === tool));
      info.classList.toggle("plot-warning", invalid);
      info.textContent = message || {
        claim: "点选方格加入或移出范围。虚线表示预览，确认后才生效。",
        farm: "点选家园内的空闲平地开垦，每次占一格。",
        house: "选择小屋左上角，向右、向下各延伸一格。四格都符合条件才能放置。"
      }[mode];
    }

    // 预览和提交使用同一个检查过程，先检查整个占地，再写入一条放置记录。
    function check(i) {
      const x = i % width, z = Math.floor(i / width);
      if (state.mode === "claim") {
        let error = "";
        if (ground[i] === "c") error = "城镇家园内不能圈地。";
        else if (!state.land.has(i) && state.land.size >= quota) error = "已达面积额度，先移出一格再选。";
        return { tiles: [i], error };
      }
      const size = state.mode === "house" ? 2 : 1;
      const tiles = [];
      let error = "";
      for (let dz = 0; dz < size; dz++) {
        for (let dx = 0; dx < size; dx++) {
          if (!inside(x+dx,z+dz)) {
            error ||= "占地超出示例地图。";
            continue;
          }
          const n = i + dz * width + dx;
          tiles.push(n);
          if (!state.land.has(n)) error ||= `格 ${position(n)} 不在自有家园内。`;
          else if (ground[n] !== ".") error ||= `格 ${position(n)} 有${labels[ground[n]]}，请选择空闲平地。`;
          else if (occupied.has(n)) error ||= `格 ${position(n)} 已被${labels[occupied.get(n).kind]}占用。`;
        }
      }
      return { tiles, error };
    }

    function clearPreview() {
      coord.textContent = "";
      for (const cell of cells) cell.classList.remove("plot-ok", "plot-no");
    }
    function highlight(i) {
      clearPreview();
      coord.textContent = position(i);
      const { tiles, error } = check(i);
      for (const n of tiles) cells[n].classList.add(error ? "plot-no" : "plot-ok");
    }
    function apply(i) {
      const { tiles, error } = check(i);
      if (error) {
        render(error, true);
        highlight(i);
        return;
      }
      if (state.mode === "claim") {
        if (!state.land.delete(i)) state.land.add(i);
        render();
      } else {
        state.placements.push({ kind: state.mode, tiles });
        render(state.mode === "farm" ? `已开垦格 ${position(i)}。可继续开垦或选择放置小屋。`
          : `已从 ${position(i)} 放置小屋，4 格共用一个建筑编号。产权面积不变。`);
      }
    }

    cells.forEach((cell, i) => {
      cell.addEventListener("pointerenter", event => {
        if (event.pointerType === "mouse") highlight(i);
      });
      cell.addEventListener("focus", () => {
        for (const other of cells) other.tabIndex = other === cell ? 0 : -1;
        highlight(i);
      });
      cell.addEventListener("click", () => apply(i));
      cell.addEventListener("keydown", event => {
        const direction = ["ArrowUp", "ArrowRight", "ArrowDown", "ArrowLeft"].indexOf(event.key);
        if (direction < 0) return;
        event.preventDefault();
        const [dx,dz] = neighbors[direction];
        if (inside(i % width + dx, Math.floor(i / width) + dz)) cells[i + dz * width + dx].focus();
      });
    });
    board.addEventListener("pointerleave", clearPreview);
    board.addEventListener("focusout", clearPreview);
    actions.reset.onclick = () => { state = initial(); render(); };
    actions.clear.onclick = () => { state.land.clear(); render(); };
    actions.confirm.onclick = () => {
      if (!state.land.size) return;
      state.mode = "farm";
      render("边界已生效。点选空闲平地开垦，或切换到放置小屋。");
      actions.farm.focus({ preventScroll: true });
    };
    actions.undo.onclick = () => {
      const step = state.placements.pop();
      render(step.kind === "house" ? "已撤销整座小屋，释放全部 4 格。" : "已撤销本次开垦，恢复原地表。");
    };
    for (const tool of ["farm","house"]) {
      actions[tool].onclick = () => { state.mode = tool; render(); };
    }
    render();
  };
})();
