const GT=require('../core.js');const sr=48000;const T=GT.TUNINGS.standard.midi;
const set={C:[48,52,55,60,64],Am:[45,52,57,60,64],Em:[40,47,52,55,59,64],G:[43,47,50,55,59,67],D:[50,57,62,66],F:[41,48,53,57,60,65],A:[45,52,57,61,64],E:[40,47,52,56,59,64],Dm:[50,57,62,65],G7:[43,47,50,55,59,65],Bm:[47,54,59,62,66],A7:[45,52,55,61,64],Cmaj7:[48,52,55,59,64]};
let ok=0;
for(const[k,ms]of Object.entries(set)){
 for(const nz of [0,0.01]){
  const sig=GT.synth([{t:0,midis:ms,dur:1.5,strum:0.012}],sr,1.6); if(nz)for(let i=0;i<sig.length;i++)sig[i]+=nz*(Math.random()*2-1)*1.7;
  const w=sig.slice(Math.floor(.2*sr),Math.floor(.2*sr)+8192);const r=GT.chordFromAudio(w,sr);
  const sh=r&&GT.chordShape(r.tones,r.root,T,0,12);
  const good=r&&r.name===k; ok+=good?1:0;
  console.log((good?'PASS ':'FAIL ')+k.padEnd(6)+'noise'+nz,'->',r&&r.name,sh?[0,1,2,3,4,5].map(s=>{const x=sh.assign.find(a=>a.s===s);return x?x.fret:'x'}).join(','):'-');
 }}
console.log(ok+'/'+2*Object.keys(set).length);
