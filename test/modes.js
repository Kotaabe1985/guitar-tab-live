const { chromium } = require('playwright'); const http=require('http'),fs=require('fs');
const [mode,level]=[process.argv[2],+process.argv[3]||0];
const srv=http.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end(fs.readFileSync('/home/user/guitar-tab-live/index.html'))}).listen(8768,async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await b.newPage();
 p.on('pageerror',e=>console.log('PAGEERR',e.message));
 await p.addInitScript((a)=>{window.__demoNoise=a[0];window.__demoKind=a[1]},[level,process.argv[4]||'']);await p.goto('http://localhost:8768/');await p.selectOption('#mode',mode);await p.click('#btnDemo');await p.waitForTimeout(16500);
 const r=await p.evaluate(()=>GTApp.events.map(e=>(e.label?e.label+':':'')+e.notes.map(GT.noteName).join('+')+'@'+e.chosen.assign.map(a=>a.s+':'+a.fret).join(',')));
 console.log(mode,'noise',level,'events',r.length+'\n'+r.join('  '));await b.close();srv.close();});
