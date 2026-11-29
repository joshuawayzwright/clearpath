// Makes the Google Play feature graphic (1024x500, no transparency) from a real generated board.
// Run: node scripts/feature-graphic.js   -> store/feature-graphic.png
const {chromium}=require('playwright');const path=require('path');const fs=require('fs');
const root=path.resolve(__dirname,'..');
const {generate}=require(root+'/www/js/engine.js');
const g=generate(30); // a real level-30 board
const font=f=>'data:font/woff2;base64,'+fs.readFileSync(root+'/www/fonts/'+f).toString('base64');
const badge='data:image/jpeg;base64,'+fs.readFileSync(root+'/www/img/solo-badge.jpg').toString('base64');
const html=`<!doctype html><html><head><style>
@font-face{font-family:Rajdhani;font-weight:700;src:url(${font('rajdhani-700.woff2')})}
@font-face{font-family:Rajdhani;font-weight:600;src:url(${font('rajdhani-600.woff2')})}
@font-face{font-family:Inter;font-weight:500;src:url(${font('inter-500.woff2')})}
html,body{margin:0;width:1024px;height:500px;background:#0A0A0A;overflow:hidden}
canvas{position:absolute;left:0;top:0}
.fade{position:absolute;inset:0;background:linear-gradient(90deg,#0A0A0A 34%,rgba(10,10,10,.82) 50%,rgba(10,10,10,0) 72%)}
.copy{position:absolute;left:64px;top:0;bottom:0;width:440px;display:flex;flex-direction:column;justify-content:center;gap:14px}
h1{margin:0;font:700 86px/0.9 Rajdhani,sans-serif;letter-spacing:.08em;color:#D4AF37;text-transform:uppercase}
.rule{width:64px;height:3px;background:#0087FF}
p{margin:0;font:600 29px/1.15 Rajdhani,sans-serif;color:#F2F3F5;letter-spacing:.02em}
.by{display:flex;align-items:center;gap:14px;margin-top:10px}
.by img{width:78px;height:78px;display:block}
.by span{font:500 14px Inter,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:#8A8F98}
</style></head><body>
<canvas id="c" width="2048" height="1000" style="width:1024px;height:500px"></canvas>
<div class="fade"></div>
<div class="copy"><h1>Clearpath</h1><div class="rule"></div><p>Ad-free arrow puzzles.<br>Endless levels.</p>
<div class="by"><img src="${badge}" alt=""><span>A game by<br>The Solo Service Provider</span></div></div>
<script>
const g=${JSON.stringify(g)};const cols=['#D4AF37','#0087FF','#A4A9B1','#F0DC8C','#66B6FF','#E6E8EB'];
const c=document.getElementById('c').getContext('2d');c.scale(2,2);
const cell=46,ox=520,oy=-60; // board runs off the right and top edges
c.save();c.translate(ox,oy);
c.fillStyle='#17191D';c.beginPath();c.roundRect(-10,-10,g.cols*cell+20,g.rows*cell+20,18);c.fill();
c.fillStyle='#3B3F46';for(let r=0;r<g.rows;r++)for(let k=0;k<g.cols;k++){c.beginPath();c.arc((k+.5)*cell,(r+.5)*cell,2.3,0,7);c.fill()}
const P=([r,k])=>[(k+.5)*cell,(r+.5)*cell];
g.arrows.forEach((a,i)=>{
  const col=cols[(i*5)%6],pts=a.cells.map(P),h=pts[pts.length-1],p=pts[pts.length-2];
  const ux=Math.sign(h[0]-p[0]),uy=Math.sign(h[1]-p[1]);
  c.strokeStyle=col;c.fillStyle=col;c.lineWidth=cell*.22;c.lineCap='round';c.lineJoin='round';
  c.beginPath();c.moveTo(...pts[0]);pts.slice(1).forEach(q=>c.lineTo(...q));c.stroke();
  const tip=cell*.38,half=cell*.27,b=[h[0]-ux*cell*.04,h[1]-uy*cell*.04];
  c.beginPath();c.moveTo(h[0]+ux*tip,h[1]+uy*tip);c.lineTo(b[0]-uy*half,b[1]+ux*half);c.lineTo(b[0]+uy*half,b[1]-ux*half);c.closePath();c.fill();
  c.fillStyle='#17191D';c.beginPath();c.arc(...pts[0],cell*.065,0,7);c.fill();
});
c.restore();
</script></body></html>`;
(async()=>{
  const b=await chromium.launch();const p=await b.newPage({viewport:{width:1024,height:500}});
  await p.setContent(html);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(200);
  const out=root+'/store/feature-graphic.png';await p.screenshot({path:out});await b.close();console.log('wrote',out);
})();
