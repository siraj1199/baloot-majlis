// Friends' rooms over Firebase. The room owner's phone runs the table (table.js) and sends each person only his own view.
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

function makeNet(ui){
  const N={on:false,code:null,seat:-1,host:false,started:false};
  let db,uid,room,meta=null,seats={},here={},T=null,acks={},gone={},timer=0,graceTimer=0,sent=0,sentAt=0,lastView=null,offs=[],online=true;
  async function connect(){
    const a=await fbAuth(),u=await fbUser()||(await a.signInAnonymously()).user;
    uid=u.uid;db=firebase.database();
  }
  const listen=(ref,ev,f)=>{ref.on(ev,f,()=>{});offs.push(()=>ref.off(ev,f))};
  const seatOf=u=>[0,1,2,3].find(s=>seats[s]&&seats[s].uid===u)??-1;

  async function create(name,cut){
    await connect();
    const A='ABCDEFGHJKLMNPQRSTUVWXYZ23456789',code=[...crypto.getRandomValues(new Uint8Array(5))].map(x=>A[x%32]).join('');
    await db.ref(`rooms/${code}/meta`).set({host:uid,at:firebase.database.ServerValue.TIMESTAMP,cut:!!cut,on:false});
    await enter(code,name);
  }
  async function enter(code,name){
    await connect();
    room=db.ref('rooms/'+code);
    const m=(await room.child('meta').get()).val();if(!m)throw new Error('gone');
    meta=m;seats=(await room.child('seats').get()).val()||{};N.host=m.host===uid;
    if(seatOf(uid)<0){
      let ok=false;
      for(const s of N.host?[0]:[2,1,3,0]){if(seats[s])continue;
        try{await room.child('seats/'+s).set({uid,name});ok=true;break}catch{}}
      if(!ok)throw new Error('full');
    }else if(seats[seatOf(uid)].name!==name)await room.child(`seats/${seatOf(uid)}/name`).set(name).catch(()=>{});
    N.on=true;N.code=code;lastView=null;sent=0;history.replaceState(null,'','#r-'+code);
    if(N.host){
      try{const s=JSON.parse(ls.get('arba-room'));if(s&&s.code===code&&s.T){T=s.T;T.key=null;T.holdAt=Date.now();acks=s.acks||{}}}catch{}
      if(!T&&m.on)await room.child('meta/on').set(false);
    }
    listen(db.ref('.info/connected'),'value',s=>{online=!!s.val();
      if(online){const h=room.child('here/'+uid);h.onDisconnect().remove();h.set(true)}refresh()});
    listen(room.child('meta'),'value',s=>{if(!s.exists()){if(N.on)quit('صاحب الغرفة قفلها.');return}meta=s.val();refresh()});
    listen(room.child('seats'),'value',s=>{seats=s.val()||{};N.seat=seatOf(uid);
      if(N.seat<0&&N.on&&!moving)return quit(N.started?'خرجت من الغرفة لأن الكمبيوتر لعب بدالك 3 مرات ورا بعض. تقدر ترجع من رابط الغرفة.':'طلعت من الغرفة.');people();refresh()});
    listen(room.child('here'),'value',s=>{here=s.val()||{};
      if(online&&!here[uid]&&N.on)room.child('here/'+uid).set(true).catch(()=>{});   // my old connection closed after the new one opened
      people();refresh()});
    listen(room.child('view/'+uid),'value',s=>{if(!N.host&&s.exists()){try{lastView=JSON.parse(s.val())}catch{return}refresh()}});
    if(N.host){const f=s=>{let a;try{a=JSON.parse(s.val())}catch{return}
        if(!a||!(a.n>(acks[s.key]||0)))return;acks[s.key]=a.n;const seat=seatOf(s.key);if(T&&seat>=0)act(T,seat,a);changed()};
      listen(room.child('act'),'child_added',f);listen(room.child('act'),'child_changed',f);if(T){people();changed()}}
  }
  let moving=false;
  async function sit(s){
    if(seats[s]||meta.on||moving)return;moving=true;const old=N.seat,me=seats[old];
    try{await room.child('seats/'+s).set(me);await room.child('seats/'+old).remove()}catch{}
    moving=false;refresh();
  }

  // ---- owner only ----
  function people(){                                           // who is seated and who is reachable; 15 s of grace
    if(!T||!N.host)return;let was=JSON.stringify([T.occ,T.hum]);
    clearTimeout(graceTimer);let wait=false;
    for(let s=0;s<4;s++){const u=seats[s]&&seats[s].uid;T.occ[s]=!!u;
      if(!u){T.hum[s]=false;continue}
      if(here[u]||u===uid){delete gone[u];T.hum[s]=true}
      else{gone[u]=gone[u]||Date.now();T.hum[s]=Date.now()-gone[u]<15000;wait=wait||T.hum[s]}}
    if(wait)graceTimer=setTimeout(()=>people(),4000);
    if(was!==JSON.stringify([T.occ,T.hum]))changed();
  }
  function changed(){
    if(!T)return;
    for(let s=0;s<4;s++){const u=seats[s]&&seats[s].uid;if(!u)continue;
      const v=view(T.g,s);v.ack=acks[u]||0;v.left=turnLeft(T);v.miss=T.miss[s];
      if(u===uid){lastView=v}else room.child('view/'+u).set(JSON.stringify(v)).catch(()=>{})}
    ls.set('arba-room',JSON.stringify({code:N.code,T,acks}));
    refresh();clearTimeout(timer);
    const p=pending(T),due=p&&Date.now()+p.ms;if(!p)return;
    timer=setTimeout(()=>{
      if(Date.now()-due>3000){T.key=null;T.holdAt=Date.now();return changed()}       // this phone was asleep: nobody's time ran out
      p.run();
      for(const s of kicked(T))if(s!==N.seat&&seats[s]){T.miss[s]=0;T.occ[s]=T.hum[s]=false;room.child('seats/'+s).remove().catch(()=>{})}
      changed()},p.ms);
  }
  async function begin(){
    T=newTable([0,1,2,3].map(s=>!!seats[s]),N.seat,meta.cut);people();
    await room.child('meta/on').set(true);changed();
  }

  // ---- everyone ----
  function send(a){
    if('p' in a)a={...a,p:(a.p+N.seat)%4};                     // screens count seats from the viewer; the table does not
    if(N.host){act(T,N.seat,a);changed();return}
    sent=Math.max(Date.now(),sent+1);sentAt=Date.now();room.child('act/'+uid).set(JSON.stringify({...a,n:sent})).catch(()=>{});setTimeout(refresh,6100);
  }
  const names=()=>[0,1,2,3].map(i=>{const x=seats[(i+N.seat)%4];return i===0?'أنت':x?cleanName(x.name):['','سعود','أبو فهد','تركي'][i]});
  function refresh(){
    if(!N.on||N.seat<0||!meta)return;
    N.started=meta.on&&!!lastView;
    const hostHere=N.host||here[meta.host];
    ui.banner(!online?'انقطع اتصالك، نحاول نرجّعك…':!hostHere?'صاحب الغرفة طلع، ننتظره يرجع…':'');
    if(!N.started)return ui.lobby({code:N.code,host:N.host,seat:N.seat,cut:meta.cut,waiting:meta.on,
      seats:[0,1,2,3].map(s=>seats[s]&&{name:cleanName(seats[s].name),here:!!here[seats[s].uid]})});
    // Ignore a view that was made before the owner saw my last move (unless it is taking too long).
    if(!N.host&&sent&&lastView.ack<sent&&Date.now()-sentAt<6000)return;
    const away=[0,1,2,3].map(i=>{const x=seats[(i+N.seat)%4];return !!x&&i>0&&!here[x.uid]});
    ui.show(JSON.parse(JSON.stringify(lastView)),names(),away);
  }
  function quit(msg){
    offs.forEach(f=>f());offs=[];clearTimeout(timer);clearTimeout(graceTimer);
    N.on=N.started=N.host=false;N.seat=-1;N.code=null;T=null;meta=null;lastView=null;seats={};here={};acks={};gone={};sent=0;
    history.replaceState(null,'',location.pathname+location.search);ui.banner('');ui.left(msg);
  }
  async function leave(){
    const r=room,s=N.seat,h=N.host;
    offs.forEach(f=>f());offs=[];r.child('here/'+uid).onDisconnect().cancel();
    if(h){ls.set('arba-room',null);r.remove().catch(()=>{})}
    else{r.child('here/'+uid).remove().catch(()=>{});r.child('seats/'+s).remove().catch(()=>{})}
    quit('');
  }
  return Object.assign(N,{create,enter,sit,begin,send,leave,setCut:v=>room.child('meta/cut').set(v)});
}
