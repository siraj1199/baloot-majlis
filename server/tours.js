// Tournaments: teams of two, one loss and you are out. The games run on this server like ranked games, without points.
// t = {code, host, teams, pub, at, on, seats: a player's id or null, two per team, names, out: [ids that walked out], rounds}
// rounds[r][i] = {a, b: team numbers (null: not known yet, -1: nobody), w: the winner, s: [score of a, of b], g: running, at: starts then}
import E from '../engine.js';
import Table from '../table.js';
const FIRST=6000,NEXT=20000,OLD=2*3600e3;

export default {
  tourInit(){
    this.sql.exec('CREATE TABLE IF NOT EXISTS tours(code TEXT PRIMARY KEY,data TEXT)');this.tours=new Map();this.inTour=new Map();
    if(!this.sql.exec('PRAGMA table_info(players)').toArray().some(c=>c.name==='cups'))this.sql.exec('ALTER TABLE players ADD COLUMN cups INTEGER NOT NULL DEFAULT 0');
    for(const r of this.sql.exec('SELECT data FROM tours').toArray()){const t=JSON.parse(r.data);this.tours.set(t.code,t);t.seats.forEach(u=>u&&!t.out.includes(u)&&this.inTour.set(u,t.code))}
  },
  tourResume(){                                                // after a restart, once the games are loaded; a match whose game was lost is played again
    for(const t of [...this.tours.values()])if(t.on){for(const m of t.rounds.flat())if(m.g&&!this.games.has(m.g)){m.g=null;m.at=0}this.tourNext(t)}},
  tourOf(uid){return this.tours.get(this.inTour.get(uid))},
  tourKeep(t){this.sql.exec('INSERT INTO tours(code,data) VALUES(?,?) ON CONFLICT(code) DO UPDATE SET data=excluded.data',t.code,JSON.stringify(t))},
  tourSee(uid,t=this.tourOf(uid)){
    if(!this.socks.has(uid))return;if(!t)return this.send(uid,{k:'tour',t:null});
    this.send(uid,{k:'tour',cups:this.me(uid).cups,t:{code:t.code,lg:!!t.lg,host:t.host===uid,teams:t.teams,pub:t.pub,on:t.on,me:t.seats.indexOf(uid),names:t.names,there:t.seats.map(u=>!!u&&this.socks.has(u)&&!t.out.includes(u)),
      rounds:t.rounds.map(R=>R.map(({a,b,w,s,g,at})=>({a,b,w,s,live:!!g,left:at&&!g&&w===null?Math.max(0,at-Date.now()):0})))}});
  },
  tourTell(t){this.tourKeep(t);for(const u of new Set(t.seats))if(u&&!t.out.includes(u))this.tourSee(u,t)},
  tourEnd(t,why){
    for(const u of t.seats)if(u&&this.inTour.get(u)===t.code){this.inTour.delete(u);if(why)this.send(u,{k:'tour',t:null,why})}
    this.tours.delete(t.code);this.sql.exec('DELETE FROM tours WHERE code=?',t.code);
  },
  tourSweep(){for(const t of [...this.tours.values()])if(!t.on&&Date.now()-t.at>OLD)this.tourEnd(t,'old')},
  tour(uid,a){
    const t=this.tourOf(uid),no=(r,name)=>this.send(uid,{k:'tourno',r,name});
    if(a.do==='see')return this.tourSee(uid);
    if(a.do==='list'){this.tourSweep();return this.send(uid,{k:'tours',list:[...this.tours.values()].filter(t=>t.pub&&!t.on&&this.socks.has(t.host)&&t.seats.includes(null)).slice(-30).map(t=>({code:t.code,name:t.names[t.seats.indexOf(t.host)],teams:t.teams,n:t.seats.filter(Boolean).length}))})}
    if(a.do==='new'){
      if(t)return no('in');if(this.where.has(uid))return no('playing');if(this.tours.size>=500)return no('many');
      let code;do code=this.newCode();while(this.tours.has(code));
      const n=a.teams===8?8:4,x={code,host:uid,teams:n,pub:!!a.pub,at:Date.now(),on:false,seats:Array(n*2).fill(null),names:Array(n*2).fill(0),out:[],rounds:[]};
      x.seats[0]=uid;x.names[0]=this.me(uid).name;this.tours.set(code,x);this.inTour.set(uid,code);return this.tourTell(x)}
    if(a.do==='sit'){                                          // join, or change my seat
      const x=this.tours.get(String(a.code)),s=a.seat;if(!x)return no('none');if(t&&t!==x)return no('in');if(x.on)return no('late');if(this.where.has(uid))return no('playing');
      let to=Number.isInteger(s)&&s>=0&&s<x.seats.length?s:x.seats.indexOf(null);
      if(t&&!Number.isInteger(s))return this.tourSee(uid);
      if(to<0||x.seats[to])return no('full');
      const was=x.seats.indexOf(uid);if(was>=0){x.seats[was]=null;x.names[was]=0}
      x.seats[to]=uid;x.names[to]=this.me(uid).name;this.inTour.set(uid,x.code);this.unline(uid);return this.tourTell(x)}
    if(!t)return this.tourSee(uid);
    if(a.do==='leave')return this.tourLeave(uid);
    if(t.host!==uid||t.on)return;                              // the rest is for whoever opened it, before it starts
    if(a.do==='kick'&&Number.isInteger(a.seat)&&t.seats[a.seat]&&t.seats[a.seat]!==uid){const u=t.seats[a.seat];t.seats[a.seat]=null;t.names[a.seat]=0;this.inTour.delete(u);this.send(u,{k:'tour',t:null,why:'out'});return this.tourTell(t)}
    if(a.do==='go')return this.tourStart(t,no);
  },
  tourStart(t,no){
    const real=[...Array(t.teams).keys()].filter(i=>t.seats[2*i]||t.seats[2*i+1]);if(real.length<2)return no('few');
    const busy=t.seats.find(u=>u&&this.where.has(u));if(busy)return no('busy',this.me(busy).name);
    const order=E.shuffle(real),half=2**Math.ceil(Math.log2(order.length))/2;   // the draw; without enough teams some go through without playing
    t.on=true;t.rounds=[Array.from({length:half},(_,i)=>({a:order[i],b:order[half+i]??-1,w:null,s:[0,0],g:null,at:0}))];
    for(let n=half/2;n>=1;n/=2)t.rounds.push(Array.from({length:n},()=>({a:null,b:null,w:null,s:[0,0],g:null,at:0})));
    t.seats.forEach(u=>u&&this.unline(u));this.tourNext(t,t.lg?15000:FIRST);
  },
  tourNext(t,wait=NEXT){                                       // carry winners forward, and set a time for every match whose teams are known
    const here=x=>[2*x,2*x+1].some(s=>t.seats[s]&&!t.out.includes(t.seats[s]));
    t.rounds.forEach((R,r)=>R.forEach((m,i)=>{
      if(m.w===null&&m.a!==null&&m.b!==null&&!m.g){
        if(m.b<0||!here(m.b))m.w=m.a;else if(!here(m.a))m.w=m.b;   // nobody left on the other side
        else{if(!m.at)m.at=Date.now()+wait/(+this.env.SPEED||1);
          setTimeout(()=>{if(this.tours.get(t.code)===t&&m.w===null&&!m.g){if(here(m.a)&&here(m.b))this.tourPlay(t,r,i);else this.tourNext(t)}},Math.max(0,m.at-Date.now()))}}
      if(m.w!==null&&t.rounds[r+1]){const n=t.rounds[r+1][i>>1],k=i&1?'b':'a';if(n[k]===null)n[k]=m.w}}));
    const last=t.rounds.at(-1)[0];
    if(last.w===null)return this.tourTell(t);
    const cup=t.seats.filter(Boolean).length>=4;               // a cup counts only with four real players or more
    if(cup)for(const u of [t.seats[2*last.w],t.seats[2*last.w+1]])if(u&&!t.out.includes(u)){this.sql.exec('UPDATE players SET cups=cups+1 WHERE uid=?',u);if(!t.lg)this.diwNote(u,'cup')}
    if(t.lg)this.leaguePay(t);
    this.tourTell(t);this.tourEnd(t);
  },
  tourPlay(t,r,i){
    const m=t.rounds[r][i],at=[2*m.a,2*m.b,2*m.a+1,2*m.b+1],uids=at.map(s=>{const u=t.seats[s];return u&&!t.out.includes(u)&&!this.where.has(u)?u:null}),bot=uids.map(u=>!u);let k=0;
    const g={id:crypto.randomUUID(),tour:t.code,r,i,T:Object.assign(Table.newTable(bot.map(b=>!b),-1,false),{intro:3000}),uids,bot,half:false,names:uids.map((u,j)=>u?t.names[at[j]]:'كمبيوتر'+(k++?' '+k:'')),
      acks:[0,0,0,0],gone:uids.map(u=>u&&this.socks.has(u)?0:u?Date.now():1),left:bot.slice()};
    this.people(g);m.g=g.id;this.sql.exec('INSERT INTO games(id,data) VALUES(?,?)',g.id,'');this.games.set(g.id,g);uids.forEach(u=>u&&this.where.set(u,g.id));this.tourTell(t);this.changed(g);
  },
  tourDone(g){                                                 // a match is over, or everybody left it: whoever leads goes through
    const t=this.tours.get(g.tour),m=t&&t.rounds[g.r][g.i];if(!m||m.w!==null)return;
    m.s=g.T.g.score.slice();m.g=null;m.w=m.s[1]>m.s[0]?m.b:m.a;this.tourNext(t);
  },
  tourOut(uid){const t=this.tourOf(uid);if(t&&t.on&&!t.out.includes(uid)){t.out.push(uid);this.inTour.delete(uid);this.tourKeep(t)}},
  tourLeave(uid){
    const t=this.tourOf(uid);if(!t)return;
    if(!t.on){if(t.host===uid){this.tourEnd(t,'cancel');return}
      const s=t.seats.indexOf(uid);t.seats[s]=null;t.names[s]=0;this.inTour.delete(uid);this.tourSee(uid);return this.tourTell(t)}
    const g=this.games.get(this.where.get(uid));if(g&&g.tour===t.code)return this.quit(g,g.uids.indexOf(uid));
    this.tourOut(uid);this.send(uid,{k:'tour',t:null});this.tourNext(t);
  },
  tourErase(uid){this.tourLeave(uid);for(const t of this.tours.values()){const s=t.seats.indexOf(uid);if(s>=0){t.names[s]='لاعب';t.seats[s]=null;this.tourTell(t)}}},
};
