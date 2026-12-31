// Baloot rules + computer players. No DOM here, so it can be tested in Node.
// Card = 0..31: suit = c>>3 (0♠ 1♥ 2♣ 3♦), rank = c&7 (7 8 9 10 J Q K A).
// Seats run counter-clockwise: 0 you, 1 right, 2 partner, 3 left. Team = seat&1.
const SUN_ORD=[0,1,2,6,3,4,5,7], TR_ORD=[0,1,6,4,7,2,3,5];
const SUN_PT=[0,0,0,10,2,3,4,11], TR_PT=[0,0,14,10,20,3,4,11];
const TARGET=152;
const HOKUM_X=[0,16,32,40,44];                              // house rule: hand value in Hokum when plain, x2, x3, x4
const suitOf=c=>c>>3, rankOf=c=>c&7;
const pt=(c,t)=>(c>>3)===t?TR_PT[c&7]:SUN_PT[c&7];          // t = trump suit, -1 in Sun
const ord=(c,t)=>(c>>3)===t?TR_ORD[c&7]:SUN_ORD[c&7];
const beats=(a,b,t)=>(a>>3)===(b>>3)?ord(a,t)>ord(b,t):(a>>3)===t;
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const best=(trick,t)=>{let w=trick[0];for(const x of trick)if(beats(x.c,w.c,t))w=x;return w};

// lock = doubled "closed": trumps may not be led while another suit is in hand
function legal(hand,trick,t,p,lock){
  if(!trick.length){const o=lock?hand.filter(c=>(c>>3)!==t):hand;return (o.length?o:hand).slice()}
  const led=trick[0].c>>3, w=best(trick,t), same=hand.filter(c=>(c>>3)===led);
  if(same.length){
    if(led!==t)return same;
    const up=same.filter(c=>beats(c,w.c,t));return up.length?up:same;
  }
  if(t<0||led===t)return hand.slice();
  if(((w.p^p)&1)===0){                                         // partner is winning: free choice, unless he led it without "ikka" and it is not an ace
    const cut=w===trick[0]&&!w.ik&&(w.c&7)!==7?hand.filter(c=>(c>>3)===t):[];return cut.length?cut:hand.slice()}
  const cut=hand.filter(c=>(c>>3)===t&&beats(c,w.c,t));
  return cut.length?cut:hand.slice();
}

function projects(hand,t){
  const out=[];let left=hand.slice();
  for(let r=7;r>=3;r--){const q=left.filter(c=>(c&7)===r);
    if(q.length===4){out.push({name:r===7&&t<0?'أربعمية':'مية',val:r===7&&t<0?200:100,top:r,cards:q});left=left.filter(c=>(c&7)!==r)}}
  for(let s=0;s<4;s++){let run=[];
    for(let r=7;r>=-1;r--){const c=s*8+r;
      if(r>=0&&left.includes(c)){run.push(c);continue}
      if(run.length>=3){const n=run.length;
        out.push({name:n>4?'مية':n===4?'خمسين':'سرا',val:n>4?100:n===4?50:20,top:run[0]&7,cards:run})}
      run=[]}}
  return out.sort((a,b)=>b.val-a.val||b.top-a.top).slice(0,2);
}

