// Ranked games. One object keeps the players' points, the waiting lines and every running game,
// deals the cards, checks every move (table.js) and sends each person only his own view.
import {DurableObject} from 'cloudflare:workers';
import E from '../engine.js';
import Table from '../table.js';
import Ranks from '../ranks.js';
const {newTable,act,pending,view,turnLeft,kicked}=Table,{WIN,LOSS,HALF,rankOf_,cleanName}=Ranks;

// Deal with cryptographic randomness, so the cards cannot be predicted.
let pool=null,at=0;
Math.random=()=>{if(!pool||at===pool.length){pool=crypto.getRandomValues(new Uint32Array(4096));at=0}return pool[at++]/4294967296};

// ---- who is this? Google's signed token from Firebase sign-in ----
const KEYS='https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
let keys=null,keysUntil=0;
const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
async function whoIs(token,env){
  const [h,p,s]=String(token).split('.');if(!s)return null;
  const head=JSON.parse(new TextDecoder().decode(bytes(h))),d=JSON.parse(new TextDecoder().decode(bytes(p))),now=Date.now()/1000;
  if(head.alg!=='RS256'||d.aud!==env.PROJECT||d.iss!=='https://securetoken.google.com/'+env.PROJECT||!d.sub||!(d.exp>now)||!(d.iat<now+300))return null;
  if(!d.firebase||d.firebase.sign_in_provider==='anonymous')return null;
  if(!keys||Date.now()>keysUntil||!keys.some(k=>k.kid===head.kid)){
    const r=await fetch(env.KEYS_URL||KEYS);if(!r.ok)throw new Error('keys '+r.status);
    keys=(await r.json()).keys;keysUntil=Date.now()+3600e3}
  const jwk=keys.find(k=>k.kid===head.kid);if(!jwk)return null;
  const alg={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},key=await crypto.subtle.importKey('jwk',{kty:jwk.kty,n:jwk.n,e:jwk.e},alg,false,['verify']);
  return await crypto.subtle.verify(alg,key,bytes(s),new TextEncoder().encode(h+'.'+p))?d.sub:null;
}

export default {
  fetch(req,env){
    if(req.headers.get('Upgrade')!=='websocket')return new Response('arba-harareef ok');
    if(req.headers.get('Origin')!==env.ORIGIN)return new Response('no',{status:403});
    return env.MAJLIS.get(env.MAJLIS.idFromName('main')).fetch(req);
  }
};

const now=()=>Date.now();
const FILL=60000;                                              // waited this long: the computer takes the empty seats
const GRACE=15000,EMPTY=180000;                                // absent: the computer steps in; nobody left at all: the game is dropped
export class Majlis extends DurableObject{
  constructor(ctx,env){
    super(ctx,env);this.sql=ctx.storage.sql;
    this.socks=new Map();this.line=[];this.since=new Map();this.games=new Map();this.where=new Map();
    this.sql.exec('CREATE TABLE IF NOT EXISTS players(uid TEXT PRIMARY KEY,name TEXT,pts INTEGER DEFAULT 0,wins INTEGER DEFAULT 0,losses INTEGER DEFAULT 0)');
    this.sql.exec('CREATE INDEX IF NOT EXISTS best ON players(pts DESC,wins DESC)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS games(id TEXT PRIMARY KEY,data TEXT)');
    for(const r of this.sql.exec('SELECT data FROM games').toArray()){   // after a restart
      const m=JSON.parse(r.data);m.T.key=null;m.T.holdAt=Date.now();m.gone=[0,1,2,3].map(()=>Date.now());this.games.set(m.id,m);
      m.uids.forEach((u,s)=>{if(!m.left[s])this.where.set(u,m.id)});this.people(m);this.changed(m)}
    if(this.games.size)ctx.waitUntil(ctx.storage.setAlarm(Date.now()+30000));
  }
  async alarm(){                                               // keeps running games alive and drops dead connections
    const now=Date.now();
    for(const [,c] of this.socks)if(now-c.seen>50000)this.drop(c,4000,'silent');
    for(const m of [...this.games.values()])if(m.gone.every(t=>t&&now-t>EMPTY))this.close(m);
    if(this.games.size||this.socks.size)await this.ctx.storage.setAlarm(now+30000);
  }
  fetch(){
    const [client,ws]=Object.values(new WebSocketPair());ws.accept();
    const c={ws,uid:null,seen:Date.now(),n:0,t:Date.now(),busy:false};
    const hello=setTimeout(()=>{if(!c.uid)ws.close(4003,'hello')},15000);
    ws.addEventListener('message',e=>{
      const now=Date.now();c.seen=now;if(now-c.t>5000){c.t=now;c.n=0}
      if(++c.n>60||typeof e.data!=='string'||e.data.length>4000)return this.drop(c,4004,'flood');
      if(e.data==='p')return ws.send('p');
      let a;try{a=JSON.parse(e.data)}catch{return}
      if(!a||typeof a!=='object')return;
      if(!c.uid){if(a.k==='hi'&&!c.busy){c.busy=true;clearTimeout(hello);this.hello(c,a).catch(()=>{try{ws.close(4005,'try again')}catch{}})}return}
      this.message(c,a)});
    const bye=()=>{clearTimeout(hello);this.gone(c)};ws.addEventListener('close',()=>{try{ws.close()}catch{}bye()});ws.addEventListener('error',bye);
    return new Response(null,{status:101,webSocket:client});
  }
  send(uid,o){const c=this.socks.get(uid);if(c)try{c.ws.send(JSON.stringify(o))}catch{}}
  drop(c,code,why){try{c.ws.close(code,why)}catch{}this.gone(c)}
  me(uid){return this.sql.exec('SELECT name,pts,wins,losses FROM players WHERE uid=?',uid).toArray()[0]}

