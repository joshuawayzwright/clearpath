// Plays a range of campaign levels by real taps and checks each one reaches its "cleared" screen.
// Usage: node tests/play-levels.js www 1 20   (exits 1 if any level fails to finish)
const {chromium,devices}=require('playwright');const path=require('path');
const [dir,from,to]=[process.argv[2],+process.argv[3],+process.argv[4]];
(async()=>{const b=await chromium.launch();let failed=0;
for(let L=from;L<=to;L++){
  const ctx=await b.newContext({...devices['Pixel 7']});
  await ctx.addInitScript(l=>localStorage.setItem('clearpath.v2',JSON.stringify({level:l,best:l,stars:{},hints:3,sound:false,vib:false,daily:{},cleared:l-1,flawless:0,tut:true})),L);
  const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
  await p.goto('file://'+path.resolve(dir,'index.html'));await p.waitForTimeout(2200);
  let taps=0,stuck='';
  for(let i=0;i<800;i++){const t=await p.evaluate(()=>window.__clearpath.freeTap());if(!t)break;
    const vis=await p.evaluate(({x,y})=>{const r=document.getElementById('cv').getBoundingClientRect();return x>r.left&&y>r.top&&x<r.right&&y<r.bottom},t);
    if(!vis){await p.evaluate(()=>{const v=window.__clearpath.view;v.z=1;v.tx=0;v.ty=0});continue}
    const before=await p.evaluate(()=>window.__clearpath.state.left);
    await p.touchscreen.tap(t.x,t.y);await p.waitForTimeout(25);taps++;
    const after=await p.evaluate(()=>window.__clearpath.state.left);
    if(after===before){stuck='tap on a free arrow did nothing';break}}
  await p.waitForTimeout(2500);
  const st=await p.evaluate(()=>({left:window.__clearpath.state.left,win:!document.getElementById('overlay').hidden,title:document.getElementById('ovTitle').textContent,cols:window.__clearpath.state.C,rows:window.__clearpath.state.R}));
  const bad=!st.win||st.left!==0||!!stuck||errs.length>0;if(bad)failed++;
  console.log((bad?'FAIL ':'PASS ')+`L${L} ${st.cols}x${st.rows} taps=${taps} left=${st.left} winScreen=${st.win} ${st.win?'"'+st.title+'"':''} ${stuck} ${errs.length?'ERRORS: '+[...new Set(errs)].join(' | '):''}`);
  await ctx.close()}
await b.close();console.log(failed?`\n${failed} level(s) did not finish`:`\nAll levels ${from}-${to} finished`);process.exit(failed?1:0)})().catch(e=>{console.error(e);process.exit(1)});
