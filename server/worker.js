// Ranked games. One object keeps the players' points, the waiting lines and every running game,
// deals the cards, checks every move (table.js) and sends each person only his own view.
import {DurableObject} from 'cloudflare:workers';
import E from '../engine.js';
import Table from '../table.js';
import Ranks from '../ranks.js';
import Prices from '../prices.js';
import Backs from '../backs.js';
import Scenes from '../scenes.js';
import Diwaniya from './diwaniya.js';
import Hall from './hall.js';
import Tours from './tours.js';
import League from './league.js';
import Guard from './guard.js';
import News from './news.js';
import Earn from './earn.js';
import Panel from './panel.js';
const {newTable,act,pending,view,turnLeft,kicked,restLeft}=Table,{WIN,LOSS,HALF,lineOf,cleanName}=Ranks;

// Deal with cryptographic randomness, so the cards cannot be predicted.
let pool=null,at=0;
Math.random=()=>{if(!pool||at===pool.length){pool=crypto.getRandomValues(new Uint32Array(4096));at=0}return pool[at++]/4294967296};

// ---- who is this? Google's signed token from Firebase sign-in ----
const KEYS='https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
let keys=null,keysUntil=0;
const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
async function whoIs(token,env,guests=false){
  const [h,p,s]=String(token).split('.');if(!s)return null;
  const head=JSON.parse(new TextDecoder().decode(bytes(h))),d=JSON.parse(new TextDecoder().decode(bytes(p))),now=Date.now()/1000;
  if(head.alg!=='RS256'||d.aud!==env.PROJECT||d.iss!=='https://securetoken.google.com/'+env.PROJECT||!d.sub||!(d.exp>now)||!(d.iat<now+300))return null;
  if(!d.firebase||(!guests&&d.firebase.sign_in_provider==='anonymous'))return null;
  if(!keys||Date.now()>keysUntil||!keys.some(k=>k.kid===head.kid)){
    const r=await fetch(env.KEYS_URL||KEYS);if(!r.ok)throw new Error('keys '+r.status);
    keys=(await r.json()).keys;keysUntil=Date.now()+3600e3}
  const jwk=keys.find(k=>k.kid===head.kid);if(!jwk)return null;
  const alg={name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},key=await crypto.subtle.importKey('jwk',{kty:jwk.kty,n:jwk.n,e:jwk.e},alg,false,['verify']);
  return await crypto.subtle.verify(alg,key,bytes(s),new TextEncoder().encode(h+'.'+p))?d.sub:null;
}

const mailOf=t=>{try{return String(JSON.parse(new TextDecoder().decode(bytes(t.split('.')[1]))).email||'').toLowerCase()}catch{return ''}};   // only after whoIs accepted the token

export default {
  async fetch(req,env){
    const path=new URL(req.url).pathname,hall=()=>env.MAJLIS.get(env.MAJLIS.idFromName('main')),open={'Access-Control-Allow-Origin':env.ORIGIN};
    if(path==='/news')return Response.json(await hall().newsList(),{headers:{...open,'Cache-Control':'no-store'}});
    if(req.method==='POST'&&path==='/phone'){                    // announcements on this phone: on or off
      if(req.headers.get('Origin')!==env.ORIGIN)return new Response('no',{status:403});
      let a;try{const t=await req.text();if(t.length>2000)throw 0;a=JSON.parse(t);if(typeof a.url!=='string')throw 0}catch{return new Response('bad',{status:400,headers:open})}
      return new Response(await hall().phone(req.headers.get('CF-Connecting-IP')||'',a),{headers:open})}
    if(req.method==='POST'&&path==='/report'){
      if(req.headers.get('Origin')!==env.ORIGIN)return new Response('no',{status:403});
      const say=(r,status=200)=>new Response(r,{status,headers:open});
      let a,uid=null;try{const t=await req.text();if(t.length>6000)return say('bad',400);a=JSON.parse(t);uid=await whoIs(a.token,env,true)}catch{return say('bad',400)}
      if(!uid)return say('who',401);
      return say(await hall().report(uid,req.headers.get('CF-Connecting-IP')||'',a))}
    if(req.headers.get('Upgrade')!=='websocket')return new Response('arba-harareef ok');
    if(req.headers.get('Origin')!==env.ORIGIN)return new Response('no',{status:403});
    return env.MAJLIS.get(env.MAJLIS.idFromName('main')).fetch(req);
  }
};