  async hello(c,a){
    let uid=null;try{uid=await whoIs(a.token,this.env)}catch(e){if(String(e.message).startsWith('keys'))throw e}
    if(!uid)return c.ws.close(4003,'sign in');
    const old=this.socks.get(uid);if(old)this.drop(old,4001,'other device');
    c.uid=uid;this.socks.set(uid,c);
    const name=cleanName(a.name)||'لاعب',p=this.me(uid);
    if(!p)this.sql.exec('INSERT INTO players(uid,name) VALUES(?,?)',uid,name);
    else if(p.name!==name&&!this.where.has(uid))this.sql.exec('UPDATE players SET name=? WHERE uid=?',name,uid);
    const m=this.games.get(this.where.get(uid));
    this.send(uid,{k:'me',...this.me(uid),playing:!!m});
    if(m){m.gone[m.uids.indexOf(uid)]=0;this.people(m);this.changed(m)}
    if(await this.ctx.storage.getAlarm()===null)await this.ctx.storage.setAlarm(Date.now()+30000);
  }
  gone(c){
    if(!c.uid||this.socks.get(c.uid)!==c)return;
    this.socks.delete(c.uid);this.unline(c.uid);
    const m=this.games.get(this.where.get(c.uid));
    if(m){m.gone[m.uids.indexOf(c.uid)]=Date.now();this.people(m);this.changed(m);setTimeout(()=>{if(this.games.has(m.id)&&this.people(m))this.changed(m)},GRACE+200)}
  }
  message(c,a){
    const uid=c.uid,m=this.games.get(this.where.get(uid));
    if(a.k==='find'&&!m){if(!this.line.includes(uid)){
        this.line.push(uid);this.since.set(uid,now());setTimeout(()=>{if(this.line.includes(uid))this.match(rankOf_(this.me(uid).pts))},this.fill()+50)}
      this.match(rankOf_(this.me(uid).pts))}
    else if(a.k==='stop')this.unline(uid);
    else if(a.k==='top')this.send(uid,{k:'top',...this.top(uid)});
    else if(a.k==='erase')this.erase(c);
    else if(a.k==='leave'&&m)this.quit(m,m.uids.indexOf(uid));
    else if(a.k==='act'&&m){
      const s=m.uids.indexOf(uid);if(!(a.n>m.acks[s]))return;
      m.acks[s]=a.n;act(m.T,s,a.a);this.changed(m)}
  }

  // ---- the best players: names and points only, never ids ----
  top(uid){
    const mine=this.me(uid),above=n=>this.sql.exec('SELECT COUNT(*) n FROM players WHERE pts>?',n).one().n;let at=0,last=-1;
    const list=this.sql.exec('SELECT uid,name,pts FROM players WHERE pts>0 ORDER BY pts DESC,wins DESC LIMIT 20').toArray().map((p,i)=>{
      if(p.pts!==last){at=i+1;last=p.pts}return {at,name:p.name,pts:p.pts,me:p.uid===uid}});
    return {list,at:mine.pts?above(mine.pts)+1:0,pts:mine.pts};
  }
  // ---- the player deletes his account: nothing about him stays, not even in games that others are finishing ----
  erase(c){
    const uid=c.uid,now=this.games.get(this.where.get(uid));this.unline(uid);
    if(now)this.quit(now,now.uids.indexOf(uid));
    for(const m of [...this.games.values()]){const s=m.uids.indexOf(uid);if(s<0)continue;m.uids[s]=null;m.names[s]='لاعب';this.changed(m)}
    this.sql.exec('DELETE FROM players WHERE uid=?',uid);
    this.send(uid,{k:'erased'});this.drop(c,1000,'erased');
  }

