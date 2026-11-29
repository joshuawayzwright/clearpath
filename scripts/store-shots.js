// Makes Google Play phone screenshots (1080x1920) from the real game. Run: node scripts/store-shots.js
const {chromium}=require('playwright');const path=require('path');
const url='file://'+path.resolve(__dirname,'../www/index.html');
const shots=[
  {file:'0-launch.png',scheme:'dark',level:1,intro:true},
  {file:'1-level-3.png',scheme:'dark',level:3},
  {file:'2-level-45-dark.png',scheme:'dark',level:45},
  {file:'3-hard-level-20.png',scheme:'dark',level:20},
  {file:'4-levels-menu.png',scheme:'dark',level:12,menu:true},
];
(async()=>{
  const b=await chromium.launch();
  for(const s of shots){
    const ctx=await b.newContext({viewport:{width:360,height:640},deviceScaleFactor:3,colorScheme:s.scheme,hasTouch:true,isMobile:true});
    const stars={};for(let i=1;i<s.level;i++)stars[i]=i%4?3:2;
    await ctx.addInitScript(d=>localStorage.setItem('clearpath.v2',JSON.stringify(d)),{level:s.level,best:s.level,stars,hints:5,sound:true,vib:true,daily:{},cleared:s.level-1,flawless:s.level-3});
    const p=await ctx.newPage();await p.goto(url);
    if(s.intro){await p.waitForTimeout(500);await p.screenshot({path:path.resolve(__dirname,'../store/screenshots/'+s.file)});await ctx.close();console.log('wrote',s.file);continue}
    await p.waitForTimeout(2200);
    // clear a few arrows so the board looks mid-game
    for(let i=0;i<4&&!s.menu;i++){const t=await p.evaluate(()=>window.__clearpath.freeTap());if(t)await p.touchscreen.tap(t.x,t.y);await p.waitForTimeout(60)}
    await p.waitForTimeout(1200);
    if(s.menu){await p.click('#menuBtn');await p.waitForTimeout(300)}
    await p.screenshot({path:path.resolve(__dirname,'../store/screenshots/'+s.file)});await ctx.close();console.log('wrote',s.file);
  }
  await b.close();
})();
