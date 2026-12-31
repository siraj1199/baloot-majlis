// One online table, run on the room owner's phone. No DOM and no network here, so it can be tested in Node.
// T = {g: the real game, occ: seat taken by a person, hum: that person is connected, host: owner's seat, cut,
//      out: put out for not playing; the computer plays there and the seat stays his,
//      secs: time for each turn, 0 = no limit, rest: until when a silent person's seat waits for him, intro: extra ms for the very first turn}
if(typeof module!=='undefined')Object.assign(globalThis,require('./engine.js'));

function newTable(occ,host,cut,secs=10){const T={secs,rest:[0,0,0,0],g:newGame(),occ:occ.slice(),hum:occ.slice(),host,cut,miss:[0,0,0,0],out:[false,false,false,false]};setHand(T);return T}
function setHand(T){Object.assign(T.g,{cut:T.cut,manual:T.occ.slice(),ok:[],hold:null})}
function nextHand(T){deal(T.g);setHand(T)}
const isLast=g=>g.cut&&g.phase==='trick'&&!g.hands[0].length;

// What seat s may see, turned so that s sits at 0. Everything hidden is left out, not just undrawn.
function view(g,s){
  const r=p=>p===null||p===undefined||p<0?p:(p-s+4)%4;
  const seats=a=>[0,1,2,3].map(i=>a[(i+s)%4]),teams=a=>s&1?[a[1],a[0]]:[a[0],a[1]];
  const cards=T=>T.map(x=>x.ik?{p:r(x.p),c:x.c,ik:1}:{p:r(x.p),c:x.c});
  const v={phase:g.phase,round:g.round,cnt:g.cnt,turn:r(g.turn),dealer:r(g.dealer),t:g.t,buyer:r(g.buyer),taker:r(g.taker),dbl:r(g.dbl),
    bid:g.bid&&{p:r(g.bid.p),t:g.bid.t,to:r(g.bid.to)},mult:g.mult,lock:g.lock,up:g.up,cut:g.cut,
    trick:cards(g.trick),tricks:g.tricks.map(cards),played:g.played,voids:seats(g.voids),say:seats(g.say),
    pts:teams(g.pts),won:teams(g.won),score:teams(g.score),hist:[],ask:[],projTeam:-1,
    last:g.last&&{cards:cards(g.last.cards),w:r(g.last.w)},
    hands:seats(g.hands).map((h,i)=>i&&g.phase!=='sawa'&&g.hold!==s?h.map(()=>-1):h.slice()),
    manual:byHand(g,s),proj:[g.proj?g.proj[s]:[],[],[],[]],open:seats(openProj(g)),
    baloot:g.baloot===s?0:-1,balSaid:g.baloot===s?g.balSaid:false,
    sawa:g.sawa&&{p:r(g.sawa.p)},ok:(g.ok||[]).map(r),hold:r(g.hold),result:null};
  if(g.phase==='over'&&g.st)v.st=seats(g.st);                  // not earlier: it tells who played an illegal card
  if(g.have&&v.manual)v.have=[g.have[s],[],[],[]];
  if(g.result){const x=g.result,q=x.q;
    v.result={kind:x.kind,k:x.k<0?-1:x.k^(s&1),out:teams(x.out),pr:teams(x.pr),bl:teams(x.bl),pts:teams(x.pts)};
    if(q)v.result.q={by:r(q.by),p:r(q.p),type:q.type,right:q.right,real:q.real,card:q.card,hand:q.hand}}
  return v;
}

// What an onlooker may see: the table as seat 0 sees it, without anybody's cards or unshown choices.
function spectate(g){
  const v=view({...g,hold:null},0);
  if(g.phase!=='sawa')v.hands=v.hands.map(h=>h.map(()=>-1));
  v.hold=g.hold;v.proj=[[],[],[],[]];delete v.have;v.baloot=-1;v.balSaid=false;v.manual=false;return v;
}

// A person's request. Everything is checked here; returns false when it is not allowed.
function act(T,s,a){
  const g=T.g,ph=g.phase,my=g.turn===s,foe=p=>((p^s)&1)===1,live=['play','trick','sawa'].includes(ph);
  if(!a||typeof a!=='object')return false;
  if(a.k==='here'){T.miss[s]=0;rests(T)[s]=0;return true}        // back at the table after his time ran out
  if(g.hold!==null&&!(g.hold===s&&a.k==='qaid'))return false;
  let done=false;
  if(a.k==='bid'&&my&&(ph==='bid'||ph==='dbl')){
    const o=(ph==='bid'?bidOptions(g):dblOptions(g))[a.i];if(o){(ph==='bid'?doBid:doDouble)(g,o);done=true}
  }else if(a.k==='play'&&my&&ph==='play'&&g.hands[s].includes(a.c)&&(g.cut||legal(g.hands[s],g.trick,g.t,s,g.lock).includes(a.c))){play(g,a.c,!!a.i);done=true}
  else if(a.k==='decl'&&my&&ph==='play'&&g.hands[s].length===8&&byHand(g,s))done=declare(g,a.n,s);
  else if(a.k==='bal'&&my&&ph==='play')done=sayBaloot(g,s);
  else if(a.k==='claim'&&my&&canSawa(g)){claim(g);done=true}
  else if(a.k==='ok'&&((ph==='sawa'&&foe(g.sawa.p))||isLast(g)||ph==='done')){if(!g.ok.includes(s))g.ok.push(s);done=true}
  else if(a.k==='ok'&&ph==='over'&&s===T.host){T.g=newGame();setHand(T);return true}
  else if(a.k==='no'&&ph==='sawa'&&foe(g.sawa.p)){answerSawa(g,s);done=true}
  else if(a.k==='hold'&&a.on&&g.cut&&live&&allTricks(g).some(R=>R.some(x=>foe(x.p)))){g.hold=s;T.holdAt=Date.now();g.say[s]='قيد!';done=true}   // shows him every card, so there is no way back
  else if(a.k==='qaid'&&g.hold===s&&Object.hasOwn(FOULS,a.type)&&foe(a.p)&&allTricks(g)[a.i]?.some(x=>x.p===a.p)){g.hold=null;qaid(g,s,{i:a.i,p:a.p,type:a.type});done=true}
  if(g.phase!==ph)g.ok=[];
  if(done&&(a.k==='bid'||a.k==='play'))T.miss[s]=rests(T)[s]=0;
  return done;
}

