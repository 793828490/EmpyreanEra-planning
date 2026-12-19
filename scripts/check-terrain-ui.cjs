// 可选端到端校验。需要 Playwright，本机默认使用 Windows 上的 Edge，也可指定 BROWSER_CHANNEL。
// 使用全新的浏览器上下文，不打开或修改设计人员自己的方案库。
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const {pathToFileURL} = require("node:url");
const {chromium} = require("playwright");

async function check() {
  const root = path.resolve(__dirname,"..",process.argv[2] || ".");
  const site = pathToFileURL(path.join(root,"index.html")).href;
  const browser = await chromium.launch({
    channel:process.env.BROWSER_CHANNEL || (process.platform==="win32"?"msedge":undefined),
    headless:true, args:["--enable-unsafe-swiftshader"]
  });
  try {
    const context = await browser.newContext({offline:true,acceptDownloads:true,viewport:{width:1440,height:900}});
    const p = await context.newPage();
    const ui = p.locator("#terrain-host");
    const errors = [];
    const prompts = [];
    let fileDialogs = 0;
    p.setDefaultTimeout(24000);
    p.on("filechooser",()=>fileDialogs++);
    p.on("pageerror",e=>errors.push(e.message));
    p.on("console",e=>{if (e.type()==="error") errors.push(e.text());});
    p.on("dialog",async dialog=>{prompts.push(dialog.message());await dialog.accept();});
    const el = selector=>ui.locator(selector);
    const wait = selector=>el(selector).waitFor({state:"visible"});
    const text = selector=>el(selector).textContent();
    const click = selector=>el(selector).click();
    const field = (name,value)=>el('#body [name="'+name+'"]').fill(String(value));
    const setSlider = (name,value)=>el("#"+name).evaluate((e,v)=>{
      e.value=v;
      for(const type of ["input","change"]) e.dispatchEvent(new Event(type,{bubbles:true}));
    },String(value));
    const submit = async () => {
      await click("#actions .primary");
      await el("#panel").waitFor({state:"hidden"});
    };
    const save = async name=>{
      await click("#save");
      if(name) await field("name",name);
      await submit();
      assert.equal(await text("#state"),"已保存到本机");
    };
    const brush = async (dx=0,dy=0,length=0)=>{
      const box=await el("#map").boundingBox();
      const x=box.x+box.width/2+dx,y=box.y+box.height/2+dy;
      await p.mouse.move(x,y);await p.mouse.down();
      if (length) await p.mouse.move(x+length,y,{steps:8});
      await p.mouse.up();
    };
    await p.goto(site);
    assert(await p.evaluate(()=>!window.TerrainModel));
    await p.locator(".cover-editor").click();
    await wait("[data-template=atlas]");
    assert.equal(p.url(),site+"#world-editor");
    assert.equal(p.frames().length,1);
    assert.equal(await el("#saved-list article").count(),0);
    const review=await el("#gallery").getAttribute("data-unity-review");
    if (review==="bundle" || review==="guide") {
      await click("#review");
      if (review==="bundle") {
        await el(".review-media video").evaluate(v=>v.play());
        await p.waitForTimeout(500);
        assert(await el(".review-media video").evaluate(v=>v.currentTime>0 && v.videoWidth>=960));
        for(const i of [1,2,3]) {
          await click('[data-shot="'+i+'"]');
          assert(await el(".review-still img").evaluate(async im=>{await im.decode();return im.naturalWidth>=960;}));
          assert(await el(".review-media video").evaluate(v=>v.paused));
        }
        const event=p.waitForEvent("download");
        await click(".review-zip");
        const archive=await event;
        assert.equal(archive.suggestedFilename(),"晴空纪-地形验收.zip");
        assert(fs.readFileSync(await archive.path()).equals(fs.readFileSync(path.join(root,"UnityReview",archive.suggestedFilename()))));
      } else {
        await wait(".review-guide");
        assert.equal(await el(".review-zip").count(),0);
      }
      await click("#close");
    }
    await click("[data-template=atlas] img");
    await wait("#map");
    assert.equal(await text("#tileCount"),"96 块");
    await click("#plans");
    await click(".shelf-actions [data-create]");
    const title="星野 <试绘> & 大陆";
    for (const [key,value] of Object.entries({name:title,width:1500,height:1000,tileWidth:640,tileHeight:420,nx:150,nz:100})) await field(key,value);
    await submit();
    assert.equal(await text("#tileCount"),"9 块");
    await brush(); assert.match(await text("#altitude"),/36\.0/);
    await click("#undo");await click("#redo");
    await click("[data-tab=surface]");await click('[data-option="2"]');await brush();
    assert.equal(await text("#material"),"沙漠");
    await click("[data-cursor=profile]");await brush(-120,0,220);await wait("#profile .readout");await click("#clearSection");
    await click("[data-tab=water]");await brush(-210,90,420);
    assert.match(await text("#material"),/水深/);
    await click("[data-tab=plant]");
    const groups = {flower:8,grass:8,tree:14,stone:12};
    for (const [group,total] of Object.entries(groups)) {
      await click("[data-group="+group+"]");
      const buttons=el(".varieties button");
      assert.equal(await buttons.count(),total);
      const css=await buttons.first().locator(".symbol").evaluate(s=>getComputedStyle(s,"::after").backgroundImage);
      assert.match(css,/catalog-1\.png/);
    }
    await click('[data-option="34"]');
    await click("#autoGrass");
    await click('[data-mode="single"]');
    await setSlider("r-yaw",77);
    await setSlider("r-scale",1.55);
    await brush(0,90,170);
    assert.equal(await text("#detail"),"1 件");
    await click('[data-mode="plant"]');
    await setSlider("r-density",1);
    await setSlider("r-variation",0);
    for(const [name,k] of [["flower",12],["grass",8],["tree",21]]){
      await click("[data-group="+name+"]");
      await click('[data-option="'+k+'"]');
      await brush(0,-60);
    }
    assert.equal(await text("#detail"),"4 件");
    await click('[data-mode="erasePlant"]');await el("#eraseScope").selectOption("group");
    await brush(0,-60);assert.equal(await text("#detail"),"3 件");
    await click("#undo");assert.equal(await text("#detail"),"4 件");
    await click("[data-look]");await brush(0,-60);await wait("#preview");
    await setSlider("windValue",0);
    await setSlider("seasonValue",2.75);
    await click("#return");await click("#config");await submit();
    await save();
    await click("#plans");await wait("#saved-list article img");
    assert.equal(await el("#saved-list img").evaluate(i=>i.complete && i.naturalWidth>100),true);
    await p.reload();await wait("[data-open]");
    await click("[data-open] img");await wait("#map");
    assert.equal(await text("#name"),title);
    assert.equal(fileDialogs,0);
    const plan=await p.evaluate(async()=>{
      const [c]=await TerrainPlans.list();
      const {model}=await TerrainPlans.read(c.id);
      const meta=TerrainMesh.manifest(model);
      return {
        name:model.name, season:model.season, wind:model.wind, grass:model.autoGrass,
        ids:model.plants.map(s=>s.species),last:meta.tiles.at(-1),first:model.plants[0],
        underwater:meta.tiles.flatMap(t=>TerrainMesh.tile(model,t).plants).filter(i=>i.depth>0).map(i=>i.species)
      };
    });
    assert.equal(plan.name,title);
    assert.equal(plan.season,2.75);
    assert.equal(plan.wind,0);
    assert.equal(plan.grass,false);
    assert.deepEqual(plan.ids,[34,12,8,21]);
    assert.equal(plan.first.yaw,77);
    assert.equal(plan.first.scale,1.55);
    assert.deepEqual(plan.underwater,[34]);
    assert.deepEqual([plan.last.width,plan.last.height],[220,160]);
    await click('[data-season="3"]');
    await p.locator('.top-nav a[data-area="world"]').click();
    await p.locator(".terrain-entry").click();
    await click("#resume");await wait("#map");
    assert.equal(await text("#state"),"未保存");
    await click("#undo");assert.equal(await text("#state"),"已保存到本机");
    await click("#plans");await click("#saved-list [data-copy]");await wait('[data-open="1"]');
    await el("#query").fill("副本");
    assert.equal(await el("[data-open]").count(),1);
    await click("[data-delete]");await wait(".no-plans");
    await el("#query").fill("");await wait("[data-open]");
    assert.equal(await el("[data-open]").count(),1);
    assert.equal(fileDialogs,0);
    await click("[data-template=forest]");
    await wait("#preview");
    await click("#cycle");await p.waitForTimeout(400);await click("#cycle");
    assert(+await el("#seasonValue").inputValue()>0);
    for(const i of [1,2,3,0]) {
      await click('[data-season="'+i+'"]');
      assert.equal(await el("#seasonValue").inputValue(),String(i));
    }
    await click("#return");await click("#plans");
    await p.setViewportSize({width:360,height:780});
    await wait("#saved-list article");
    assert.equal(await p.evaluate(()=>document.body.scrollWidth),360);
    await click("[data-open] img");await wait("#map");
    assert.equal(await text("#name"),title);
    for (const [width,height] of [[360,780],[568,320],[768,965],[1280,720]]) {
      await p.setViewportSize({width,height});
      await p.waitForTimeout(90);
      assert.equal(await el("#studio").evaluate(s=>s.scrollWidth<=s.clientWidth+1),true);
      assert.equal(await p.evaluate(()=>document.body.scrollWidth),width);
    }
    await click("#export");
    const download=p.waitForEvent("download",{timeout:90000});
    await click("#actions .primary");
    const zip=await download;
    assert.match(zip.suggestedFilename(),/\.zip$/i);
    assert.equal(await zip.failure(),null);
    // 可选输出供 Blender 和 Unity 按同一份非整除的自绘地图继续验收。
    if (process.argv[3]) await zip.saveAs(path.resolve(process.argv[3]));
    await click("#actions .primary");
    await p.goto(pathToFileURL(path.join(root,"terrain.html")).href);
    await wait("[data-open]");
    assert.equal(p.url(),site+"#world-editor");
    assert.deepEqual(errors,[]);
    assert(prompts.some(s=>s.includes("确定删除")));
    console.log("主站离线验收通过。已验证缩略图存取、四类品种、季节与风力、河床石头、切页恢复、响应布局、旧入口和建模包下载。");
  } finally {
    await browser.close();
  }
}
check().catch(e=>{console.error(e);process.exitCode=1});
