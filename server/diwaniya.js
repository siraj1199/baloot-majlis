// Diwaniyas: a named group with an owner who lets people in, a member list and a chat. One per player.
import Ranks from '../ranks.js';
const {cleanName,decent}=Ranks,MAX=50,TALK=60;
export const cleanTalk=t=>typeof t==='string'?decent(t.replace(/[\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2060-\u2069]/g,' ').replace(/\s+/g,' ').trim().slice(0,100)):'';

export default {
  diwInit(){
    this.sql.exec('CREATE TABLE IF NOT EXISTS diws(code TEXT PRIMARY KEY,name TEXT UNIQUE,owner TEXT,at INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS members(uid TEXT PRIMARY KEY,diw TEXT,st INTEGER,at INTEGER)');   // st: 0 asked to join, 1 in
    this.sql.exec('CREATE INDEX IF NOT EXISTS indiw ON members(diw,st)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS talk(id INTEGER PRIMARY KEY AUTOINCREMENT,diw TEXT,uid TEXT,text TEXT,at INTEGER)');
    this.sql.exec('CREATE INDEX IF NOT EXISTS talks ON talk(diw,id)');this.spoke=new Map();this.topAt=0;
  },
  diwOf(uid){return this.sql.exec('SELECT d.code,d.name,d.owner,m.st FROM members m JOIN diws d ON d.code=m.diw WHERE m.uid=?',uid).toArray()[0]},
  diwIn(code,st=1){return this.sql.exec('SELECT p.uid,p.name,p.pts,p.code FROM members m JOIN players p ON p.uid=m.uid WHERE m.diw=? AND m.st=? ORDER BY p.pts DESC,m.at',code,st).toArray()},
  sameDiw(a,b){const x=this.diwOf(a),y=this.diwOf(b);return !!x&&!!y&&x.st===1&&y.st===1&&x.code===y.code},
  diwSee(uid,full=true){
    if(!this.socks.has(uid))return;
    const d=this.diwOf(uid);if(!d)return this.send(uid,{k:'diw',d:null,top:full?this.diwTop():undefined});
    if(d.st===0)return this.send(uid,{k:'diw',d:{code:d.code,name:d.name,st:0}});
    const boss=d.owner===uid,on=u=>this.where.has(u)?2:this.socks.has(u)?1:0,out=({name,pts,code})=>({name,pts,code});
    this.send(uid,{k:'diw',d:{code:d.code,name:d.name,st:1,boss,list:this.diwIn(d.code).map(p=>({...out(p),on:on(p.uid),me:p.uid===uid,boss:p.uid===d.owner})),
      ask:boss?this.diwIn(d.code,0).map(out):[],
      talk:full?this.sql.exec('SELECT t.id,t.uid,t.text,t.at,p.name FROM talk t JOIN players p ON p.uid=t.uid WHERE t.diw=? AND t.uid NOT IN (SELECT b FROM blocks WHERE a=?) ORDER BY t.id DESC LIMIT ?',d.code,uid,TALK).toArray().reverse().map(t=>this.line1(t,uid,boss)):undefined},
      top:this.diwTop()});
  },
  line1:(t,uid,boss)=>({id:t.id,name:t.name,text:t.text,at:t.at,me:t.uid===uid,del:boss||t.uid===uid}),
  isMuted(uid){return !!this.sql.exec('SELECT 1 FROM players WHERE uid=? AND mute>?',uid,Date.now()).toArray().length},
  diwAll(code,full=false){for(const p of this.diwIn(code))this.diwSee(p.uid,full)},
  diwTop(){                                                    // the strongest, by the points of all members; counted at most every 30 s
    if(Date.now()-this.topAt>30000){this.topAt=Date.now();
      this.topList=this.sql.exec('SELECT d.name,COUNT(*) n,SUM(p.pts) pts FROM diws d JOIN members m ON m.diw=d.code AND m.st=1 JOIN players p ON p.uid=m.uid GROUP BY d.code ORDER BY pts DESC,n DESC LIMIT 20').toArray()}
    return this.topList;
  },
  diw(uid,a){
    const d=this.diwOf(uid),no=r=>this.send(uid,{k:'diwno',r}),boss=d&&d.st===1&&d.owner===uid;
    if(a.do==='see')return this.diwSee(uid);if(a.do==='who')return this.diwSee(uid,false);
    if(a.do==='new'||a.do==='join'){
      if(d)return no('in');
      const t=Date.now();let q=this.adds.get('d'+uid);if(!q||t-q.t>36e5)this.adds.set('d'+uid,q={t,n:0});if(++q.n>30)return no('slow');
      if(a.do==='new'){
        const name=cleanName(a.name,18);if(name.length<2||name.includes('***'))return no('name');
        if(this.sql.exec('SELECT 1 FROM diws WHERE name=?',name).toArray().length)return no('taken');
        let code;do code=this.newCode();while(this.sql.exec('SELECT 1 FROM diws WHERE code=?',code).toArray().length);
        this.sql.exec('INSERT INTO diws(code,name,owner,at) VALUES(?,?,?,?)',code,name,uid,t);this.sql.exec('INSERT INTO members(uid,diw,st,at) VALUES(?,?,1,?)',uid,code,t);this.topAt=0;return this.diwSee(uid)}
      const x=this.sql.exec('SELECT code,owner FROM diws WHERE code=?',String(a.code)).toArray()[0];if(!x||this.blocks(x.owner,uid))return no('none');
      if(this.diwIn(x.code,0).length>=30)return no('full');
      this.sql.exec('INSERT INTO members(uid,diw,st,at) VALUES(?,?,0,?)',uid,x.code,t);this.diwSee(uid);return this.diwSee(x.owner,false)}
    if(!d)return this.diwSee(uid);
    if(a.do==='leave')return this.diwLeave(uid);
    if(d.st!==1)return;
    if(a.do==='say'){
      const text=cleanTalk(a.text),t=Date.now();if(!text)return;if(this.isMuted(uid))return no('mute');if(t-(this.spoke.get(uid)||0)<1000)return no('fast');this.spoke.set(uid,t);
      const id=this.sql.exec('INSERT INTO talk(diw,uid,text,at) VALUES(?,?,?,?) RETURNING id',d.code,uid,text,t).one().id;
      this.sql.exec('DELETE FROM talk WHERE diw=? AND id<=(SELECT id FROM talk WHERE diw=? ORDER BY id DESC LIMIT 1 OFFSET ?)',d.code,d.code,TALK);
      const m={id,uid,text,at:t,name:this.me(uid).name};for(const p of this.diwIn(d.code))if(!this.blocks(p.uid,uid))this.send(p.uid,{k:'dtalk',m:this.line1(m,p.uid,d.owner===p.uid)});return}
    if(a.do==='del'){
      if(!Number.isInteger(a.id))return;const t=this.sql.exec('SELECT uid FROM talk WHERE id=? AND diw=?',a.id,d.code).toArray()[0];
      if(!t||(t.uid!==uid&&!boss))return;this.sql.exec('DELETE FROM talk WHERE id=?',a.id);for(const p of this.diwIn(d.code))this.send(p.uid,{k:'dtalk',gone:a.id});return}
    if(!boss||typeof a.code!=='string')return;                 // the rest is for the owner
    const him=this.byCode(a.code),his=him&&this.diwOf(him.uid);if(!his||his.code!==d.code||him.uid===uid)return this.diwSee(uid,false);
    if(a.do==='ok'&&his.st===0){if(this.diwIn(d.code).length>=MAX)return no('full');this.sql.exec('UPDATE members SET st=1,at=? WHERE uid=?',Date.now(),him.uid);this.topAt=0;this.diwSee(him.uid);this.diwAll(d.code)}
    else if(a.do==='out'){this.sql.exec('DELETE FROM members WHERE uid=?',him.uid);this.topAt=0;this.send(him.uid,{k:'diw',d:null,top:this.diwTop(),why:his.st?'out':'no'});this.diwAll(d.code)}
  },
  diwLeave(uid){                                               // the owner's place goes to whoever has been in longest; the last one out closes it
    const d=this.diwOf(uid);if(!d)return;
    this.sql.exec('DELETE FROM members WHERE uid=?',uid);this.topAt=0;
    if(d.owner===uid){const next=this.sql.exec('SELECT uid FROM members WHERE diw=? AND st=1 ORDER BY at LIMIT 1',d.code).toArray()[0];
      if(next)this.sql.exec('UPDATE diws SET owner=? WHERE code=?',next.uid,d.code);
      else{const asked=this.diwIn(d.code,0);for(const t of ['members','talk'])this.sql.exec(`DELETE FROM ${t} WHERE diw=?`,d.code);this.sql.exec('DELETE FROM diws WHERE code=?',d.code);asked.forEach(p=>this.diwSee(p.uid))}}
    this.diwSee(uid);if(d.st===1)this.diwAll(d.code);else this.diwSee(d.owner,false);
  },
};
