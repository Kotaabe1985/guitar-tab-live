const { chromium } = require('playwright'); const http=require('http'),fs=require('fs');
const srv=http.createServer((q,r)=>{r.setHeader('content-type','text/html');r.end(fs.readFileSync('/home/user/guitar-tab-live/index.html'))}).listen(8769,async()=>{
 const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const p=await b.newPage({viewport:{width:430,height:932}});
 p.on('pageerror',e=>console.log('PAGEERR',e.message));p.on('dialog',d=>d.accept('テスト保存'));
 await p.goto('http://localhost:8769/');await p.selectOption('#mode','mono');await p.click('#btnDemo');await p.waitForTimeout(16500);
 console.log('events',await p.evaluate(()=>GTApp.events.length));
 await p.click('#btnSave');console.log('saved options',await p.evaluate(()=>document.querySelectorAll('#saved option').length));
 await p.click('#btnPlay');await p.waitForTimeout(2500);
 console.log('stat',await p.textContent('#pstat'),'| note',await p.textContent('#note'),'| playId',await p.evaluate(()=>GTApp.playId));
 await p.screenshot({path:'/tmp/claude-0/s/534368824132/scratchpad/play.png'});
 await p.click('#btnPlay');console.log('after stop',JSON.stringify(await p.textContent('#btnPlay')));
 await p.click('#btnClear');console.log('cleared',await p.evaluate(()=>GTApp.events.length));
 await p.selectOption('#saved','0');await p.click('#btnLoad');console.log('loaded',await p.evaluate(()=>GTApp.events.length));
 await p.selectOption('#psrc','synth');await p.click('#btnPlay');await p.waitForTimeout(1500);console.log('reload play',await p.textContent('#pstat'));await p.click('#btnPlay');await p.click('#btnClear');await p.click('#btnDemo');await p.waitForTimeout(16500);await p.selectOption('#psrc','audio');await p.click('#btnPlay');await p.waitForTimeout(2000);console.log('audio play',await p.textContent('#pstat'),await p.evaluate(()=>GTApp.audio.chunks.length));
 await b.close();srv.close();});