// What each seat did over the whole game, for the report at the end: bought, bought well, tricks, tens taken from the other side,
// kaboots, illegal cards, times caught, right and wrong challenges.
const zero=()=>[0,1,2,3].map(()=>({buy:0,made:0,win:0,ten:0,kab:0,ill:0,caught:0,q:0,qw:0}));
const tally=g=>g.st=g.st||zero();
function newGame(){const g={score:[0,0],dealer:Math.random()*4|0,hist:[]};deal(g);return g}
function deal(g){
  g.dealer=(g.dealer+1)%4;const d=shuffle([...Array(32).keys()]);
  g.hands=[0,1,2,3].map(()=>d.splice(0,5));g.up=d.pop();g.deck=d;
  Object.assign(g,{phase:'bid',round:1,cnt:0,left:null,turn:(g.dealer+1)%4,bid:null,t:null,buyer:null,taker:null,mult:1,lock:false,ask:[],dbl:null,tricks:[],sawa:null,balSaid:false,have:null,trick:[],played:[],
    voids:[0,1,2,3].map(()=>[0,0,0,0]),pts:[0,0],won:[0,0],say:['','','',''],proj:null,baloot:-1,last:null,result:null});
}
// options: {k:'pass'} {k:'sun'} {k:'hokum',s} {k:'ashkal'} = Sun, but the partner takes the face-up card
function bidOptions(g){
  const o=[];
  if(!g.bid)for(let s=0;s<4;s++)if((s===suitOf(g.up))===(g.round===1))o.push({k:'hokum',s});
  const own=g.bid&&g.bid.p===g.turn;                         // the buyer himself: keep Hokum (pass) or turn it into Sun
  o.push({k:'sun'});if(!own&&g.round===1&&(g.turn-g.dealer+4)%4%3===0&&(g.up&7)!==7)o.push({k:'ashkal'});   // first round, last two seats, never on an ace
  o.push({k:'pass'});return o;
}
// Once someone buys Hokum, each of the other three gets one chance to take it as Sun, even those who had passed.
// Then the buyer chooses: keep it or turn it into Sun.
function doBid(g,o){
  const p=g.turn,bought=!!g.bid;
  g.say[p]=o.k==='pass'?bought&&g.bid.p===p?'حكم':(g.round===1?'بس':'ولا'):o.k==='sun'?'صن':o.k==='ashkal'?'أشكل':'حكم';
  const sun=o.k==='sun'||o.k==='ashkal';
  if(o.k!=='pass')g.bid={p,t:sun?-1:o.s,to:o.k==='ashkal'?(p+2)%4:p};
  if(bought)g.left=(g.left??4-g.cnt)-1;else if(g.bid)g.left=4;
  g.cnt++;
  if(sun||(g.bid&&!g.left))return askDouble(g);
  g.turn=(p+1)%4;if(g.bid)return;
  if(g.cnt===4){if(g.round===1){g.round=2;g.cnt=0}else g.phase='redeal'}
}
// Doubling, before the last three cards: defenders 32, buyer 40, doubler 44, buyer "coffee" (whole game).
// Sun allows only x2, and only when the buyers are past 100 and the defenders are not.
function askDouble(g){
  g.buyer=g.bid.p;g.t=g.bid.t;g.taker=g.bid.to;
  const b=g.buyer&1,ok=g.t>=0||(g.score[b]>100&&g.score[1-b]<=100);
  g.ask=ok?[(g.buyer+1)%4,(g.buyer+3)%4]:[];nextAsk(g);
}
function nextAsk(g){if(g.ask.length){g.phase='dbl';g.turn=g.ask.shift()}else begin(g)}
const UPS=['','','دبل','ثري','فور','قهوة'];
function dblOptions(g){
  const n=g.mult+1;
  return (g.t>=0&&(n===2||n===4)?[{k:'up',lock:false},{k:'up',lock:true}]:[{k:'up',lock:false}]).concat({k:'pass'});
}
function doDouble(g,o){
  const p=g.turn;
  if(o.k==='pass'){g.say[p]='بس';return nextAsk(g)}
  g.mult++;g.lock=o.lock;g.say[p]=UPS[g.mult];
  if(g.mult===2)g.dbl=p;
  g.ask=g.t<0||g.mult===5?[]:[g.mult%2?g.dbl:g.buyer];nextAsk(g);
}
function begin(g){
  g.hands.forEach((h,p)=>{if(p===g.taker)h.push(g.up);while(h.length<8)h.push(g.deck.pop())});
  g.phase='play';g.turn=(g.dealer+1)%4;
  g.proj=g.hands.map(h=>projects(h,g.t));
  if(g.manual){g.have=g.proj;g.proj=g.have.map((a,p)=>byHand(g,p)?[]:a)}  // people must name their projects themselves
  weigh(g);
}
// g.manual: true = seat 0 is the only person (game against the computer), or one flag per seat (online room)
const byHand=(g,p)=>Array.isArray(g.manual)?!!g.manual[p]:!!g.manual&&p===0;
function weigh(g){
  g.baloot=-1;
  // Only the side holding the single best project scores; earlier seat wins ties.
  let top=null;for(let i=1;i<=4;i++){const p=(g.dealer+i)%4,x=g.proj[p][0];
    if(x&&(!top||x.val>top.x.val||(x.val===top.x.val&&x.top>top.x.top)))top={p,x}}
  g.projTeam=top?top.p&1:-1;
  if(g.t>=0)for(let p=0;p<4;p++){const k=g.t*8+6,q=g.t*8+5,h=g.hands[p];
    if(h.includes(k)&&h.includes(q)&&!g.proj[p].some(x=>x.val>=100&&x.cards.includes(k)&&x.cards.includes(q)))g.baloot=p}
}
// Projects lying face up, per seat: in the second trick each player of the winning side spreads his as he plays.
function openProj(g){
  const on=g.proj&&g.projTeam>=0&&g.tricks.length===1&&(g.phase==='play'||g.phase==='trick');
  return [0,1,2,3].map(p=>on&&(p&1)===g.projTeam&&g.hands[p].length===6?g.proj[p]:[]);
}
// Name a project before playing the first card. False if the hand does not hold (another) one.
function declare(g,name,p=0){
  const same=(a,b)=>a.cards[0]===b.cards[0]&&a.name===b.name,had=x=>g.proj[p].some(y=>same(x,y));   // compare by value: saved games lose identity
  const x=g.have[p].find(x=>x.name===name&&!had(x));if(!x)return false;
  g.proj[p]=g.have[p].filter(y=>y===x||had(y));weigh(g);return true;
}
// Baloot too: people must say it before playing the second of trump K and Q.
const balCounts=g=>g.baloot>=0&&!(byHand(g,g.baloot)&&!g.balSaid);
function sayBaloot(g,p=0){
  if(g.t<0||g.baloot!==p||!g.hands[p].some(c=>c===g.t*8+5||c===g.t*8+6))return false;
  return g.balSaid=true;
}
// "Ikka": in Hokum, leading the highest card still out in a side suit when it is not the ace itself. It tells the partner not to trump.
function isIkka(g,c){
  if(g.t<0||g.trick.length||(c>>3)===g.t||(c&7)===7)return false;
  for(let r=0;r<8;r++){const x=(c&24)+r;if(ord(x,g.t)>ord(c,g.t)&&!g.played.includes(x))return false}
  return true;
}
// call: people press the ikka button before the card (true or false); computer players leave it out and always say it when it is right.
// In a cutting game people may say it wrongly, on an ace or a card that is not the highest: that is a foul.
function play(g,c,call){
  const p=g.turn,h=g.hands[p],real=isIkka(g,c),ikka=call===undefined?real:!!call&&(real||(!!g.cut&&g.t>=0&&!g.trick.length));
  const bad=foul(h,g.trick,g.t,p,g.lock,c)||(ikka&&!real?'ikka':null);                   // only possible in a "cutting" game (g.cut)
  if(bad)tally(g)[p].ill++;
  g.voids[p][c>>3]=0;if(g.trick.length&&(c>>3)!==(g.trick[0].c>>3))g.voids[p][g.trick[0].c>>3]=1;
  h.splice(h.indexOf(c),1);g.trick.push(ikka?{p,c,bad,ik:1}:{p,c,bad});g.played.push(c);
  g.say[p]=ikka?'إكه!':'';
  if(h.length===7&&g.proj[p].length)g.say[p]=g.proj[p].map(x=>x.name).join(' و');
  if(g.baloot===p&&balCounts(g)&&(c>>3)===g.t&&((c&7)===5||(c&7)===6)&&!h.includes(g.t*8+5)&&!h.includes(g.t*8+6))g.say[p]='بلوت!';
  if(g.trick.length===4)g.phase='trick';else g.turn=(p+1)%4;
}
function endTrick(g){
  const w=best(g.trick,g.t);let s=0;for(const x of g.trick)s+=pt(x.c,g.t);
  if(!g.hands[0].length)s+=10;
  const me=tally(g)[w.p];me.win++;for(const x of g.trick)if((x.c&7)===3&&((x.p^w.p)&1))me.ten++;
  g.pts[w.p&1]+=s;g.won[w.p&1]++;g.last={cards:g.trick,w:w.p};g.tricks.push(g.trick);g.trick=[];g.turn=w.p;g.say=['','','',''];
  if(g.hands[0].length)g.phase='play';else score(g);
}
function toGame(raw,t){                                       // raw card points -> game points
  if(t<0){const r=raw%10,b=raw-r;return (r<5?b:r===5?raw:b+10)/5}
  return Math.floor((raw+4)/10);
}
function score(g,forced){                                    // forced = team that wins the hand by a challenge
  const t=g.t,b=g.buyer&1,d=1-b,full=t<0?26:16,mul=t<0?5:10;
  const pr=[0,0],bl=[0,0];let dblPr=0;                       // when doubled: sira and fifty count x2 once, hundreds never
  if(g.projTeam>=0)g.proj.forEach((a,p)=>{if((p&1)===g.projTeam)a.forEach(x=>{pr[p&1]+=x.val;dblPr+=x.val*(x.val<100?2:1)})});
  if(balCounts(g))bl[g.baloot&1]=20;
  const k=forced>=0?-1:g.won[0]===8?0:g.won[1]===8?1:-1;
  if(forced>=0&&bl[1-forced]){bl[forced]=20;bl[1-forced]=0}   // a challenge takes the baloot along with the hand
  if(k>=0)bl[1-k]=0;                                         // the side that took no trick loses its baloot
  const tot=[0,1].map(i=>g.pts[i]+pr[i]+bl[i]),out=[0,0];let kind;
  if(forced>=0){
    kind=g.mult===5?'coffee':'qaid';
    out[forced]=g.mult===5?Math.max(TARGET,g.score[1-forced]+1)-g.score[forced]
      :g.mult>1?(t<0?full*2:HOKUM_X[g.mult])+dblPr/mul:full+(pr[0]+pr[1])/mul;
  }else if(g.mult>1){                                              // doubled: winner takes all; a tie goes against the last raiser
    const raiser=g.mult%2?b:d,w=k>=0?k:tot[0]===tot[1]?1-raiser:tot[0]>tot[1]?0:1;
    kind=g.mult===5?'coffee':k>=0?'kaboot':w===b?'made':'lost';
    out[w]=g.mult===5?Math.max(TARGET,g.score[1-w]+1)-g.score[w]:k>=0?(t<0?44:25)+pr[k]/mul:(t<0?full*2:HOKUM_X[g.mult])+dblPr/mul;
  }else if(k>=0){kind='kaboot';out[k]=(t<0?44:25)+pr[k]/mul}
  else if(tot[b]<tot[d]){kind='lost';out[d]=full+(pr[0]+pr[1])/mul}
  else{kind='made';out[d]=toGame(g.pts[d],t);out[b]=full-out[d];out[0]+=pr[0]/mul;out[1]+=pr[1]/mul}
  if(kind!=='coffee'){out[0]+=bl[0]/10;out[1]+=bl[1]/10}
  g.score[0]+=out[0];g.score[1]+=out[1];g.hist.push(out);
  const st=tally(g);
  if(!(forced>=0)){st[g.buyer].buy++;if(kind==='made'||(kind!=='lost'&&out[b]>out[d]))st[g.buyer].made++}
  if(k>=0){const n=[0,0,0,0];for(const T of g.tricks||[])n[best(T,t).p]++;if(g.sawa)n[g.sawa.p]+=8;st[n[k+2]>n[k]?k+2:k].kab++}
  g.result={kind,k,out,pr,bl,pts:g.pts.slice()};
  g.phase=Math.max(...g.score)>=TARGET&&g.score[0]!==g.score[1]?'over':'done';
}