  fill(){return +this.env.FILL||FILL}
  // ---- waiting lines: only people of the same rank play together ----
  inRank(r){return this.line.filter(u=>rankOf_(this.me(u).pts)===r)}
  tell(r){const L=this.inRank(r);for(const u of L)this.send(u,{k:'wait',n:L.length,online:this.socks.size,left:Math.max(0,this.fill()-(now()-this.since.get(L[0])))})}
  unline(uid){const i=this.line.indexOf(uid);if(i<0)return;this.line.splice(i,1);this.tell(rankOf_(this.me(uid).pts))}
  match(r){
    const L=this.inRank(r).slice(0,4);if(!L.length||(L.length<4&&now()-this.since.get(L[0])<this.fill()))return this.tell(r);
    this.line=this.line.filter(u=>!L.includes(u));
    const uids=E.shuffle([...L,null,null,null].slice(0,4)),bot=uids.map(u=>!u),T=newTable(bot.map(b=>!b),-1,false);let k=0;
    const m={id:crypto.randomUUID(),T,uids,bot,half:L.length<4,names:uids.map(u=>u?this.me(u).name:'كمبيوتر'+(k++?' '+k:'')),acks:[0,0,0,0],gone:bot.map(b=>b?1:0),left:bot.slice()};
    this.people(m);
    this.sql.exec('INSERT INTO games(id,data) VALUES(?,?)',m.id,'');
    this.games.set(m.id,m);L.forEach(u=>this.where.set(u,m.id));this.changed(m);this.tell(r);
  }

  // ---- a running game ----
  people(m){const was=m.T.hum.join();m.T.hum=m.gone.map((t,s)=>!m.left[s]&&(!t||Date.now()-t<GRACE));return was!==m.T.hum.join()}
  changed(m){
    clearTimeout(m.timer);const g=m.T.g;
    if(g.phase==='over'&&!m.done)this.finish(m);
    m.uids.forEach((u,s)=>{if(m.left[s]||m.gone[s])return;const v=view(g,s);v.ack=m.acks[s];v.left=turnLeft(m.T);v.miss=m.T.miss[s];
      this.send(u,{k:'view',v,names:[0,1,2,3].map(i=>m.names[(i+s)%4]),away:[0,1,2,3].map(i=>i>0&&!m.bot[(i+s)%4]&&!!(m.gone[(i+s)%4]||m.left[(i+s)%4])),half:m.half})});
    if(m.done)return this.close(m);
    const {timer,...data}=m;this.sql.exec('UPDATE games SET data=? WHERE id=?',JSON.stringify(data),m.id);
    const p=pending(m.T);if(p)m.timer=setTimeout(()=>{p.run();for(const s of kicked(m.T))this.quit(m,s,true);if(this.games.has(m.id))this.changed(m)},p.ms/(+this.env.SPEED||1));
  }
  award(uid,won,half,out=false){
    const p=this.me(uid),[win,loss]=half?HALF:[WIN,LOSS],pts=Math.max(0,p.pts+(won?win:-loss));
    this.sql.exec('UPDATE players SET pts=?,wins=wins+?,losses=losses+? WHERE uid=?',pts,won?1:0,won?0:1,uid);
    this.send(uid,{k:'end',won,out,gain:pts-p.pts,...this.me(uid)});
  }
  finish(m){                                                   // points, exactly once: together with removing the game
    m.done=true;const w=m.T.g.score[0]>m.T.g.score[1]?0:1;
    this.ctx.storage.transactionSync(()=>{m.uids.forEach((u,s)=>{if(!m.left[s])this.award(u,(s&1)===w,m.half)});this.sql.exec('DELETE FROM games WHERE id=?',m.id)});
  }
  quit(m,s,out=false){                                                   // walking out is a loss; the computer plays on for the partner
    const u=m.uids[s];m.left[s]=true;m.gone[s]=m.gone[s]||Date.now();this.where.delete(u);m.T.occ[s]=false;this.award(u,false,m.half,out);
    if(m.left.every(Boolean))return this.close(m);
    this.people(m);this.changed(m);
  }
  close(m){
    clearTimeout(m.timer);this.games.delete(m.id);this.sql.exec('DELETE FROM games WHERE id=?',m.id);
    m.uids.forEach(u=>{if(this.where.get(u)===m.id)this.where.delete(u)});
  }
}
