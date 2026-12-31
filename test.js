const E=require('./engine.js'),A=require('assert');
let tS=0,tH=0;for(let c=0;c<32;c++){tS+=E.pt(c,-1);tH+=E.pt(c,0)}A.equal(tS,120);A.equal(tH,152);
for(let x=0;x<=130;x++)A.equal(E.toGame(x,-1)+E.toGame(130-x,-1),26,'sun '+x);
A.equal(E.toGame(65,0),6);A.equal(E.toGame(66,0),7);
A.deepEqual(E.legal([8,16],[{p:1,c:7}],1,0),[8]);          // must cut
A.equal(E.legal([8,16],[{p:2,c:7}],1,0).length,2);        // partner winning: free
A.deepEqual(E.legal([0,4],[{p:1,c:2}],0,0),[4]);          // must go over in trump
A.equal(E.projects([7,15,23,31,0,1,2,8],-1).map(x=>x.name).join(),'أربعمية,سرا');
A.equal(E.projects([7,6,5,4,8,16,24,9],0)[0].name,'خمسين');
// doubled scoring: [mult, points for buyers' side, expected]
const S=(o,sc=[0,0])=>{const g={t:0,buyer:0,dealer:3,mult:1,won:[4,4],proj:[[],[],[],[]],projTeam:-1,baloot:-1,hist:[],score:sc,...o};E.score(g);return g};
A.deepEqual(S({mult:2,pts:[100,62]}).score,[32,0]);A.deepEqual(S({mult:4,pts:[80,82]}).score,[0,44]);
A.deepEqual(S({mult:2,pts:[81,81]}).score,[32,0]);A.deepEqual(S({mult:3,pts:[81,81]}).score,[0,40]);
A.deepEqual(S({mult:3,pts:[100,62],projTeam:0,proj:[[{val:20}],[],[],[]]}).score,[44,0]);
{const has=(round,cnt,up)=>E.bidOptions({round,cnt,dealer:3,turn:cnt,up,bid:null}).some(o=>o.k==='ashkal');
 A(has(1,2,0)&&has(1,3,0)&&!has(1,1,0)&&!has(2,3,0)&&!has(1,3,7))}
// kaboot: 25 + own side's projects, undoubled; the other side's projects are lost
for(const m of [1,2,4]){const P=[[{val:20}],[],[],[]],K={mult:m,pts:[162,0],won:[8,0],proj:P,projTeam:0};
  A.deepEqual(S(K).score,[27,0]);A.deepEqual(S({...K,pts:[0,162],won:[0,8]}).score,[0,25])}