// ---- cutting games: illegal cards are allowed, and the other side may challenge them ----
const FOULS={suit:'قاطع',cut:'ما دق بالحكم',up:'ما كبّر بالحكم',lock:'ربّع والدبل مقفول',ikka:'إكه غلط'};
function foul(hand,trick,t,p,lock,c){                         // exact kind of violation, or null
  if(legal(hand,trick,t,p,lock).includes(c))return null;
  if(!trick.length)return 'lock';
  const led=trick[0].c>>3;
  if(!hand.some(x=>(x>>3)===led))return 'cut';
  return (c>>3)===led?'up':'suit';
}
const allTricks=g=>g.trick.length?[...g.tricks,g.trick]:g.tricks;
const cardsAfter=(g,i,p)=>allTricks(g).slice(i+1).flatMap(T=>T.filter(x=>x.p===p).map(x=>x.c));
const handAt=(g,i,p)=>[allTricks(g)[i].find(x=>x.p===p).c,...cardsAfter(g,i,p),...g.hands[p]];
// The challenge must name the trick, the player and the exact kind; otherwise it fails and the challenger's side pays.
function qaid(g,by,{i,p,type}){
  const x=allTricks(g)[i].find(x=>x.p===p),right=x.bad===type,hand=handAt(g,i,p),trick=allTricks(g)[i];
  score(g,right?1-(p&1):1-(by&1));tally(g)[by][right?'q':'qw']++;if(right)g.st[p].caught++;
  g.result.q={by,p,type,right,real:x.bad||null,card:x.c,hand,trick};
}
// What a computer seat can prove from played cards alone: someone later showed a card that he was hiding.
// Called a challenge, saw all the cards, and named nothing: it counts as a wrong one.
function giveUp(g,by){score(g,1-(by&1));tally(g)[by].qw++;g.result.q={by,p:-1,type:'none',right:false,real:null,card:-1,hand:[]}}
function findFoul(g,by){
  const A=allTricks(g);
  for(let i=0;i<A.length;i++)for(let n=0;n<A[i].length;n++){const x=A[i][n];
    if(((x.p^by)&1)===0)continue;
    let type=foul([x.c,...cardsAfter(g,i,x.p)],A[i].slice(0,n),g.t,x.p,g.lock,x.c);
    if(!type&&x.bad==='ikka'&&((x.c&7)===7||(x.c>>3)===g.t||g.played.slice(g.played.indexOf(x.c)+1).some(c=>(c>>3)===(x.c>>3)&&ord(c,g.t)>ord(x.c,g.t))))type='ikka';
    if(type&&type===x.bad)return {by,i,p:x.p,type}}
  return null;
}
// "Sawa": the leader claims every remaining trick. House rule: every card he holds must already be
// the highest left in its suit (nobody holds a bigger one, his partner included, even if it would fall under another card first),
// he himself must be able to take all the tricks against any legal defence,
// and in hokum no opponent may still hold a trump, not even a smaller one that would fall,
// unless the claimer has nothing but trumps, all bigger than what the others hold.
function sawaOk(g,p=g.turn){
  const t=g.t,m=p&1,H=g.hands.map(h=>h.slice());
  if(t>=0&&H[p].some(c=>(c>>3)!==t)&&[1,3].some(i=>H[(p+i)%4].some(x=>(x>>3)===t)))return false;
  if(H[p].some(c=>[1,2,3].some(i=>H[(p+i)%4].some(x=>(x>>3)===(c>>3)&&ord(x,t)>ord(c,t)))))return false;
  const go=(turn,trick)=>{
    if(trick.length===4){const w=best(trick,t).p;return w===p&&(!H[w].length||go(w,[]))}
    const L=legal(H[turn],trick,t,turn,g.lock),ours=(turn&1)===m;
    for(const c of L){const k=H[turn].indexOf(c);H[turn].splice(k,1);
      const r=go((turn+1)%4,[...trick,{p:turn,c,ik:1}]);H[turn].splice(k,0,c);if(r===ours)return ours}
    return !ours;
  };
  return go(p,[]);
}
const SAWA_MAX=4;
const canSawa=g=>g.cut&&g.phase==='play'&&!g.trick.length&&g.hands[g.turn].length<=SAWA_MAX&&g.hands[g.turn].length>0;
function claim(g){g.sawa={p:g.turn};g.phase='sawa';g.say=['','','',''];g.say[g.turn]='سوا!'}
function answerSawa(g,by){                                    // by = challenger's seat, or null when nobody objects
  const p=g.sawa.p,hand=g.hands[p].slice();
  if(by!==null){const wrong=!sawaOk(g,p);score(g,wrong?by&1:p&1);tally(g)[by][wrong?'q':'qw']++;if(wrong)g.st[p].caught++;g.result.q={by,p,type:'sawa',right:wrong,hand};return}
  let s=10;for(const h of g.hands)for(const c of h)s+=pt(c,g.t);
  g.pts[p&1]+=s;g.won[p&1]+=g.hands[p].length;tally(g)[p].win+=g.hands[p].length;score(g);
}
// Opponent seats sometimes cheat, when it pays: ruff a suit they still hold, or hide a valuable card.
function cheat(g){
  const p=g.turn,h=g.hands[p],t=g.t,L=legal(h,g.trick,t,p,g.lock),X=h.filter(c=>!L.includes(c));
  if(!X.length||!g.trick.length||Math.random()>.13)return null;
  const w=best(g.trick,t),low=a=>a.reduce((m,c)=>pt(c,t)*9+ord(c,t)<pt(m,t)*9+ord(m,t)?c:m);
  if(((w.p^p)&1)===0)return null;
  const W=X.filter(c=>beats(c,w.c,t));
  if(W.length&&!L.some(c=>beats(c,w.c,t)))return low(W);
  return pt(low(L),t)>=10&&pt(low(X),t)<4?low(X):null;
}

