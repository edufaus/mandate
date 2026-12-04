// Full multiplayer run: 3 joined phones, 2 still choosing (auto-assigned), QR check, both slide modes.
const {chromium}=require(process.env.PW||'playwright-core');
const jsQR=require('jsqr'),{PNG}=require('pngjs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const BASE=process.argv[2]||'http://localhost:8772/',MODE=process.argv[3]||'first',S=(process.env.SHOTS||__dirname+'/shots')+'/'+MODE+'-';
(async()=>{const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
const errs=[];const mk=async(w,h,n,url)=>{const c=await b.newContext({viewport:{width:w,height:h}});const p=await c.newPage();p.on('pageerror',e=>errs.push(n+': '+e.message));await p.goto(url);return p};
const host=await mk(1600,900,'host',BASE);await sleep(1500);
await host.click('#host');await sleep(4000);
const code=await host.evaluate(()=>MQ.code);console.log('code',code);
await host.click('details.set summary');
await host.click(`#c-sm .chip[data-v="${MODE==='between'?1:0}"]`);await sleep(300);
await host.click('#c-mode .chip[data-v="25"]');await sleep(300);console.log('long:',await host.textContent('#o-plan'));
await host.click('#c-mode .chip[data-v="13"]');await sleep(300);console.log('short:',await host.textContent('#o-plan'));
await host.$eval('#c-min',r=>{r.value=8;r.dispatchEvent(new Event('input'));r.dispatchEvent(new Event('change'))});await sleep(300);
console.log('8 min:',await host.textContent('#o-plan'));
// QR: decode the rendered code and check it points at this game
const qr=await host.$('.qr');const png=PNG.sync.read(await qr.screenshot());const dec=jsQR(new Uint8ClampedArray(png.data),png.width,png.height);
console.log('QR decodes to:',dec&&dec.data,'| expected ends with #'+code,dec&&dec.data.endsWith('#'+code)?'OK':'MISMATCH');
const phones=[];
const p0=await mk(390,844,'Mei',BASE);await sleep(1500);await p0.fill('#gcode',code.toLowerCase());await p0.click('#cf button');await sleep(3500);phones.push(p0);
for(const n of ['Jordan','Ava','NameOnly','Nothing'])phones.push(await mk(390,844,n,BASE+'#'+code));
await sleep(3500);
const plan=[['Mei',0],['Jordan',1],['Ava',-2]];
for(let i=0;i<3;i++){const p=phones[i];await p.fill('#nick',plan[i][0]);await p.click('.pick button[data-k="'+plan[i][1]+'"]');await p.click('#jf button[type=submit]');}
await phones[3].fill('#nick','Lin');await phones[3].dispatchEvent('#nick','input'); // typed a name, never picked a faction or pressed join
await sleep(4000);
console.log('host header:',await host.textContent('#pcount'),'| onsite:',(await host.textContent('.onsite')).replace(/\s+/g,' '));
await host.screenshot({path:S+'lobby.png'});
await host.click('#adv');await sleep(3000);
for(const i of [3,4])console.log('auto-assigned phone',i,':',(await phones[i].textContent('.band .who')).replace(/\s+/g,' '));
for(let bt=1;bt<=3;bt++){
  let n=0;while(await host.$('.deckbar')){if(n<20)await host.screenshot({path:S+'slide'+bt+'-'+n+'.png'});n++;await host.click('#adv');await sleep(350)}
  console.log('battle',bt,'slides shown',n);await sleep(2500);
  const end=Date.now()+9000;
  while(Date.now()<end){for(const p of phones){const o=await p.$$('button.opt:not([disabled])');if(o.length){await o[Math.floor(Math.random()*o.length)].click().catch(()=>{})}else{const x=await p.$('#nxt:not([disabled])');if(x)await x.click().catch(()=>{})}}await sleep(300)}
  await sleep(2000);
  console.log(' host sees',await host.evaluate(()=>Object.values(hostAll()).map(p=>p.n+':'+p.s+':'+p.c+'/'+p.w).join(' ')));
  await host.click('#adv');await sleep(2500);
  console.log(' recap lead:',await host.textContent('.lead'),'| phone:',(await phones[1].textContent('.pbody')).replace(/\s+/g,' ').slice(0,120));
  await host.screenshot({path:S+'recap'+bt+'.png'});
  await host.click('#adv');await sleep(2500);
}
console.log('end step1 host:',(await host.textContent('.rail')).replace(/\s+/g,' ').slice(0,90));
console.log('end step1 phone:',(await phones[0].textContent('.pbody')).replace(/\s+/g,' ').slice(0,90));
await host.screenshot({path:S+'end1.png'});
await host.click('#adv');await sleep(2500);
console.log('end step2 host:',await host.textContent('.winner h1'));
console.log('end step2 phone:',(await phones[0].textContent('.pbody')).replace(/\s+/g,' ').slice(0,90));
await host.screenshot({path:S+'end2.png'});await phones[4].screenshot({path:S+'phone-end.png'});
console.log('errors',errs);await b.close()})().catch(e=>{console.error('FAIL',e);process.exit(1)});
