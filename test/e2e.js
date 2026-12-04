// Full multiplayer run: 3 joined phones, 2 still choosing (auto-assigned), QR check, both slide modes,
// a phone reload mid-battle, point/province cross-checks, both reveal steps, then a second game ended early
// with the in-page "End game" control, and Exit host mode.
const {chromium}=require(process.env.PW||'playwright-core');
const jsQR=require('jsqr'),{PNG}=require('pngjs');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const BASE=process.argv[2]||'http://localhost:8772/',MODE=process.argv[3]||'first',S=(process.env.SHOTS||__dirname+'/shots')+'/'+MODE+'-';
const fails=[];const check=(ok,msg)=>{console.log((ok?'  ok   ':'  FAIL ')+msg);if(!ok)fails.push(msg)};
(async()=>{const b=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME}:{});
const errs=[];const mk=async(w,h,n,url)=>{const c=await b.newContext({viewport:{width:w,height:h}});const p=await c.newPage();p.on('pageerror',e=>errs.push(n+': '+e.message));await p.goto(url);return p};
const host=await mk(1600,900,'host',BASE);await sleep(1500);
await host.click('#host');await sleep(4000);
const code=await host.evaluate(()=>MQ.code);console.log('code',code);
await host.click('details.set summary');
await host.click(`#c-sm .chip[data-v="${MODE==='between'?1:0}"]`);await sleep(300);
check(!(await host.$('#c-mode')),'no Short/Long preset chips');
console.log('hint:',await host.textContent('.set .hint'));
const setMin=async m=>{await host.$eval('#c-min',(r,m)=>{r.value=m;r.dispatchEvent(new Event('input'));r.dispatchEvent(new Event('change'))},m);await sleep(300);return host.textContent('#o-plan')};
for(const m of [8,13,20,25,30,40]){const t=await setMin(m);console.log(m+' min:',t)}
const t13=await setMin(13);check(/about 1[34] min/.test(t13),'13 min plan totals about 13');
const t25=await setMin(25);check(/about 2[45] min/.test(t25),'25 min plan totals about 25');
await setMin(8);
// QR: decode the rendered code and check it points at this game
const qr=await host.$('.qr');const png=PNG.sync.read(await qr.screenshot());const dec=jsQR(new Uint8ClampedArray(png.data),png.width,png.height);
console.log('QR decodes to:',dec&&dec.data);check(dec&&dec.data.endsWith('#'+code),'QR points at #'+code);
const phones=[];
const p0=await mk(390,844,'Mei',BASE);await sleep(1500);await p0.fill('#gcode',code.toLowerCase());await p0.click('#cf button');await sleep(3500);phones.push(p0);
for(const n of ['Jordan','Ava','NameOnly','Nothing'])phones.push(await mk(390,844,n,BASE+'#'+code));
await sleep(3500);
const plan=[['Mei',0],['Jordan',1],['Ava',-2]];
for(let i=0;i<3;i++){const p=phones[i];await p.fill('#nick',plan[i][0]);await p.click('.pick button[data-k="'+plan[i][1]+'"]');await p.click('#jf button[type=submit]');}
await phones[3].fill('#nick','Lin');await phones[3].dispatchEvent('#nick','input'); // typed a name, never picked a faction or pressed join
await sleep(4000);
const hdr=await host.textContent('#pcount');console.log('host header:',hdr,'| onsite:',(await host.textContent('.onsite')).replace(/\s+/g,' '));
check(hdr==='5','header counts joined + still choosing (5)');
await host.screenshot({path:S+'lobby.png'});
await host.click('#adv');await sleep(3000);
for(const i of [3,4])console.log('auto-assigned phone',i,':',(await phones[i].textContent('.band .who')).replace(/\s+/g,' '));
const st=p=>p.evaluate(()=>{const g=gameState();return {id:g.P.id,n:g.P.n,p:g.P.p,c:g.P.c,w:g.P.w,bp:g.P.bp,joined:g.P.joined}});
const hst=()=>host.evaluate(()=>{const g=gameState(),H=g.H;return {board:H.board,bstart:H.bstart,own:H.own,ns:H.ns,ph:H.ph,win:H.win,wins:H.wins,top:payload().top,pod:(H.pod||[]).map(x=>[x.id,x.n,x.v,x.dr]),draw:H.draw,pd:H.podDone,rv:H.rv}});
const play=async ms=>{const end=Date.now()+ms;while(Date.now()<end){for(const p of phones){const o=await p.$$('button.opt:not([disabled])');if(o.length){await o[Math.floor(Math.random()*o.length)].click().catch(()=>{})}else{const x=await p.$('#nxt:not([disabled])');if(x)await x.click().catch(()=>{})}}await sleep(300)}};
const agree=async label=>{const h=await hst();let ok=true;for(const p of phones){const s=await st(p);const b=h.board[s.id];if(!b||b.p!==s.p||b.c!==s.c||b.w!==s.w){ok=false;console.log('   mismatch',s,b)}}check(ok,label+': phone points/right/wrong match host board');return h};
for(let bt=1;bt<=3;bt++){
  let n=0;while(await host.$('.deckbar')){if(n<20)await host.screenshot({path:S+'slide'+bt+'-'+n+'.png'});n++;await host.click('#adv');await sleep(350)}
  console.log('battle',bt,'slides shown',n);await sleep(2500);
  await play(5000);
  if(bt===2){ // reload Jordan mid-battle: should rejoin by itself with the same score
    const before=await st(phones[1]);await phones[1].reload();await sleep(6000);const after=await st(phones[1]);
    console.log(' reload: before',before.p,before.c,before.w,'after',after.p,after.c,after.w,'joined',after.joined);
    check(after.joined&&after.p===before.p&&after.c===before.c&&after.w===before.w&&after.bp===before.bp,'reloaded phone kept its score and rejoined');
    check(!!(await phones[1].$('button.opt, #nxt, .stats')),'reloaded phone is back in the battle');
  }
  await play(4000);
  await sleep(2000);
  console.log(' host sees',await host.evaluate(()=>Object.values(hostAll()).map(p=>p.n+':'+p.s+':'+p.c+'/'+p.w+':'+p.p).join(' ')));
  await host.click('#adv');await sleep(3000);
  const h=await agree('recap '+bt);
  let ok=true;for(const p of phones){const s=await st(p);if(h.board[s.id].p-(h.bstart[s.id]||0)!==s.bp){ok=false;console.log('   battle pts mismatch',s.n,s.bp,h.board[s.id].p-(h.bstart[s.id]||0))}}
  check(ok,'recap '+bt+': phone battle points match host "Best this battle" basis');
  console.log(' recap lead:',await host.textContent('.lead'),'| best:',(await host.textContent('.rail .box:nth-child(2)')).replace(/\s+/g,' '),'| phone:',(await phones[1].textContent('.pbody')).replace(/\s+/g,' ').slice(0,120));
  await host.screenshot({path:S+'recap'+bt+'.png'});
  if(bt<3)check(await host.$('#endg')!==null,'recap '+bt+' has End game');
  await host.click('#adv');await sleep(2500);
}
// final: step 1
let h=await agree('end');
const rank=Object.values(h.board).sort((a,b)=>b.p-a.p||b.c-a.c||a.n.localeCompare(b.n));
check(JSON.stringify(h.top)===JSON.stringify(rank.slice(0,5).map(b=>[b.n,b.p,b.s])),'phones get the same top-5 order as host');
await sleep(800);await host.screenshot({path:S+'end1-mid.png'});await sleep(6000);
h=await hst();console.log('end step1 host:',(await host.textContent('.final')).replace(/\s+/g,' ').slice(0,220));
const scorers=rank.filter(b=>b.p>0),pv=h.pod.map(x=>x[2]);
check(h.pod.length===Math.min(3,scorers.length)&&pv.every((v,i)=>v===scorers[i].p),'podium = top 3 point totals ('+pv.join(', ')+')');
check(h.pd===1,'podium reveal finished');
const podAgree=async label=>{const hp=JSON.stringify((await hst()).pod.map(x=>x[0]));let ok=true;for(const p of phones){const pp=await p.evaluate(()=>JSON.stringify((gameState().P.hs.pod||[]).map(x=>x[3])));if(pp!==hp){ok=false;console.log('   phone pod',pp,'host',hp)}}check(ok,label+': phones and host agree on the podium');return JSON.parse(hp)};
const podIds=await podAgree('game 1');
for(const p of phones){const s1=await st(p),pl=podIds.indexOf(s1.id),tx=(await p.textContent('.pbody')).replace(/\s+/g,' ');if(pl>=0){console.log(' phone',s1.n,':',tx.slice(0,60));check(tx.includes('You placed '+['1st','2nd','3rd'][pl]),s1.n+' sees "You placed '+['1st','2nd','3rd'][pl]+'"')}}
await host.screenshot({path:S+'end1.png'});
// host reload during the end: same podium, no new draw, no replay
await host.reload();await sleep(6000);const hr=await hst();
check(hr.ph==='end'&&!hr.rv&&JSON.stringify(hr.pod.map(x=>x[0]))===JSON.stringify(podIds)&&!(await host.$('.podium.wait')),'host reload keeps the same podium without replaying');
await host.keyboard.press('Enter');await sleep(2500);
h=await hst();
const fc=[...Array(h.ns).keys()].map(k=>({k,n:h.own.filter(v=>v===k).length,c:Object.values(h.board).filter(b=>b.s===k).reduce((a,b)=>a+b.c,0)})).sort((a,b)=>b.n-a.n||b.c-a.c||a.k-b.k);
console.log('faction provinces/right:',fc.map(x=>x.k+':'+x.n+'/'+x.c).join(' '),'| host wins',h.wins);
check(h.wins[0]===fc[0].k&&h.win===fc[0].k,'winner is most provinces, right answers break ties');
console.log('end step2 host:',(await host.textContent('.final')).replace(/\s+/g,' ').slice(0,220));
const ph2=(await phones[0].textContent('.pbody')).replace(/\s+/g,' ');console.log('end step2 phone:',ph2.slice(0,90));
const wname=await host.evaluate(()=>{const H=gameState().H;return H.wins.map(k=>['Qin','Chu','Qi','Zhao','Yan','Wei'][k])});
check(ph2.includes(wname[0]),'phone shows the winning faction');
await host.screenshot({path:S+'end2.png',fullPage:true});await phones[4].screenshot({path:S+'phone-end.png'});
// tie rules, checked on the real function
const ties=await host.evaluate(()=>{const b={a:{s:0,c:5},b:{s:1,c:7},c:{s:2,c:1}};
  return [factionRank([0,0,1,1,2],3,b).wins,factionRank([0,0,1,1,2],3,{a:{s:0,c:5},b:{s:1,c:5}}).wins,factionRank([0,0,0,1,1],3,b).wins]});
