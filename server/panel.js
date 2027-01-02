// The owner's control panel: numbers about the game, and looking after players. Every message is checked to come from the owner's account.
import Prices from '../prices.js';
import Ranks from '../ranks.js';
const KEEP=30,MUTE=7*864e5,MOST=100000,{dayOf}=Prices;          // days of visits kept; most coins given at once

export default {
  panelInit(){
    if(!this.sql.exec('PRAGMA table_info(players)').toArray().some(c=>c.name==='born'))this.sql.exec('ALTER TABLE players ADD COLUMN born INTEGER NOT NULL DEFAULT 0');   // the day of the first visit; 0 = before this was counted
    this.sql.exec('CREATE TABLE IF NOT EXISTS visits(day INTEGER,uid TEXT,PRIMARY KEY(day,uid))');
  },
  visit(uid,fresh){
    const d=dayOf(Date.now());if(fresh)this.sql.exec('UPDATE players SET born=? WHERE uid=?',d,uid);
    this.sql.exec('INSERT OR IGNORE INTO visits(day,uid) VALUES(?,?)',d,uid);this.sql.exec('DELETE FROM visits WHERE day<?',d-KEEP);
  },
  panel(uid,a){
    if(!uid||uid!==this.boss)return;
    if(a.do==='hall'){this.hall(uid,{do:'switch'});return this.panelStats(uid)}
    if(a.do==='stats')return this.panelStats(uid);
    if(a.do==='find')return this.panelFind(uid,a.q);
    const p=typeof a.code==='string'&&this.byCode(a.code);if(!p)return;let r='ok';
    if(a.do==='coins'){
      if(!Number.isInteger(a.n)||!a.n||Math.abs(a.n)>MOST||typeof a.id!=='string'||!/^[\w-]{8,40}$/.test(a.id))r='bad';
      else r=this.ctx.storage.transactionSync(()=>{
        const r=this.coins(p.uid,a.n,'boss','boss:'+a.id);      // pressed twice: counted once
        if(r==='ok'&&a.n>0&&p.uid!==uid)this.sql.exec('INSERT INTO gifts(uid,name,n) VALUES(?,?,?)',p.uid,'أربع حراريف',a.n);return r});
      if(r==='ok'){this.presents(p.uid);if(a.n<0||p.uid===uid)this.send(p.uid,{k:'boss',n:p.uid===uid?this.waiting():undefined,coins:this.me(p.uid).coins,quiet:true})}}
    else if(p.uid===uid)r='self';
    else if(a.do==='mute')this.sql.exec('UPDATE players SET mute=? WHERE uid=?',Date.now()+MUTE,p.uid);
    else if(a.do==='ban')this.ban(p.uid);
    else if(a.do==='free')this.sql.exec('UPDATE players SET ban=0,mute=0 WHERE uid=?',p.uid);
    else return;
    this.send(uid,{k:'panel',r,act:a.do,n:a.n,p:this.panelRow(p.uid)});
  },
  panelRow(u){
    const p=this.sql.exec('SELECT uid,name,code,pts,wins,losses,coins,mute,ban FROM players WHERE uid=?',u).toArray()[0];
    const {uid,...x}=p;return {...x,mute:p.mute>Date.now(),on:this.where.has(uid)?2:this.socks.has(uid)?1:0,last:this.sql.exec('SELECT MAX(day) d FROM visits WHERE uid=?',uid).one().d,me:uid===this.boss};
  },
  panelFind(uid,q){                                            // part of a name, or a whole code; nothing written: who came last
    q=typeof q==='string'?q.trim().slice(0,20):'';
    const L=q?this.sql.exec("SELECT uid FROM players WHERE code=? OR instr(lower(name),lower(?))>0 ORDER BY code=? DESC,pts DESC LIMIT 30",q.toUpperCase(),q,q.toUpperCase()).toArray()
      :this.sql.exec('SELECT p.uid FROM players p JOIN visits v ON v.uid=p.uid GROUP BY p.uid ORDER BY MAX(v.day) DESC,p.pts DESC LIMIT 30').toArray();
    this.send(uid,{k:'panel',q,list:L.map(x=>this.panelRow(x.uid))});
  },
  panelStats(uid){
    const one=(q,...v)=>this.sql.exec('SELECT '+q,...v).one().n,d=dayOf(Date.now()),from=d*864e5-3*36e5;
    const top=this.sql.exec("SELECT why,COUNT(*) n FROM coins WHERE (why LIKE 'scene:%' OR why LIKE 'back:%') GROUP BY why ORDER BY n DESC LIMIT 3").toArray();
    this.send(uid,{k:'panel',s:{all:one('COUNT(*) n FROM players'),on:this.socks.size,play:[...this.where.keys()].length,games:this.games.size,
      days:[0,1,2,3,4,5,6].map(i=>({d:d-i,n:one('COUNT(*) n FROM visits WHERE day=?',d-i),fresh:one('COUNT(*) n FROM players WHERE born=?',d-i)})),
      coins:one('TOTAL(coins) n FROM players WHERE uid<>?',this.boss),earned:one("TOTAL(n) n FROM coins WHERE why IN('daily','win','rank') AND at>=?",from),
      rents:one("COUNT(*) n FROM coins WHERE (why LIKE 'scene:%' OR why LIKE 'back:%') AND at>=?",from),top,
      diws:one('COUNT(*) n FROM diws'),talk:one("COUNT(*) n FROM talk WHERE diw='*'"),phones:this.phones(),off:!!this.hallOff,cases:this.waiting()}});
  },
};