// ---- computer players ----
// Deal the unseen cards many times in ways that fit everything seen so far (who bought, who passed, what each card played gives away),
// play each deal out, solve the last tricks exactly, and choose what wins the game most often.
// A hand is a 32-bit mask here. All tables have one row per trump: 0 = Sun, 1..4 = the four suits.
const B_PT=[],B_UP=[],B_COST=[],SUITM=[255,255<<8,255<<16,255<<24];
for(let t=-1;t<4;t++){const P=new Int32Array(32),U=new Int32Array(32),C=new Int32Array(32);
  for(let c=0;c<32;c++){P[c]=pt(c,t);C[c]=pt(c,t)*2+ord(c,t)+((c>>3)===t?14:0);for(let x=c&24;x<(c&24)+8;x++)if(ord(x,t)>ord(c,t))U[c]|=1<<x}
  B_PT.push(P);B_UP.push(U);B_COST.push(C)}
const bits=m=>{m-=(m>>>1)&0x55555555;m=(m&0x33333333)+((m>>>2)&0x33333333);return Math.imul((m+(m>>>4))&0x0f0f0f0f,0x01010101)>>>24};
const lowBit=m=>31-Math.clz32(m&-m),maskOf=a=>a.reduce((m,c)=>m|1<<c,0);
const tm=t=>t<0?0:SUITM[t];
// w = card winning the trick so far (-1 when leading), wp = who played it
function legalM(h,led,w,wp,t,p,lock){
  if(w<0){if(!lock)return h;const o=h&~tm(t);return o||h}
  const same=h&SUITM[led];
  if(same){if(led!==t)return same;return same&B_UP[t+1][w]||same}
  if(t<0||led===t||((wp^p)&1)===0)return h;
  return h&tm(t)&((w>>3)===t?B_UP[t+1][w]:-1)||h;
}
// The leader's partner must trump a card he led that is not the highest left: he could not have said "ikka" for it.
const mustCut=(L,h,n,led,w,wp,t,turn)=>n===2&&t>=0&&led!==t&&((wp^turn)&1)===0&&!(h&SUITM[led])&&h&tm(t)&&(SH[0]|SH[1]|SH[2]|SH[3])&B_UP[t+1][w]?h&tm(t):L;
const over=(c,w,t)=>w<0||(B_UP[t+1][w]>>>c&1)===1||((c>>3)===t&&(w>>3)!==t);