console.log('tie cases',JSON.stringify(ties));check(JSON.stringify(ties)==='[[1],[0,1],[0]]','ties: right answers break, full tie is shared');
// second game with the same players
await host.click('#again');await sleep(3500);
const lob=(await phones[2].textContent('.pbody')).replace(/\s+/g,' ');console.log('new game phone:',lob.slice(0,80));
check(/You're with/.test(lob),'phones went back to the lobby');
check((await st(phones[2])).p===0,'phone score reset for the new game');
await host.click('#bots');await sleep(500);
await host.click('#adv');await sleep(2500);
check(!!(await host.$('.deckbar')),'slides again');
await host.click('#endg');await sleep(300);check(!!(await host.$('.confirm #endy')),'End game asks in-page');
await host.click('#endn');await sleep(300);check(!!(await host.$('.deckbar'))&&!(await host.$('.confirm')),'Keep playing cancels');
while(await host.$('.deckbar'))await host.click('#adv'),await sleep(350);
await sleep(2500);await play(4000);
// force a tie: 2 clear leaders, 5 tied for 3rd (demo players)
await host.evaluate(()=>{const H=gameState().H;H.bots.forEach((b,i)=>{b.next=1e15;b.g=H.g;b.p=i===0?7000:i===1?6000:i<7?5000:100;b.c=b.p/100|0})});
await sleep(1500);
await host.click('#endg');await sleep(300);await host.click('#endy');await sleep(3200); // 2 s of "huss huss huss" first
await host.screenshot({path:S+'draw-mid.png'});
check(!!(await host.$('.jar.tumble')),'name jar is drawing');
console.log(' tie line:',(await host.textContent('.jarbox .sub')).trim());
await sleep(1500);await host.screenshot({path:S+'draw-pop.png'});
await sleep(4500);await host.screenshot({path:S+'draw-podium.png'});
h=await agree('ended early');
check(h.ph==='end'&&!!(await host.$('.podium')),'End game goes straight to final results');
console.log(' podium',JSON.stringify(h.pod.map(x=>x[1]+':'+x[2]+(x[3]?' (drawn)':''))),'draw',h.draw&&h.draw.names.length,'tied, need',h.draw&&h.draw.need);
check(h.pod[0][0]==='bot0'&&h.pod[1][0]==='bot1'&&h.pod[2][3]===1&&h.draw&&h.draw.need===1&&h.draw.names.length===5&&h.draw.ids.includes(h.pod[2][0]),'2 clear leaders, 3rd drawn from the 5 tied');
await podAgree('forced tie');
const pe=(await phones[0].textContent('.pbody')).replace(/\s+/g,' ');console.log('ended-early phone:',pe.slice(0,120));check(/Final scores/.test(pe)&&/drawn at random/.test(pe),'phones show the final screen and the draw');
await phones[0].screenshot({path:S+'phone-podium.png'});
const pc=await host.evaluate(()=>{const r=(n,v)=>Array.from({length:n},(x,i)=>({id:'x'+i,n:'P'+i,s:0,v}));
  const a=podiumOf(r(7,300)),b2=podiumOf(r(2,100)),c=podiumOf(r(4,0)),d=podiumOf([...r(1,500),...r(2,300).map(x=>({...x,id:'y'+x.id})),...r(3,100).map(x=>({...x,id:'z'+x.id}))]);
  return [a.pod.length,a.pod.every(x=>x.dr),a.draw.need,b2.pod.length,!!b2.draw,c.pod.length,d.pod.map(x=>x.v).join('/'),!!d.draw]});
console.log('podium cases',JSON.stringify(pc));check(JSON.stringify(pc)==='[3,true,3,2,false,0,"500/300/300",false]','podium edge cases: 7-way tie draws 3, 2 players, nobody scored, fitting tie');
await host.click('#adv');await sleep(2500);await host.screenshot({path:S+'early-end2.png'});
check(/wins|share/.test(await phones[3].textContent('.pbody')),'phones show the reveal');
await host.click('#back');await sleep(1500);
check(!!(await host.$('#host'))&&!(await host.$('.final')),'Exit host mode returns to the join screen');
console.log('errors',errs);console.log(fails.length?'FAILED: '+fails.join('; '):'ALL CHECKS PASSED');
await b.close();process.exit(fails.length||errs.length?1:0)})().catch(e=>{console.error('FAIL',e);process.exit(1)});