for(const [val,v] of [[50,42],[100,42]])A.deepEqual(S({mult:2,pts:[100,62],projTeam:0,proj:[[{val}],[],[],[]]}).score,[v,0]);
A.deepEqual(S({mult:3,pts:[100,62],projTeam:0,proj:[[{val:100}],[],[{val:20}],[]]}).score,[54,0]);
for(const [m,v] of [[2,36],[4,48]])A.deepEqual(S({mult:m,pts:[100,62],projTeam:0,proj:[[{val:20}],[],[],[]]}).score,[v,0]);A.deepEqual(S({mult:2,pts:[162,0],won:[8,0]}).score,[25,0]);A.deepEqual(S({mult:4,pts:[0,162],won:[0,8]}).score,[0,25]);
A.deepEqual(S({mult:2,pts:[100,62],baloot:1}).score,[32,2]);A.deepEqual(S({mult:2,t:-1,pts:[60,70]},[110,40]).score,[110,92]);
{const g=S({mult:5,pts:[100,62]},[10,140]);A.equal(g.phase,'over');A.deepEqual(g.score,[152,140])}
A.deepEqual(E.legal([0,8],[],0,0,true),[8]);A.deepEqual(E.legal([0,1],[],0,0,true),[0,1]);
// fouls: hearts led (8..15), spades trump
const H8=[{p:1,c:8}];
A.equal(E.foul([9,16],H8,0,0,false,16),'suit');A.equal(E.foul([2,16],H8,0,0,false,16),'cut');A.equal(E.foul([4,0],[{p:1,c:2}],0,0,false,0),'up');
A.equal(E.foul([0,16],[],0,0,true,0),'lock');A.equal(E.foul([9,16],H8,0,0,false,9),null);
{const mk=o=>({t:0,buyer:0,dealer:3,mult:1,lock:false,pts:[0,0],won:[0,0],proj:[[],[],[],[]],projTeam:-1,baloot:-1,hist:[],score:[0,0],tricks:[],trick:[{p:0,c:8},{p:1,c:16,bad:'suit'}],hands:[[],[9],[],[]],...o});
 let g=mk({});E.qaid(g,0,{i:0,p:1,type:'suit'});A.deepEqual(g.score,[16,0]);
 g=mk({});E.qaid(g,0,{i:0,p:1,type:'cut'});A.deepEqual(g.score,[0,16]);                 // guilty, but the wrong kind was named
 g=mk({mult:2,projTeam:1,proj:[[],[{val:20}],[],[]]});E.qaid(g,2,{i:0,p:1,type:'suit'});A.deepEqual(g.score,[36,0]);
 const S2=(h,by)=>{const g=mk({trick:[],tricks:[],hands:h,turn:0,phase:'play'});E.claim(g);E.answerSawa(g,by);return g.score};
 const good=[[7,15],[8,16],[17,18],[9,24]],bad=[[14,15],[8,16],[17,18],[9,4]];
 A.deepEqual(S2(good,1),[16,0]);A.deepEqual(S2(bad,1),[0,16]);A(S2(bad,null)[0]>0)}
{const g=E.newGame();Object.assign(g,{manual:true,dealer:3,bid:{p:1,t:0,to:1},up:0,ask:[],phase:'dbl',turn:1,buyer:1,taker:1,t:0,
  hands:[[15,14,13,7,6],[8,16,24,1,9],[2,17,25,10,18],[3,11,19,26,4]],deck:[31,23,30,12,5,28,21,22,20,27,29]});
 E.doDouble(g,{k:'pass'});A.equal(g.phase,'play');A.equal(g.proj[0].length,0);const had=g.have[0].filter(x=>x.name==='سرا').length;A(had>0);A(!E.declare(g,'أربعمية'));
 for(let i=0;i<had;i++)A(E.declare(g,'سرا'));A(!E.declare(g,'سرا'));A.equal(g.proj[0].length,had)}
// baloot (2): lost by the side that takes no trick, kept by the side that takes them all; a challenge hands it to the winner
for(const mult of [1,2]){A.deepEqual(S({mult,won:[8,0],pts:[162,0],baloot:1}).score,[25,0]);A.deepEqual(S({mult,won:[8,0],pts:[162,0],baloot:2}).score,[27,0]);A.deepEqual(S({mult,won:[0,8],pts:[0,162],baloot:0}).score,[0,25])}
for(const w of [0,1])for(const h of [0,1]){const g={t:0,buyer:0,dealer:3,mult:1,won:[2,1],pts:[30,20],proj:[[],[],[],[]],projTeam:-1,baloot:h,hist:[],score:[0,0]};E.score(g,w);A.deepEqual(g.score,w?[0,18]:[18,0])}
A.deepEqual(S({pts:[60,102],baloot:0}).score,[2,16]);                                       // an ordinary lost purchase: the holder keeps it
for(const said of [0,1]){const g=S({manual:true,baloot:0,balSaid:!!said,pts:[100,62]});A.deepEqual(g.score,[said?12:10,6])}
A.deepEqual(S({manual:true,baloot:2,pts:[100,62]}).score,[12,6]);                       // computer partner still says his own
A(E.sayBaloot({t:0,baloot:0,hands:[[5,9]]}));A(!E.sayBaloot({t:0,baloot:0,hands:[[9]]}));A(!E.sayBaloot({t:0,baloot:1,hands:[[5]]}));
{const sw=(t,hands,p=1)=>E.sawaOk({t,lock:false,hands,turn:p},p);   // trump 0: 9=2 J=4 Q=5 10=3 A=7 8=1 7=0
 A(!sw(0,[[7,8],[2,5],[16,17],[24,25]]));A(!sw(0,[[8,9],[2,5],[7,17],[24,25]]));   // 9+Q of trump against the lone ace: wrong
 A(sw(0,[[8,9],[2,5],[16,17],[24,25]]));A(!sw(0,[[8,9],[2,5],[16,17],[24,7]]));    // right once the ace is gone; wrong while the partner holds it
 A(!sw(0,[[8,9],[4,15],[17,18],[1,2]]));                                          // the partner has only trumps left and must take a trick himself
 A(!sw(0,[[1,16],[4,15],[17,18],[24,25]]));                                        // house rule: an opponent still holds a trump, though it would fall
 A(sw(0,[[0,16],[4,2],[18,19],[1,25]]));A(sw(0,[[0,1],[4,2],[18,19],[5,25]]));A(!sw(0,[[0,1],[4,3],[18,19],[7,25]]));A(!sw(0,[[2,1],[4,3],[18,19],[24,25]]));   // only trumps: right when all are bigger than everybody's, the partner's too
 A(sw(0,[[17,16],[4,15],[18,19],[1,25]]));                                         // no trump with the opponents; the partner's small one does not matter
 A(!sw(0,[[0,1],[4,15],[17,18],[24,25]]));                                         // two small trumps out: the ace gets ruffed
 A(!sw(-1,[[11,16],[15,14],[17,18],[24,25]]));A(sw(-1,[[8,16],[15,14],[17,18],[24,25]]))}  // sun: A+K against the 10