// Exact play of an ending with all cards known. Worth = 16 x card points + tricks, for team 0, of what is still to be played.
const TT=1<<16,ttKey=new Int32Array(TT),ttTag=new Int32Array(TT),ttLo=new Int16Array(TT),ttHi=new Int16Array(TT);let ttGen=0;
const SH=new Int32Array(4);let sT=0,sL=false;
function solve(turn,n,led,w,wp,sum,a,b){                       // n = cards on the table, sum = their points
  const P=B_PT[sT+1];let slot=0,tag=0,all=0,a0=a,b0=b;
  if(n===0){
    all=SH[0]|SH[1]|SH[2]|SH[3];if(!all)return 0;
    tag=ttGen*4+turn;slot=(Math.imul(all^turn*0x51ed27,0x9e3779b1)>>>16)&(TT-1);
    if(ttKey[slot]===all&&ttTag[slot]===tag){const lo=ttLo[slot],hi=ttHi[slot];if(lo>=b||lo===hi)return lo;if(hi<=a)return hi;if(lo>a)a=lo;if(hi<b)b=hi}
    a0=a;b0=b}
  const h=SH[turn],max=(turn&1)===0;let L=mustCut(legalM(h,led,w,wp,sT,turn,sL),h,n,led,w,wp,sT,turn),bestV=max?-1:32767;
  const C=B_COST[sT+1],mate=n>0&&((wp^turn)&1)===0;
  while(L){
    let c=-1,top=-1e9;                                         // most promising first
    for(let m=L;m;m&=m-1){const x=lowBit(m);let v;
      if(n===0){let boss=true;for(let q=0;q<4;q++)if(q!==turn&&SH[q]&B_UP[sT+1][x]){boss=false;break}v=boss?200+P[x]:-C[x]}
      else if(over(x,w,sT))v=n===3?100+P[x]-((x>>3)===sT?20:0):60-C[x];else v=mate?40+P[x]:-C[x];
      if(v>top){top=v;c=x}}
    L&=~(1<<c);
    // a neighbour of the same value in the same hand gives the same result
    for(let m=L&SUITM[c>>3];m;m&=m-1){const x=lowBit(m);if(P[x]!==P[c])continue;
      const hi=B_UP[sT+1][c]&~B_UP[sT+1][x]&~(1<<x),lo=B_UP[sT+1][x]&~B_UP[sT+1][c]&~(1<<c),mid=(hi|lo),others=(SH[0]|SH[1]|SH[2]|SH[3]|(n?1<<w:0))&~h;
      if(!(mid&others)&&(n||sT<0||(c>>3)===sT||others&B_UP[sT+1][x]))L&=~(1<<x)}   // leading: the top one may be an ikka, the one below it not
    SH[turn]=h&~(1<<c);const win=over(c,w,sT),nw=win?c:w,np=win?turn:wp,s=sum+P[c];let v;
    if(n===3){const end=!(SH[0]|SH[1]|SH[2]|SH[3]),g=(np&1)===0?16*(s+(end?10:0))+1:0;v=g+solve(np,0,-1,-1,-1,0,a-g,b-g)}
    else v=solve((turn+1)&3,n+1,n?led:c>>3,nw,np,s,a,b);
    SH[turn]=h;
    if(max){if(v>bestV)bestV=v;if(v>a)a=v}else{if(v<bestV)bestV=v;if(v<b)b=v}
    if(a>=b)break;
  }
  if(n===0){if(ttKey[slot]!==all||ttTag[slot]!==tag){ttKey[slot]=all;ttTag[slot]=tag;ttLo[slot]=-1;ttHi[slot]=32767}
    if(bestV<=a0)ttHi[slot]=bestV;else if(bestV>=b0)ttLo[slot]=bestV;else ttLo[slot]=ttHi[slot]=bestV}
  return bestV;
}
// A sensible card with all cards known, without searching: used for the early tricks of a trial deal.
function swift(turn,n,led,w,wp){
  const t=sT,h=SH[turn],L=mustCut(legalM(h,led,w,wp,t,turn,sL),h,n,led,w,wp,t,turn);if(!(L&(L-1)))return lowBit(L);
  const P=B_PT[t+1],C=B_COST[t+1],U=B_UP[t+1],T=tm(t),a=(turn+1)&3,b=(turn+3)&3,mt=(turn+2)&3;
  const boss=c=>{for(let q=0;q<4;q++)if(q!==turn&&SH[q]&U[c])return false;return true};
  const pick=(m,f)=>{let r=-1,v=-1e9;for(;m;m&=m-1){const c=lowBit(m),x=f(c);if(x>v){v=x;r=c}}return r};
  const cheap=c=>-C[c],rich=c=>P[c]*4-C[c]/8;
  if(n===0){
    let B=0,D=0;const foeT=(SH[a]|SH[b])&T;
    for(let m=L;m;m&=m-1){const c=lowBit(m),s=SUITM[c>>3];
      if(boss(c)){if(t<0||(c>>3)===t||!((!(SH[a]&s)&&SH[a]&T)||(!(SH[b]&s)&&SH[b]&T)))B|=1<<c}
      else if((c>>3)!==t&&(SH[mt]&U[c])&&!(SH[a]&U[c]&&SH[b]&U[c])){const k=SH[mt]&s;for(let z=k;z;z&=z-1)if(boss(lowBit(z))){D|=1<<c;break}}}
    if(B&T&&foeT)return pick(B&T,cheap);                       // draw trumps while they still have some
    if(B)return pick(B&~T||B,rich);
    if(D)return pick(D,cheap);
    return pick(L&~T||L,cheap);
  }
  const mate=((wp^turn)&1)===0,last=n===3;let W=0;for(let m=L;m;m&=m-1){const c=lowBit(m);if(over(c,w,t))W|=1<<c}
  let safe=last;                                               // nobody after me can take it from him
  if(!safe){safe=true;for(let i=n+1,q=(turn+1)&3;i<4;i++,q=(q+1)&3)if(((q^wp)&1)===1){const l=legalM(SH[q],led,w,wp,t,q,false);for(let m=l;m;m&=m-1)if(over(lowBit(m),w,t)){safe=false;break}}}
  if(mate&&safe){const N=L&~T||L,K=[...function*(){for(let m=N;m;m&=m-1){const c=lowBit(m);if(!(P[c]===11&&boss(c)))yield c}}()];return K.length?K.reduce((x,c)=>rich(c)>rich(x)?c:x):pick(N,rich)}
  if(!W)return pick(L,cheap);
  const holds=c=>{for(let i=n+1,q=(turn+1)&3;i<4;i++,q=(q+1)&3)if((q^turn)&1){const l=legalM(SH[q],led,c,turn,t,q,false);for(let m=l;m;m&=m-1)if(over(lowBit(m),c,t))return false}return true};
  let G=0;for(let m=W;m;m&=m-1){const c=lowBit(m);if(last||holds(c))G|=1<<c}
  if(G)return pick(G&~T||G,c=>(c>>3)===t?-C[c]:P[c]*4-ord(c,t));
  return pick(L,cheap);
}
const EXACT=4;                                                 // cards per hand from which the ending is solved
// Finish a deal: returns team 0's worth (16 x points + tricks) of everything still to be played, this trick included.
function finishOff(H,trick,turn,t,lock,exact=EXACT){
  sT=t;sL=lock;SH.set(H);let n=trick.length,led=-1,w=-1,wp=-1,sum=0,got=0;const P=B_PT[t+1];
  for(const x of trick){if(w<0)led=x.c>>3;if(over(x.c,w,t)){w=x.c;wp=x.p}sum+=P[x.c]}
  for(;;){
    if(n===4){const end=!(SH[0]|SH[1]|SH[2]|SH[3]);if((wp&1)===0)got+=16*(sum+(end?10:0))+1;if(end)return got;turn=wp;n=sum=0;led=w=wp=-1}
    if(bits(SH[turn])<=exact){ttGen=(ttGen+1)&0xffffff;return got+solve(turn,n,led,w,wp,sum,-1,32767)}
    const c=swift(turn,n,led,w,wp);SH[turn]&=~(1<<c);if(n===0)led=c>>3;if(over(c,w,t)){w=c;wp=turn}sum+=P[c];n++;turn=(turn+1)&3}
}
// How good is this score for team m, 0..1: being ahead counts for more the closer the end is.
function standing(a,b){
  if(Math.max(a,b)>=TARGET&&a!==b)return a>b?1:0;
  return 1/(1+Math.exp(-(a-b)/(9+.24*(TARGET-Math.min(TARGET,Math.max(a,b))))));
}
// Value of a finished deal for the side of `me`. x = {t,buyer,mult,pr,dp,bl}: projects (plain and doubled) and baloot by team.
function payoff(g,x,pts0,won0,me){
  const t=x.t,m=me&1,b=x.buyer&1,d=1-b,all=t<0?130:162,full=t<0?26:16,mul=t<0?5:10,P=[pts0,all-pts0],o=[0,0],bl=[x.bl[0],x.bl[1]];
  const k=won0===8?0:won0===0?1:-1;if(k>=0)bl[1-k]=0;
  const T=[P[0]+x.pr[0]+bl[0],P[1]+x.pr[1]+bl[1]];
  if(x.mult>1){const raiser=x.mult%2?b:d,w=k>=0?k:T[0]===T[1]?1-raiser:T[0]>T[1]?0:1;
    o[w]=x.mult===5?TARGET:k>=0?(t<0?44:25)+x.pr[k]/mul:(t<0?full*2:HOKUM_X[x.mult])+(x.dp[0]+x.dp[1])/mul}
  else if(k>=0)o[k]=(t<0?44:25)+x.pr[k]/mul;
  else if(T[b]<T[d])o[d]=full+(x.pr[0]+x.pr[1])/mul;
  else{o[d]=toGame(P[d],t);o[b]=full-o[d];o[0]+=x.pr[0]/mul;o[1]+=x.pr[1]/mul}
  o[0]+=bl[0]/10;o[1]+=bl[1]/10;
  return 400*(standing(g.score[m]+o[m],g.score[1-m]+o[1-m])-standing(g.score[m],g.score[1-m]))+(P[m]-P[1-m])*.012;
}
// ---- what seat `me` knows ----
// must: cards known to be in a hand. no: cards that cannot be there. hint: [seat, mask, factor], deals where that seat holds any of the mask count less.
function clues(g,me){
  const must=[0,0,0,0],no=[0,0,0,0],hint=[],t=g.t,done=allTricks(g);
  if(!g.played.includes(g.up)&&g.taker!==me)must[g.taker]|=1<<g.up;
  if(g.projTeam>=0)for(let p=0;p<4;p++)if(p!==me&&(p&1)===g.projTeam&&g.hands[p].length<=6)
    for(const x of g.proj[p])for(const c of x.cards)if(!g.played.includes(c))must[p]|=1<<c;
  for(let p=0;p<4;p++)for(let s=0;s<4;s++)if(g.voids[p][s])no[p]|=SUITM[s];
  for(const T of done){let w=-1,wp=-1;const led=T[0].c>>3;
    for(let i=0;i<T.length;i++){const {p,c}=T[i],s=c>>3,P=B_PT[t+1];
      if(p!==me&&i>0){
        const foe=((wp^p)&1)===1,win=over(c,w,t);
        if(!g.cut||!byFoe(p,me)){                              // the rules themselves: did not go over, or did not ruff
          if(led===t&&s===t&&!win)no[p]|=B_UP[t+1][w];
          if(t>=0&&led!==t&&s!==led&&foe&&!win)no[p]|=tm(t)&((w>>3)===t?B_UP[t+1][w]:-1);
          if(t>=0&&led!==t&&s!==led&&s!==t&&i===2&&wp===T[0].p&&!T[0].ik&&(w&7)!==7)no[p]|=tm(t)}
        if(s===led&&!win){let less=0,more=0;for(let x=s*8;x<s*8+8;x++){if(P[x]<P[c])less|=1<<x;if(P[x]>P[c])more|=1<<x}
          if(foe&&P[c]>=3)hint.push([p,less,P[c]>=10?.12:.45]);  // nobody gives points to the other side for nothing
          if(!foe&&i===3&&P[c]<4)hint.push([p,more&~aceOf(s,t),.55])}
        if(foe&&i===3&&!win){let v=0;for(const y of T)v+=P[y.c];if(v>=10&&s===led)hint.push([p,SUITM[s]&B_UP[t+1][w]&((w>>3)===led?-1:0),.15])}   // he was last and let it go
      }
      if(over(c,w,t)){w=c;wp=p}}}
  return {must,no,hint};
}
const byFoe=(p,me)=>((p^me)&1)===1,aceOf=(s,t)=>s===t?0:1<<(s*8+7);
// How well a full hand fits what its owner said while buying.
function fits(g,H,played,me,x){
  let f=1;
  for(let p=0;p<4;p++){if(p===me)continue;const h=H[p]|played[p];
    if(p===x.buyer){
      if(x.t>=0){const T=h&tm(x.t),n=bits(T),J=T>>>(x.t*8+4)&1,N=T>>>(x.t*8+2)&1;f*=[.02,.05,.2,.6,1,1,1,1,1][n]*(J?1:N?.6:.25)}
      else{const a=bits(h&0x80808080),z=bits(h&0x08080808);f*=[.12,.4,.8,1,1][a]*(z?1:.7)}}
    else{const a=bits(h&0x80808080);if(a>=3&&!(x.t<0&&((p^x.buyer)&1)===0))f*=.45;
      if(x.t>=0&&(g.up>>3)===x.t){const T=h&tm(x.t);if(bits(T)>=4&&T>>>(x.t*8+4)&1)f*=.35}}
    if(p===x.dbl){f*=x.t>=0?[.1,.3,.7,1,1,1,1,1,1][bits(h&tm(x.t))]:1}
    if(x.said&&x.said[p]!==undefined){const z=x.said[p];if(z>0){let ok=false;for(const y of projects(listOf(h),x.t))if(y.val===z)ok=true;if(!ok)f*=.03}}}
  return f;
}
const listOf=m=>{const a=[];for(;m;m&=m-1)a.push(lowBit(m));return a};
// n deals of the unseen cards. size = cards each seat still holds, want = weight function
function deals(me,mine,seen,size,cl,want,n){
  const pool=[];let fixed=0;for(let p=0;p<4;p++)if(p!==me)fixed|=cl.must[p];
  for(let c=0;c<32;c++)if(!((mine|seen|fixed)>>>c&1))pool.push(c);
  const D=[],W=[];let sum=0;const m=n*4;
  for(let i=0,tr=0;i<m&&tr<m*6;tr++){
    const H=[cl.must[0],cl.must[1],cl.must[2],cl.must[3]];H[me]=mine;const need=size.map((k,p)=>p===me?0:k-bits(H[p]));
    shuffle(pool);const relax=tr>m*4,can=c=>{let k=0,r=0;for(let p=0;p<4;p++)if(p!==me&&(relax||!(cl.no[p]>>>c&1))){k++;r|=1<<p}return [k,r,c]};
    const O=pool.map(can).sort((a,b)=>a[0]-b[0]);let ok=true;
    for(const [,r,c] of O){let tot=0;for(let p=0;p<4;p++)if(r>>p&1)tot+=need[p];if(tot<=0){ok=false;break}
      let z=Math.random()*tot,q=-1;for(let p=0;p<4;p++)if(r>>p&1&&need[p]>0){q=p;z-=need[p];if(z<0)break}H[q]|=1<<c;need[q]--}
    if(!ok)continue;i++;
    let w=want(H);for(const [p,k,f] of cl.hint)if(H[p]&k)w*=f;w=Math.max(w,1e-6);D.push(H);W.push(w);sum+=w}
  const out=[];let u=Math.random()/n,acc=0,k=0;                // keep n of them, in proportion to their weight
  for(let i=0;i<D.length&&out.length<n;i++){acc+=W[i]/sum;while(u<acc&&out.length<n){out.push(D[i]);u+=1/n}}
  return out;
}
function dealInfo(g,me){                                       // projects and baloot, as far as `me` has heard
  const x={t:g.t,buyer:g.buyer,mult:g.mult,dbl:g.dbl,pr:[0,0],dp:[0,0],bl:[0,0],said:null},k=allTricks(g);
  if(g.proj&&g.projTeam>=0&&(g.tricks.length>0||(me&1)===g.projTeam&&g.proj[me].length))
    g.proj.forEach((a,p)=>{if((p&1)===g.projTeam&&(g.tricks.length>0||p===me))for(const y of a){x.pr[p&1]+=y.val;x.dp[p&1]+=y.val*(y.val<100?2:1)}});
  if(g.baloot>=0&&(g.baloot===me||!g.hands[g.baloot].some(c=>c===g.t*8+5||c===g.t*8+6))&&balCounts(g))x.bl[g.baloot&1]=20;
  if(g.proj&&g.played.length&&g.played.length<16)x.said=g.proj.map((a,p)=>p!==me&&g.hands[p].length<8&&a.length&&(p&1)!==g.projTeam?a[0].val:undefined);
  return x;
}
function rate(g,n=60){
  const p=g.turn,L=legal(g.hands[p],g.trick,g.t,p,g.lock);if(L.length===1)return[{c:L[0],v:0}];
  const mine=maskOf(g.hands[p]),seen=maskOf(g.played),x=dealInfo(g,p),played=[0,0,0,0];for(const T of allTricks(g))for(const y of T)played[y.p]|=1<<y.c;
  const left=g.hands[p].length,ex=left<=5?5:EXACT,D=deals(p,mine,seen,g.hands.map(h=>h.length),clues(g,p),H=>fits(g,H,played,p,x),left<=3?n:left<=5?Math.ceil(n*.8):n);
  const sum=L.map(()=>0);
  for(const H of D)L.forEach((c,j)=>{const h=H.slice();h[p]&=~(1<<c);
    const v=finishOff(h,[...g.trick,{p,c}],(p+1)%4,g.t,g.lock,ex);sum[j]+=payoff(g,x,g.pts[0]+(v>>4),g.won[0]+(v&15),p)});
  return L.map((c,j)=>({c,v:sum[j]/D.length-B_COST[g.t+1][c]*.004})).sort((a,b)=>b.v-a.v);
}
// Average result of playing the hand in trump t bought by `buyer`, the face-up card going to `to`.
function tryBuy(g,me,t,buyer,to,n,mult=1,lock=false,dbl=null){
  const mine=maskOf(g.hands[me])|(to===me?1<<g.up:0),cl={must:[0,0,0,0],no:[0,0,0,0],hint:[]};if(to!==me)cl.must[to]=1<<g.up;
  const x={t,buyer,mult,dbl,pr:[0,0],dp:[0,0],bl:[0,0]},none=[0,0,0,0],size=[8,8,8,8];
  // my own three last cards are unknown too: give them out first
  const pool=[];for(let c=0;c<32;c++)if(!((mine|1<<g.up)>>>c&1))pool.push(c);
  let sum=0,won=0,was=0,k=0;const m=n*3,A=[],W=[];let tot=0;
  for(let i=0;i<m;i++){shuffle(pool);const H=cl.must.slice();H[me]=mine;let j=0;for(let p=0;p<4;p++)for(let z=bits(H[p]);z<8;z++)H[p]|=1<<pool[j++];
    const w=Math.max(fits(g,H,none,me,x),1e-6);A.push(H);W.push(w);tot+=w}
  let u=Math.random()/n,acc=0;
  for(let i=0;i<m&&k<n;i++){acc+=W[i]/tot;while(u<acc&&k<n){u+=1/n;k++;const H=A[i],y={...x,pr:[0,0],dp:[0,0],bl:[0,0]};
    let top=null;const pj=H.map(h=>projects(listOf(h),t));for(let q=1;q<=4;q++){const p=(g.dealer+q)%4,z=pj[p][0];if(z&&(!top||z.val>top.z.val||(z.val===top.z.val&&z.top>top.z.top)))top={p,z}}
    if(top)pj.forEach((a,p)=>{if((p&1)===(top.p&1))for(const z of a){y.pr[p&1]+=z.val;y.dp[p&1]+=z.val*(z.val<100?2:1)}});
    if(t>=0)for(let p=0;p<4;p++)if((H[p]>>>(t*8+5)&3)===3)y.bl[p&1]=20;
    const v=finishOff(H,[],(g.dealer+1)%4,t,lock),r=payoff(g,y,v>>4,v&15,me);sum+=r;if(r>0)won++;if(mult>1)was+=payoff(g,{...y,mult:mult-1},v>>4,v&15,me)}}
  return {v:sum/n,w:won/n,was:was/n};
}
const TUNE={hok1:-2,hok2:-6,sun:4,over:6,dbl:3};                     // what passing is worth, found by letting the computer play itself
function rateBids(g,n=60){
  const p=g.turn,own=!!g.bid&&g.bid.p===p,out=[];
  for(const o of bidOptions(g)){
    if(o.k==='pass'){out.push({...o,v:g.bid?tryBuy(g,p,g.bid.t,g.bid.p,g.bid.to,n).v:0});continue}
    const t=o.k==='hokum'?o.s:-1,r=tryBuy(g,p,t,p,o.k==='ashkal'?(p+2)%4:p,n).v;
    out.push({...o,v:r-(g.bid?own?1:TUNE.over:t<0?TUNE.sun:g.round===1?TUNE.hok1:TUNE.hok2)})}
  return out.sort((a,b)=>b.v-a.v);
}
// Doubling: is the hand worth more to my side at the higher price? The adviser wants a clear margin (NEED).
const NEED=6;
function rateDouble(g,n=100,need=TUNE.dbl){
  const many=g.t>=0&&g.hands[g.turn].filter(c=>(c>>3)===g.t).length>1,O=dblOptions(g);
  const r=tryBuy(g,g.turn,g.t,g.buyer,g.taker,n,g.mult+1,false,g.dbl),v=r.v-r.was-need;
  return O.map(o=>({...o,v:o.k==='pass'?0:v-(O.length>2&&o.lock!==many?.001:0)})).sort((a,b)=>b.v-a.v);   // close it when holding trumps to cut with
}
function why(g,c){                                            // short coaching reason, from visible cards only
  const p=g.turn,h=g.hands[p],t=g.t,L=legal(h,g.trick,t,p,g.lock);
  if(L.length===1)return 'هذي الورقة الوحيدة المسموحة لك.';
  let boss=true;for(let x=c&~7;x<(c|7)+1;x++)if(ord(x,t)>ord(c,t)&&!h.includes(x)&&!g.played.includes(x))boss=false;
  if(!g.trick.length){
    if((c>>3)===t)return boss?'أكبر حكم باقي، تاخذ اللمة وتسحب الحكم من الخصوم.':'تسحب الحكم من يد الخصوم.';
    return boss?'ما باقي أكبر منها في نفس النوع، فرصتها قوية تاخذ اللمة.':'افتح بورقة ما تخسّرك كثير واحتفظ بالقوية.';
  }
  const w=best(g.trick,t),mate=((w.p^p)&1)===0,win=beats(c,w.c,t);
  if(mate&&!win)return pt(c,t)?'خويك ماسك اللمة، زوّد له النقاط.':'خويك ماسك اللمة، وفّر أوراقك القوية.';
  if(win&&(c>>3)===t&&(g.trick[0].c>>3)!==t)return 'اقطع بالحكم وخذ اللمة.';
  if(win)return g.trick.length===3?'أنت آخر واحد يلعب، واللمة مضمونة لك.':boss?'أكبر ورقة باقية في نوعها.':'تتقدّم على اللمة وتضغط على اللي بعدك.';
  return pt(c,t)?'أقل خسارة ممكنة في هذي اللمة.':'ما تقدر تاخذ اللمة، ارمِ ورقة ما لها قيمة.';
}
if(typeof module!=='undefined')module.exports={giveUp,isIkka,openProj,FOULS,allTricks,answerSawa,bidOptions,byHand,canSawa,cheat,claim,dblOptions,deal,declare,doBid,doDouble,endTrick,findFoul,foul,legal,newGame,play,projects,pt,qaid,rate,rateBids,rateDouble,sawaOk,sayBaloot,score,TUNE,standing,shuffle,toGame,why};