const botTeam=(T,p)=>!T.occ[p]&&!T.occ[(p+2)%4];              // only all-computer teams cheat or hunt for cheating
function botMove(T){
  const g=T.g,p=g.turn;
  if(g.phase==='bid')return doBid(g,rateBids(g)[0]);
  if(g.phase==='dbl')return doDouble(g,rateDouble(g)[0]);
  if(byHand(g,p)){                                             // standing in for an absent person: do not lose his points
    if(g.hands[p].length===8)for(const x of g.have[p])declare(g,x.name,p);
    sayBaloot(g,p);
  }
  if(!T.occ[p]&&canSawa(g)&&(sawaOk(g)?Math.random()<.7:botTeam(T,p)&&Math.random()<.05))return claim(g);
  const x=g.cut&&botTeam(T,p)?cheat(g):null;play(g,x===null?rate(g)[0].c:x);
}
// Each turn has a fixed end; other people's messages do not extend it. The seconds of the table, plus one for the network.
const HOLD=60000;                                              // to name the violation after calling a challenge
const MISSES=3,BACK=60000,LOST=30000;                          // LOST: the turn of someone who is not connected, where there is no limit
const rests=T=>T.rest=T.rest||[0,0,0,0],limited=T=>T.secs!==0||!T.hum[T.g.turn];
function turnLeft(T){                                          // ms left for the person whose turn it is, 0 when nobody is on the clock
  const g=T.g,p=g.turn;T.miss=T.miss||[0,0,0,0];
  if(g.hold!==null||!['bid','dbl','play'].includes(g.phase)||!T.occ[p]||rests(T)[p]||!limited(T))return 0;
  const key=[g.phase,g.round,g.cnt,g.mult,p,g.played.length,g.score].join('|');
  if(T.key!==key){T.key=key;T.at=Date.now()+(T.intro||0);T.intro=0}
  return Math.max(1,T.at+(T.secs===0?LOST:(T.secs||10)*1000+1000)-Date.now());
}
const ended=T=>T.g.phase==='over'||(T.one&&T.g.phase==='done');
// The computer played for him three turns in a row: from then on it plays at once, and his seat waits a minute for him to press "back".
const restLeft=(T,p)=>T.occ[p]&&rests(T)[p]&&!ended(T)?Math.max(1,T.rest[p]-Date.now()):0;
const kicked=T=>[0,1,2,3].filter(p=>T.occ[p]&&rests(T)[p]&&Date.now()>=T.rest[p]);   // he did not
function pending(T){
  const p=nextStep(T),r=Math.min(...[0,1,2,3].map(s=>restLeft(T,s)||Infinity));
  return r<(p?p.ms:Infinity)?{ms:r,run(){}}:p;
}
// What should happen by itself next: {ms, run}, or null to wait for a person.
function nextStep(T){
  const g=T.g,all=f=>[0,1,2,3].every(p=>!T.hum[p]||rests(T)[p]||!f(p)||g.ok.includes(p)),any=()=>true;
  const wrap=(ms,f)=>({ms,run(){const ph=g.phase;f();if(T.g===g&&g.phase!==ph)g.ok=[]}});
  if(g.hold!==null)return wrap(Math.max(0,(T.holdAt||Date.now())+HOLD-Date.now()),()=>{const s=g.hold;g.hold=null;giveUp(g,s)});
  if(ended(T))return null;   // a single round ends here
  if(g.phase==='redeal')return wrap(1500,()=>nextHand(T));
  if(g.phase==='done')return wrap(all(any)?200:30000,()=>nextHand(T));
  if(g.cut&&(g.phase==='play'||g.phase==='trick')){
    const by=[0,1,2,3].filter(p=>botTeam(T,p))[0],q=by===undefined?null:findFoul(g,by);
    if(q&&Math.random()<(isLast(g)?.9:.5))return wrap(1200,()=>qaid(g,by,q));
  }
  if(g.phase==='trick')return wrap(isLast(g)?(all(any)?200:20000):openProj(g).some(a=>a.length)?4000:1300,()=>endTrick(g));
  if(g.phase==='sawa'){
    const foe=p=>((p^g.sawa.p)&1)===1,bot=[0,1,2,3].find(p=>foe(p)&&!T.occ[p]);
    if(bot!==undefined&&!sawaOk(g,g.sawa.p)&&Math.random()<.85)return wrap(4000,()=>answerSawa(g,bot));
    return wrap(all(foe)?([0,1,2,3].some(p=>foe(p)&&T.hum[p])?1500:4000):25000,()=>answerSawa(g,null));
  }
  const p=g.turn,left=turnLeft(T);
  if(!left&&T.occ[p]&&!T.rest[p])return null;                  // no limit here, and he is connected: wait for him
  return left?wrap(left,()=>{if(++T.miss[p]>=MISSES)T.rest[p]=Date.now()+BACK;botMove(T)}):wrap(800+(T.intro||0),()=>{T.intro=0;botMove(T)});
}
if(typeof module!=='undefined')module.exports={restLeft,spectate,turnLeft,kicked,newTable,nextHand,view,act,pending,isLast};
