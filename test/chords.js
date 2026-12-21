const GT=require('../core.js');const sr=48000;const T=GT.TUNINGS.standard.midi;
const set={C9:[48,52,58,62,64],Cmaj9:[48,52,55,59,62],Am9:[45,55,60,64,71],E7s9:[52,56,62,67],Cdim7:[48,54,57,63],Caug:[48,52,56,60,64],Dm7:[50,57,60,65],Bm7b5:[47,53,57,62],Gsus4:[43,48,50,55,60,67],Dsus2:[50,57,62,64],A6:[45,52,57,61,66],Em9:[40,47,50,55,66],C:[48,52,55,60,64],Am:[45,52,57,60,64],Em:[40,47,52,55,59,64],G:[43,47,50,55,59,67],D:[50,57,62,66],F:[41,48,53,57,60,65],A:[45,52,57,61,64],E:[40,47,52,56,59,64],Dm:[50,57,62,65],G7:[43,47,50,55,59,65],Bm:[47,54,59,62,66],A7:[45,52,55,61,64],Cmaj7:[48,52,55,59,64]};
let ok=0;
for(const[k,ms]of Object.entries(set)){
 for(const nz of [0,0.01]){
  const sig=GT.synth([{t:0,midis:ms,dur:1.5,strum:0.012}],sr,1.6); if(nz)for(let i=0;i<sig.length;i++)sig[i]+=nz*(Math.random()*2-1)*1.7;
  const w=sig.slice(Math.floor(.2*sr),Math.floor(.2*sr)+8192);const r=GT.chordFromAudio(w,sr);
  const sh=r&&GT.chordShape(r.tones,r.root,T,0,12,r.root,r.optional);
  const want=k.replace('E7s9','E7#9').replace('Gsus4','Gsus4');const good=r&&r.name===want; ok+=good?1:0;
  console.log((good?'PASS ':'FAIL ')+k.padEnd(6)+'noise'+nz,'->',r&&r.name,sh?[0,1,2,3,4,5].map(s=>{const x=sh.assign.find(a=>a.s===s);return x?x.fret:'x'}).join(','):'-');
 }}
console.log(ok+'/'+2*Object.keys(set).length);
