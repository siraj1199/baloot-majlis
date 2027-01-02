// Friends' rooms over Firebase. The room owner's phone runs the table (table.js) and sends each person only his own view.
// The table is also saved in the room, readable only by whoever is its owner. If the owner leaves, closes the page or
// goes silent, another seated player's phone becomes the owner, loads the saved table and carries on.
// This config is public by design; access is controlled by database.rules.json.
const FIREBASE={apiKey:"AIzaSyAAoIu6bCLCyRrO9O71O416uhAj8c2L6vI",authDomain:"arba-harareef.firebaseapp.com",
  databaseURL:"https://arba-harareef-default-rtdb.europe-west1.firebasedatabase.app",projectId:"arba-harareef",
  storageBucket:"arba-harareef.firebasestorage.app",messagingSenderId:"988604059605",appId:"1:988604059605:web:f0ac6863aabe9f9565375c"};
const ls={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{v===null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{}}};

const loadJs=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error('load'));document.head.append(s)});
let fbLoading=null;
const fbAuth=()=>(fbLoading=fbLoading||(async()=>{            // load Firebase once, only when someone goes online
  for(const m of ['app','auth','database'])await loadJs(`vendor/firebase-${m}-compat.js`);
  firebase.initializeApp(FIREBASE);return firebase.auth()})().catch(e=>{fbLoading=null;throw e}));
const fbUser=async()=>{const a=await fbAuth();return new Promise(r=>{const off=a.onAuthStateChanged(u=>{r(u);setTimeout(()=>off(),0)})})};

