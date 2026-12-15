// Records a real browser session with CDP screencast and assembles a CFR 60fps master.
// Safety: every non-GET request is aborted, so nothing is ever submitted to the live site.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), { execFileSync } = require('child_process');

const CURSOR_JS = `
(() => {
  if (window.__cursorInstalled) return; window.__cursorInstalled = true;
  const mk = () => {
    const c = document.createElement('div');
    c.id='__rec_cursor';
    c.style.cssText='position:fixed;left:0;top:0;width:28px;height:28px;z-index:2147483647;pointer-events:none;transform:translate(-100px,-100px);transition:none;';
    c.innerHTML='<svg width="28" height="28" viewBox="0 0 28 28"><path d="M5 3 L5 22 L10 17.5 L13.5 25 L16.6 23.6 L13.2 16.3 L19.8 16.3 Z" fill="#fff" stroke="#000" stroke-width="1.6" stroke-linejoin="round"/></svg>';
    const ring=document.createElement('div'); ring.id='__rec_ring';
    ring.style.cssText='position:fixed;left:0;top:0;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;z-index:2147483646;pointer-events:none;opacity:0;background:rgba(80,150,255,.28);border:2px solid rgba(140,190,255,.9);';
    document.documentElement.append(ring,c);
    const touchMode = %TOUCH%;
    if (touchMode) c.style.display='none';
    let x=-100,y=-100;
    const place=(nx,ny)=>{x=nx;y=ny;c.style.transform='translate('+(x-5)+'px,'+(y-3)+'px)';};
    window.__recMove=place;
    window.__recTap=(tx,ty)=>{ring.style.left=tx+'px';ring.style.top=ty+'px';ring.animate([{opacity:.95,transform:'scale(.5)'},{opacity:0,transform:'scale(1.6)'}],{duration:520,easing:'cubic-bezier(.2,.7,.3,1)'});};
    window.__recPress=(down)=>{c.firstChild.style.transform=down?'scale(.85)':'scale(1)';c.firstChild.style.transformOrigin='5px 3px';};
    document.addEventListener('mousemove',e=>place(e.clientX,e.clientY),true);
  };
  if (document.documentElement) mk(); else document.addEventListener('DOMContentLoaded', mk);
})();`;

