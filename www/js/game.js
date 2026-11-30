(() => {
  // ---------- saved progress ----------
  const KEY='clearpath.v2';
  const D=(()=>{let d=null;try{d=JSON.parse(localStorage.getItem(KEY)||'null')}catch(e){}
    if(!d||typeof d!=='object'){let old=1;try{old=parseInt(JSON.parse(localStorage.getItem('clearpath.level')||'1'),10)||1}catch(e){}
      d={level:old,best:old,stars:{},hints:3,sound:true,vib:true,daily:{},cleared:0,flawless:0}}
    d.stars=d.stars||{};d.daily=d.daily||{};if(typeof d.tut!=='boolean')d.tut=(d.cleared|0)>0||(d.best|0)>1;if(!(d.hints>=0))d.hints=3;d.level=Math.max(1,d.level|0);d.best=Math.max(d.level,d.best|0);
    return d})();
  const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(D))}catch(e){}};
  const today=()=>{const t=new Date();return t.getFullYear()*10000+(t.getMonth()+1)*100+t.getDate()};

  // ---------- DOM ----------
  const $=id=>document.getElementById(id);
  const cv=$('cv'),ctx=cv.getContext('2d'),wrap=$('boardWrap'),overlay=$('overlay');
  const heartsEl=$('hearts'),hintBtn=$('hintBtn'),fitBtn=$('fitBtn'),sheet=$('sheet');
  const heartSvg=c=>'<svg class="'+c+'" viewBox="0 0 24 24" aria-hidden="true"><path fill="var(--gold)" d="M12 21s-7.5-4.6-9.6-9.3C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.2 4.3 2.5h2c.7-1.3 2.2-2.5 4.3-2.5 3.7 0 5.8 3.9 4.3 7.2C19.5 16.4 12 21 12 21z"/></svg>';
  const starSvg=on=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="'+(on?'var(--star)':'var(--line)')+'" d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z"/></svg>';

  // ---------- sound & haptics ----------
  let ac=null;
  function tone(f1,f2,dur,type,vol,delay){
    if(!D.sound)return;
    try{ac=ac||new(window.AudioContext||window.webkitAudioContext)();if(ac.state==='suspended')ac.resume();
      const t=ac.currentTime+(delay||0),o=ac.createOscillator(),g=ac.createGain();
      o.type=type;o.frequency.setValueAtTime(f1,t);o.frequency.exponentialRampToValueAtTime(f2,t+dur);
      g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+0.01);g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
      o.connect(g);g.connect(ac.destination);o.start(t);o.stop(t+dur+0.02)}catch(e){}
  }
  const sfx={
    go(){tone(420+Math.random()*80,900,0.14,'triangle',0.09)},
    bad(){tone(180,90,0.22,'square',0.05)},
    win(){[523,659,784,1047].forEach((f,i)=>tone(f,f*1.01,0.22,'triangle',0.08,i*0.09))},
    lose(){tone(330,150,0.45,'sawtooth',0.04)}
  };
  // native plugins exist only inside the Android app; the web version falls back gracefully
  const native=(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform())?window.Capacitor.Plugins:null;
  const buzz=ms=>{if(!D.vib)return;try{
    if(native&&native.Haptics)native.Haptics.vibrate({duration:ms});
    else if(navigator.vibrate)navigator.vibrate(ms)}catch(e){}};

  // ---------- game state ----------
  let S=null;
  function colorize(arrows,R,C,occ){
    for(const a of arrows){
      const near=new Set();
      for(const[r,c]of a.cells)for(const[dr,dc]of DIRS){const nr=r+dr,nc=c+dc;if(inB(nr,nc,R,C)){const o=occ[nr*C+nc];if(o!==-1&&o!==a.id&&arrows[o].color!=null)near.add(arrows[o].color)}}
      let k=(a.id*5)%6;for(let i=0;i<6&&near.has(k);i++)k=(k+1)%6;a.color=k;
    }
  }
  function startLevel(level,mode){
    mode=mode||'campaign';
    const g=mode==='daily'?generate(40,today()):generate(level);
    const R=g.rows,C=g.cols,occ=new Array(R*C).fill(-1);
    const arrows=g.arrows.map(a=>({id:a.id,cells:a.cells,gone:false,color:null,track:null}));
    arrows.forEach(a=>a.cells.forEach(([r,c])=>occ[r*C+c]=a.id));
    colorize(arrows,R,C,occ);
    S={level,mode,R,C,arrows,occ,hearts:3,anims:[],hint:null,over:false,done:false,left:arrows.length,total:arrows.length,flash:null,tut:null};
    if(mode==='campaign'){D.level=level;D.best=Math.max(D.best,level);save()}
    overlay.hidden=true;view.z=1;view.tx=0;view.ty=0;
    $('tip').textContent=g.cols>=11?'Pinch or scroll to zoom. Drag to move around a zoomed board.':'Tap an arrow to slide it off the board. Blocked arrows cost a heart.';
    // first-time tutorial on level 1: highlight one arrow that can leave
    setCoach(null);
    if(mode==='campaign'&&level===1&&!D.tut){
      const free=S.arrows.find(a=>!firstBlocker(a,S.occ,S.R,S.C));
      if(free){S.tut={step:1,id:free.id};setCoach('Tap the glowing arrow. It slides off the board the way it points.')}
    }
    updateHud();layout();
  }

  function updateHud(){
    const lab=$('levelLabel');
    if(S.mode==='daily')lab.innerHTML='<small>Daily</small>'+String(today()).replace(/(\d{4})(\d\d)(\d\d)/,'$3/$2')+'<span class="badge daily">Daily</span>';
    else lab.innerHTML='<small>Level</small>'+S.level+(isHard(S.level)?'<span class="badge">Hard</span>':'');
    heartsEl.innerHTML=[0,1,2].map(i=>heartSvg(i<S.hearts?'':'lost')).join('');
    heartsEl.setAttribute('aria-label',S.hearts+' hearts left');
    $('count').innerHTML='<b>'+S.left+'</b> '+(S.left===1?'arrow':'arrows')+' left';
    $('prog').style.width=((S.total-S.left)/S.total*100)+'%';
    hintBtn.textContent='Hint · '+D.hints;hintBtn.disabled=D.hints<=0||S.over;
  }

  // ---------- view: fit, zoom, pan ----------
  const view={W:300,H:300,dpr:1,cell:20,bx:0,by:0,z:1,tx:0,ty:0,zmax:1};
  function layout(){
    if(!S)return;
    const W=wrap.clientWidth,H=wrap.clientHeight;if(!W||!H)return;
    const m=10;view.W=W;view.H=H;view.dpr=window.devicePixelRatio||1;
    view.cell=Math.min((W-2*m)/S.C,(H-2*m)/S.R);
    view.bx=(W-view.cell*S.C)/2;view.by=(H-view.cell*S.R)/2;
    view.zmax=Math.max(1,46/view.cell);
    cv.width=Math.round(W*view.dpr);cv.height=Math.round(H*view.dpr);
    clampView();kick();
  }
  function clampView(){
    view.z=Math.min(view.zmax,Math.max(1,view.z));
    if(view.z<=1.001){view.z=1;view.tx=0;view.ty=0}
    else{view.tx=Math.min(0,Math.max(view.W-view.W*view.z,view.tx));view.ty=Math.min(0,Math.max(view.H-view.H*view.z,view.ty))}
    fitBtn.hidden=view.z<=1;
  }
  function zoomAt(sx,sy,z){const wx=(sx-view.tx)/view.z,wy=(sy-view.ty)/view.z;view.z=z;view.tx=sx-wx*view.z;view.ty=sy-wy*view.z;clampView();kick()}
  new ResizeObserver(layout).observe(wrap);
  fitBtn.addEventListener('click',()=>{view.z=1;clampView();kick()});

  // world-space center of a cell
  const P=([r,c])=>[view.bx+(c+0.5)*view.cell,view.by+(r+0.5)*view.cell];
  function trackOf(a){
    if(a.track)return a.track;
    const[dr,dc]=headDir(a.cells),h=a.cells[a.cells.length-1],t=a.cells.slice();
    // long enough for the whole arrow to travel past the edge: board size + 2 arrow lengths + margin
    for(let k=1;k<=Math.max(S.R,S.C)+a.cells.length*2+6;k++)t.push([h[0]+dr*k,h[1]+dc*k]);
    a.rayLen=rayCells(a.cells,S.R,S.C).length;
    return a.track=t;
  }
  function sample(track,t){const i=Math.max(0,Math.min(Math.floor(t),track.length-2)),f=t-i,a=P(track[i]),b=P(track[i+1]);return[a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f]}

  // ---------- drawing ----------
  let colors={};
  function readColors(){
    const cs=getComputedStyle(document.documentElement),g=n=>cs.getPropertyValue(n).trim();
    colors={grid:g('--grid'),danger:g('--danger'),glow:g('--glow'),surface:g('--surface'),line:g('--line'),
      arrows:['--a1','--a2','--a3','--a4','--a5','--a6'].map(g)};
  }
  function drawArrow(a,d,color,alpha,extra){
    const cell=view.cell,track=trackOf(a),L=a.cells.length-1,ex=extra||0;
    const pts=[sample(track,d)];
    for(let k=Math.floor(d)+1;k<d+L&&k<track.length;k++)pts.push(P(track[k]));
    const head=sample(track,d+L);pts.push(head);
    const i=Math.min(Math.floor(d+L),track.length-2),A=P(track[i]),B=P(track[i+1]);
    const len=Math.hypot(B[0]-A[0],B[1]-A[1])||1,ux=(B[0]-A[0])/len,uy=(B[1]-A[1])/len;
    ctx.globalAlpha=alpha;ctx.strokeStyle=color;ctx.fillStyle=color;
    ctx.lineWidth=cell*0.22+ex;ctx.lineCap='round';ctx.lineJoin='round';
    ctx.beginPath();ctx.moveTo(pts[0][0],pts[0][1]);for(let k=1;k<pts.length;k++)ctx.lineTo(pts[k][0],pts[k][1]);ctx.stroke();
    const tip=cell*0.38+ex/2,back=cell*0.04,half=cell*0.27+ex/2;
    const tx=head[0]+ux*tip,ty=head[1]+uy*tip,bx=head[0]-ux*back,by=head[1]-uy*back;
    ctx.beginPath();ctx.moveTo(tx,ty);ctx.lineTo(bx-uy*half,by+ux*half);ctx.lineTo(bx+uy*half,by-ux*half);ctx.closePath();
    ctx.lineWidth=cell*0.06;ctx.stroke();ctx.fill();
    if(!ex){ctx.beginPath();ctx.arc(pts[0][0],pts[0][1],cell*0.065,0,Math.PI*2);ctx.fillStyle=colors.surface;ctx.fill()}
    ctx.globalAlpha=1;
  }
  function roundRect(x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}

  let rafId=0;
  const kick=()=>{if(!rafId)rafId=requestAnimationFrame(frame)};
  const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function frame(now){
    rafId=0;if(!S)return;
    readColors();
    const{dpr,z,tx,ty,cell}=view;
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,cv.width,cv.height);
    ctx.setTransform(dpr*z,0,0,dpr*z,dpr*tx,dpr*ty);
    ctx.fillStyle=colors.surface;roundRect(view.bx-6,view.by-6,cell*S.C+12,cell*S.R+12,12);ctx.fill();
    ctx.fillStyle=colors.grid;const dot=Math.max(1.2,cell*0.05);
    for(let r=0;r<S.R;r++)for(let c=0;c<S.C;c++){if(S.occ[r*S.C+c]!==-1)continue;const[x,y]=P([r,c]);ctx.beginPath();ctx.arc(x,y,dot,0,Math.PI*2);ctx.fill()}

    const busy=new Set(S.anims.map(an=>an.a.id));
    const tutA=S.tut&&S.tut.step===1&&!S.arrows[S.tut.id].gone&&!busy.has(S.tut.id)?S.arrows[S.tut.id]:null;
    if(tutA)drawArrow(tutA,0,colors.glow,0.3+0.25*Math.sin(now/1000*5),cell*0.26);
    if(S.hint){const e=(now-S.hint.t0)/1000;
      if(e>2.4||S.arrows[S.hint.id].gone)S.hint=null;
      else drawArrow(S.arrows[S.hint.id],0,colors.glow,0.35+0.3*Math.sin(e*7),cell*0.24)}
    const flash=S.flash&&now-S.flash.t0<520?S.flash:null;
    for(const a of S.arrows){
      if(a.gone||busy.has(a.id))continue;
      const red=flash&&flash.id===a.id&&((now-flash.t0)%170<85);
      drawArrow(a,0,red?colors.danger:colors.arrows[a.color],1);
    }
    S.anims=S.anims.filter(an=>{
      const e=(now-an.t0)/1000,a=an.a;
      if(an.type==='exit'){
        const d=reduceMotion?e*60:e*7+e*e*60,len=a.cells.length,out=a.rayLen+len;
        if(d>=out+len)return false;
        drawArrow(a,d,colors.arrows[a.color],Math.max(0,Math.min(1,1-(d-out+len*0.3)/(len*1.3))));
        return true;
      }
      const p=e/0.34;
      if(p>=1){drawArrow(a,0,colors.arrows[a.color],1);return false}
      drawArrow(a,an.dist*Math.sin(Math.PI*p),colors.danger,1);return true;
    });
    if(S.anims.length||S.hint||flash||tutA)rafId=requestAnimationFrame(frame);
    else checkEnd();
  }

  // ---------- end of level ----------
  function checkEnd(){
    if(S.done)return;
    if(S.left===0){
      S.done=S.over=true;const stars=S.hearts;
      if(S.mode==='daily'){D.daily[today()]=Math.max(D.daily[today()]||0,stars)}
      else{const prev=D.stars[S.level]||0;if(!prev)D.cleared++;D.stars[S.level]=Math.max(prev,stars);D.best=Math.max(D.best,S.level+1)}
      if(stars===3){D.flawless++;D.hints=Math.min(99,D.hints+1)}
      save();updateHud();sfx.win();buzz(45);
      const msg=stars===3?'Flawless. You earned a bonus hint.':'Cleared with '+stars+' '+(stars===1?'heart':'hearts')+' left. Go flawless for 3 stars.';
      if(S.mode==='daily')showOverlay(stars,'Daily cleared',msg+' Come back tomorrow for a new one.','Continue',()=>startLevel(D.level),'Replay',()=>startLevel(0,'daily'));
      else showOverlay(stars,isHard(S.level)?'Hard level cleared':'Board clear',msg,'Next level',()=>startLevel(S.level+1),'Replay',()=>startLevel(S.level));
    } else if(S.hearts<=0){
      S.done=S.over=true;updateHud();sfx.lose();
      showOverlay(-1,'Out of hearts','Every arrow can leave. The trick is finding the right order.','Try again',()=>startLevel(S.level,S.mode),S.mode==='daily'?'Back to levels':'Levels',()=>S.mode==='daily'?startLevel(D.level):openSheet());
    }
  }
  function showOverlay(stars,title,text,btn,fn,alt,altFn){
    $('ovStars').innerHTML=stars<0?'':[1,2,3].map(i=>starSvg(i<=stars)).join('');
    $('ovTitle').textContent=title;$('ovText').textContent=text;
    const b=$('ovBtn'),a=$('ovAlt');b.textContent=btn;b.onclick=fn;a.hidden=!alt;a.textContent=alt||'';a.onclick=altFn||null;
    overlay.hidden=false;b.focus({preventScroll:true});
  }

  // ---------- play ----------
  function arrowAt(sx,sy){
    const wx=(sx-view.tx)/view.z,wy=(sy-view.ty)/view.z,cell=view.cell;
    const fc=(wx-view.bx)/cell,fr=(wy-view.by)/cell,r=Math.floor(fr),c=Math.floor(fc);
    if(inB(r,c,S.R,S.C)&&S.occ[r*S.C+c]!==-1)return S.occ[r*S.C+c];
    let best=-1,bd=0.8; // forgiving taps: snap to a nearby arrow cell
    for(let dr=-1;dr<=1;dr++)for(let dc=-1;dc<=1;dc++){const rr=r+dr,cc=c+dc;
      if(!inB(rr,cc,S.R,S.C)||S.occ[rr*S.C+cc]===-1)continue;
      const d=Math.hypot(fr-(rr+0.5),fc-(cc+0.5));if(d<bd){bd=d;best=S.occ[rr*S.C+cc]}}
    return best;
  }
  function tapArrow(id){
    if(!S||S.over||id<0)return;
    const a=S.arrows[id];if(a.gone||S.anims.some(an=>an.a===a))return;
    const blk=firstBlocker(a,S.occ,S.R,S.C);
    if(!blk){
      a.cells.forEach(([r,c])=>S.occ[r*S.C+c]=-1);trackOf(a);
      a.gone=true;S.left--;S.anims.push({type:'exit',a,t0:performance.now()});sfx.go();buzz(8);
      advanceTutorial();
    } else {
      // during the first tutorial step a wrong tap is explained instead of costing a heart
      if(S.tut&&S.tut.step===1)setCoach("That one's blocked: something is in its path. Try the glowing arrow first.");
      else S.hearts--;S.anims.push({type:'bump',a,t0:performance.now(),dist:Math.max(0.18,blk.dist-0.62)});
      S.flash={id:blk.id,t0:performance.now()};sfx.bad();buzz(60);
      heartsEl.classList.remove('shake');void heartsEl.offsetWidth;heartsEl.classList.add('shake');
      if(S.hearts<=0)S.over=true;
    }
    updateHud();kick();
  }

  // ---------- tutorial coach ----------
  const coach=$('coach');
  function setCoach(text){coach.textContent=text||'';coach.hidden=!text}
  function advanceTutorial(){
    if(!S.tut)return;
    if(S.tut.step===1){
      const t=S.tut;t.step=2;D.tut=true;save();
      setCoach('Nice! An arrow only leaves when its path to the edge is clear. Tapping a blocked arrow costs a heart.');
      setTimeout(()=>{if(S.tut===t){S.tut=null;setCoach(null)}},6000);
    } else {S.tut=null;setCoach(null)}
  }
  function howToPlay(){
    sheet.hidden=true;
    showOverlay(-1,'How to play','Tap an arrow to slide it off the board the way it points.\nIt only leaves if nothing is in its path. Tapping a blocked arrow costs a heart.\nClear every arrow to finish the level. Finish with all 3 hearts for 3 stars and a bonus hint.','Got it',()=>{overlay.hidden=true});
  }

  // pointer handling: tap = shoot, drag = pan (when zoomed), two fingers = pinch
  const ptrs=new Map();let gest=null;
  const local=ev=>{const r=cv.getBoundingClientRect();return{x:ev.clientX-r.left,y:ev.clientY-r.top}};
  function pinchInfo(){const[p,q]=[...ptrs.values()];return{d:Math.hypot(p.x-q.x,p.y-q.y)||1,mx:(p.x+q.x)/2,my:(p.y+q.y)/2}}
  cv.addEventListener('pointerdown',ev=>{
    try{cv.setPointerCapture(ev.pointerId)}catch(e){}
    const p=local(ev);ptrs.set(ev.pointerId,p);
    if(ptrs.size===1)gest={sx:p.x,sy:p.y,tx0:view.tx,ty0:view.ty,moved:false,multi:false};
    else if(ptrs.size===2&&gest){const i=pinchInfo();gest.multi=true;gest.d0=i.d;gest.z0=view.z;gest.wx=(i.mx-view.tx)/view.z;gest.wy=(i.my-view.ty)/view.z}
  });
  cv.addEventListener('pointermove',ev=>{
    if(!ptrs.has(ev.pointerId)||!gest)return;
    const p=local(ev);ptrs.set(ev.pointerId,p);
    if(ptrs.size>=2&&gest.multi){const i=pinchInfo();view.z=gest.z0*i.d/gest.d0;clampView();view.tx=i.mx-gest.wx*view.z;view.ty=i.my-gest.wy*view.z;clampView();kick();return}
    const dx=p.x-gest.sx,dy=p.y-gest.sy;
    if(!gest.moved&&Math.hypot(dx,dy)>10)gest.moved=true;
    if(gest.moved&&view.z>1){view.tx=gest.tx0+dx;view.ty=gest.ty0+dy;clampView();kick()}
  });
  function endPtr(ev){
    if(!ptrs.has(ev.pointerId))return;
    const p=local(ev);ptrs.delete(ev.pointerId);
    if(ptrs.size===0){if(gest&&!gest.moved&&!gest.multi&&ev.type==='pointerup')tapArrow(arrowAt(p.x,p.y));gest=null}
    else if(ptrs.size===1&&gest){const q=[...ptrs.values()][0];gest={sx:q.x,sy:q.y,tx0:view.tx,ty0:view.ty,moved:true,multi:true}}
  }
  cv.addEventListener('pointerup',endPtr);cv.addEventListener('pointercancel',endPtr);
  cv.addEventListener('wheel',ev=>{ev.preventDefault();const p=local(ev);zoomAt(p.x,p.y,view.z*Math.exp(-ev.deltaY*0.0018))},{passive:false});
  cv.addEventListener('dblclick',ev=>ev.preventDefault());

  hintBtn.addEventListener('click',()=>{
    if(!S||S.over||D.hints<=0)return;
    const free=S.arrows.filter(a=>!a.gone&&!S.anims.some(an=>an.a===a)&&!firstBlocker(a,S.occ,S.R,S.C));
    if(!free.length)return;
    const a=free[Math.floor(Math.random()*free.length)];
    D.hints--;save();S.hint={id:a.id,t0:performance.now()};
    if(view.z>1){const[x,y]=P(a.cells[a.cells.length-1]);view.tx=view.W/2-x*view.z;view.ty=view.H/2-y*view.z;clampView()}
    updateHud();kick();
  });
  $('restartBtn').addEventListener('click',()=>startLevel(S.level,S.mode));

  // ---------- levels sheet ----------
  function openSheet(){
    const st=$('stats');
    st.innerHTML='<div class="stat"><b>'+D.best+'</b><span>Highest level</span></div><div class="stat"><b>'+D.cleared+'</b><span>Levels cleared</span></div><div class="stat"><b>'+D.flawless+'</b><span>Flawless</span></div>';
    const done=D.daily[today()];
    $('dailyText').textContent=done?'Solved today with '+done+' '+(done===1?'star':'stars')+'. Replay any time.':'A new hard board every day. Not solved yet today.';
    const top=Math.max(D.best,D.level);let html='';
    for(let L=1;L<=top;L++){const s=D.stars[L]||0;
      html+='<button class="lv'+(isHard(L)?' hard':'')+(L===D.level&&S.mode==='campaign'?' cur':'')+'" data-l="'+L+'" aria-label="Level '+L+(s?', '+s+' stars':'')+'">'+L+'<small>'+(s?'★'.repeat(s):'')+'</small></button>'}
    const grid=$('levelGrid');grid.innerHTML=html;
    syncToggles();
    sheet.hidden=false;
    const cur=grid.querySelector('.cur')||grid.lastElementChild;if(cur)cur.scrollIntoView({block:'center'});
  }
  $('menuBtn').addEventListener('click',openSheet);
  $('closeSheet').addEventListener('click',()=>{sheet.hidden=true});
  sheet.addEventListener('click',ev=>{if(ev.target===sheet)sheet.hidden=true});
  $('levelGrid').addEventListener('click',ev=>{const b=ev.target.closest('[data-l]');if(!b)return;sheet.hidden=true;startLevel(+b.dataset.l)});
  $('dailyBtn').addEventListener('click',()=>{sheet.hidden=true;startLevel(0,'daily')});
  $('howBtn').addEventListener('click',howToPlay);
  function syncToggles(){
    $('soundBtn').setAttribute('aria-pressed',String(D.sound));$('soundBtn').textContent='Sound: '+(D.sound?'On':'Off');
    $('vibBtn').setAttribute('aria-pressed',String(D.vib));$('vibBtn').textContent='Vibration: '+(D.vib?'On':'Off');
  }
  $('soundBtn').addEventListener('click',()=>{D.sound=!D.sound;save();syncToggles();if(D.sound)sfx.go()});
  $('vibBtn').addEventListener('click',()=>{D.vib=!D.vib;save();syncToggles();buzz(30)});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')sheet.hidden=true});
  // Android back button: close the menu first, otherwise leave the app
  if(native&&native.App)native.App.addListener('backButton',()=>{
    if(!sheet.hidden){sheet.hidden=true;return}
    native.App.exitApp();
  });
  // pause audio when the app goes to the background
  document.addEventListener('visibilitychange',()=>{try{if(ac){document.hidden?ac.suspend():ac.resume()}}catch(e){}});
  if(native&&native.SplashScreen)setTimeout(()=>native.SplashScreen.hide(),150);
  // publisher intro: shows the badge briefly at launch; tap to skip
  const intro=$('intro');
  if(intro){const close=()=>{if(intro.classList.contains('out'))return;intro.classList.add('out');setTimeout(()=>intro.hidden=true,500)};
    intro.addEventListener('pointerdown',close);setTimeout(close,1600)}

  matchMedia('(prefers-color-scheme: dark)').addEventListener('change',kick);
  new MutationObserver(kick).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});

  // test hook: lets an automated player find a free arrow and its on-screen position
  window.__clearpath={get state(){return S},
    freeTap(){const a=S.arrows.find(x=>!x.gone&&!firstBlocker(x,S.occ,S.R,S.C));if(!a)return null;const[wx,wy]=P(a.cells[0]);const r=cv.getBoundingClientRect();return{x:r.left+view.tx+wx*view.z,y:r.top+view.ty+wy*view.z,id:a.id}},
    blockedTap(){const a=S.arrows.find(x=>!x.gone&&firstBlocker(x,S.occ,S.R,S.C));if(!a)return null;const[wx,wy]=P(a.cells[0]);const r=cv.getBoundingClientRect();return{x:r.left+view.tx+wx*view.z,y:r.top+view.ty+wy*view.z}},
    view};

  startLevel(D.level);
})();
// offline support on the web; skipped inside the Android app
if('serviceWorker' in navigator&&location.protocol==='https:'&&!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform())){
  navigator.serviceWorker.register('sw.js').catch(()=>{});
}
