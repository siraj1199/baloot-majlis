const E=require('./engine.js'),A=require('assert');
let tS=0,tH=0;for(let c=0;c<32;c++){tS+=E.pt(c,-1);tH+=E.pt(c,0)}A.equal(tS,120);A.equal(tH,152);
for(let x=0;x<=130;x++)A.equal(E.toGame(x,-1)+E.toGame(130-x,-1),26,'sun '+x);
A.equal(E.toGame(65,0),6);A.equal(E.toGame(66,0),7);
A.deepEqual(E.legal([8,16],[{p:1,c:7}],1,0),[8]);          // must cut
A.equal(E.legal([8,16],[{p:2,c:7}],1,0).length,2);        // partner winning: free
A.deepEqual(E.legal([0,4],[{p:1,c:2}],0,0),[4]);          // must go over in trump
A.equal(E.projects([7,15,23,31,0,1,2,8],-1).map(x=>x.name).join(),'أربعمية,سرا');
A.equal(E.projects([7,6,5,4,8,16,24,9],0)[0].name,'خمسين');
const st={hands:0,redeal:0,sun:0,hokum:0,made:0,lost:0,kaboot:0},sc=[0,0];let slow=0;const N=+process.argv[2];
for(let i=0;i<N;i++){const g=E.newGame();let guard=0;g.smart=i<N;
 while(g.phase!=='over'){A(guard++<9000);
  if(g.phase==='bid'){const t=Date.now();E.doBid(g,E.rateBids(g,30)[0]);slow=Math.max(slow,Date.now()-t);if(g.phase==='play')st[g.t<0?'sun':'hokum']++}
  else if(g.phase==='redeal'){st.redeal++;E.deal(g)}
  else if(g.phase==='play'){const p=g.turn,L=E.legal(g.hands[p],g.trick,g.t,p);A(L.length);
   const c=p&1?L[Math.random()*L.length|0]:E.rate(g,15)[0].c;A(L.includes(c));A(E.why(g,c));E.play(g,c)}
  else if(g.phase==='trick')E.endTrick(g);
  else{st.hands++;st[g.result.kind]++;A.equal(g.pts[0]+g.pts[1],g.t<0?130:162);A(g.result.out.every(Number.isInteger),JSON.stringify(g.result));E.deal(g)}}
 sc[g.score[0]>g.score[1]?0:1]++}
console.log(st,'AI vs random wins',sc,'max bid ms',slow);
const g=E.newGame();while(g.phase!=='play'){if(g.phase==='redeal')E.deal(g);else E.doBid(g,E.rateBids(g)[0])}
let t=Date.now();E.rate(g);console.log('move ms',Date.now()-t);
