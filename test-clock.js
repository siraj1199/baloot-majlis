const T=require('./table.js'),A=require('assert');let now=1e6;Date.now=()=>now;
const t=T.newTable([true,true,true,false],0,false);t.g.dealer=3;t.g.turn=0;t.intro=3000;
A.equal(T.pending(t).ms,14000);now+=3000;A.equal(T.pending(t).ms,11000);now+=6000;T.act(t,1,{k:'bid',i:0});t.hum[2]=false;A.equal(T.pending(t).ms,5000);   // others cannot extend my time
const step=(t)=>{const p=T.pending(t);now+=p.ms;p.run()},live=g=>['bid','dbl','play'].includes(g.phase);
const move=(t,p)=>{const g=t.g,L=g.phase==='play'?g.hands[p].map(c=>({k:'play',c})):[{k:'bid',i:g.phase==='bid'&&!g.bid?0:9},{k:'bid',i:1},{k:'bid',i:0}];A(L.some(a=>T.act(t,p,a)));A.equal(t.miss[p],0)};
// only seat 1 never answers; the others play at once
const until=(t,f)=>{let n=0;for(;n<2000&&!f();n++){const g=t.g,p=g.turn;if(live(g)&&p!==1&&t.occ[p])move(t,p);else step(t)}A(f());return n};
until(t,()=>t.rest[1]);const at=now;A.equal(t.miss[1],3);A.deepEqual(T.kicked(t),[]);A.equal(T.restLeft(t,1),60000);A.equal(T.restLeft(t,0),0);
if(live(t.g)&&t.g.turn===1)A.equal(T.pending(t).ms,800);
// he comes back in time: his clock runs again
const c=JSON.parse(JSON.stringify(t));A(T.act(c,1,{k:'here'}));A.equal(T.restLeft(c,1),0);A.equal(c.miss[1],0);until(c,()=>live(c.g)&&c.g.turn===1);A.equal(T.pending(c).ms,11000);
// he does not: out after exactly a minute, even while everybody waits for somebody else
until(t,()=>live(t.g)&&t.g.turn===0);now=at+59000;t.at=now;A.equal(T.pending(t).ms,1000);step(t);A.deepEqual(T.kicked(t),[1]);
t.occ[1]=t.hum[1]=false;A.deepEqual(T.kicked(t),[]);
t.miss=[2,0,0,0];until(t,()=>t.g.phase==='play'&&t.g.turn===0);t.miss[0]=2;move(t,0);
// other speeds
const f=T.newTable([true,true,true,true],0,false,5);A.equal(T.pending(f).ms,6000);
const z=T.newTable([true,true,true,true],0,false,0);z.g.turn=0;A.equal(T.pending(z),null);A.equal(T.turnLeft(z),0);z.hum[0]=false;A.equal(T.pending(z).ms,30000);
z.hum[0]=true;z.rest[2]=now+5000;A.equal(T.pending(z).ms,5000);z.g.phase='over';A.equal(T.pending(z),null);
const old=T.newTable([true,true,true,true],0,false);delete old.rest;delete old.secs;A.equal(T.pending(old).ms,11000);   // a table saved by the version before
console.log('clock rules ok')
