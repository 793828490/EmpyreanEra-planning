// 方案与缩略图分表，列表无需解码整张地图。备份文件可在不同浏览器和离线副本之间交换。
(() => {
  "use strict";
  const { validate, maxPlants } = globalThis.TerrainModel;
  const fields = ["heights", "weights", "water", "banks"];
  const id = () => crypto.getRandomValues(new Uint32Array(4)).join("-");
  const conflict = "方案已在其他窗口更改或删除。请另存副本，避免覆盖。";

  function check(m) {
    const out = validate(m);
    const n = (out.nx + 1) * (out.nz + 1);
    for (const key of fields) {
      const v = m[key];
      if (!(v instanceof Float32Array) || v.length !== n * (key === "weights" ? 6 : 1)) throw Error("格点数据长度错误。");
      out[key] = v;
    }
    for (let i = 0; i < n; ++i) {
      if (!(Math.abs(m.heights[i]) <= 12000)
        || Math.abs(m.water[i]) > 12000 || Math.abs(m.banks[i]) > 12000) throw Error("存在无效海拔或水位。");
      let sum = 0;
      for (let k = 0; k < 6; ++k) {
        const v = m.weights[i * 6 + k];
        if (!(v >= 0 && v <= 1.00001)) throw Error("地表权重超出范围。");
        sum += v;
      }
      if (Math.abs(sum - 1) > 0.0001) throw Error("地表权重总和应为 1。");
    }
    if (!Array.isArray(m.plants) || m.plants.length > maxPlants) throw Error("花草树石列表无效或超过十万条。");
    out.plants = m.plants.map(({species, x, z, scale, yaw, phase}) => {
      if (!Number.isInteger(species) || species < 0 || species >= TerrainCatalog.items.length ||
          ![x,z,scale,yaw,phase].every(Number.isFinite) || x < 0 || x > m.width || z < 0 || z > m.height
          || scale <= 0 || scale > 100 || Math.abs(yaw) > 3600 || Math.abs(phase) > 1000) throw Error("花草树石的参数或坐标无效。");
      return {species,x,z,scale,yaw,phase};
    });
    return out;
  }

  const little = new Uint8Array(new Uint16Array([1]).buffer)[0] === 1;
  function swapEndian(bytes) {
    if (!little) for (let i = 0; i < bytes.length; i += 4) bytes.subarray(i,i+4).reverse();
    return bytes;
  }
  function encode(arr) {
    const bytes = new Uint8Array(arr.buffer, arr.byteOffset, arr.byteLength);
    const chunks = [];
    for (let i = 0; i < bytes.length; i += 24576) {
      const part = swapEndian(bytes.slice(i, i+24576));
      chunks.push(btoa(String.fromCharCode(...part)));
    }
    return chunks.join("");
  }
  function decode(data, n) {
    if (typeof data !== "string" || data.length !== Math.ceil(n * 4 / 3) * 4) throw Error("方案文件缺少完整的格点数据。");
    const bytes = new Uint8Array(n * 4);
    let write = 0;
    for (let i = 0; i < data.length; i += 32768) {
      const chunk = atob(data.slice(i, i+32768));
      for (let j = 0; j < chunk.length; j++) bytes[write++] = chunk.charCodeAt(j);
    }
    if (write !== bytes.length) throw Error("方案数据截断。");
    return new Float32Array(swapEndian(bytes).buffer);
  }
  function serialize(m) {
    const out = { format:"EmpyreanPlan", version:1, ...validate(m), plants:m.plants };
    for (const key of fields) out[key] = encode(m[key]);
    return JSON.stringify(out);
  }
  function parse(text) {
    const obj = JSON.parse(text);
    if (obj?.format !== "EmpyreanPlan" || obj.version !== 1) throw Error("请选择从编辑器下载的 .terrain.json 方案文件。");
    const {nx,nz} = validate(obj);
    for (const key of fields) obj[key] = decode(obj[key], (nx+1)*(nz+1)*(key === "weights" ? 6 : 1));
    return check(obj);
  }

  let connection;
  function db() {
    if (!connection) {
      connection = new Promise((resolve, reject) => {
        const open = indexedDB.open("empyrean-world-terrain", 1);
        open.onupgradeneeded = () => {
          open.result.createObjectStore("plans");
          open.result.createObjectStore("cards");
        };
        open.onsuccess = () => {
          const result = open.result;
          result.onversionchange = () => { result.close(); connection = null; };
          resolve(result);
        };
        open.onerror = () => reject(open.error);
        open.onblocked = () => reject(Error("请关闭其他版本的地形编辑器后再试。"));
      }).catch(error => { connection = null; throw error; });
    }
    return connection;
  }
  async function transaction(stores, mode, fn) {
    const tx = (await db()).transaction(stores, mode);
    return new Promise((resolve, reject) => {
      let output, problem;
      tx.oncomplete = () => resolve(output);
      tx.onabort = () => reject(problem || tx.error || Error("无法写入本地方案。"));
      fn(tx.objectStore("cards"), stores.length === 2 && tx.objectStore("plans"),
        value => { output = value; }, error => { problem = error; tx.abort(); });
    });
  }
  function list() {
    return transaction(["cards"], "readonly", (cards, _, done) => {
      const req = cards.getAll();
      req.onsuccess = () => done(req.result.sort((a,b) => b.time - a.time));
    });
  }
  function read(key) {
    return transaction(["cards","plans"], "readonly", (cards, plans, done, abort) => {
      const a = cards.get(key), b = plans.get(key);
      b.onsuccess = () => {
        if (!a.result || !b.result) return abort(Error("该方案已删除。"));
        try { done({ card:a.result, model:check(b.result) }); } catch (e) { abort(e); }
      };
    });
  }

  function write(previous, model, image) {
    const key = previous?.id || id();
    return transaction(["cards","plans"], "readwrite", (cards, plans, done, abort) => {
      const prior = cards.get(key);
      prior.onsuccess = () => {
        if (prior.result?.rev !== previous?.rev) return abort(Error(conflict));
        if (!model) { plans.delete(key); cards.delete(key); done(null); return; }
        const card = { ...validate(model), id:key, rev:id(), time:Date.now(), image, count:model.plants.length };
        plans.put(model, key);
        cards.put(card, key);
        done(card);
      };
    });
  }

  globalThis.TerrainPlans = { serialize, parse, check, list, read, write };
})();
