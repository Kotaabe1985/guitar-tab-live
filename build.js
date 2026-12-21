const fs=require('fs');
let h=fs.readFileSync('index.src.html','utf8');
h=h.replace('/*CORE*/',()=>fs.readFileSync('core.js','utf8')).replace('/*APP*/',()=>fs.readFileSync('app.js','utf8'));
fs.writeFileSync('index.html',h);console.log('built',h.length);
