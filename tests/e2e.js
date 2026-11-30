// Browser playtest of the shipped www/ folder. Plays real levels by tapping, and fakes the Capacitor bridge
// to cover the Android-only code. Run: npm run test:e2e  (needs Playwright + Chromium)
const {chromium,devices}=require('playwright');
const path=require('path'),fs=require('fs');
const url='file://'+path.resolve(__dirname,'../www/index.html');
const outDir=path.resolve(__dirname,'output');fs.mkdirSync(outDir,{recursive:true});
const fails=[];const ok=(c,m)=>{console.log((c?'PASS ':'FAIL ')+m);if(!c)fails.push(m)};

(async()=>{
  const browser=await chromium.launch();
  const ctx=await browser.newContext({...devices['Pixel 7']});
  await ctx.addInitScript(()=>{
    window.__native={vibrations:0,exited:false,back:null,splashHidden:false};
    window.Capacitor={isNativePlatform:()=>true,Plugins:{
      Haptics:{vibrate(){window.__native.vibrations++;return Promise.resolve()}},
      App:{addListener(ev,fn){if(ev==='backButton')window.__native.back=fn},exitApp(){window.__native.exited=true}},
      SplashScreen:{hide(){window.__native.splashHidden=true}}}};
  });
  const pg=await ctx.newPage();const errors=[];
  pg.on('pageerror',e=>errors.push(e.message));pg.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await pg.goto(url);await pg.waitForTimeout(300);
  ok(await pg.isVisible('#intro')&&await pg.evaluate(()=>document.querySelector('#intro img').naturalWidth>0),'launch screen shows the SOLO badge');
  await pg.waitForTimeout(2000);
  ok(!(await pg.isVisible('#intro')),'launch screen closes by itself');
  const tap=p=>pg.touchscreen.tap(p.x,p.y);
  const overlayShown=()=>pg.evaluate(()=>!document.getElementById('overlay').hidden);

  ok(await pg.evaluate(()=>window.__native.splashHidden),'splash screen is hidden after start');
  const fontsOk=await pg.evaluate(async()=>{await document.fonts.ready;return document.fonts.check('700 20px Rajdhani')&&document.fonts.check('400 14px Inter')});
  ok(fontsOk,'bundled fonts load offline');

  // first-time tutorial
  ok(await pg.isVisible('#coach')&&/glowing arrow/.test(await pg.textContent('#coach')),'new players get the tutorial coach');
  const blockedFirst=await pg.evaluate(()=>window.__clearpath.blockedTap());
  if(blockedFirst){await tap(blockedFirst);await pg.waitForTimeout(450);
    ok(await pg.evaluate(()=>window.__clearpath.state.hearts===3)&&/blocked/.test(await pg.textContent('#coach')),'a wrong tap during the tutorial is explained and costs no heart')}
  {const p=await pg.evaluate(()=>window.__clearpath.freeTap());await tap(p);await pg.waitForTimeout(200)}
  ok(/Nice!/.test(await pg.textContent('#coach'))&&await pg.evaluate(()=>JSON.parse(localStorage.getItem('clearpath.v2')).tut===true),'tutorial explains blocking after the first clear and is saved as done');

  // play levels 1-6 (level 5 is a hard level) with real taps
  for(let k=0;k<6;k++){
    for(let i=0;i<400;i++){const p=await pg.evaluate(()=>window.__clearpath.freeTap());if(!p)break;await tap(p);await pg.waitForTimeout(20)}
    await pg.waitForTimeout(1500);
    const st=await pg.evaluate(()=>({left:window.__clearpath.state.left,level:window.__clearpath.state.level}));
    ok(st.left===0&&await overlayShown(),'level '+st.level+' cleared by tapping');
    if(k===0)await pg.screenshot({path:outDir+'/win.png'});
    await pg.click('#ovBtn');await pg.waitForTimeout(200);
  }
  ok(await pg.evaluate(()=>window.__native.vibrations>0),'vibration goes through the native Haptics plugin');
  ok(await pg.evaluate(()=>{const d=JSON.parse(localStorage.getItem('clearpath.v2'));return d.level===7&&d.stars[5]===3}),'progress and stars are saved');

  // three blocked taps end the level
  for(let i=0;i<3;i++){const p=await pg.evaluate(()=>window.__clearpath.blockedTap());if(p)await tap(p);await pg.waitForTimeout(450)}
  await pg.waitForTimeout(900);
  ok((await pg.textContent('#ovTitle'))==='Out of hearts','three mistakes end the level');
  await pg.click('#ovBtn');await pg.waitForTimeout(200);
  ok(await pg.evaluate(()=>window.__clearpath.state.hearts===3),'retry restores hearts');

  // hint highlights a free arrow and spends one hint
  const h0=await pg.evaluate(()=>JSON.parse(localStorage.getItem('clearpath.v2')).hints);
  await pg.click('#hintBtn');await pg.waitForTimeout(100);
  ok(await pg.evaluate(h=>JSON.parse(localStorage.getItem('clearpath.v2')).hints===h-1&&!!window.__clearpath.state.hint,h0),'hint highlights an arrow and uses one hint');

  // Android back button: closes the menu first, then exits
  await pg.click('#menuBtn');await pg.waitForTimeout(150);
  ok(await pg.isVisible('#sheet'),'menu opens');
  await pg.click('#howBtn');await pg.waitForTimeout(150);
  ok(!(await pg.isVisible('#sheet'))&&(await pg.textContent('#ovTitle'))==='How to play'&&!(await pg.isVisible('#ovAlt')),'How to play shows the rules');
  await pg.click('#ovBtn');await pg.waitForTimeout(100);
  ok(!(await pg.isVisible('#overlay')),'How to play closes');
  await pg.click('#menuBtn');await pg.waitForTimeout(150);
  ok(await pg.evaluate(()=>{const i=document.querySelector('.publisher img');return i.naturalWidth>0&&i.alt==='The Solo Service Provider'}),'menu shows the publisher badge');
  await pg.screenshot({path:outDir+'/menu.png'});
  await pg.evaluate(()=>window.__native.back());await pg.waitForTimeout(100);
  ok(!(await pg.isVisible('#sheet'))&&!(await pg.evaluate(()=>window.__native.exited)),'back button closes the menu');
  await pg.evaluate(()=>window.__native.back());
  ok(await pg.evaluate(()=>window.__native.exited),'back button on the board exits the app');

  // safe areas injected by Capacitor push the layout clear of the status and navigation bars
  await pg.evaluate(()=>{document.documentElement.style.setProperty('--safe-area-inset-top','32px');document.documentElement.style.setProperty('--safe-area-inset-bottom','24px')});
  const pad=await pg.evaluate(()=>{const s=getComputedStyle(document.documentElement);return[s.paddingTop,s.paddingBottom]});
  ok(pad[0]==='32px'&&pad[1]==='24px','layout respects Android system bar insets');
  ok(await pg.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1&&document.documentElement.scrollWidth<=innerWidth),'nothing overflows the screen');

  // daily puzzle, zoomed in for part of it
  await pg.click('#menuBtn');await pg.click('#dailyBtn');await pg.waitForTimeout(300);
  await pg.mouse.move(200,400);await pg.mouse.wheel(0,-600);await pg.waitForTimeout(100);
  ok(await pg.evaluate(()=>window.__clearpath.view.z>1)&&await pg.isVisible('#fitBtn'),'scroll/pinch zoom works and shows Fit board');
  const box=await pg.locator('#cv').boundingBox();
  for(let i=0;i<500;i++){const p=await pg.evaluate(()=>window.__clearpath.freeTap());if(!p)break;
    if(p.x<box.x+2||p.y<box.y+2||p.x>box.x+box.width-2||p.y>box.y+box.height-2){await pg.click('#fitBtn');continue}
    await tap(p);await pg.waitForTimeout(15)}
  await pg.waitForTimeout(1500);
  ok((await pg.textContent('#ovTitle'))==='Daily cleared','daily puzzle can be cleared');
  ok(errors.length===0,'no console errors'+(errors.length?': '+errors.join(' | '):''));
  await ctx.close();

  // dark mode, small phone, late level
  const c2=await browser.newContext({viewport:{width:360,height:640},deviceScaleFactor:2,colorScheme:'dark',hasTouch:true,isMobile:true});
  const p2=await c2.newPage();const e2=[];p2.on('pageerror',e=>e2.push(e.message));
  await p2.addInitScript(()=>localStorage.setItem('clearpath.v2',JSON.stringify({level:60,best:60,stars:{},hints:3,sound:true,vib:true,daily:{},cleared:59,flawless:10})));
  await p2.goto(url);await p2.waitForTimeout(2200);await p2.screenshot({path:outDir+'/dark-level-60.png'});
  ok(e2.length===0&&await p2.evaluate(()=>window.__clearpath.state.R===24),'level 60 renders on a small phone in dark mode');
  ok(!(await p2.isVisible('#coach')),'returning players skip the tutorial');
  // regression: long arrows leaving the board used to overrun their animation path and throw
  for(let i=0;i<600;i++){const t=await p2.evaluate(()=>window.__clearpath.freeTap());if(!t)break;
    const vis=await p2.evaluate(({x,y})=>{const r=document.getElementById('cv').getBoundingClientRect();return x>r.left&&y>r.top&&x<r.right&&y<r.bottom},t);
    if(!vis){await p2.evaluate(()=>{const v=window.__clearpath.view;v.z=1;v.tx=0;v.ty=0});continue}
    await p2.touchscreen.tap(t.x,t.y);await p2.waitForTimeout(15)}
  await p2.waitForTimeout(2000);
  ok(e2.length===0&&await p2.evaluate(()=>window.__clearpath.state.left===0),'a full level-60 board (long arrows) clears with no errors'+(e2.length?': '+e2.join(' | '):''));
  await browser.close();
  console.log(fails.length?`\n${fails.length} FAILED`:'\nAll checks passed');process.exit(fails.length?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
