// The public chat: one room for everybody with an account. Its messages are in the diwaniyas' table under the name '*',
// so reporting, blocking and the owner's decisions work the same way for both.
import {cleanTalk} from './diwaniya.js';
const KEEP=100,DAY=864e5,GAP=3000,HALL='*',ENOUGH=3;           // ENOUGH: this many different people report a message and it goes at once
// links and phone numbers, also in Arabic digits: this is how strangers are cheated
const LINK=/https?:|www\.|\b[a-z0-9-]+\.(?:com|net|org|sa|me|io|co|app|link|xyz|info|shop|store|site|online|ly|gg)\b|(?:[0-9٠-٩][\s.\-_]*){8,}/i;

export default {
  hallInit(){
    this.hallIn=new Set();this.hallLast=new Map();
    this.hallOff=!!this.sql.exec("SELECT 1 FROM meta WHERE k='hall'").toArray().length;
  },
  hallLine:(t,uid,boss)=>({id:t.id,name:t.name,pts:t.pts,text:t.text,me:t.uid===uid,del:boss||t.uid===uid}),
  hallSee(uid){
    if(!this.socks.has(uid))return this.hallIn.delete(uid);
    this.sql.exec('DELETE FROM talk WHERE diw=? AND at<?',HALL,Date.now()-DAY);const boss=uid===this.boss;
    this.send(uid,{k:'hall',off:this.hallOff,boss,n:this.hallIn.size,talk:this.hallOff&&!boss?[]:
      this.sql.exec('SELECT t.id,t.uid,t.text,p.name,p.pts FROM talk t JOIN players p ON p.uid=t.uid WHERE t.diw=? AND t.uid NOT IN (SELECT b FROM blocks WHERE a=?) ORDER BY t.id DESC LIMIT ?',HALL,uid,KEEP).toArray().reverse().map(t=>this.hallLine(t,uid,boss))});
  },
  hallAll(){for(const u of [...this.hallIn])this.hallSee(u)},
  hallGone(id){for(const u of this.hallIn)this.send(u,{k:'htalk',gone:id})},
  hallTold(id){                                                // a message was reported
    if(!this.sql.exec('SELECT 1 FROM talk WHERE id=? AND diw=?',id,HALL).toArray().length)return;
    if(this.sql.exec('SELECT COUNT(DISTINCT by) n FROM reports WHERE ref=?',id).one().n<ENOUGH)return;
    this.sql.exec('DELETE FROM talk WHERE id=?',id);this.hallGone(id);   // the report keeps the words for the owner
  },
  hall(uid,a){
    const no=r=>this.send(uid,{k:'hallno',r}),boss=uid===this.boss;
    if(a.do==='out')return this.hallIn.delete(uid);
    if(a.do==='see'){this.hallIn.add(uid);return this.hallSee(uid)}
    if(a.do==='say'){
      const text=cleanTalk(a.text),t=Date.now(),last=this.hallLast.get(uid);if(!text)return;
      if(this.hallOff&&!boss)return no('off');
      if(this.isMuted(uid))return no('mute');
      if(LINK.test(text))return no('link');
      if(last&&t-last.t<GAP)return no('fast');if(last&&last.text===text&&t-last.t<60000)return no('same');
      if(this.hallLast.size>5000)this.hallLast.clear();this.hallLast.set(uid,{t,text});
      const id=this.sql.exec('INSERT INTO talk(diw,uid,text,at) VALUES(?,?,?,?) RETURNING id',HALL,uid,text,t).one().id;
      this.sql.exec('DELETE FROM talk WHERE diw=? AND (at<? OR id<=(SELECT id FROM talk WHERE diw=? ORDER BY id DESC LIMIT 1 OFFSET ?))',HALL,t-DAY,HALL,KEEP);
      const p=this.me(uid),m={id,uid,text,name:p.name,pts:p.pts};
      for(const u of this.hallIn)if(!this.blocks(u,uid))this.send(u,{k:'htalk',n:this.hallIn.size,m:this.hallLine(m,u,u===this.boss)});return}
    if(a.do==='del'||a.do==='mute'){
      const t=Number.isInteger(a.id)?this.sql.exec('SELECT uid FROM talk WHERE id=? AND diw=?',a.id,HALL).toArray()[0]:null;
      if(!t||(!boss&&(a.do==='mute'||t.uid!==uid)))return;
      if(a.do==='mute'&&t.uid!==uid)this.sql.exec('UPDATE players SET mute=? WHERE uid=?',Date.now()+7*DAY,t.uid);
      this.sql.exec('DELETE FROM talk WHERE id=?',a.id);return this.hallGone(a.id)}
    if(a.do==='switch'&&boss){                                 // the owner closes it when nobody can keep an eye on it
      this.hallOff=!this.hallOff;this.sql.exec("DELETE FROM meta WHERE k='hall'");if(this.hallOff)this.sql.exec("INSERT INTO meta(k,v) VALUES('hall','off')");this.hallAll()}
  },
};
