const GT=require('../core.js');const T=GT.TUNINGS.standard.midi;
const ev=[[45],[52],[57,60,64]].map((n,i)=>{const e={t:i*0.6,notes:n,id:i};e.cands=GT.candidates(n,T,0,19);return e});GT.solve(ev);
const m=GT.buildScore(ev,{bpm:100,t0:0});require('fs').writeFileSync('/tmp/claude-0/s/534368824132/scratchpad/t.musicxml',GT.musicXML(m,T,0,100,'t'));