const now=()=>Date.now();
const OWNER=1000000;
const INTRO=3000;                                              // the players' cards are shown before the first turn
const FILL=60000;                                              // waited this long: the computer takes the empty seats
const MAXPALS=100,CODE='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';  // friends: most per player, letters of a player's code
const GRACE=15000,EMPTY=180000;                                // absent: the computer steps in; nobody left at all: the game is dropped
export class Majlis extends DurableObject{                     // coins are added only by earn.js and by a confirmed payment (not built yet)
  constructor(ctx,env){
    super(ctx,env);this.sql=ctx.storage.sql;
    this.socks=new Map();this.line=[];this.since=new Map();this.games=new Map();this.where=new Map();
    this.sql.exec('CREATE TABLE IF NOT EXISTS players(uid TEXT PRIMARY KEY,name TEXT,pts INTEGER DEFAULT 0,wins INTEGER DEFAULT 0,losses INTEGER DEFAULT 0)');
    if(!this.sql.exec('PRAGMA table_info(players)').toArray().some(c=>c.name==='code'))this.sql.exec('ALTER TABLE players ADD COLUMN code TEXT');
    this.sql.exec('CREATE UNIQUE INDEX IF NOT EXISTS codes ON players(code)');
    // a asked b. st: 0 waiting, 1 friends (then there is a row each way), 2 refused, 3 refused and a took it off his list
    this.sql.exec('CREATE TABLE IF NOT EXISTS friends(a TEXT,b TEXT,st INTEGER,PRIMARY KEY(a,b))');
    this.sql.exec('CREATE INDEX IF NOT EXISTS asked ON friends(b,st)');this.adds=new Map();this.calls=new Map();
    if(!this.sql.exec('PRAGMA table_info(players)').toArray().some(c=>c.name==='coins'))this.sql.exec('ALTER TABLE players ADD COLUMN coins INTEGER NOT NULL DEFAULT 0');
    // every change of a balance is written down once; ref names what it was for, so repeating it changes nothing
    this.sql.exec('CREATE TABLE IF NOT EXISTS coins(id INTEGER PRIMARY KEY,uid TEXT,n INTEGER,why TEXT,ref TEXT UNIQUE,at INTEGER)');
    this.sql.exec('CREATE INDEX IF NOT EXISTS spent ON coins(uid,at)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS gifts(id INTEGER PRIMARY KEY,uid TEXT,name TEXT,n INTEGER)');   // not told to the receiver yet
    this.sql.exec('CREATE TABLE IF NOT EXISTS owned(uid TEXT,item TEXT,until INTEGER,PRIMARY KEY(uid,item))');
    this.sql.exec('CREATE INDEX IF NOT EXISTS best ON players(pts DESC,wins DESC)');
    this.diwInit();this.tourInit();this.guardInit();this.newsInit();this.hallInit();this.leagueInit();this.earnInit();this.panelInit();
    if(!this.sql.exec('PRAGMA table_info(players)').toArray().some(c=>c.name==='back'))this.sql.exec('ALTER TABLE players ADD COLUMN back TEXT');
    this.sql.exec('CREATE TABLE IF NOT EXISTS games(id TEXT PRIMARY KEY,data TEXT)');
    for(const r of this.sql.exec('SELECT data FROM games').toArray()){   // after a restart
      const m=JSON.parse(r.data);m.T.key=null;m.T.holdAt=Date.now();m.gone=[0,1,2,3].map(()=>Date.now());this.games.set(m.id,m);
      m.uids.forEach((u,s)=>{if(!m.left[s])this.where.set(u,m.id)});this.people(m);this.changed(m)}
    this.tourResume();
    if(this.games.size)ctx.waitUntil(ctx.storage.setAlarm(Date.now()+30000));
  }
  async alarm(){                                               // keeps running games alive and drops dead connections
    const now=Date.now();
    for(const [,c] of this.socks)if(now-c.seen>50000)this.drop(c,4000,'silent');
    this.tourSweep();
    for(const m of [...this.games.values()])if(m.gone.every(t=>t&&now-t>EMPTY))this.close(m);
    const more=await this.knock();
    if(more||this.games.size||this.socks.size)await this.ctx.storage.setAlarm(Date.now()+(more?1500:30000));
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
  me(uid){return this.sql.exec('SELECT name,pts,wins,losses,code,coins,cups FROM players WHERE uid=?',uid).toArray()[0]}

  async hello(c,a){
    let uid=null;try{uid=await whoIs(a.token,this.env)}catch(e){if(String(e.message).startsWith('keys'))throw e}
    if(!uid)return c.ws.close(4003,'sign in');
    if(a.bg&&this.where.has(uid))return c.ws.close(4006,'playing');   // a page open in the background must not take over a running game
    if(this.sql.exec('SELECT 1 FROM players WHERE uid=? AND ban>0',uid).toArray().length)return c.ws.close(4007,'banned');
    const old=this.socks.get(uid);if(old)this.drop(old,4001,'other device');
    c.uid=uid;c.mail=mailOf(a.token);this.socks.set(uid,c);
    const name=cleanName(a.name)||'لاعب',p=this.me(uid);
    if(!p)this.sql.exec('INSERT INTO players(uid,name) VALUES(?,?)',uid,name);
    else if(p.name!==name&&!this.where.has(uid))this.sql.exec('UPDATE players SET name=? WHERE uid=?',name,uid);
    if(!this.me(uid).code){let code;do code=this.newCode();while(this.byCode(code));
      this.sql.exec('UPDATE players SET code=? WHERE uid=?',code,uid)}
    this.ownerCoins(uid);this.visit(uid,!p);
    const m=this.games.get(this.where.get(uid));
    this.send(uid,{k:'me',...this.me(uid),daily:this.dailyOf(uid),owned:this.owned(uid),playing:!!m,shop:this.env.SHOP==='on',boss:uid===this.boss?this.waiting():undefined});if(!m)this.presents(uid);
    if(m){m.gone[m.uids.indexOf(uid)]=0;this.people(m);this.changed(m)}
    if(await this.ctx.storage.getAlarm()===null)await this.ctx.storage.setAlarm(Date.now()+30000);
  }
  gone(c){
    if(!c.uid||this.socks.get(c.uid)!==c)return;
    this.socks.delete(c.uid);this.hallIn.delete(c.uid);this.unline(c.uid);
    const m=this.games.get(this.where.get(c.uid));
    if(m){m.gone[m.uids.indexOf(c.uid)]=Date.now();this.people(m);this.changed(m);setTimeout(()=>{if(this.games.has(m.id)&&this.people(m))this.changed(m)},GRACE+200)}
  }
  message(c,a){
    const uid=c.uid,m=this.games.get(this.where.get(uid));
    if(a.k==='find'&&this.inTour.has(uid))this.send(uid,{k:'tourno',r:'in'});
    else if(a.k==='find'&&!m){if(!this.line.includes(uid)){
        this.line.push(uid);this.since.set(uid,now());setTimeout(()=>{if(this.line.includes(uid))this.match(lineOf(this.me(uid).pts))},this.fill()+50)}
      this.match(lineOf(this.me(uid).pts))}
    else if(a.k==='stop')this.unline(uid);
    else if(a.k==='top')this.send(uid,{k:'top',...this.top(uid)});
    else if(a.k==='erase')this.erase(c);
    else if(a.k==='friends')this.pals(uid);
    else if(a.k==='diw')this.diw(uid,a);
    else if(a.k==='hall')this.hall(uid,a);
    else if(a.k==='tour')this.tour(uid,a);
    else if(a.k==='league')this.league(uid,a);
    else if(['add','yes','nope','unfriend','ask','no'].includes(a.k)&&typeof a.code==='string')this.pal(uid,a);
    else if(a.k==='news')this.announce(uid,a);
    else if(a.k==='block'||a.k==='unblock')this.block(uid,a);
    else if(['boss','reports','judge'].includes(a.k))this.ruled(uid,a);
    else if(['rent','open','gift'].includes(a.k))this.buy(uid,a);
    else if(a.k==='skin'&&Backs.BACKS.some(b=>b.id===a.d))this.sql.exec('UPDATE players SET back=? WHERE uid=?',a.d,uid);   // checked when it is shown
    else if(a.k==='panel')this.panel(uid,a);
    else if(a.k==='daily')this.daily(uid);
    else if(a.k==='leave'&&m)this.quit(m,m.uids.indexOf(uid));
    else if(a.k==='act'&&m){
      const s=m.uids.indexOf(uid);if(!(a.n>m.acks[s]))return;
      m.acks[s]=a.n;act(m.T,s,a.a);this.changed(m)}
  }

  // ---- the best players: names and points only, never ids ----
  top(uid){
    const mine=this.me(uid),above=n=>this.sql.exec('SELECT COUNT(*) n FROM players WHERE pts>? AND ban=0',n).one().n;let at=0,last=-1;
    const list=this.sql.exec('SELECT uid,name,pts FROM players WHERE pts>0 AND ban=0 ORDER BY pts DESC,wins DESC LIMIT 20').toArray().map((p,i)=>{
      if(p.pts!==last){at=i+1;last=p.pts}return {at,name:p.name,pts:p.pts,me:p.uid===uid}});
    return {list,at:mine.pts?above(mine.pts)+1:0,pts:mine.pts};
  }
  // ---- gold coins: the balance lives only here ----
  ownerCoins(uid){                                             // the owner's own coins: topped up to OWNER in all, counted per account, never again after spending
    if(uid!==this.boss)return;
    const had=this.sql.exec("SELECT COALESCE(SUM(n),0) s FROM coins WHERE uid=? AND why='owner'",uid).toArray()[0].s;
    if(had<OWNER)this.coins(uid,OWNER-had,'owner',`owner:${uid}:${had}`);
  }
  coins(uid,n,why,ref){                                        // 'ok', 'again' (this ref was already counted) or 'poor'
    return this.ctx.storage.transactionSync(()=>{
      if(this.sql.exec('SELECT 1 FROM coins WHERE ref=?',ref).toArray().length)return 'again';
      if(this.me(uid).coins+n<0)return 'poor';
      this.sql.exec('INSERT INTO coins(uid,n,why,ref,at) VALUES(?,?,?,?,?)',uid,n,why,ref,Date.now());
      this.sql.exec('UPDATE players SET coins=coins+? WHERE uid=?',n,uid);return 'ok'});
  }
  owned(uid){return this.sql.exec('SELECT item,until FROM owned WHERE uid=? AND until>?',uid,Date.now()).toArray()}
  backFor(uid){                                                // the card back he chose, if it is free or his days are not over
    const r=uid&&this.sql.exec('SELECT back FROM players WHERE uid=?',uid).toArray()[0],b=r&&Backs.BACKS.find(b=>b.id===r.back);
    return b&&(b.free||this.owned(uid).some(o=>o.item==='back:'+b.id))?b.id:'sadu'}
  buy(uid,a){                                                  // rent an item, or open a session. The prices are ours, never the phone's
    const re=r=>this.send(uid,{k:'bought',r,id:a.id,coins:this.me(uid).coins,owned:this.owned(uid)});
    if(a.k!=='rent'&&this.env.SHOP!=='on')return re('closed'); // until coins can be bought, sessions are free and nothing is given away
    if(typeof a.id!=='string'||!/^[\w-]{8,40}$/.test(a.id))return;   // the phone's own number for this purchase: asked twice, charged once
    const ref=uid+':'+a.id;
    if(a.k==='open')return re(this.coins(uid,-(a.pub?Prices.OPEN_PRICE:Prices.ROOM_PRICE),a.pub?'public':'private',ref));
    if(a.k==='gift')return re(this.gift(uid,a,ref));
    const [kind,id]=String(a.item).split(':'),x=(kind==='back'?Backs.BACKS:kind==='scene'?Scenes.SCENES:[]).find(x=>x.id===id);
    if(!x||x.free)return re('none');
    re(this.ctx.storage.transactionSync(()=>{
      const r=this.coins(uid,-(x.price||Prices.RENT),a.item,ref);
      if(r==='ok'){const had=this.owned(uid).find(o=>o.item===a.item);   // renting again adds days
        this.sql.exec('INSERT INTO owned(uid,item,until) VALUES(?,?,?) ON CONFLICT(uid,item) DO UPDATE SET until=excluded.until',uid,a.item,(had?had.until:Date.now())+Prices.RENT_DAYS*864e5)}
      return r}));
  }
  gift(uid,a,ref){                                             // from my balance to a friend's, both or neither
    const him=this.byCode(String(a.code)),to=him&&him.uid;
    if(!him||this.rel(uid,to)!==1||!Prices.GIFTS.includes(a.n))return 'none';
    const r=this.ctx.storage.transactionSync(()=>{
      if(this.sql.exec('SELECT 1 FROM coins WHERE ref=?',ref).toArray().length)return 'again';
      const today=-this.sql.exec("SELECT TOTAL(n) n FROM coins WHERE uid=? AND why='gift' AND n<0 AND at>?",uid,Date.now()-864e5).one().n;
      if(today+a.n>Prices.GIFT_DAY)return 'limit';
      if(this.me(uid).coins>=a.n&&this.canGive(uid)<a.n)return 'earned';
      const r=this.coins(uid,-a.n,'gift',ref);
      if(r==='ok'){this.coins(to,a.n,'gift',ref+':to');this.sql.exec('INSERT INTO gifts(uid,name,n) VALUES(?,?,?)',to,this.me(uid).name,a.n)}
      return r});
    if(r==='ok')this.presents(to);return r;
  }
  presents(uid){                                               // tell him now, or when he comes back
    if(!this.socks.has(uid)||this.where.has(uid))return;
    for(const g of this.sql.exec('SELECT id,name,n FROM gifts WHERE uid=? ORDER BY id LIMIT 20',uid).toArray()){
      this.send(uid,{k:'gifted',name:g.name,n:g.n,coins:this.me(uid).coins});this.sql.exec('DELETE FROM gifts WHERE id=?',g.id)}
  }
  // ---- friends ----
  newCode(){return [...crypto.getRandomValues(new Uint8Array(6))].map(x=>CODE[x%32]).join('')}
  byCode(code){return this.sql.exec('SELECT uid,name,pts FROM players WHERE code=?',code).toArray()[0]}
  rel(a,b){const r=this.sql.exec('SELECT st FROM friends WHERE a=? AND b=?',a,b).toArray()[0];return r?r.st:-1}
  tie(a,b,st){this.sql.exec('INSERT INTO friends(a,b,st) VALUES(?,?,?) ON CONFLICT(a,b) DO UPDATE SET st=excluded.st',a,b,st)}
  count(sql,uid){return this.sql.exec('SELECT COUNT(*) n FROM friends WHERE '+sql,uid).one().n}
  pals(uid){
    if(!this.socks.has(uid))return;
    const mine=this.sql.exec('SELECT p.uid,p.name,p.pts,p.code,f.st FROM friends f JOIN players p ON p.uid=f.b WHERE f.a=? AND f.st<3 ORDER BY p.name',uid).toArray();
    const ask=this.sql.exec('SELECT p.name,p.pts,p.code FROM friends f JOIN players p ON p.uid=f.a WHERE f.b=? AND f.st=0',uid).toArray(),out=({name,pts,code})=>({name,pts,code});
    this.send(uid,{k:'friends',ask,list:mine.filter(p=>p.st===1).map(p=>({...out(p),on:this.where.has(p.uid)?2:this.socks.has(p.uid)?1:0})),sent:mine.filter(p=>p.st!==1).map(out),blocked:this.blocked(uid)});
  }
  pal(uid,a){
    const him=this.byCode(a.code),re=r=>this.send(uid,{k:'pal',r,name:him?him.name:''}),to=him&&him.uid;
    if(a.k==='add'){
      const t=now();let q=this.adds.get(uid);if(!q||t-q.t>3600e3)this.adds.set(uid,q={t,n:0});if(++q.n>30)return re('slow');
      if(!him)return re('none');if(to===uid)return re('self');
      if(this.blocks(uid,to))return re('blocked');if(this.blocks(to,uid))return re('sent');   // he is not told
      const mine=this.rel(uid,to),his=this.rel(to,uid);
      if(mine===1)return re('already');
      if(his<0){                                               // he never asked me: ask him. A refusal is not told
        if(mine<0&&(this.count('a=? AND st<3',uid)>=MAXPALS||this.count('b=? AND st=0',to)>=50))return re('full');
        this.tie(uid,to,mine<0?0:mine===3?2:mine);re('sent')}
      else if(!this.befriend(uid,to))return re('full');else re('friends');
    }else if(!him)return this.pals(uid);
    else if(a.k==='yes'){if(this.rel(to,uid)===0&&!this.befriend(uid,to))re('full')}
    else if(a.k==='nope'){if(this.rel(to,uid)===0)this.tie(to,uid,2);return this.pals(uid)}
    else if(a.k==='unfriend'){const r=this.rel(uid,to);
      if(r===1)this.sql.exec('DELETE FROM friends WHERE (a=? AND b=?) OR (a=? AND b=?)',uid,to,to,uid);
      else if(r===0)this.sql.exec('DELETE FROM friends WHERE a=? AND b=?',uid,to);
      else if(r===2)this.tie(uid,to,3)}
    else{                                                      // 'ask' him to my room, or 'no' to his invitation
      if(this.rel(uid,to)!==1&&!this.sameDiw(uid,to))return;if(this.blocks(uid,to)||this.blocks(to,uid))return re('off');
      if(a.k==='no')return this.send(to,{k:'pal',r:a.busy?'busy':'no',name:this.me(uid).name});
      if(!/^[A-Z2-9]{5}$/.test(a.room))return;
      if(!this.socks.has(to))return re('off');if(this.where.has(to))return re('busy');
      const key=uid+' '+to,t=now();if(t-(this.calls.get(key)||0)<10000)return re('asked');
      if(this.calls.size>5000)this.calls.clear();this.calls.set(key,t);
      const me=this.me(uid);this.send(to,{k:'invite',name:me.name,code:me.code,room:a.room});return re('asked')}
    this.pals(uid);this.pals(to);
  }
  befriend(a,b){
    if([a,b].some(u=>this.count('a=? AND st=1',u)>=MAXPALS))return false;
    this.ctx.storage.transactionSync(()=>{this.tie(a,b,1);this.tie(b,a,1)});return true;
  }
  // ---- the player deletes his account: nothing about him stays, not even in games that others are finishing ----
  erase(c){
    const uid=c.uid,now=this.games.get(this.where.get(uid));this.unline(uid);
    if(now)this.quit(now,now.uids.indexOf(uid));
    for(const m of [...this.games.values()]){const s=m.uids.indexOf(uid);if(s<0)continue;m.uids[s]=null;m.names[s]='لاعب';this.changed(m)}
    this.guardErase(uid);this.tourErase(uid);this.leagueErase(uid);this.sql.exec('DELETE FROM dnews WHERE uid=?',uid);this.diwLeave(uid);this.sql.exec('DELETE FROM talk WHERE uid=?',uid);this.hallIn.delete(uid);
    for(const t of ['coins','owned','gifts','daily','visits'])this.sql.exec(`DELETE FROM ${t} WHERE uid=?`,uid);
    this.sql.exec('DELETE FROM friends WHERE a=? OR b=?',uid,uid);this.sql.exec('DELETE FROM players WHERE uid=?',uid);
    this.hallAll();this.send(uid,{k:'erased'});this.drop(c,1000,'erased');
  }

  fill(){return +this.env.FILL||FILL}
  // ---- waiting lines: only people of the same rank play together ----
  inRank(r){return this.line.filter(u=>lineOf(this.me(u).pts)===r)}
  tell(r){const L=this.inRank(r);for(const u of L)this.send(u,{k:'wait',n:L.length,online:this.socks.size,left:Math.max(0,this.fill()-(now()-this.since.get(L[0])))})}
  unline(uid){const i=this.line.indexOf(uid);if(i<0)return;this.line.splice(i,1);this.tell(lineOf(this.me(uid).pts))}
  match(r){
    const L=this.inRank(r).slice(0,4);if(!L.length||(L.length<4&&now()-this.since.get(L[0])<this.fill()))return this.tell(r);
    this.line=this.line.filter(u=>!L.includes(u));
    const uids=E.shuffle([...L,null,null,null].slice(0,4)),bot=uids.map(u=>!u),T=newTable(bot.map(b=>!b),-1,false);T.intro=INTRO;let k=0;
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
    m.backs=m.backs||m.uids.map((u,s)=>m.bot[s]?['sea','palm'][s&1]:this.backFor(u));
    m.uids.forEach((u,s)=>{if(m.left[s]||m.gone[s])return;const v=view(g,s);v.backs=[0,1,2,3].map(i=>m.backs[(i+s)%4]);v.ack=m.acks[s];v.left=turnLeft(m.T);v.miss=m.T.miss[s];v.rest=restLeft(m.T,s);
      this.send(u,{k:'view',v,names:[0,1,2,3].map(i=>m.names[(i+s)%4]),away:[0,1,2,3].map(i=>i>0&&!m.bot[(i+s)%4]&&!!(m.gone[(i+s)%4]||m.left[(i+s)%4])),half:m.half,g:m.id,tour:!!m.tour})});
    if(m.done)return this.close(m);
    const {timer,...data}=m;this.sql.exec('UPDATE games SET data=? WHERE id=?',JSON.stringify(data),m.id);
    const p=pending(m.T);if(p)m.timer=setTimeout(()=>{p.run();for(const s of kicked(m.T))this.quit(m,s,true);if(this.games.has(m.id))this.changed(m)},p.ms/(+this.env.SPEED||1));
  }
  award(uid,won,half,out=false,game=''){
    const p=this.me(uid),[win,loss]=half?HALF:[WIN,LOSS],pts=Math.max(0,p.pts+(won?win:-loss));
    this.sql.exec('UPDATE players SET pts=?,wins=wins+?,losses=losses+? WHERE uid=?',pts,won?1:0,won?0:1,uid);
    const earn=won?this.winCoins(uid,half,game):null;this.send(uid,{k:'end',won,out,gain:pts-p.pts,earn,...this.me(uid)});
  }
  tourEndMsg(uid,won,out=false){this.send(uid,{k:'end',tour:true,won,out,gain:0,...this.me(uid)})}
  finish(m){                                                   // points, exactly once: together with removing the game
    m.done=true;const w=m.T.g.score[0]>m.T.g.score[1]?0:1;
    this.ctx.storage.transactionSync(()=>{m.uids.forEach((u,s)=>{if(!m.left[s])m.tour?this.tourEndMsg(u,(s&1)===w):this.award(u,(s&1)===w,m.half,false,m.id)});this.sql.exec('DELETE FROM games WHERE id=?',m.id)});
  }
  quit(m,s,out=false){                                                   // walking out is a loss; the computer plays on for the partner
    const u=m.uids[s];m.left[s]=true;m.gone[s]=m.gone[s]||Date.now();this.where.delete(u);m.T.occ[s]=false;
    if(m.tour){this.tourOut(u);this.tourEndMsg(u,false,out)}else this.award(u,false,m.half,out);
    if(m.left.every(Boolean))return this.close(m);
    this.people(m);this.changed(m);
  }
  close(m){
    clearTimeout(m.timer);this.games.delete(m.id);this.sql.exec('DELETE FROM games WHERE id=?',m.id);
    m.uids.forEach(u=>{if(this.where.get(u)===m.id)this.where.delete(u)});if(m.tour)this.tourDone(m);
  }
}
Object.assign(Majlis.prototype,Diwaniya,Hall,Tours,League,Guard,News,Earn,Panel);
