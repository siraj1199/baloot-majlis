const T=require('./table.js'),A=require('assert');let n=0;
for(let k=0;k<150;k++){const tb=T.newTable([true,true,true,true],0,k%2===0);for(let i=0;i<60;i++){const g=tb.g,v=T.spectate(g);n++;
 if(g.phase!=='sawa')A(v.hands.flat().every(c=>c===-1));A(!v.have&&v.baloot===-1&&!v.balSaid&&!v.manual);
 // everything a watcher gets must be the same when hidden cards are swapped between the hands
 if(['bid','dbl','play'].includes(g.phase)){const h=JSON.parse(JSON.stringify(g)),a=h.hands[0],b=h.hands[1];if(a.length&&b.length&&!h.proj?.some(x=>x.length)){[a[0],b[0]]=[b[0],a[0]];A.deepEqual(T.spectate(h),v)}}
 const p=T.pending(tb);if(p)p.run();else for(const s of [0,1,2,3])T.act(tb,s,{k:'ok'})}}console.log('watcher learns nothing hidden,',n,'views')
