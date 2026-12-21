const { chromium } = require('playwright'); const http=require('http'),fs=require('fs');
const srv=http.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end(fs.readFileSync('/home/user/guitar-tab/index.html'))}).listen(8766,async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await b.newPage();
 await p.addInitScript(()=>{window.__flux=[]});await p.goto('http://localhost:8766/');await p.click('#btnDemo');await p.waitForTimeout(16000);
 const r=await p.evaluate(()=>({f:window.__flux.filter(x=>x[0]>0.5&&x[0]<4.6).filter(x=>x[1]>8),ev:GTApp.events.map(e=>[+e.t.toFixed(2),e.notes.map(GT.noteName).join('+')])}));
 console.log(r.f.map(x=>x.join(':')).join(' '));console.log(JSON.stringify(r.ev.slice(0,12)));await b.close();srv.close();});