const cleanTalk=t=>typeof t==='string'?decent(t.replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim().slice(0,100)):'';
const QUICK=['كفو 👏','يا سلام عليك','العب يا رجال','حظكم اليوم','معليش يا خوي','لحظة بس','😂😂','🔥'];   // in public rooms only these can be sent
// What the maker of a session chose: its name, the seconds for a turn (0 = no limit) and the lowest rank that may join. Kept in the
// room's "watch" text until the game starts, and inside the onlookers' view afterwards. The rank is what the joining phone says about itself.
const SPEEDS=[5,10,30,0],tidySet=x=>({t:cleanName(x&&typeof x.t==='string'?x.t:'',18),s:x&&SPEEDS.includes(x.s)?x.s:10,r:x&&Number.isInteger(x.r)&&x.r>0&&x.r<RANKS.length?x.r:0});
function makeNet(ui){
  const N={set:tidySet(),on:false,code:null,seat:-1,host:false,started:false,watching:false,open:false,one:false,back:'sadu',scene:''};
  let db,uid,room,meta=null,seats={},here={},T=null,acks={},gone={},timer=0,graceTimer=0,tick=0,claiming=false,saves=false,beatAt=0,goneAt=0,tickAt=0,beats=0,hostOffs=[],adKey='',adAt=0,adHook=false,backAt=0,since=0,lookAt=0,longSaid=false,absent={},sent=0,sentAt=0,lastView=null,offs=[],online=true;
  async function connect(){
    const a=await fbAuth(),u=await fbUser()||(await a.signInAnonymously()).user;
    uid=u.uid;db=firebase.database();
  }
  const listen=(ref,ev,f)=>{ref.on(ev,f,()=>{});offs.push(()=>ref.off(ev,f))};
  const KICKED='خرجت من الغرفة لأن وقتك خلص 3 مرات وما رجعت خلال دقيقة. تقدر ترجع من رابط الغرفة.';
  const others=()=>[0,1,2,3].some(s=>seats[s]&&seats[s].uid!==uid&&!(T&&T.out[s]));
  const seatOf=u=>[0,1,2,3].find(s=>seats[s]&&seats[s].uid===u)??-1;

  async function create(name,cut,open=false,one=false,set=null){
    await connect();
    const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',code=[...crypto.getRandomValues(new Uint8Array(5))].map(x=>A[x%32]).join('');
    await db.ref(`rooms/${code}/meta`).set({host:uid,at:firebase.database.ServerValue.TIMESTAMP,cut:!!cut,on:false,...(open?{open:true}:{})});
    if(set)await db.ref(`rooms/${code}/watch`).set(JSON.stringify({set:tidySet(set)}));
    if(one)ls.set('arba-one',code);
    await enter(code,name);
  }
  async function enter(code,name){
    await connect();
    room=db.ref('rooms/'+code);
    const m=(await room.child('meta').get()).val();if(!m)throw new Error('gone');
    meta=m;seats=(await room.child('seats').get()).val()||{};N.host=m.host===uid;
    try{N.set=tidySet(JSON.parse((await room.child('watch').get()).val()).set)}catch{N.set=tidySet()}
    if(seatOf(uid)<0){
      if(m.open&&!N.host&&ui.rank()<N.set.r){const e=new Error('rank');e.r=N.set.r;throw e}
      let ok=false;
      for(const s of N.host?[0]:[2,1,3,0]){if(seats[s])continue;
        try{await room.child('seats/'+s).set({uid,name});ok=true;break}catch{}}
      if(!ok)throw new Error('full');
    }else if(seats[seatOf(uid)].name!==name)await room.child(`seats/${seatOf(uid)}/name`).set(name).catch(()=>{});
    if(m.open)N.one=ls.get('arba-one')===code||!!(await db.ref('list/'+code).get().then(s=>parse(code,s.val()),()=>null)||{}).one;
    if(N.one)ls.set('arba-one',code);
    since=Date.now();longSaid=false;absent={};N.on=true;N.code=code;lastView=null;sent=0;history.replaceState(null,'','#r-'+code);
    if(!N.host)ls.set('arba-room',null);
    else{
      try{const s=JSON.parse(ls.get('arba-room'));if(s&&s.code===code&&s.T){T=wake(s.T);acks=s.acks||{}}}catch{}
      if(!T&&m.on)await load();
      if(!T&&m.on)await room.child('meta/on').set(false);
    }
    listen(db.ref('.info/connected'),'value',s=>{online=!!s.val();
      if(online){const h=room.child('here/'+uid);h.onDisconnect().remove();h.set(true);if(T&&N.host){T.key=null;T.holdAt=Date.now();changed()}}refresh()});
    listen(room.child('meta'),'value',s=>{if(!s.exists()){if(N.on)quit('انقفلت الغرفة.');return}meta=s.val();if(N.host&&meta.host!==uid)demote();refresh()});
    listen(room.child('beat'),'value',()=>{beatAt=Date.now()});
    listen(room.child('seats'),'value',s=>{seats=s.val()||{};N.seat=seatOf(uid);
      if(N.seat<0&&N.on&&!moving)return quit(N.started?KICKED:'طلعت من الغرفة.');people();refresh()});
    listen(room.child('here'),'value',s=>{here=s.val()||{};
      if(online&&!here[uid]&&N.on)room.child('here/'+uid).set(true).catch(()=>{});   // my old connection closed after the new one opened
      people();refresh()});
    listen(room.child('view/'+uid),'value',s=>{if(!N.host&&s.exists()){try{lastView=JSON.parse(s.val())}catch{return}
      if(lastView.outs&&lastView.outs[N.seat]&&lastView.ack>=sent)return leave(KICKED,true);refresh()}});
    if(N.host)own();else if(m.on)send({k:'back'});tickAt=Date.now();clearInterval(tick);tick=setInterval(watch,1000);
  }
  // ---- the list of public rooms ----
  function advertise(){                                        // owner: keep my room's line in the list fresh
    if(!meta.open)return;
    if(N.one&&T&&['done','over'].includes(T.g.phase)){if(adKey!=='end'){adKey='end';db.ref('list/'+N.code).remove().catch(()=>{})}return}   // the round is finished
    const i=JSON.stringify({...(N.one?{o:1}:{}),c:!!meta.cut,...(N.set.t?{t:N.set.t}:{}),v:N.set.s,...(N.set.r?{r:N.set.r}:{}),on:!!(meta.on&&T),s:T?T.g.score:[0,0],n:[0,1,2,3].map(s=>seats[s]?cleanName(seats[s].name):0)}),now=Date.now();
    if(i===adKey&&now-adAt<15000)return;
    const ref=db.ref('list/'+N.code);if(!adHook){adHook=true;ref.onDisconnect().remove()}
    adKey=i;adAt=now;ref.set({i,at:firebase.database.ServerValue.TIMESTAMP}).catch(()=>{adKey=''});
  }
  function parse(code,x){                                      // one line of the list, or null when it is damaged
    try{const d=JSON.parse(x.i);if(!/^[A-Z2-9]{5}$/.test(code)||!Array.isArray(d.n)||d.n.length!==4)return null;
      const o=tidySet({t:d.t,s:d.v,r:d.r});
      return {code,title:o.t,secs:o.s,rank:o.r,one:!!d.o,cut:!!d.c,on:!!d.on,score:[0,1].map(k=>Number(d.s&&d.s[k])||0),names:d.n.map(n=>n?cleanName(n)||'لاعب':''),at:x.at}}catch{return null}
  }
  // ---- a single round with whoever else is looking for one ----
  const count=r=>r.names.filter(Boolean).length;
  async function waitingRounds(){                              // fullest first; the code decides between equals, so everyone picks the same room
    const [o,q]=await Promise.all([db.ref('.info/serverTimeOffset').get().catch(()=>null),db.ref('list').orderByChild('at').limitToLast(40).get()]);
    const now=Date.now()+(o&&o.val()||0);
    return Object.entries(q.val()||{}).map(([c,x])=>parse(c,x)).filter(r=>r&&r.one&&!r.on&&now-r.at<25000&&count(r)>0&&count(r)<4).sort((a,b)=>count(b)-count(a)||(a.code<b.code?-1:1));
  }
  async function quick(name){
    await connect();
    for(const r of (await waitingRounds()).slice(0,6))try{return await enter(r.code,name)}catch(e){if(!['gone','full'].includes(e.message))throw e}
    await create(name,false,true,true);
  }
  function gather(now){                                        // every second while a round has not begun
    const u=s=>seats[s]&&seats[s].uid,all=[0,1,2,3];
    if(N.host){
      for(const s of all){const x=u(s);if(!x||x===uid||here[x]){delete absent[s];continue}
        absent[s]=absent[s]||now;if(now-absent[s]>8000){delete absent[s];room.child('seats/'+s).remove().catch(()=>{})}}   // gone while waiting: free the chair
      if(all.every(s=>u(s)&&here[u(s)]))return void begin();
      if(now-since>60000&&!longSaid){longSaid=true;refresh()}
    }
    // Several rooms may have opened at the same moment. Everybody moves, one after the other, towards the fullest one.
    if(now-lookAt>2500+N.seat*800){lookAt=now;const code=N.code;
      waitingRounds().then(L=>{const n=all.filter(u).length,r=L.find(r=>r.code!==code);
        if(r&&N.on&&N.code===code&&!T&&!meta.on&&!moving&&n<4&&(count(r)>n||(count(r)===n&&r.code<code)))ui.hop(r.code)},()=>{})}
  }
  async function browse(cb,fail){                              // follow the list; returns a function that stops
    await connect();let raw={},off=0,dead=false;
    const o=db.ref('.info/serverTimeOffset'),q=db.ref('list').orderByChild('at').limitToLast(40);
    const emit=()=>{if(dead)return;const now=Date.now()+off,L=[];
      for(const [code,x] of Object.entries(raw)){
        if(now-x.at>45000){if(now-x.at>300000)db.ref('list/'+code).remove().catch(()=>{});continue}
        const r=parse(code,x);if(r)L.push(r)}
      cb(L.sort((a,b)=>b.names.filter(n=>!n).length%4-a.names.filter(n=>!n).length%4||(a.code<b.code?-1:1)))};
    const fo=s=>{off=s.val()||0},fq=s=>{raw=s.val()||{};emit()};
    o.on('value',fo);q.on('value',fq,()=>{if(!dead)fail()});const t=setInterval(emit,5000);
    return()=>{dead=true;clearInterval(t);o.off('value',fo);q.off('value',fq)};
  }
  async function look(code){                                   // sit beside the table and watch
    await connect();room=db.ref('rooms/'+code);
    const m=(await room.child('meta').get()).val();if(!m||!m.open)throw new Error('gone');
    meta=m;seats=(await room.child('seats').get()).val()||{};
    const first=(await room.child('watch').get()).val();if(!m.on||!first||!JSON.parse(first).phase)throw new Error('soon');
    N.on=N.watching=N.started=N.open=true;N.seat=0;N.code=code;lastView=JSON.parse(first);
    listen(db.ref('.info/connected'),'value',s=>{online=!!s.val();refresh()});
    listen(room.child('meta'),'value',s=>{if(!s.exists()||!s.val().on){if(N.on)quit('خلصت الجلسة.');return}meta=s.val();refresh()});
    listen(room.child('seats'),'value',s=>{seats=s.val()||{};refresh()});
    listen(room.child('here'),'value',s=>{here=s.val()||{};refresh()});
    listen(room.child('watch'),'value',s=>{if(!s.exists())return;let v;try{v=JSON.parse(s.val())}catch{return}if(!v.phase)return;lastView=v;refresh()});
  }
  let moving=false;
  async function sit(s){
    if(seats[s]||meta.on||moving)return;moving=true;const old=N.seat,me=seats[old];
    try{await room.child('seats/'+s).set(me);await room.child('seats/'+old).remove()}catch{}
    moving=false;refresh();
  }

  // ---- passing the table on ----
  // a saved table: the times in it may come from another phone's clock
  const wake=t=>Object.assign(t,{out:t.out||[],key:null,holdAt:Date.now(),rest:(t.rest||[0,0,0,0]).map(x=>x?Date.now()+60000:0)});
  async function load(){                                       // the saved table, if there is one
    try{const s=JSON.parse((await room.child('save').get()).val());if(s&&s.T){T=wake(s.T);acks=s.acks||{}}}catch{}
  }
  const save=()=>room.child('save').set(JSON.stringify(T?{T,acks}:{})).then(()=>{saves=true;N.closes=false},()=>{});
  function own(){                                              // from here on this phone runs the table
    N.host=true;N.closes=!saves;beats=0;if(T){T.host=N.seat;T.out[N.seat]=false}else save();
    const ref=room.child('act'),f=s=>{let a;try{a=JSON.parse(s.val())}catch{return}
        if(!a||!(a.n>(acks[s.key]||0)))return;acks[s.key]=a.n;const seat=seatOf(s.key);if(T&&seat>=0){if(a.k==='chat')return say(seat,s.key,a.t);               // must not restart anybody's clock
          if(a.k==='skin'){if(BACKS.some(b=>b.id===a.d)){(T.skins=T.skins||{})[s.key]=a.d}return push()}
          if(a.k==='back'){T.out[seat]=false;act(T,seat,{k:'here'});people()}else act(T,seat,a)}changed()};
    for(const ev of ['child_added','child_changed']){ref.on(ev,f,()=>{});hostOffs.push(()=>ref.off(ev,f))}
    if(T){people();changed()}
  }
  function demote(){                                           // someone took over while this phone was away
    hostOffs.forEach(f=>f());hostOffs=[];clearTimeout(timer);clearTimeout(graceTimer);
    N.host=N.closes=adHook=false;adKey='';T=null;acks={};gone={};beatAt=Date.now();ls.set('arba-room',null);
  }
  async function claim(){                                      // the database allows it only when the owner is really gone
    claiming=true;const r=room;
    try{await r.child('meta/host').set(uid);await load();if(room===r&&N.on){if(!T&&meta.on)await r.child('meta/on').set(false);own();refresh()}}
    catch{goneAt=Date.now()+3000}
    claiming=false;
  }
  function watch(){                                            // every second: the owner says "still here", the others listen for it
    const now=Date.now(),slept=now-tickAt>4000;tickAt=now;
    if(!N.on||!meta||!online||slept){beatAt=now;goneAt=0;return}
    if(N.host)advertise();
    if(N.one&&!N.watching&&N.seat>=0&&!T&&!meta.on&&!moving)gather(now);
    if(N.started&&!N.watching&&lastView&&N.seat>=0&&lastView.backs&&lastView.backs[0]!==N.back&&now-backAt>4000){   // tell the table which card back I use
      if(N.host&&T){(T.skins=T.skins||{})[uid]=N.back;push()}else if(!N.host&&lastView.ack>=sent){backAt=now;send({k:'skin',d:N.back})}}
    if(N.host){if(beats++%4===0)room.child('beat').set(firebase.database.ServerValue.TIMESTAMP).catch(()=>{});return}
    if(claiming||N.seat<0)return;
    const h=meta.host,hs=seatOf(h),left=!here[h]&&(hs<0||!!(lastView&&lastView.outs&&lastView.outs[hs])),lost=h===uid||!here[h]||(beatAt&&now-beatAt>13000);
    if(!lost){goneAt=0;return}
    goneAt=goneAt||now;                                        // a reload gets a few seconds; the next seats wait their turn
    const turn=[0,1,2,3].filter(s=>seats[s]&&seats[s].uid!==h&&here[seats[s].uid]).indexOf(N.seat);
    if(now-goneAt>=(left||here[h]?0:5000)+Math.max(0,turn)*2500)claim();
  }

  // ---- owner only ----
  function people(){                                           // who is seated and who is reachable; 15 s of grace
    if(!T||!N.host)return;let was=JSON.stringify([T.occ,T.hum]);
    clearTimeout(graceTimer);let wait=false;
    for(let s=0;s<4;s++){const u=seats[s]&&seats[s].uid;T.occ[s]=!!u&&!T.out[s];
      if(!T.occ[s]){T.hum[s]=false;continue}
      if(here[u]||u===uid){delete gone[u];T.hum[s]=true}
      else{gone[u]=gone[u]||Date.now();T.hum[s]=Date.now()-gone[u]<15000;wait=wait||T.hum[s]}}
    if(wait)graceTimer=setTimeout(()=>people(),4000);
    if(was!==JSON.stringify([T.occ,T.hum]))changed();
  }
  function changed(){
    if(!T)return;
    push();clearTimeout(timer);
    const p=pending(T),due=p&&Date.now()+p.ms;if(!p||!online)return;
    timer=setTimeout(()=>{
      if(Date.now()-due>3000){T.key=null;T.holdAt=Date.now();return changed()}       // this phone was asleep: nobody's time ran out
      p.run();
      if(kicked(T).includes(N.seat)){                          // I did not come back. With nobody to take the table over, my seat keeps waiting
        if(saves&&others()){act(T,N.seat,{k:'here'});return leave(KICKED,true)}T.rest[N.seat]=Date.now()+60000}
      for(const s of kicked(T))if(s!==N.seat){T.miss[s]=T.rest[s]=0;T.occ[s]=T.hum[s]=false;T.out[s]=true}   // his seat is kept: nobody else gets it
      changed()},p.ms);
  }
  // The computer's seats get different free designs; a person's choice is kept by his id.
  const backsFor=s=>[0,1,2,3].map(i=>{const p=(i+s)%4,u=T.occ[p]&&seats[p]&&seats[p].uid;return u?(T.skins||{})[u]||'sadu':['sadu','palm','sea','palm'][p]});
  function push(){                                             // save the table and send each person his view
    save();
    for(let s=0;s<4;s++){const u=seats[s]&&seats[s].uid;if(!u)continue;
      const v=view(T.g,s);v.ack=acks[u]||0;v.left=turnLeft(T);v.miss=T.miss[s];v.rest=restLeft(T,s);v.outs=T.out;
      v.backs=backsFor(s);v.scene=T.scene||'';
      v.chat=(T.chat||[]).map(m=>({i:m.i,p:(m.p-s+4)%4,n:m.n,t:m.t,me:m.u===u,u:m.u}));
      if(u===uid){lastView=v}else room.child('view/'+u).set(JSON.stringify(v)).catch(()=>{})}
    if(meta.open){const v=spectate(T.g);v.backs=backsFor(0);v.scene=T.scene||'';v.left=turnLeft(T);v.set=N.set;room.child('watch').set(JSON.stringify(v)).catch(()=>{})}
    ls.set('arba-room',JSON.stringify({code:N.code,T,acks}));
    refresh();
  }
  // Table talk goes the same way as the moves: to the owner's phone, and from there inside everybody's view.
  function say(p,u,text){
    const t=cleanTalk(text),now=Date.now(),L=T.chat=T.chat||[],mine=L.filter(m=>m.u===u).pop();
    if(!t||(mine&&now-mine.at<600)||(meta.open&&!QUICK.includes(t)))return push();
    L.push({i:(L.length?L[L.length-1].i:0)+1,p,u,n:cleanName(seats[p].name),t,at:now});T.chat=L.slice(-20);push();
  }
  function chat(text,tries=0){
    if(!N.on||!N.started||!cleanTalk(text))return;
    if(N.host)return say(N.seat,uid,text);
    if(lastView.ack<sent&&Date.now()-sentAt<6000&&tries<30)return void setTimeout(()=>chat(text,tries+1),200);   // let the last move arrive first
    send({k:'chat',t:cleanTalk(text)});
  }
  async function begin(){
    if(T)return;
    T=newTable([0,1,2,3].map(s=>!!seats[s]),N.seat,meta.cut,N.set.s);T.intro=3000;T.one=N.one;T.scene=ui.have('scene',N.scene)?N.scene:'';people();
    await room.child('meta/on').set(true);changed();
  }

  // ---- everyone ----
  function send(a){
    if(N.watching)return;
    if('p' in a)a={...a,p:(a.p+N.seat)%4};                     // screens count seats from the viewer; the table does not
    if(N.host){act(T,N.seat,a);changed();return}
    sent=Math.max(Date.now(),sent+1);sentAt=Date.now();room.child('act/'+uid).set(JSON.stringify({...a,n:sent})).catch(()=>{});setTimeout(refresh,6100);
  }
  const names=()=>[0,1,2,3].map(i=>{const x=seats[(i+N.seat)%4];return i===0?'أنت':x?cleanName(x.name):['','سعود','أبو فهد','تركي'][i]});
  function refresh(){
    if(!N.on||N.seat<0||!meta)return;
    N.open=!!meta.open;
    if(N.watching){ui.banner(online?'':'انقطع اتصالك، نحاول نرجّعك…');
      return ui.show(JSON.parse(JSON.stringify(lastView)),[0,1,2,3].map(i=>seats[i]?cleanName(seats[i].name):['فيصل','سعود','أبو فهد','تركي'][i]),[0,1,2,3].map(i=>!!seats[i]&&!here[seats[i].uid]))}
    N.started=meta.on&&!!lastView;
    const hostHere=N.host||here[meta.host];
    ui.banner(!online?'انقطع اتصالك، نحاول نرجّعك…':!hostHere?'صاحب الغرفة طلع، لحظة ونكمل…':'');
    if(!N.started)return ui.lobby({code:N.code,host:N.host,seat:N.seat,cut:meta.cut,waiting:meta.on,open:N.open,one:N.one,set:N.set,long:Date.now()-since>=60000,
      seats:[0,1,2,3].map(s=>seats[s]&&{name:cleanName(seats[s].name),here:!!here[seats[s].uid]})});
    // Ignore a view that was made before the owner saw my last move (unless it is taking too long).
    if(!N.host&&sent&&lastView.ack<sent&&Date.now()-sentAt<6000)return;
    const away=[0,1,2,3].map(i=>{const x=seats[(i+N.seat)%4];return !!x&&i>0&&!here[x.uid]});
    ui.show(JSON.parse(JSON.stringify(lastView)),names(),away);
  }
  function quit(msg){
    offs.concat(hostOffs).forEach(f=>f());offs=[];hostOffs=[];clearTimeout(timer);clearTimeout(graceTimer);clearInterval(tick);
    N.on=N.started=N.host=N.closes=N.watching=N.open=N.one=saves=claiming=adHook=false;adKey='';beatAt=goneAt=0;N.seat=-1;N.code=null;N.set=tidySet();T=null;meta=null;lastView=null;seats={};here={};acks={};gone={};sent=0;
    history.replaceState(null,'',location.pathname+location.search);ui.banner('');ui.left(msg);
  }
  async function leave(msg='',keep=false){
    if(N.watching)return quit(msg);
    const r=room,s=N.seat,h=N.host&&!(saves&&others());
    if(N.host&&!h&&T){T.occ[s]=T.hum[s]=false;T.out[s]=keep;changed()}              // the computer plays on in this seat
    offs.forEach(f=>f());offs=[];r.child('here/'+uid).onDisconnect().cancel();
    ls.set('arba-room',null);
    if(h){if(meta.open)db.ref('list/'+N.code).remove().catch(()=>{});r.remove().catch(()=>{})}
    else{r.child('here/'+uid).remove().catch(()=>{});if(!keep)r.child('seats/'+s).remove().catch(()=>{})}
    quit(msg);
  }
  return Object.assign(N,{create,enter,quick,browse,look,sit,begin,send,chat,leave,setCut:v=>room.child('meta/cut').set(v)});
}
