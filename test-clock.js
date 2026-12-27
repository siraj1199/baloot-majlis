const T=require('./table.js'),A=require('assert');let now=1e6;Date.now=()=>now;
const t=T.newTable([true,true,true,false],0,false);t.g.dealer=3;t.g.turn=0;let m=0;
A.equal(T.pending(t).ms,11000);now+=6000;T.act(t,1,{k:'bid',i:0});t.hum[2]=false;A.equal(T.pending(t).ms,5000);   // others cannot extend my time
const step=()=>{const p=T.pending(t);now+=p.ms;p.run()};
// only seat 1 never answers; the others play at once
let n=0;for(;n<400&&!T.kicked(t).length;n++){const g=t.g,p=g.turn;
 if(['bid','dbl','play'].includes(g.phase)&&p!==1&&t.occ[p]){const L=g.phase==='play'?g.hands[p].map(c=>({k:'play',c})):[{k:'bid',i:g.phase==='bid'&&!g.bid?0:9},{k:'bid',i:1},{k:'bid',i:0}];A(L.some(a=>T.act(t,p,a)));A.equal(t.miss[p],0)}else step()}
A.deepEqual(T.kicked(t),[1]);t.occ[1]=t.hum[1]=false;if(['bid','dbl','play'].includes(t.g.phase)&&t.g.turn===1)A.equal(T.pending(t).ms,800);
t.miss=[2,0,0,0];while(!(t.g.phase==='play'&&t.g.turn===0)){if(t.g.turn===0)T.act(t,0,{k:'bid',i:1})||T.act(t,0,{k:'bid',i:0});if(!(t.g.phase==='play'&&t.g.turn===0))step()}
t.g.hands[0].some(c=>T.act(t,0,{k:'play',c}));A.equal(t.miss[0],0);console.log('clock rules ok, kicked after',n,'steps')
