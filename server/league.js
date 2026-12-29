// The league of the game itself: four tournaments a day at fixed times. People sign up alone, the draw makes the teams,
// tours.js runs the matches, and the best teams get league points. The points start again every month. Free to enter.
import E from '../engine.js';
const HOURS=[14,17,19,21],MIN=4,GROUP=32,LATE=120000,KSA=3*36e5,NOTE=15;   // UTC hours: 5, 8 and 10 in the evening and midnight in Riyadh
const PAY=[10,5,2];                                            // winners, the other finalists, those who lost in the semi-finals
const month=t=>new Date(t+KSA).toISOString().slice(0,7);

export default {
  leagueInit(){
    this.sql.exec('CREATE TABLE IF NOT EXISTS league(uid TEXT PRIMARY KEY,slot INTEGER)');   // signed up for the tournament at this time
    this.sql.exec('CREATE TABLE IF NOT EXISTS lpts(uid TEXT,month TEXT,n INTEGER,PRIMARY KEY(uid,month))');
    this.leagueArm();
  },
  slotAfter(t){
    const every=+this.env.LEAGUE;if(every)return (Math.floor(t/every)+1)*every;   // tests only
    const d=new Date(t),day=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate());
    return [...HOURS,HOURS[0]+24].map(h=>day+h*36e5).find(x=>x>t);
  },
  leagueArm(){                                                 // a timer only while somebody has signed up, so an empty server can sleep
    clearTimeout(this.leagueT);const r=this.sql.exec('SELECT MIN(slot) s FROM league').one();if(!r.s)return;
    this.leagueT=setTimeout(()=>{this.leagueRun();this.leagueArm()},Math.max(50,r.s-Date.now()+20))},
  leagueRun(){                                                 // the time has come: whoever signed up and is here plays
    const now=Date.now(),rows=this.sql.exec('SELECT uid,slot FROM league WHERE slot<=?',now).toArray();if(!rows.length)return;
    this.sql.exec('DELETE FROM league WHERE slot<=?',now);
    const mine=rows.filter(r=>now-r.slot<LATE&&this.socks.has(r.uid)).map(r=>r.uid),free=mine.filter(u=>!this.where.has(u)&&!this.inTour.has(u));
    for(const u of mine)if(!free.includes(u))this.leagueSee(u,'busy');
    if(free.length<MIN){for(const u of free)this.leagueSee(u,'few');return}
    const L=E.shuffle(free),groups=Math.ceil(L.length/GROUP);
    for(let g=0;g<groups;g++){
      const P=L.filter((_,i)=>i%groups===g),teams=Math.ceil(P.length/2);let code;do code=this.newCode();while(this.tours.has(code));
      const t={code,host:null,lg:true,teams,pub:false,at:now,on:false,seats:[...P,null].slice(0,teams*2),names:[],out:[],rounds:[]};
      t.names=t.seats.map(u=>u?this.me(u).name:0);this.tours.set(code,t);P.forEach(u=>{this.inTour.set(u,code);this.leagueSee(u,'go')});this.tourStart(t,()=>{});
    }
  },
  leaguePay(t){
    const give=(x,n,first)=>{if(x===null||x<0)return;for(const u of [t.seats[2*x],t.seats[2*x+1]])if(u&&!t.out.includes(u)){
      this.sql.exec('INSERT INTO lpts(uid,month,n) VALUES(?,?,?) ON CONFLICT(uid,month) DO UPDATE SET n=n+excluded.n',u,month(Date.now()),n);if(first)this.diwNote(u,'league')}};
    const lost=m=>m.w===m.a?m.b:m.a,R=t.rounds,last=R.at(-1)[0];
    give(last.w,PAY[0],true);give(lost(last),PAY[1]);if(R.length>1)for(const m of R.at(-2))give(lost(m),PAY[2]);
    this.sql.exec('DELETE FROM lpts WHERE month<?',month(Date.now()-62*864e5));
  },
  leagueTop(m,n){return this.sql.exec('SELECT l.uid,l.n,p.name FROM lpts l JOIN players p ON p.uid=l.uid WHERE l.month=? AND p.ban=0 ORDER BY l.n DESC,p.pts DESC LIMIT ?',m,n).toArray()},
  leagueSee(uid,why){
    if(!this.socks.has(uid))return;
    const now=Date.now(),slot=this.slotAfter(now),me=month(now),pts=(this.sql.exec('SELECT n FROM lpts WHERE uid=? AND month=?',uid,me).toArray()[0]||{n:0}).n;
    const d=new Date(now+KSA),champ=this.leagueTop(month(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),0)-KSA),1)[0];
    this.send(uid,{k:'league',why,at:slot,left:slot-now,n:this.sql.exec('SELECT COUNT(*) n FROM league WHERE slot=?',slot).one().n,
      me:!!this.sql.exec('SELECT 1 FROM league WHERE uid=? AND slot=?',uid,slot).toArray().length,
      pts,place:pts?this.sql.exec('SELECT COUNT(*) n FROM lpts l JOIN players p ON p.uid=l.uid WHERE l.month=? AND l.n>? AND p.ban=0',me,pts).one().n+1:0,
      top:this.leagueTop(me,NOTE).map(p=>({name:p.name,n:p.n,me:p.uid===uid})),champ:champ?{name:champ.name,n:champ.n}:null});
  },
  league(uid,a){
    if(a.do==='in'){this.sql.exec('INSERT INTO league(uid,slot) VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET slot=excluded.slot',uid,this.slotAfter(Date.now()));this.leagueArm()}
    else if(a.do==='out')this.sql.exec('DELETE FROM league WHERE uid=?',uid);
    this.leagueSee(uid);
  },
  leagueErase(uid){for(const t of ['league','lpts'])this.sql.exec(`DELETE FROM ${t} WHERE uid=?`,uid)},
};
