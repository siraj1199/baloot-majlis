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
  if(t<0||led===t||((w.p^p)&1)===0)return hand.slice();      // partner is winning: free choice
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
// call: people must press the ikka button before the card; computer players always say it
function play(g,c,call=true){
  const p=g.turn,h=g.hands[p],ikka=call&&isIkka(g,c);
  const bad=foul(h,g.trick,g.t,p,g.lock,c);                   // only possible in a "cutting" game (g.cut)
  g.voids[p][c>>3]=0;if(g.trick.length&&(c>>3)!==(g.trick[0].c>>3))g.voids[p][g.trick[0].c>>3]=1;
  h.splice(h.indexOf(c),1);g.trick.push({p,c,bad});g.played.push(c);
  g.say[p]=ikka?'إكه!':'';
  if(h.length===7&&g.proj[p].length)g.say[p]=g.proj[p].map(x=>x.name).join(' و');
  if(g.baloot===p&&balCounts(g)&&(c>>3)===g.t&&((c&7)===5||(c&7)===6)&&!h.includes(g.t*8+5)&&!h.includes(g.t*8+6))g.say[p]='بلوت!';
  if(g.trick.length===4)g.phase='trick';else g.turn=(p+1)%4;
}
function endTrick(g){
  const w=best(g.trick,g.t);let s=0;for(const x of g.trick)s+=pt(x.c,g.t);
  if(!g.hands[0].length)s+=10;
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
  g.result={kind,k,out,pr,bl,pts:g.pts.slice()};
  g.phase=Math.max(...g.score)>=TARGET&&g.score[0]!==g.score[1]?'over':'done';
}