if(process.argv[2]==='cut'){let hands=0,f=0,caught=0,wrong=0,sawa=0,ok=0,slow=0;const t0=Date.now();
 while(Date.now()-t0<15000){const g=E.newGame();g.cut=true;let any=false,call=null;
  while(!['done','over'].includes(g.phase)){
   if(g.phase==='bid')E.doBid(g,E.rateBids(g,30)[0]);else if(g.phase==='redeal')E.deal(g);else if(g.phase==='dbl')E.doDouble(g,E.rateDouble(g,30)[0]);
   else if(g.phase==='trick')E.endTrick(g);
   else{if(E.canSawa(g)){const t=Date.now(),r=E.sawaOk(g);slow=Math.max(slow,Date.now()-t);sawa++;ok+=r}
    const x=(g.turn&1)?E.cheat(g):null;if(x!==null)any=true;E.play(g,x===null?E.rate(g,15)[0].c:x);
    A.equal(E.findFoul(g,1),null);                                                      // honest side is never accused
    const q=E.findFoul(g,0);if(q&&!call){call=q;caught++;if(E.allTricks(g)[q.i].find(z=>z.p===q.p).bad!==q.type)wrong++}}}
  hands++;f+=any}
 console.log({hands,withFoul:f,provable:caught,wrongKind:wrong,leads:sawa,sawaTrue:ok,sawaMs:slow});process.exit()}
const st={x1:0,x2:0,x3:0,x4:0,x5:0,dmade:0,dlost:0,ashkal:0,closed:0,hands:0,redeal:0,sun:0,hokum:0,made:0,lost:0,kaboot:0},sc=[0,0];let slow=0;const N=+process.argv[2];
for(let i=0;i<N;i++){const g=E.newGame();let guard=0;g.smart=i<N;
 while(g.phase!=='over'){A(guard++<9000);
  if(g.phase==='bid'){const t=Date.now();E.doBid(g,E.rateBids(g,30)[0]);slow=Math.max(slow,Date.now()-t);if(g.phase!=='bid'&&g.phase!=='redeal'){st[g.t<0?'sun':'hokum']++;if(g.taker!==g.buyer)st.ashkal++}}
  else if(g.phase==='dbl')E.doDouble(g,E.rateDouble(g,60)[0]);
  else if(g.phase==='redeal'){st.redeal++;E.deal(g)}
  else if(g.phase==='play'){const p=g.turn,L=E.legal(g.hands[p],g.trick,g.t,p,g.lock);A(L.length);
   const c=(p&1)&&!process.argv[3]?L[Math.random()*L.length|0]:E.rate(g,15)[0].c;A(L.includes(c));A(E.why(g,c));E.play(g,c)}
  else if(g.phase==='trick')E.endTrick(g);
  else{st.hands++;st['x'+g.mult]++;if(g.lock)st.closed++;if(g.mult>1)st[(g.result.out[g.buyer&1]>g.result.out[1-(g.buyer&1)])?'dmade':'dlost']++;st[g.result.kind]=(st[g.result.kind]||0)+1;A.equal(g.pts[0]+g.pts[1],g.t<0?130:162);A(g.result.out.every(Number.isInteger),JSON.stringify(g.result));E.deal(g)}}
 sc[g.score[0]>g.score[1]?0:1]++}
