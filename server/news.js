// The owner's announcements: kept for everybody to read (GET /news), and a knock on the phones that asked for it (Web Push).
// The knock carries no text: the phone wakes sw.js, which reads the newest announcement from here.
const HOSTS=/^(fcm\.googleapis\.com|([\w-]+\.)*push\.apple\.com|([\w-]+\.)*push\.services\.mozilla\.com|([\w-]+\.)*notify\.windows\.com)$/;   // never call any other address
const BATCH=40,MOST=20000,b64=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),j64=o=>b64(new TextEncoder().encode(JSON.stringify(o)));
const tidy=(t,n)=>typeof t==='string'?t.replace(/[\u0000-\u0009\u000b-\u001f\u200b\u202a-\u202e\u2060-\u2069]/g,' ').replace(/ +/g,' ').replace(/\n{3,}/g,'\n\n').trim().slice(0,n):'';

export default {
  newsInit(){
    this.sql.exec('CREATE TABLE IF NOT EXISTS news(id INTEGER PRIMARY KEY AUTOINCREMENT,ref TEXT UNIQUE,title TEXT,text TEXT,at INTEGER)');
    this.sql.exec('CREATE TABLE IF NOT EXISTS phones(url TEXT PRIMARY KEY,at INTEGER)');   // no account is written next to them
    this.sql.exec('CREATE TABLE IF NOT EXISTS knocks(url TEXT PRIMARY KEY,tries INTEGER NOT NULL DEFAULT 0)');
  },
  newsList(){return this.sql.exec('SELECT id,title,text,at FROM news ORDER BY id DESC LIMIT 20').toArray()},
  phones(){return this.sql.exec('SELECT COUNT(*) n FROM phones').one().n},
  phone(ip,a){                                                 // a phone asks to be knocked on, or not any more
    const t=Date.now();let q=this.told.get('p'+ip);if(!q||t-q.t>36e5)this.told.set('p'+ip,q={t,n:0});if(++q.n>60)return 'slow';
    let u;try{u=new URL(a.url)}catch{return 'bad'}
    if(a.url.length>1000||!((u.protocol==='https:'&&!u.port&&HOSTS.test(u.hostname))||(this.env.PUSH_TEST&&u.origin===this.env.PUSH_TEST)))return 'bad';
    if(a.off){this.sql.exec('DELETE FROM phones WHERE url=?',a.url);this.sql.exec('DELETE FROM knocks WHERE url=?',a.url);return 'ok'}
    if(this.phones()>=MOST)return 'full';
    this.sql.exec('INSERT OR IGNORE INTO phones(url,at) VALUES(?,?)',a.url,t);return 'ok';
  },
  async announce(uid,a){                                       // only the owner
    if(uid!==this.boss)return;
    if(a.do==='del'&&Number.isInteger(a.id))this.sql.exec('DELETE FROM news WHERE id=?',a.id);
    if(a.do==='send'){
      const title=tidy(a.title,40).replace(/\n/g,' '),text=tidy(a.text,400);
      if(title.length<2||text.length<2||typeof a.ref!=='string'||!/^[\w-]{8,40}$/.test(a.ref))return this.send(uid,{k:'news',r:'bad'});
      const fresh=!this.sql.exec('SELECT 1 FROM news WHERE ref=?',a.ref).toArray().length;   // sent twice by a bad connection: told once
      if(fresh){
        this.sql.exec('INSERT INTO news(ref,title,text,at) VALUES(?,?,?,?)',a.ref,title,text,Date.now());
        if(this.env.VAPID){this.sql.exec('INSERT OR REPLACE INTO knocks(url,tries) SELECT url,0 FROM phones');await this.ctx.storage.setAlarm(Date.now()+100)}}
    }
    if(a.do==='send'||a.do==='del'){const list=this.newsList();for(const u of this.socks.keys())if(u!==uid)this.send(u,{k:'news',list})}
    this.send(uid,{k:'news',r:a.do==='send'?'ok':undefined,list:this.newsList(),phones:this.phones()});
  },
  async knock(){                                               // a batch each time the alarm rings. Returns true while some are left
    const L=this.sql.exec('SELECT url,tries FROM knocks ORDER BY tries LIMIT ?',BATCH).toArray();if(!L.length||!this.env.VAPID)return false;
    const jwk=JSON.parse(this.env.VAPID),alg={name:'ECDSA',namedCurve:'P-256'},key=await crypto.subtle.importKey('jwk',{kty:'EC',crv:'P-256',x:jwk.x,y:jwk.y,d:jwk.d},alg,false,['sign']);
    const raw=new Uint8Array(65),un=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));raw[0]=4;raw.set(un(jwk.x),1);raw.set(un(jwk.y),33);
    const passes=new Map(),pass=async aud=>{if(!passes.has(aud)){const p=j64({typ:'JWT',alg:'ES256'})+'.'+j64({aud,exp:(Date.now()/1000|0)+36000,sub:this.env.ORIGIN+'/baloot-majlis/'});
      passes.set(aud,p+'.'+b64(await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},key,new TextEncoder().encode(p))))}return passes.get(aud)};
    await Promise.all(L.map(async({url,tries})=>{
      let s=0;try{const r=await fetch(url,{method:'POST',headers:{TTL:'86400',Urgency:'normal',Authorization:`vapid t=${await pass(new URL(url).origin)}, k=${b64(raw)}`},signal:AbortSignal.timeout(10000)});s=r.status;await r.body?.cancel()}catch{}
      if(s===404||s===410)this.sql.exec('DELETE FROM phones WHERE url=?',url);   // the game was removed from this phone
      if((!s||s===429||s>=500)&&tries<2)this.sql.exec('UPDATE knocks SET tries=tries+1 WHERE url=?',url);
      else this.sql.exec('DELETE FROM knocks WHERE url=?',url)}));
    return !!this.sql.exec('SELECT 1 FROM knocks LIMIT 1').toArray().length;
  },
};
