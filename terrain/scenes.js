// 小尺度验收样地使用与世界地图完全相同的海拔、河床、地表权重和原型格式。
// 相机自 (80, 6.1, 49) 朝北观察 (80, 7.35, 60)。样地不是正式世界设定。
(() => {
  "use strict";
  const { create, sample, defaults, clamp } = TerrainModel;
  const byKey = Object.fromEntries(TerrainCatalog.items.map(item=>[item.key,item]));
  function smooth(a,b,x) {
    const t = clamp((x-a)/(b-a),0,1);
    return t*t*(3-2*t);
  }
  const stream = z => 64.4 + Math.sin((z-45)*.093)*4 + Math.sin(z*.21)*1.65;
  // 一份卵石或苔岩原型含多块副石。检查整组的支撑面，不能只按原点判断落地。
  const stoneRadius = {pebble:.56, gravel:.96, slate:1.77, mossrock:2.25};
  function supported(m,x,z,r,drop) {
    const y=sample(m,x,z).y;
    for(let j=0;j<12;j++) {
      const a=Math.PI*j/6;
      if(sample(m,x+Math.cos(a)*r,z+Math.sin(a)*r).y<y-drop) return false;
    }
    return true;
  }
  function forest() {
    const m = create({...defaults, name:"四季林地 · 溪畔", width:160, height:120,
      tileWidth:40, tileHeight:40, nx:320, nz:240, season:0, wind:1});
    let seed = 55274;
    const rand = () => ((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    for(let r=0;r<=m.nz;r++) {
      const z=r/2;
      for(let c=0;c<=m.nx;c++) {
        const x=c/2, i=r*(m.nx+1)+c;
        const u=x-80, v=z-60;
        const distance=Math.hypot(u, v*.82);
        const rough=.25*Math.sin(x*.6)*Math.sin(z*.34) + .13*Math.sin((x+z)*1.07);
        const clearing=smooth(6,28,distance);
        const hills=smooth(19,64,distance) * (7.6+4*Math.sin(x*.155+z*.09)+3*Math.cos(z*.215));
        const lawn=4 + hills + clearing * (rough+.6*Math.sin(u*.23)*Math.sin(v*.28))
          + .05*Math.sin(x*.44)*Math.sin(z*.4);
        const bank=Math.abs(x-stream(z)) - 2.1 - .6*Math.cos(z*.25) + rough*.6;
        const stage=3.72 + (z-56)*.009;
        const bed=stage-.5-smooth(0,-1.6,bank)*.95+.14*Math.cos(x*2.1+z*1.7);
        const rim=stage+.38+rough*.32;
        m.heights[i] = bed + (rim-bed)*smooth(-.7,.93,bank)
          + (lawn-rim)*smooth(.93,7.6,bank);
        if (bank<1.5) {
          m.water[i]=stage;
          if (m.heights[i]<stage) m.banks[i]=lawn;
        }
        const trail=Math.abs(x-(93.5+Math.cos(z*.12)*5+Math.sin(z*.25)*2.5))+rough*.4;
        const wet=smooth(2.1,-.8,bank);
        const stone=wet*(.42+rough*.28)+(1-wet)*smooth(11,15,hills)*.65;
        const sand=wet*(.38-rough*.32);
        const dirt=(1-stone-sand)*(.035+smooth(1.8,.6,trail)*.88);
        m.weights.set([1-dirt-sand-stone,0,sand,dirt,stone,0],i*6);
      }
    }
    TerrainAtlas.plantGrove(m,80,60);
    const place = (type,x,z,scale) => {
      if(x<0||z<0||x>m.width||z>m.height) return;
      const item=byKey[type];
      if(item.group!=="stone" && sample(m,x,z).depth>0) return;
      m.plants.push({species:item.id, x, z, scale, yaw:rand()*360, phase:rand()*2*Math.PI});
    };
    const pick = keys => keys[Math.floor(rand()*keys.length)];
    // 先按原有种子取齐朝向和相位。筛掉悬空落点时不改变后续树林、花丛的位置。
    const creekRocks=[
      ["mossrock",71.1,56.9,.54],["pebble",67.35,55.5,.89],
      ["slate",65.5,54.1,.46],["mossrock",60.9,59.5,.6]
    ];
    const stones=creekRocks.map(([type,x,z,s])=>({x,z,radius:stoneRadius[type]*s,dry:type==="mossrock"}));
    function scatterStone(type,x,z,scale) {
      const yaw=rand()*360, phase=rand()*2*Math.PI;
      const dry=type==="mossrock";
      scale*=dry ? .48 : type==="pebble" ? .78 : type==="gravel" ? .51 : .34;
      const radius=stoneRadius[type]*scale;
      // 找邻近的缓坡，没找到就保留空隙。板岩最薄，尤其不能跨越岸线。
      for (const offset of [0,-.34,.34,-.72,.72,-1.16,1.16]) {
        const u=x+offset, depth=sample(m,u,z).depth;
        if(dry ? depth>0 : depth<.28+byKey[type].height*scale) continue;
        if(!supported(m,u,z,radius,(dry ? .12 : type==="slate" ? .035 : .066)*scale)) continue;
        if(stones.some(p=>(p.x-u)**2+(p.z-z)**2 < (p.radius+radius)**2)) continue;
        stones.push({x:u,z,radius,dry});
        m.plants.push({species:byKey[type].id,x:u,z,scale,yaw,phase});
        break;
      }
    }
    for(let i=0;i<450;i++) {
      const z = 4+rand()*112;
      const x = stream(z)+(rand()-.5)*5;
      scatterStone(pick(["gravel","pebble","pebble","pebble","slate"]), x,z,.55+rand()*1.05);
    }
    for(let i=0;i<94;i++){
      const z=rand()*120;
      const x=stream(z)+(rand()<.5?-1:1)*(2.2+rand()*1.65);
      const key=pick(["reed","sedge","mossrock","fern","pampas","fescue"]);
      (key==="mossrock" ? scatterStone : place)(key,x,z,.48+rand()*.84);
    }
    for(let i=0;i<255;i++){
      const x=7+rand()*146,z=5+rand()*110;
      if(Math.abs(x-80)<15 && z>39 && z<82 || Math.abs(x-stream(z))<4.7) continue;
      const key=pick(["oak","pine","birch","cedar","fir","maple","ginkgo","willow","cherry","cypress"]);
      place(key,x,z,.7+rand()*.76);
      if(rand()<.35) place("mossrock",x+.92,z-.32,.55+rand()*.87);
    }
    for(let i=0;i<95;i++) {
      const x=40+rand()*80,z=20+rand()*80;
      if(Math.abs(x-80)<9 && z>43 && z<68) continue;
      const key=pick(["lavender","poppy","daisy","lily","fern","sedge","meadow","rye","clover","cosmos"]);
      for(let j=0;j<7;j++) place(key,x+rand()*2.5-1.25,z+rand()*2.5-1.25,.55+rand()*.72);
    }
    for (const [type,x,z,s] of [
      ...creekRocks.slice(0,3),
      ["willow",62,63,1.22],["maple",65,65,.92],["bamboo",70,59,1],
      ["granite",57,54,.71],creekRocks[3],["birch",91,64,.97]
    ]) place(type,x,z,s);
    // 岸边的植物根部与石组分开，河心的石块则由水面下的支撑检查保证间距。
    const bank=stones.filter(p=>p.dry);
    m.plants=m.plants.filter(p=>TerrainCatalog.items[p.species].group==="stone" ||
      !bank.some(b=>(p.x-b.x)**2+(p.z-b.z)**2 < (b.radius+.28*p.scale)**2));
    return m;
  }
  globalThis.TerrainScenes = { forest };
})();
