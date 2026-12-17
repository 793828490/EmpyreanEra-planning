"use strict";

(window.empyreanStudies ??= {})["thunder-ridge"] = function buildThunderRidge(m) {
  const { group, face, frustum, prism } = m;
  let seed = 8314;
  const random = () => (seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296;
  const between = (a, b) => a + random() * (b - a);
  const xs = [-26, -22.5, -19.25, -16, -12, -8, -5, -1, 3, 7, 12, 16, 19.25, 22.5, 26];
  const axes = [
    x => 18.1 + 1.1 * Math.sin(.2 * x + .6),
    x => 9 + .95 * Math.cos(.19 * x - .45),
    x => -.6 + 1.05 * Math.sin(.23 * x + .85),
    () => -7
  ];
  const level = (k, x) => k * 6 + 3 + (k === 1 ? -1 : 1) * Math.max(-16, Math.min(x, 16)) * 3 / 16;
  const center = (k, x) => [x, level(k, x), axes[k](x)];

  // 路面、转角、内壁共用断面顶点。山体从鞍部向北铺到峰后，沿周缘逐层放坡后封底。
  const rows = [];
  function row(points, material) {
    const previous = rows.at(-1);
    if (previous) {
      for (let i = 1; i < xs.length; i++) {
        const a = previous[i - 1], b = previous[i], c = points[i], d = points[i - 1];
        const mat = material((xs[i - 1] + xs[i]) / 2);
        if (i % 2 === 0) face(mat, [a, b, c, d]);
        else face(mat, [b, c, d, a]);
      }
    }
    rows.push(points);
  }
  const cliffColor = () => random() < .66 ? "ash" : "stone";
  const crestColor = () => random() < .42 ? "snow" : "stone";
  const inTurn = (k, x) => (k % 2 ? -x : x) >= 16 && Math.abs(x) <= 22.5;
  function shoulder(k, x, dz) {
    const corner = Math.abs(x) === 22.5 && (k % 2 ? -x : x) * dz > 0;
    return [corner ? .95 * x : x, level(k, x) - (Math.abs(x) > 23 ? between(.7, 3) : 0),
      axes[k](x) + dz * (corner ? .59 : 1 + .083 * Math.sin(1.4 * x + k))];
  }
  group("鞍部");
  row(xs.map((x, i) => [x, inTurn(-1, x) ? 0 : between(-8, -3),
    [25.8, 27.2, 28, 27.5, 26.8, 25.2, 24.7, 24.8, 25.4, 26, 25, 24.5, 23.9, 23, 22.6][i]]));
  row(xs.map(x => [x, inTurn(-1, x) ? 0 : level(0, x) - between(.15, 1.2), axes[0](x) + 3.5]),
    x => inTurn(-1, x) ? "path" : cliffColor());
  row(xs.map(x => shoulder(0, x, 2.15)), x => inTurn(-1, x) ? "path" : crestColor());

  for (let k = 0; k < 3; k++) {
    group(["下段山道", "中段山道", "上段山道"][k]);
    row(xs.map(x => shoulder(k, x, -2.15)), x => Math.abs(x) <= 22.5 ? "path" : crestColor());
    // 两级山道之间是破碎的陡坎。在折返一侧收为平地，留下 6.5 米宽的转角。
    for (const u of [.18, .48, .81]) {
      row(xs.map(x => {
        const z0 = axes[k](x) - 2.15, z1 = axes[k + 1](x) + (k === 2 ? 0 : 2.15);
        const low = level(k, x), high = k === 2 ? 18 : level(k + 1, x);
        const t = u < .3 ? .07 : u < .7 ? .64 : .95;
        const y = low + (high - low) * t + (inTurn(k, x) ? 0 : between(-.3, u < .3 ? .46 : 1.85));
        return [x, y, z0 + (z1 - z0) * (u + between(-.085, .085))];
      }), x => inTurn(k, x) ? "path" : u < .3 ? crestColor() : cliffColor());
    }
    row(xs.map(x => k === 2 ? [x, Math.abs(x) <= 22.5 ? 18 : between(14, 17), -7] : shoulder(k + 1, x, 2.15)),
      x => inTurn(k, x) ? "path" : crestColor());
  }

  group("峰顶承重岩台");
  for (const z of [-11, -15, -20, -23, -26]) {
    row(xs.map(x => {
      const flat = Math.abs(x) <= 16 || (z === -11 && inTurn(2, x));
      return [x, flat ? 18 : 18 + between(-1.55, .84), z + (flat ? 0 : between(-.66, .66))];
    }), x => Math.abs(x) < 16 || (z === -11 && inTurn(2, x)) ? "stone" : crestColor());
  }
  row(xs.map(x => [x, between(14, 18.3), -31.8 + .006 * x * x + between(-.54, .54)]), crestColor);

  group("崖壁与山根");
  const rim = [...rows[0], ...rows.slice(1, -1).map(r => r.at(-1)),
    ...rows.at(-1).slice().reverse(), ...rows.slice(1, -1).reverse().map(r => r[0])];
  const base = -13.5;
  function belt(up, down, color) {
    up.forEach((p, i) => {
      const j = (i + 1) % up.length;
      face(color(i), [p, down[i], down[j], up[j]]);
    });
  }
  let last = rim;
  for (const [drop, scale, spread] of [[.22, 1.046, .04], [.44, 1.16, .054], [.65, 1.23, .03], [1, 1.36, .09]]) {
    const lower = rim.map(([x, y, z]) => {
      const s = scale + between(-spread, spread);
      return [x * s, drop === 1 ? base : y + (base - y) * (drop + between(-.055, .055)), z * s];
    });
    belt(last, lower, cliffColor);
    last = lower;
  }
  last.forEach((p, i) => face("ash", [[0, base, 0], last[(i + 1) % last.length], p]));

  // 六棱断岩各自闭合，向同一风向微倾。只让向上的岩面承雪。
  function crag(x, y, z, rx, rz, height, frosted) {
    const phase = between(-.36, .36), taper = between(.34, .73), bevel = Math.min(.08, .46 * rx / height);
    const baseRing = [], ledge = [], cap = [];
    for (let i = 0; i < 6; i++) {
      const a = phase - i * Math.PI / 3, dx = rx * Math.cos(a), dz = rz * Math.sin(a);
      baseRing.push([x + dx, y, z + dz]);
      ledge.push([x + dx * .9 + rx * .14, y + height * between(.44, .73), z + dz * .84]);
      cap.push([x + dx * taper + rx * .28, y + height * (1 - bevel + bevel * Math.cos(a)), z + dz * taper]);
    }
    belt(ledge, baseRing, cliffColor);
    belt(cap, ledge, () => "stone");
    face(frosted ? "snow" : "stone", cap);
    face("ash", baseRing.reverse());
  }
  group("山脊断岩");
  for (let k = 0; k < 3; k++) {
    for (let x = -14; x <= 14; x += between(1.35, 3.25)) {
      const a = axes[k](x) - 2.15, b = axes[k + 1](x) + (k === 2 ? 0 : 2.15);
      const low = level(k, x), diff = (k === 2 ? 18 : level(k + 1, x)) - low;
      crag(x, low - 1.7, (a + b) * .5, between(.72, 1.88), (a - b) * .35,
        1.85 + diff * between(.73, 1.16) + between(.25, 1.5), random() < .63);
    }
  }
  group("侧峰与风蚀岩柱");
  for (const side of [-1, 1]) {
    for (let z = -26; z <= 20; z += between(3, 5.5)) {
      const high = z < -5 ? 18 : 9 - .45 * z;
      const peak = high + between(-5.4, 4.85);
      crag(26.5 * side, base + .12, z, between(2.4, 3.3), between(2.7, 4.5), peak - base, true);
      crag(29.5 * side, base + .08, z + 1.2, 2.55, 3.6, (peak - base) * .65, random() < .63);
    }
  }
  for (let x = -23; x <= 24; x += between(2.2, 4.4)) {
    crag(x, base + .18, -29 + .006 * x * x, 3.6, 2.8, between(26, 36), true);
    if (x > -14) crag(x, base + .29, 25, 3.7, 3.2, between(6, 13), random() < .54);
  }
  // 崖脚的岩脊以三五块成簇，彼此咬合；峰顶一侧保持低矮，避开展翼空间。
  for (const [x, z, top, r] of [[-25, 15, 8, 3.7], [25, 4, 14, 3], [-25, -13, 19, 3.8],
    [24, -21, 20, 4], [-10, 26, 1, 4.1], [8, 25, 4, 4], [15, 25, 3, 2.5]]) {
    for (let i = 0; i < 5; i++) {
      const s = 1 - i * .125, dx = Math.abs(x) > 20 ? i * Math.sign(x) : i * 1.4;
      crag(x + dx, base + .4, z + i * 1.16, r * s, r * s, (top - base) * s, i % 3 !== 1);
    }
  }

  group("峰缘积雪");
  for (const [x, z, length, width, angle] of [[-12, -25.18, 3.8, .64, -.05], [-4, -25.59, 5.6, .32, .02],
    [8, -25.45, 6.4, .44, -.03], [-14.6, -16.3, 6.7, .77, 1.48], [14.95, -17.2, 5.3, .82, 1.54],
    [-10, -7.5, 5.2, .43, .04], [2, -7.39, 3.7, .29, -.02]]) {
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const drift = [[-1, 0], [-.29, -1], [.4, -.73], [1, 0], [.22, .84], [-.58, .63]];
    prism("snow", drift.map(([u, v]) => [x + u * length * dx - v * width * dz, 17.97,
      z + u * length * dz + v * width * dx]), [0, .09, 0]);
  }

  group("引路石堆与风旗");
  function pennant(x, y, z) {
    frustum("ash", x, y - .15, z, .69, .54, .42, 7);
    frustum("stone", x, y + .25, z, .43, .33, .28, 6, .38);
    frustum("timber", x, y + .5, z, .105, .076, 2.65, 8);
    frustum("copper", x, y + 3.1, z, .115, .095, .14, 8);
    prism("roof", [[x, y + 3, z], [x + 1.95, y + 3.2, z], [x, y + 2.29, z]], [0, 0, .048]);
  }
  pennant(-22, 0, 24.5);
  pennant(22, 6, 13.5);
  pennant(-22, 12, 3.6);
  pennant(22, 18, -6);
  group("暴风龙四足试排");
  for (const x of [-3.2, 3.2]) for (const z of [-13.2, -19.8]) {
    frustum("ash", x, 17.98, z, 1.2, 1.2, .065, 16);
  }

  const road = [[-19.25, 0, 26]];
  for (let k = 0; k < 3; k++) {
    const run = xs.slice(3, -3);
    if (k === 1) run.reverse();
    const first = run[0], end = run.at(-1);
    const dz = k === 1 ? -1 : 1;
    road.push([first - 2.45 * dz, level(k, first), axes[k](first) + 1.65],
      ...run.map(x => center(k, x)), [end + 2.45 * dz, level(k, end), axes[k](end) - 1.65]);
  }
  const start = [10, 18, -9.25];
  road.push([19.25, 18, -6.65], [16, 18, -9.25], start);
  const loop = [start, [-10, 18, -9.25], [-12, 18, -11.25], [-12, 18, -22], [-10, 18, -24],
    [10, 18, -24], [12, 18, -22], [12, 18, -11.25], start];
  return {
    title: "暴风山顶",
    overview: { target: [0, -7, 1], eye: [-27, 69, 103] },
    routes: [{ name: "背风坡登顶", points: road }, { name: "峰顶绕行", points: loop }],
    views: [
      { name: "鞍部", eye: [-18.45, 1.65, axes[0](-16) + 1.65], target: [-9, 2.5, 17.15] },
      { name: "东折返点", eye: [16, 7.65, axes[1](16)], target: [0, 10.65, 10] },
      { name: "末段上坡", eye: [-1, 16.4625, axes[2](-1)], target: [19, 19.5, -2.7] },
      { name: "岩台入口", eye: [16, 19.65, -9.25], target: [0, 18.35, -16.5] }
    ],
    notes: [
      "鞍部至峰顶爬升 18 米。三段山道各升 6 米，坡度不超过 18.75%，两处折返点各留 6.5 米宽的平地。",
      "峰顶中央留出 32 × 19 米平整岩面，沿四周可绕行一圈。",
      "四枚深色圆片试排暴风龙足位，直径各 2.4 米，左右中心距 6.4 米，前后中心距 6.6 米。",
      "路线从鞍部开始，山脚到鞍部尚未铺设。翼展、扫尾和飞行净空待暴风龙模型与动作定稿后复核。"
    ]
  };
};
