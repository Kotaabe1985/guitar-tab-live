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

// voicing follows what is heard
const T0=GT.TUNINGS.standard.midi;const vo={'C/E open':[40,48,55,60,64],'G barre 355433':[43,50,55,59,62,67],'F barre 133211':[41,48,53,57,60,65],'Am open':[45,52,57,60,64],'G open 320003':[43,47,50,55,59,67],'D/F# 200232':[42,50,57,62,66]};
const fretsOf=(ms)=>ms.map(m=>{for(let s=0;s<6;s++){const f=m-T0[s];if(f>=0&&f<=12)return null}});
for(const[k,ms]of Object.entries(vo)){
 const sig=GT.synth([{t:0,midis:ms,dur:1.5,strum:0.012}],sr,1.6);const w=sig.slice(Math.floor(.2*sr),Math.floor(.2*sr)+8192);
 const r=GT.chordFromAudio(w,sr);const heard=GT.polyDetect(w,sr,{rel:0.3,abs:0.8,peakThr:0.15,minMidi:36,maxMidi:76}).map(x=>x.midi).filter(m=>r.tones.includes(m%12));
 const low=Math.min(...heard)%12;const sh=GT.chordShape(r.tones,r.root,T0,0,12,r.tones.includes(low)?low:r.root,r.optional,heard);
 const got=sh.assign.map(a=>a.midi).sort((a,b)=>a-b);const want=ms.slice().sort((a,b)=>a-b);
 const same=got.join()===want.join();console.log((same?'PASS ':'DIFF ')+k.padEnd(18),r.name.padEnd(5),'heard',heard.map(GT.noteName).join(' '),'-> frets',[0,1,2,3,4,5].map(s=>{const x=sh.assign.find(a=>a.s===s);return x?x.fret:'x'}).join(','));
}
