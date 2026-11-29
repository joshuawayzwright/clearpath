// Renders the Clearpath icon and splash art to PNG (needs the Playwright Chromium in this environment).
const {chromium}=require('playwright');
const fs=require('fs');
// Two snake arrows on a dot grid: the blue one is leaving the board, the amber one waits its turn.
const art=(fg)=>`
  <g fill="${fg.dot}">${[0,1,2,3].map(r=>[0,1,2,3].map(c=>`<circle cx="${332+c*120}" cy="${332+r*120}" r="13"/>`).join('')).join('')}</g>
  <g fill="none" stroke-linecap="round" stroke-linejoin="round" stroke-width="64">
    <path d="M332 600 V452 H572 V312" stroke="${fg.a}"/>
    <path d="M692 452 V692 H452" stroke="${fg.b}"/>
  </g>
  <path d="M572 196 L652 316 H492 Z" fill="${fg.a}" stroke="${fg.a}" stroke-width="16" stroke-linejoin="round"/>
  <path d="M352 692 L462 617 V767 Z" transform="translate(0 0)" fill="${fg.b}" stroke="${fg.b}" stroke-width="16" stroke-linejoin="round"/>`;
// The Solo Service Provider palette: gold and electric blue on charcoal
const colors={a:'#D4AF37',b:'#0087FF',dot:'#3B3F46'};
const svg=(w,h,bg,inner,scale=1)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${bg}<g transform="translate(${w/2} ${h/2}) scale(${scale}) translate(-512 -512)">${inner}</g></svg>`;
const out={
  'assets/icon-only.png':[1024,1024,svg(1024,1024,'<rect width="1024" height="1024" fill="#0A0A0A"/>',art(colors))],
  'assets/icon-foreground.png':[1024,1024,svg(1024,1024,'',art(colors),0.72)],
  'assets/icon-background.png':[1024,1024,svg(1024,1024,'<rect width="1024" height="1024" fill="#0A0A0A"/>','')],
  'assets/splash.png':[2732,2732,svg(2732,2732,'<rect width="2732" height="2732" fill="#0A0A0A"/>',art(colors),0.9)],
  'assets/splash-dark.png':[2732,2732,svg(2732,2732,'<rect width="2732" height="2732" fill="#0E141A"/>',art(colors),0.9)],
  'www/icons/icon-512.png':[512,512,svg(1024,1024,'<rect width="1024" height="1024" fill="#0A0A0A"/>',art(colors))],
  'www/icons/icon-192.png':[192,192,svg(1024,1024,'<rect width="1024" height="1024" fill="#0A0A0A"/>',art(colors))],
  'store/play-icon-512.png':[512,512,svg(1024,1024,'<rect width="1024" height="1024" fill="#0A0A0A"/>',art(colors))],
};
(async()=>{
  const b=await chromium.launch();
  for(const[file,[w,h,s]]of Object.entries(out)){
    const p=await b.newPage({viewport:{width:w,height:h}});
    await p.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${w}px;height:${h}px}</style>${s}`);
    await p.screenshot({path:file,omitBackground:true});await p.close();console.log('wrote',file);
  }
  fs.writeFileSync('assets/icon.svg',out['assets/icon-only.png'][2]);
  await b.close();
})();
