// 每次只构造一个地块。浏览器支持原始 DEFLATE 时逐文件压缩，其他环境写标准无压缩 ZIP。
(() => {
  "use strict";
  const bytes = new TextEncoder();
  const crcTable = Uint32Array.from({length:256},(_,i)=>{
    for(let n=0;n<8;n++) i = i&1 ? 0xedb88320 ^ (i>>>1) : i>>>1;
    return i;
  });
  function checksum(arr) {
    let crc = -1;
    for (let i=0; i<arr.length; i++) crc = crcTable[(crc ^ arr[i])&255] ^ (crc>>>8);
    return (crc ^ -1) >>> 0;
  }
  function header(...fields) {
    // 文件头中的普通整数为 16 位，数组中的整数为 32 位。
    const result = new Uint8Array(fields.reduce((s,f)=>s+(Array.isArray(f)?4:2),0));
    const out = new DataView(result.buffer);
    let pos = 0;
    for (const f of fields) {
      if (Array.isArray(f)) { out.setUint32(pos,f[0],true); pos+=4; }
      else { out.setUint16(pos,f,true); pos+=2; }
    }
    return result;
  }
  function zip() {
    const records = [], index = [];
    let offset = 0, directorySize = 0, count = 0;
    const now = new Date();
    const day = (now.getFullYear()-1980)*512+(now.getMonth()+1)*32+now.getDate();
    const time = now.getHours()*2048+now.getMinutes()*32+(now.getSeconds()>>1);
    let compress = true;
    try { new CompressionStream("deflate-raw"); } catch { compress = false; }
    async function add(path, value) {
      const name = bytes.encode(path);
      const raw = typeof value==="string" ? bytes.encode(value) : value;
      const crc = checksum(raw);
      let data = raw;
      if (compress && raw.length > 128) {
        const stream = new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate-raw"));
        const chunk = await new Response(stream).blob();
        if (chunk.size < raw.length) data = chunk;
      }
      const length = data.size ?? data.length;
      const common = [20,0x0800,data===raw?0:8,time,day,[crc],[length],[raw.length],name.length,0];
      const file = header([0x04034b50],...common);
      const entry = header([0x02014b50],20,...common,0,0,0,[0],[offset]);
      records.push(file,name,data);
      index.push(entry,name);
      directorySize += entry.length+name.length;
      offset += file.length+name.length+length;
      count++;
      if (offset + directorySize >= 0xffffffff) throw Error("压缩包超过 ZIP 容量，请降低采样密度。");
    }
    function finish() {
      const end = header([0x06054b50],0,0,count,count,[directorySize],[offset],0);
      return new Blob([...records,...index,end],{type:"application/zip"});
    }
    return {add,finish};
  }

  // 另附无损格点备份和 16 位归一高度图，方便直接读入其他地形工具。
  function heightmap(model) {
    let min = Infinity, max = -Infinity;
    for (const y of model.heights) { min = Math.min(y,min); max = Math.max(y,max); }
    const raw = new Uint8Array(model.heights.length*2);
    const view = new DataView(raw.buffer);
    for (let i=0; i<model.heights.length; i++)
      view.setUint16(2*i,Math.round((model.heights[i]-min)*65535/(max-min||1)),true);
    return {raw, info:{file:"height.r16",format:"uint16-le",columns:model.nx+1,rows:model.nz+1,
      first:"southwest",columnDirection:"east",rowDirection:"north",min,max}};
  }

  function offer(blob,name) {
    const a = document.createElement("a");
    a.download = name.replace(/[\\/:*?"<>|\x00-\x1f]/g,"_");
    a.href = URL.createObjectURL(blob);
    document.body.append(a); a.click(); a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),60000);
  }
  function backup(model) {
    offer(new Blob([TerrainPlans.serialize(model)],{type:"application/json"}),model.name+".terrain.json");
  }
  async function archive(model,signal,progress,save=offer) {
    const files = globalThis.TerrainBridges;
    if (!files?.["blender/empyrean_terrain.py"] || !files["Unity/Editor/EmpyreanImport.cs"])
      throw Error("导入工具缺失，请重新生成离线工具包。");
    TerrainPlans.check(model);
    if (TerrainMesh.maxTileCells(model)>65536) throw Error("单块超过 65,536 格，请减小块尺寸。");
    const world = TerrainMesh.manifest(model);
    const report = {tiles:world.tiles.length,plants:0,faces:[0,0,0,0]};
    const out = zip();
    let last = 0;
    async function update(fraction,status) {
      if (performance.now() - last > 40 || fraction===1) {
        progress(fraction,status);
        await new Promise(resolve=>setTimeout(resolve,0));
        last = performance.now();
      }
      signal.throwIfAborted();
    }
    await update(0,"生成分块地形…");
    for (const [i,entry] of world.tiles.entries()) {
      const block = TerrainMesh.tile(model,entry);
      for (const [lod,mesh] of block.lods.entries()) report.faces[lod] += mesh.triangles.length/3;
      report.plants += block.plants.length;
      await out.add(entry.file,JSON.stringify(block));
      await update((i+1)/report.tiles*0.87,`地形与水面　${i+1} / ${report.tiles} 块`);
    }
    const {raw,info} = heightmap(model);
    world.heightmap = info;
    await out.add("height.r16",raw);
    await out.add("world.json",JSON.stringify(world,null,2));
    await update(0.9,"写入可编辑方案…");
    await out.add("world.terrain.json",TerrainPlans.serialize(model));
    for (const [path,source] of Object.entries(files)) {
      await update(0.98,"打包导入工具…");
      await out.add(path,source);
    }
    await update(1,"正在生成下载文件…");
    const blob = out.finish();
    report.bytes = blob.size;
    await save(blob,model.name+".zip");
    return report;
  }
  globalThis.TerrainExport = {archive, backup};
})();