async function setup({ mobile }) {
  const browser = await chromium.launch();
  const ctx = await browser.newContext(mobile
    ? { viewport:{width:390,height:844}, deviceScaleFactor:3, isMobile:true, hasTouch:true,
        userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' }
    : { viewport:{width:1440,height:900}, deviceScaleFactor:1.5 });
  await ctx.route('**/*', r => r.request().method()==='GET' ? r.continue() : r.abort());
  await ctx.addInitScript(CURSOR_JS.replace('%TOUCH%', mobile ? 'true':'false'));
  const page = await ctx.newPage();
  // Warm-up: dismiss the cookie banner with the most private choice before recording starts.
  await page.goto('https://shotbymason.com/christmas', { waitUntil:'networkidle', timeout:60000 });
  const nb = page.getByRole('button',{name:'Only necessary'}); if (await nb.count()) await nb.first().click();
  await page.waitForTimeout(500);
  return { browser, ctx, page };
}

async function record(page, outFile, fn) {
  const dir = outFile.replace(/\.mp4$/,'_frames'); fs.rmSync(dir,{recursive:true,force:true}); fs.mkdirSync(dir,{recursive:true});
  const cdp = await page.context().newCDPSession(page);
  const frames=[]; let n=0;
  cdp.on('Page.screencastFrame', async f => {
    const file = path.join(dir, String(n++).padStart(6,'0')+'.jpg');
    fs.writeFileSync(file, Buffer.from(f.data,'base64'));
    frames.push({ file, ts: f.metadata.timestamp });
    cdp.send('Page.screencastFrameAck',{sessionId:f.sessionId}).catch(()=>{});
  });
  const vp = page.viewportSize();
  await cdp.send('Page.startScreencast',{format:'jpeg',quality:93,everyNthFrame:1,maxWidth:4000,maxHeight:4000});
  const t0 = Date.now()/1000;
  const marks = {}; const mark = k => marks[k] = +(Date.now()/1000 - t0).toFixed(3);
  // keep the compositor producing frames even when idle
  const keep = setInterval(()=>page.evaluate(()=>{document.documentElement.style.setProperty('--rec-tick',Math.random())}).catch(()=>{}),40);
  await fn(mark);
  clearInterval(keep);
  await page.waitForTimeout(300);
  await cdp.send('Page.stopScreencast');
  await new Promise(r=>setTimeout(r,500));
  const start = frames[0].ts; let list='';
  for (let i=0;i<frames.length;i++){
    const d = (i<frames.length-1 ? frames[i+1].ts : frames[i].ts+0.04) - frames[i].ts;
    list += `file '${path.resolve(frames[i].file)}'\nduration ${Math.max(0.001,d).toFixed(4)}\n`;
  }
  list += `file '${path.resolve(frames[frames.length-1].file)}'\n`;
  fs.writeFileSync(dir+'/list.txt', list);
  execFileSync('ffmpeg',['-v','error','-y','-f','concat','-safe','0','-i',dir+'/list.txt','-vf','fps=60,scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p','-c:v','libx264','-preset','slow','-crf','14',outFile]);
  const dur = frames[frames.length-1].ts - start;
  // marks are relative to t0 (wall clock ~ screencast start)
  fs.writeFileSync(outFile.replace(/\.mp4$/,'.json'), JSON.stringify({ frames: frames.length, duration: dur, fps: frames.length/dur, firstFrameOffset: start - t0, marks }, null, 1));
  fs.rmSync(dir,{recursive:true,force:true});
  console.log(path.basename(outFile), frames.length, 'frames', dur.toFixed(2)+'s', (frames.length/dur).toFixed(1)+'fps', marks);
}

// ---------- human-like input helpers ----------
const ease = t => t<.5 ? 4*t*t*t : 1-Math.pow(-2*t+2,3)/2;
let cur = { x: 1200, y: 700 };
async function moveTo(page, x, y, ms=700) {
  const sx=cur.x, sy=cur.y, steps=Math.max(8,Math.round(ms/16));
  const cx = (sx+x)/2 + (Math.random()-.5)*120, cy = (sy+y)/2 + (Math.random()-.5)*80 - 40;
  for (let i=1;i<=steps;i++){ const t=ease(i/steps), u=1-t;
    const px=u*u*sx+2*u*t*cx+t*t*x, py=u*u*sy+2*u*t*cy+t*t*y;
    await page.mouse.move(px,py); await page.waitForTimeout(16); }
  cur={x,y};
}
async function moveToEl(page, loc, ms=700, dx=0.5, dy=0.5) {
  const bb = await loc.boundingBox(); await moveTo(page, bb.x+bb.width*dx, bb.y+bb.height*dy, ms); return bb;
}
async function click(page) {
  await page.evaluate(()=>window.__recPress&&window.__recPress(true)); await page.mouse.down(); await page.waitForTimeout(90);
  await page.mouse.up(); await page.evaluate(()=>window.__recPress&&window.__recPress(false));
}
async function smoothScroll(page, toY, ms=1500) {
  await page.evaluate(async ([toY,ms])=>{
    const from=scrollY, t0=performance.now(), e=t=>1-Math.pow(1-t,3)*(1-t)*0+ (t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2);
    await new Promise(res=>{const f=now=>{const t=Math.min(1,(now-t0)/ms);scrollTo(0,from+(toY-from)*e(t));t<1?requestAnimationFrame(f):res();};requestAnimationFrame(f);});
  },[toY,ms]);
}
async function tap(page, loc) {
  const bb = await loc.boundingBox(); const x=bb.x+bb.width/2, y=bb.y+bb.height/2;
  await page.evaluate(([x,y])=>window.__recTap&&window.__recTap(x,y),[x,y]);
  await page.waitForTimeout(140); await page.touchscreen.tap(x,y);
}
async function humanType(page, text, base=85) {
  for (const ch of text) { await page.keyboard.type(ch); await page.waitForTimeout(base + Math.random()*70); }
}
async function scrollElIntoCenter(page, loc, ms=1400, frac=0.4) {
  const y = await loc.evaluate((el,frac)=>el.getBoundingClientRect().top + scrollY - innerHeight*frac, frac);
  await smoothScroll(page, Math.max(0,y), ms);
}
module.exports = { setup, record, moveTo, moveToEl, click, smoothScroll, tap, humanType, scrollElIntoCenter, setCur:(x,y)=>cur={x,y} };
// Wheel-based scrolling (works with smooth-scroll libraries; looks like a real user).
async function wheelTo(page, loc, frac=0.5, maxMs=6000) {
  const t0=Date.now();
  while (Date.now()-t0<maxMs) {
    const bb = await loc.boundingBox(); if (!bb) break;
    const vh = page.viewportSize().height, target = vh*frac, delta = (bb.y+bb.height/2) - target;
    if (Math.abs(delta) < 30) break;
    const step = Math.sign(delta)*Math.min(Math.abs(delta)*0.35+20, 110);
    await page.mouse.wheel(0, step); await page.waitForTimeout(32);
  }
  await page.waitForTimeout(450);
}
module.exports.wheelTo = wheelTo;
