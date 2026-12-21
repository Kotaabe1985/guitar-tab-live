const { chromium } = require('playwright');
const http = require('http'), fs = require('fs');
const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); r.end(fs.readFileSync('/home/user/guitar-tab-live/index.html')); }).listen(8765, async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 430, height: 932 }, deviceScaleFactor: 2 });
  p.on('pageerror', (e) => console.log('PAGEERR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('CONSOLE', m.text()));
  await p.goto('http://localhost:8765/');
  await p.addInitScript(()=>{window.__flux=[]}); await p.goto('http://localhost:8765/'); await p.click('#btnDemo');
  await p.waitForTimeout(5100);
  await p.screenshot({ path: '/tmp/claude-0/s/534368824132/scratchpad/mid.png' });
  await p.waitForTimeout(9000);
  const r = await p.evaluate(() => ({ ev: GTApp.events.map((e) => e.notes.map(GT.noteName).join('+') + '@' + e.chosen.assign.map((a) => a.s + ':' + a.fret).join(',')), run: GTApp.running }));
  console.log(JSON.stringify(r, null, 1));
  console.log(await p.evaluate(() => GT.asciiTab(GTApp.measures(), GT.TUNINGS.standard.midi)));
  await p.screenshot({ path: '/tmp/claude-0/s/534368824132/scratchpad/end.png', fullPage: true });
  await b.close(); srv.close();
});
