const { chromium } = require('playwright'); const http=require('http'),fs=require('fs');
const level=+process.argv[2]||0.01;
const srv=http.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end(fs.readFileSync('/home/user/guitar-tab-live/index.html'))}).listen(8767,async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await b.newPage();
 await p.addInitScript((n)=>{window.__demoNoise=n},level);await p.goto('http://localhost:8767/');await p.click('#btnDemo');await p.waitForTimeout(16500);
 const r=await p.evaluate(()=>GTApp.events.map(e=>e.notes.map(GT.noteName).join('+')+'@'+e.chosen.assign.map(a=>a.s+':'+a.fret).join(',')));
 console.log('noise',level,'events',r.length,'(clean=19)\n'+r.join('  '));await b.close();srv.close();});
