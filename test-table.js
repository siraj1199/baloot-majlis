const A=require('assert'),T=require('./table.js');let n={hands:0,qaid:0,bad:0,sawa:0,holds:0,over:0};const t0=Date.now(),R=k=>Math.random()*k|0;
while(Date.now()-t0<14000){
  const occ=[true,Math.random()<.5,Math.random()<.5,Math.random()<.5],tb=T.newTable(occ,0,Math.random()<.6);let guard=0;
  for(;guard<4000;guard++){const g=tb.g;
    for(let s=0;s<4;s++){const v=JSON.parse(JSON.stringify(T.view(g,s))),txt=JSON.stringify(v);
      // nothing hidden may leak: other hands, the undealt deck, who cheated, other people's projects
      A(!/"bad"|"deck"/.test(txt));A(!v.st||g.phase==='over');A.deepEqual(v.hands[0],g.hands[s]);
      for(let i=1;i<4;i++){const p=(s+i)%4;A.equal(v.hands[i].length,g.hands[p].length);if(g.phase==='sawa'||g.hold===s)A.deepEqual(v.hands[i],g.hands[p]);else A(v.hands[i].every(c=>c===-1))}
      A.deepEqual(v.proj.slice(1),[[],[],[]]);for(let i=0;i<4;i++){const p=(s+i)%4;if(v.open[i].length){n.open=(n.open||0)+1;A(g.tricks.length===1&&g.hands[p].length===6&&(p&1)===g.projTeam);A.deepEqual(v.open[i],g.proj[p])}}
      A.equal(v.score[0],g.score[s&1]);
      if(v.have&&v.have[0])A(v.have[0].every(x=>x.cards.every(c=>g.hands[s].includes(c)||g.played.includes(c))))}
    // garbage and out-of-turn requests must change nothing
    const before=JSON.stringify(g),s=R(4),other=(g.turn+1+R(3))%4;
    for(const a of [null,5,{k:'x'},{k:'bid',i:0},{k:'play',c:g.hands[other][0]},{k:'claim'},{k:'bid',i:'__proto__'},{k:'qaid',i:99,p:1,type:'suit'},{k:'qaid',i:0,p:0,type:'constructor'}])
      if(!T.act(tb,other,a))n.bad++;else A.fail(JSON.stringify(a));
    A.equal(JSON.stringify(g),before);
    if(g.phase==='over'){n.over++;break}
    const p=g.turn;let a=null;
    if(g.phase==='done'){n.hands++;if(g.result.q)n.qaid++;[0,1,2,3].forEach(s=>occ[s]&&T.act(tb,s,{k:'ok'}))}
    else if(g.phase==='sawa'){n.sawa++;const f=[0,1,2,3].find(q=>occ[q]&&((q^g.sawa.p)&1));if(f!==undefined)a=[f,{k:Math.random()<.5?'ok':'no'}]}
    else if(g.cut&&g.tricks.length&&Math.random()<.03){n.holds++;A(T.act(tb,s,{k:'hold',on:true}));A(!T.act(tb,(s+1)%4,{k:'ok'}));if(Math.random()<.5){A(!T.act(tb,s,{k:'hold',on:false}));A(!T.act(tb,s,{k:'play',c:g.hands[s][0]}));tb.holdAt=1;const q=T.pending(tb);A.equal(q.ms,0);q.run();A(g.result.q.type==='none'&&g.result.out[s&1]===0&&g.result.out[1-(s&1)]>0);continue}else a=[s,{k:'qaid',i:0,p:(s+1)%4,type:'suit'}]}
    else if(occ[p]&&(g.phase==='bid'||g.phase==='dbl'))a=[p,{k:'bid',i:R(3)}];
    else if(occ[p]&&g.phase==='play'){const h=g.hands[p];
      if(h.length===8&&g.have[p].length)A(T.act(tb,p,{k:'decl',n:g.have[p][0].name}));
      const L=h.filter(c=>g.cut||legal(h,g.trick,g.t,p,g.lock).includes(c));a=[p,{k:'play',c:L[R(L.length)]}]}
    if(a&&T.act(tb,...a))continue;
    const q=T.pending(tb);A(q,g.phase);q.run();
  }
  A(guard<4000,'stuck');
}
console.log(n);
