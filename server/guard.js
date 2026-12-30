// Blocking, reports, and what the game's owner does about them.
// Reports come over plain HTTPS (POST /report), so people in friends' rooms, who have no account, can report too.
import Ranks from '../ranks.js';
const OWNER_MAIL='arbaharareef.sa@gmail.com';                  // public address; it counts only together with the secret code
const {cleanName}=Ranks,DAY=864e5,KEEP=90*DAY,MUTE=7*DAY,HOUR=36e5,WHY=['abuse','spam','name','cheat','other'];
const tidy=(t,n)=>typeof t==='string'?t.replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2060-\u2069]/g,' ').replace(/\s+/g,' ').trim().slice(0,n):'';

export default {
  guardInit(){
    const has=this.sql.exec('PRAGMA table_info(players)').toArray().map(c=>c.name);
    for(const c of ['mute','ban'])if(!has.includes(c))this.sql.exec(`ALTER TABLE players ADD COLUMN ${c} INTEGER NOT NULL DEFAULT 0`);
    this.sql.exec('CREATE TABLE IF NOT EXISTS blocks(a TEXT,b TEXT,PRIMARY KEY(a,b))');   // a does not want to hear from b
    // who: the account it is about, or null (a guest in a friends' room, or a letter to the owner). ref: the diwaniya message
    this.sql.exec('CREATE TABLE IF NOT EXISTS reports(id INTEGER PRIMARY KEY AUTOINCREMENT,by TEXT,who TEXT,kind TEXT,why TEXT,name TEXT,text TEXT,ref INTEGER,at INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY,v TEXT)');this.told=new Map();
    this.boss=(this.sql.exec("SELECT v FROM meta WHERE k='boss'").toArray()[0]||{}).v;
  },
  blocks(a,b){return !!this.sql.exec('SELECT 1 FROM blocks WHERE a=? AND b=?',a,b).toArray().length},
  blocked(uid){return this.sql.exec('SELECT p.name,p.code FROM blocks k JOIN players p ON p.uid=k.b WHERE k.a=? ORDER BY p.name',uid).toArray()},
  block(uid,a){
    const him=a.k==='block'&&Number.isInteger(a.id)?this.talker(uid,a.id):typeof a.code==='string'?this.byCode(a.code):null;
    if(!him||him.uid===uid)return;
    if(a.k==='unblock')this.sql.exec('DELETE FROM blocks WHERE a=? AND b=?',uid,him.uid);
    else{
      if(this.sql.exec('SELECT COUNT(*) n FROM blocks WHERE a=?',uid).one().n>=200)return;
      this.sql.exec('INSERT OR IGNORE INTO blocks(a,b) VALUES(?,?)',uid,him.uid);
      this.sql.exec('DELETE FROM friends WHERE (a=? AND b=?) OR (a=? AND b=?)',uid,him.uid,him.uid,uid);this.pals(him.uid)}
    this.pals(uid);this.diwSee(uid);if(this.hallIn.has(uid))this.hallSee(uid);
  },
  talker(uid,id){                                              // who wrote this message, if it is in my own diwaniya or in the public chat
    if(!this.me(uid))return null;const d=this.diwOf(uid);
    return this.sql.exec("SELECT t.uid,t.text,p.name FROM talk t JOIN players p ON p.uid=t.uid WHERE t.id=? AND t.diw IN ('*',?)",id,d&&d.st===1?d.code:'*').toArray()[0]||null},

  report(uid,ip,a){                                            // called by the worker after checking who is asking. Returns 'ok','slow' or 'bad'
    const t=Date.now();if(this.told.size>5000)this.told.clear();
    for(const [k,max] of [['u'+uid,10],['i'+ip,30]]){let q=this.told.get(k);if(!q||t-q.t>HOUR)this.told.set(k,q={t,n:0});if(++q.n>max)return 'slow'}
    const why=WHY.includes(a.why)?a.why:'other';let r=null;
    if(a.kind==='talk'&&Number.isInteger(a.id)){const m=this.talker(uid,a.id);if(m)r={who:m.uid,name:m.name,text:m.text,ref:a.id}}
    else if(a.kind==='player'&&typeof a.code==='string'){const p=this.byCode(a.code);if(p)r={who:p.uid,name:p.name,text:''}}
    else if(a.kind==='diw'&&typeof a.code==='string'){const d=this.sql.exec('SELECT name,owner,about,rules FROM diws WHERE code=?',a.code).toArray()[0];if(d)r={who:d.owner,name:d.name,text:[d.about,d.rules].filter(Boolean).join(' / ')}}
    else if(a.kind==='room'){                                  // the room is not on this server: this is only what the reporter's phone says
      const p=typeof a.uid==='string'?this.me(a.uid):null;r={who:p?a.uid:null,name:cleanName(a.name,12),text:tidy(a.text,100)}}
    else if(a.kind==='letter'){const text=tidy(a.text,600);if(text.length>2)r={who:null,name:tidy(a.mail,80),text}}
    if(!r||r.who===uid)return 'bad';
    this.sql.exec('DELETE FROM reports WHERE at<?',t-KEEP);
    if(this.sql.exec('SELECT 1 FROM reports WHERE by=? AND kind=? AND who IS ? AND text=?',uid,a.kind,r.who,r.text).toArray().length)return 'ok';
    this.sql.exec('INSERT INTO reports(by,who,kind,why,name,text,ref,at) VALUES(?,?,?,?,?,?,?,?)',uid,r.who,a.kind,why,r.name,r.text,r.ref??null,t);
    if(r.ref)this.hallTold(r.ref);
    this.sql.exec('DELETE FROM reports WHERE id<=(SELECT id FROM reports ORDER BY id DESC LIMIT 1 OFFSET 1000)');
    if(this.boss)this.send(this.boss,{k:'boss',n:this.waiting()});
    return 'ok';
  },
  waiting(){return this.sql.exec('SELECT COUNT(*) n FROM reports').one().n},
  ruled(uid,a){                                                // the owner's own messages
    if(a.k==='boss'){                                          // the secret code makes one account the owner, once
      const code=this.env.BOSS,mine=(this.socks.get(uid)||{}).mail===OWNER_MAIL;
      if(!code||(this.boss&&this.boss!==uid&&!mine)||typeof a.code!=='string'||a.code!==code)return this.send(uid,{k:'boss',no:true});
      if(this.boss&&this.boss!==uid){this.sql.exec("DELETE FROM meta WHERE k='boss'");this.send(this.boss,{k:'boss'})}   // the game's own address takes it over from an older account
      this.sql.exec("INSERT OR REPLACE INTO meta(k,v) VALUES('boss',?)",uid);this.boss=uid;this.ownerCoins(uid);return this.send(uid,{k:'boss',n:this.waiting(),now:true,coins:this.me(uid).coins})}
    if(uid!==this.boss)return;
    if(a.k==='judge'){
      const r=Number.isInteger(a.id)?this.sql.exec('SELECT * FROM reports WHERE id=?',a.id).toArray()[0]:null;
      if(a.do==='unban'&&typeof a.code==='string')this.sql.exec('UPDATE players SET ban=0,mute=0 WHERE code=?',a.code);
      if(r){
        if(r.kind==='diw'&&a.do!=='skip'){const d=this.diwOf(r.who);if(d&&d.owner===r.who)this.diwWipe(d)}
        if(r.ref&&a.do!=='skip'){const m=this.sql.exec('SELECT diw FROM talk WHERE id=? AND uid=?',r.ref,r.who).toArray()[0];
          if(m){this.sql.exec('DELETE FROM talk WHERE id=?',r.ref);if(m.diw==='*')this.hallGone(r.ref);else for(const p of this.diwIn(m.diw))this.send(p.uid,{k:'dtalk',gone:r.ref})}}
        const sure=r.who&&r.who!==uid;
        if(a.do==='mute'&&sure)this.sql.exec('UPDATE players SET mute=? WHERE uid=?',Date.now()+MUTE,r.who);
        if(a.do==='ban'&&sure){this.ban(r.who);this.sql.exec('DELETE FROM reports WHERE who=?',r.who)}
        this.sql.exec('DELETE FROM reports WHERE id=?',r.id)}}
    this.send(uid,{k:'reports',list:this.sql.exec('SELECT r.id,r.kind,r.why,r.name,r.text,r.at,r.who IS NOT NULL acct,(SELECT COUNT(DISTINCT x.by) FROM reports x WHERE x.who=r.who) n FROM reports r ORDER BY r.id DESC LIMIT 50').toArray(),
      all:this.waiting(),out:this.sql.exec('SELECT name,code,ban FROM players WHERE ban>0 OR mute>? ORDER BY name LIMIT 100',Date.now()).toArray()});
  },
  ban(uid){
    this.sql.exec('UPDATE players SET ban=1 WHERE uid=?',uid);
    const m=this.games.get(this.where.get(uid));if(m)this.quit(m,m.uids.indexOf(uid));
    this.unline(uid);this.tourLeave(uid);
    const d=this.diwOf(uid);this.diwLeave(uid);this.sql.exec('DELETE FROM talk WHERE uid=?',uid);this.hallIn.delete(uid);this.hallAll();if(d&&d.st===1)this.diwAll(d.code,true);
    const c=this.socks.get(uid);if(c)this.drop(c,4007,'banned');
  },
  guardErase(uid){
    this.sql.exec('DELETE FROM blocks WHERE a=? OR b=?',uid,uid);this.sql.exec('DELETE FROM reports WHERE by=? OR who=?',uid,uid);
    if(this.boss===uid){this.sql.exec("DELETE FROM meta WHERE k='boss'");this.boss=undefined}
  },
};
