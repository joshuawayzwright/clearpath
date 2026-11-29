/*GEN-START*/
function mulberry32(a){return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const DIRS=[[-1,0],[1,0],[0,-1],[0,1]];
function shuffle(a,r){for(let i=a.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a}
const isHard=L=>L>=5&&L%5===0;
function spec(level){
  const L=Math.max(1,Math.floor(level))+(isHard(level)?6:0);
  const cols=Math.min(16,4+Math.floor(Math.sqrt(L)*1.5));
  const rows=Math.min(24,Math.round(cols*(1.15+Math.min(L,60)/170)));
  return{cols,rows,
    maxLen:Math.min(4+Math.floor(L/4),18),
    minLen:Math.min(2+Math.floor(L/15),6),
    pressure:isHard(level)?1:Math.min(1,0.2+L/50),
    attempts:3+Math.min(5,Math.floor(L/25))};
}
const inB=(r,c,R,C)=>r>=0&&r<R&&c>=0&&c<C;
function headDir(cells){const h=cells[cells.length-1],p=cells[cells.length-2];return[h[0]-p[0],h[1]-p[1]]}
function rayCells(cells,R,C){const[dr,dc]=headDir(cells);const h=cells[cells.length-1];const out=[];let r=h[0]+dr,c=h[1]+dc;while(inB(r,c,R,C)){out.push(r*C+c);r+=dr;c+=dc}return out}
function selfBlock(cells,R,C){const s=new Set(cells.map(([r,c])=>r*C+c));return rayCells(cells,R,C).some(k=>s.has(k))}
function firstBlocker(a,occ,R,C){const[dr,dc]=headDir(a.cells);const h=a.cells[a.cells.length-1];let r=h[0]+dr,c=h[1]+dc,d=1;
  while(inB(r,c,R,C)){const o=occ[r*C+c];if(o!==-1&&o!==a.id)return{r,c,id:o,dist:d};r+=dr;c+=dc;d++}return null}
function analyse(arrows,R,C){
  const occ=new Array(R*C).fill(-1);arrows.forEach(a=>a.cells.forEach(([r,c])=>occ[r*C+c]=a.id));
  let alive=arrows.slice(),depth=0,free0=-1;
  while(alive.length){const free=alive.filter(a=>!firstBlocker(a,occ,R,C));if(free0<0)free0=free.length;
    if(!free.length)return{solvable:false,depth,free0,stuck:alive};
    free.forEach(a=>a.cells.forEach(([r,c])=>occ[r*C+c]=-1));const fs=new Set(free);alive=alive.filter(a=>!fs.has(a));depth++}
  return{solvable:true,depth,free0,stuck:[]};
}
function walk(start,len,occ,R,C,rng,straight){
  const path=[[Math.floor(start/C),start%C]],used=new Set([start]);let last=null;
  while(path.length<len){const[r,c]=path[path.length-1];
    const opts=DIRS.filter(([dr,dc])=>{const nr=r+dr,nc=c+dc;return inB(nr,nc,R,C)&&occ[nr*C+nc]===-1&&!used.has(nr*C+nc)});
    if(!opts.length)break;let d=opts[Math.floor(rng()*opts.length)];
    if(last&&rng()<straight&&opts.some(o=>o[0]===last[0]&&o[1]===last[1]))d=last;
    path.push([r+d[0],c+d[1]]);used.add((r+d[0])*C+c+d[1]);last=d}
  return path;
}
function buildOnce(sp,rng){
  const{cols:C,rows:R,maxLen,minLen,pressure}=sp;const occ=new Array(R*C).fill(-1);let arrows=[];
  const rayCount=new Int16Array(R*C);
  // Phase 1 — reverse construction: each new arrow has a clear exit right now.
  // Arrows placed later may sit in its path, so solving in reverse order always works.
  let fails=0;
  while(fails<40){
    const empties=[];for(let k=0;k<R*C;k++)if(occ[k]===-1)empties.push(k);if(!empties.length)break;
    let best=null,bestS=-1e9;
    for(let t=0;t<24;t++){
      const start=empties[Math.floor(rng()*empties.length)];
      const len=minLen+Math.floor(rng()*(maxLen-minLen+1));
      const p=walk(start,len,occ,R,C,rng,0.45);if(p.length<Math.max(2,Math.min(minLen,3)))continue;
      for(const cells of rng()<.5?[p,p.slice().reverse()]:[p.slice().reverse(),p]){
        if(selfBlock(cells,R,C))continue;
        if(rayCells(cells,R,C).some(k=>occ[k]!==-1))continue;
        let blocks=0;cells.forEach(([r,c])=>blocks+=rayCount[r*C+c]);
        const s=pressure*blocks*3+cells.length*0.6+rng()*2;
        if(s>bestS){bestS=s;best=cells}
      }
    }
    if(!best){fails++;continue}
    const a={id:arrows.length,cells:best};arrows.push(a);best.forEach(([r,c])=>occ[r*C+c]=a.id);
    rayCells(best,R,C).forEach(k=>rayCount[k]++);
  }
  // Phase 2 — fill leftover pockets, then repair any deadlock by flipping or dropping filler arrows.
  for(const s of shuffle([...Array(R*C).keys()],rng)){
    if(occ[s]!==-1)continue;const p=walk(s,2+Math.floor(rng()*(maxLen-1)),occ,R,C,rng,0.5);if(p.length<2)continue;
    let cells=rng()<.5?p:p.slice().reverse();if(selfBlock(cells,R,C)){cells=cells.slice().reverse();if(selfBlock(cells,R,C))continue}
    const a={id:arrows.length,cells,filler:true};arrows.push(a);cells.forEach(([r,c])=>occ[r*C+c]=a.id);
  }
  const reindex=()=>arrows.forEach((a,k)=>a.id=k);
  for(let i=0;i<300;i++){const an=analyse(arrows,R,C);if(an.solvable)break;
    const st=an.stuck.filter(a=>a.filler),pool=st.length?st:an.stuck;const s=pool[Math.floor(rng()*pool.length)];
    const rev=s.cells.slice().reverse();
    if(!selfBlock(rev,R,C)&&rng()<.8)s.cells=rev;else{arrows=arrows.filter(a=>a!==s);reindex()}}
  let an=analyse(arrows,R,C);
  while(!an.solvable){const st=new Set(an.stuck);arrows=arrows.filter(a=>!st.has(a));reindex();an=analyse(arrows,R,C)}
  const cover=arrows.reduce((s,a)=>s+a.cells.length,0)/(R*C);
  return{cols:C,rows:R,arrows:arrows.map(a=>({id:a.id,cells:a.cells})),depth:an.depth,free0:an.free0,cover};
}
function generate(level,salt){
  const sp=spec(level);let best=null,bs=-1e9;
  for(let att=0;att<sp.attempts+6;att++){
    if(att>=sp.attempts&&best&&best.cover>=0.8)break;
    const g=buildOnce(sp,mulberry32(Math.floor(level)*7919+att*104729+(salt||0)*31337+17));
    if(g.arrows.length<2)continue;
    const s=(g.cover<0.8?-20:0)+g.cover*10+g.depth*sp.pressure*0.8-g.free0/g.arrows.length*6;
    if(s>bs){bs=s;best=g}
  }
  return best;
}
/*GEN-END*/
if(typeof module!=='undefined')module.exports={generate,spec,analyse,isHard};