// ---- cutting games: illegal cards are allowed, and the other side may challenge them ----
const FOULS={suit:'قاطع',cut:'ما دق بالحكم',up:'ما كبّر بالحكم',lock:'ربّع والدبل مقفول'};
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
  score(g,right?1-(p&1):1-(by&1));
  g.result.q={by,p,type,right,real:x.bad||null,card:x.c,hand,trick};
}
// What a computer seat can prove from played cards alone: someone later showed a card that he was hiding.
// Called a challenge, saw all the cards, and named nothing: it counts as a wrong one.
function giveUp(g,by){score(g,1-(by&1));g.result.q={by,p:-1,type:'none',right:false,real:null,card:-1,hand:[]}}
function findFoul(g,by){
  const A=allTricks(g);
  for(let i=0;i<A.length;i++)for(let n=0;n<A[i].length;n++){const x=A[i][n];
    if(((x.p^by)&1)===0)continue;
    const type=foul([x.c,...cardsAfter(g,i,x.p)],A[i].slice(0,n),g.t,x.p,g.lock,x.c);
    if(type)return {by,i,p:x.p,type}}
  return null;
}
// "Sawa": the leader claims every remaining trick. House rule: every card he holds must already be
// the highest left in its suit (nobody holds a bigger one, his partner included, even if it would fall under another card first),
// and he himself must be able to take all the tricks against any legal defence.
function sawaOk(g,p=g.turn){
  const t=g.t,m=p&1,H=g.hands.map(h=>h.slice());
  if(H[p].some(c=>[1,2,3].some(i=>H[(p+i)%4].some(x=>(x>>3)===(c>>3)&&ord(x,t)>ord(c,t)))))return false;
  const go=(turn,trick)=>{
    if(trick.length===4){const w=best(trick,t).p;return w===p&&(!H[w].length||go(w,[]))}
    const L=legal(H[turn],trick,t,turn,g.lock),ours=(turn&1)===m;
    for(const c of L){const k=H[turn].indexOf(c);H[turn].splice(k,1);
      const r=go((turn+1)%4,[...trick,{p:turn,c}]);H[turn].splice(k,0,c);if(r===ours)return ours}
    return !ours;
  };
  return go(p,[]);
}
const SAWA_MAX=4;
const canSawa=g=>g.cut&&g.phase==='play'&&!g.trick.length&&g.hands[g.turn].length<=SAWA_MAX&&g.hands[g.turn].length>0;
function claim(g){g.sawa={p:g.turn};g.phase='sawa';g.say=['','','',''];g.say[g.turn]='سوا!'}
function answerSawa(g,by){                                    // by = challenger's seat, or null when nobody objects
  const p=g.sawa.p,hand=g.hands[p].slice();
  if(by!==null){const wrong=!sawaOk(g,p);score(g,wrong?by&1:p&1);g.result.q={by,p,type:'sawa',right:wrong,hand};return}
  let s=10;for(const h of g.hands)for(const c of h)s+=pt(c,g.t);
  g.pts[p&1]+=s;g.won[p&1]+=g.hands[p].length;score(g);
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

// ---- computer players: deal the unseen cards at random many times, play each out, average ----
function quick(hands,p,trick,t,lock){
  const L=legal(hands[p],trick,t,p,lock);if(L.length===1)return L[0];
  const boss=c=>{for(let q=0;q<4;q++)if(q!==p)for(const x of hands[q])if((x>>3)===(c>>3)&&ord(x,t)>ord(c,t))return false;return true};
  const cost=c=>pt(c,t)*2+ord(c,t)+((c>>3)===t?14:0);
  const min=a=>a.reduce((m,c)=>cost(c)<cost(m)?c:m), max=a=>a.reduce((m,c)=>pt(c,t)>pt(m,t)?c:m);
  if(!trick.length){
    const B=L.filter(c=>boss(c)&&(t<0||(c>>3)===t||![1,3].some(i=>{const h=hands[(p+i)%4];
      return !h.some(x=>(x>>3)===(c>>3))&&h.some(x=>(x>>3)===t)})));
    return B.length?max(B):min(L);
  }
  const w=best(trick,t),mate=((w.p^p)&1)===0,last=trick.length===3;
  if(mate&&(last||boss(w.c))){const N=L.filter(c=>(c>>3)!==t);return max(N.length?N:L)}
  const W=L.filter(c=>beats(c,w.c,t));
  if(!W.length)return min(L);
  if(last)return W.some(c=>(c>>3)!==t)?max(W):min(W);
  const cut=W.filter(c=>(c>>3)===t&&(trick[0].c>>3)!==t);if(cut.length)return mate?min(L):min(cut);
  const B=W.filter(boss);return B.length&&!mate?max(B):min(L);
}
function playout(hands,trick,turn,t,buyer,pts,won,me,lock,dbl){
  pts=pts.slice();won=won.slice();trick=trick.slice();
  for(;;){
    if(trick.length===4){
      const w=best(trick,t);let s=0;for(const x of trick)s+=pt(x.c,t);
      const end=!hands[0].length&&!hands[1].length&&!hands[2].length&&!hands[3].length;
      pts[w.p&1]+=s+(end?10:0);won[w.p&1]++;trick=[];turn=w.p;if(end)break;
    }
    const c=quick(hands,turn,trick,t,lock),h=hands[turn];h.splice(h.indexOf(c),1);trick.push({p:turn,c});turn=(turn+1)%4;
  }
  const m=me&1,b=buyer&1,T=pts[0]+pts[1];let d=pts[m]-pts[1-m];
  if(!won[0]||!won[1])d=(won[m]?1:-1)*T*(dbl?.9:1.6);      // kaboot is never doubled, so it pays less than a doubled win
  else if(dbl)d=d*.2+(d>0?T:-T);else if(pts[b]<pts[1-b])d=b===m?-T:T;
  return d;
}
function sample(g,me){                                        // uses only what seat `me` may know
  const mine=g.hands[me],known=!g.played.includes(g.up)&&g.taker!==me;
  const pool=[];for(let c=0;c<32;c++)if(!mine.includes(c)&&!g.played.includes(c)&&!(known&&c===g.up))pool.push(c);
  for(let tr=0;;tr++){
    shuffle(pool);const H=[[],[],[],[]];H[me]=mine.slice();if(known)H[g.taker].push(g.up);
    const need=g.hands.map((h,p)=>h.length-H[p].length),can=c=>[0,1,2,3].filter(p=>tr>30||!g.voids[p][c>>3]);
    const order=pool.map(c=>[can(c).length,c]).sort((a,b)=>a[0]-b[0]);let ok=true;
    for(const [,c] of order){const f=can(c).filter(p=>need[p]>0);if(!f.length){ok=false;break}
      let r=Math.random()*f.reduce((s,p)=>s+need[p],0),q=f[0];for(const p of f){q=p;r-=need[p];if(r<0)break}
      H[q].push(c);need[q]--}
    if(ok)return H;
  }
}
function rate(g,n=70){
  const p=g.turn,L=legal(g.hands[p],g.trick,g.t,p,g.lock);if(L.length===1)return[{c:L[0],v:0}];
  const sum=L.map(()=>0);
  for(let i=0;i<n;i++){const H=sample(g,p);
    L.forEach((c,j)=>{const h=H.map(x=>x.slice());h[p].splice(h[p].indexOf(c),1);
      sum[j]+=playout(h,[...g.trick,{p,c}],(p+1)%4,g.t,g.buyer,g.pts,g.won,p,g.lock,g.mult>1)})}
  return L.map((c,j)=>({c,v:sum[j]/n})).sort((a,b)=>b.v-a.v);
}
function rateBids(g,n=90){
  const p=g.turn,own=!!g.bid&&g.bid.p===p,out=own?[]:[{k:'pass',v:0}];
  for(const o of bidOptions(g)){if(o.k==='pass'&&!own)continue;
    const t=o.k==='hokum'?o.s:o.k==='pass'?g.bid.t:-1,to=o.k==='ashkal'?(p+2)%4:p;let s=0;
    for(let i=0;i<n;i++){const d=shuffle([...Array(32).keys()].filter(c=>c!==g.up&&!g.hands[p].includes(c)));
      const H=[0,1,2,3].map(q=>{const h=q===p?g.hands[p].slice():[];if(q===to)h.push(g.up);return h.concat(d.splice(0,8-h.length))});
      s+=playout(H,[],(g.dealer+1)%4,t,p,[0,0],[0,0],p)}
    // Sun is worth more per point; if someone already bought Hokum, demand a stronger hand to take over.
    out.push({...o,v:s/n*(t<0?1.4:1)-(g.bid&&!own?60:t<0?20:0)});
  }
  return out.sort((a,b)=>b.v-a.v);
}
// Chance of winning the hand from the first five cards, assuming the others had a reason for what they said.
function winChance(g,n=120){
  const p=g.turn,t=g.t,b=g.buyer,H0=g.hands[p];let w=0;
  const tr=h=>h.filter(c=>(c>>3)===t),top=h=>tr(h).some(c=>TR_ORD[c&7]>5);
  for(let i=0;i<n;i++){let H;
    for(let k=0;k<40;k++){const d=shuffle([...Array(32).keys()].filter(c=>c!==g.up&&!H0.includes(c)));
      H=[0,1,2,3].map(q=>{const h=q===p?H0.slice():[];if(q===g.taker)h.push(g.up);return h.concat(d.splice(0,8-h.length))});
      if(t<0||((p===b||(tr(H[b]).length>2&&top(H[b])))&&(g.dbl===null||g.dbl===p||tr(H[g.dbl]).length>2)))break}
    if(playout(H,[],(g.dealer+1)%4,t,b,[0,0],[0,0],p,false,true)>0)w++}
  return w/n;
}
// Minimum chance needed per level. The coach is strict; computer players are bolder so doubling actually happens.
const NEED=[0,0,.55,.62,.7,.85], BOLD=[0,0,.4,.58,.66,.82];
function rateDouble(g,n,need=BOLD){
  const w=winChance(g,n),many=g.t>=0&&g.hands[g.turn].filter(c=>(c>>3)===g.t).length>1;
  const O=dblOptions(g).map(o=>({...o,v:o.k==='pass'?0:w-need[g.mult+1]-(O2(g)&&o.lock!==many?.001:0)}));
  return O.sort((a,b)=>b.v-a.v);
}
const O2=g=>dblOptions(g).length>2;                          // open/closed choice: close it when holding trumps to cut with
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
if(typeof module!=='undefined')module.exports={giveUp,isIkka,openProj,FOULS,allTricks,answerSawa,bidOptions,byHand,canSawa,cheat,claim,dblOptions,deal,declare,doBid,doDouble,endTrick,findFoul,foul,legal,newGame,play,projects,pt,qaid,rate,rateBids,rateDouble,sawaOk,sayBaloot,score,shuffle,toGame,why};