console.log(st,'AI vs random wins',sc,'max bid ms',slow);
const g=E.newGame();while(g.phase!=='play'){if(g.phase==='redeal')E.deal(g);else if(g.phase==='dbl')E.doDouble(g,{k:'pass'});else E.doBid(g,E.rateBids(g)[0])}
let t=Date.now();E.rate(g);console.log('move ms',Date.now()-t);

// ---- ikka: the partner must trump unless it was said or the card is an ace; said wrongly it is a foul (cutting games) ----
{
// trump 0. led suit 1. partner 2 leads K of hearts(14), seat 3 plays 8(9), me 0: trump 3 + club 16
const L=(c,ik)=>E.legal([3,16],[{p:2,c,...(ik&&{ik:1})},{p:3,c:9}],0,0);
A.deepEqual(L(14),[3]);A.deepEqual(L(14,1),[3,16]);A.deepEqual(L(15),[3,16]);A.deepEqual(E.legal([16,17],[{p:2,c:14},{p:3,c:9}],0,0),[16,17]);A.deepEqual(E.legal([3,16],[{p:2,c:14},{p:3,c:9}],-1,0),[3,16]);
A.deepEqual(E.legal([3,16],[{p:1,c:9},{p:2,c:14},{p:3,c:8}],0,0),[3,16]);          // he did not lead it: free as before
A.equal(E.foul([3,16],[{p:2,c:14},{p:3,c:9}],0,0,false,16),'cut');A.equal(E.foul([3,16],[{p:2,c:14,ik:1},{p:3,c:9}],0,0,false,16),null);
const mk=(cut,played)=>{const g=E.newGame();Object.assign(g,{cut,phase:'play',t:0,buyer:0,taker:0,turn:0,trick:[],tricks:[],played,hands:[[15,14,13,11],[9,1,17],[3,16,18],[10,2,19]],proj:[[],[],[],[]],projTeam:-1,baloot:-1,manual:true});return g};
let g=mk(true,[]);E.play(g,15,true);A.equal(g.trick[0].bad,'ikka');A.equal(g.say[0],'إكه!');A.equal(E.findFoul(g,1).type,'ikka');
g=mk(true,[]);E.play(g,14,true);A.equal(g.trick[0].bad,'ikka');A.equal(E.findFoul(g,1),null);g.played.push(15);A.equal(E.findFoul(g,1).type,'ikka');
g=mk(true,[15]);E.play(g,11,true);A.equal(g.trick[0].bad,null);g=mk(true,[15]);E.play(g,14,true);A.equal(g.trick[0].bad,'ikka');g=mk(true,[15,11]);E.play(g,14,true);A.equal(g.trick[0].bad,null);A.equal(g.trick[0].ik,1);
g=mk(false,[]);E.play(g,15,true);A.equal(g.trick[0].bad,null);A(!g.trick[0].ik);A.equal(g.say[0],'');
g=mk(true,[15,11]);E.play(g,14,false);A(!g.trick[0].ik);E.play(g,9);E.play(g,16);A.equal(g.trick[2].bad,'cut');A.equal(E.findFoul(g,1),null);g=mk(true,[15,11]);E.play(g,14,false);E.play(g,9);A.equal(E.rate(g,15)[0].c,3);
}
