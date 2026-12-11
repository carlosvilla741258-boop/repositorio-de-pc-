import { chromium, devices } from '/opt/node22/lib/node_modules/playwright/index.mjs';
const URL='http://127.0.0.1:8750/';
const b = await chromium.launch();
const estado = p => p.evaluate(()=>{const i=document.getElementById('intro'),iv=document.getElementById('intro-v'),v=document.getElementById('v');
  return {intro:!!i, clase:document.documentElement.classList.contains('intro-on'), src:iv?iv.currentSrc.split('/').pop():'-',
   it:iv?+iv.currentTime.toFixed(2):'-', soloLogo:i?i.classList.contains('solo-logo'):'-', heroT:+v.currentTime.toFixed(2), heroPausa:v.paused,
   cap:document.getElementById('cap-no').textContent}});
async function caso(nombre, opts, accion){
  const ctx = await b.newContext(opts); const p = await ctx.newPage();
  const errs=[]; p.on('pageerror',e=>errs.push(e.message));
  if (accion==='roto') await p.route('**/intro-*.mp4', r=>r.abort());
  const t0=Date.now(); await p.goto(URL,{waitUntil:'domcontentloaded'});
  await p.waitForTimeout(700); const a = await estado(p);
  if (accion==='saltar'){ await p.click('.intro-saltar'); }
  await p.waitForFunction(()=>!document.getElementById('intro'),null,{timeout:12000});
  const dur=((Date.now()-t0)/1000).toFixed(1);
  await p.waitForTimeout(1200); const c = await estado(p);
  await p.reload({waitUntil:'domcontentloaded'}); await p.waitForTimeout(300); const r = await estado(p);
  console.log(`\n${nombre}: intro ${dur}s`);
  console.log('  al 0,7 s :', JSON.stringify(a));
  console.log('  después  :', JSON.stringify(c));
  console.log('  recargar :', JSON.stringify({intro:r.intro, clase:r.clase}), ' errores:', errs.length?errs:'ninguno');
  await ctx.close();
}
await caso('PC 1280x720', {viewport:{width:1280,height:720}});
await caso('Celular (iPhone 13)', {...devices['iPhone 13']});
await caso('PC con animaciones apagadas', {viewport:{width:1280,height:720}, reducedMotion:'reduce'});
await caso('Botón Saltar', {viewport:{width:1280,height:720}}, 'saltar');
await caso('Video de intro que no carga', {viewport:{width:1280,height:720}}, 'roto');
await b.close();
