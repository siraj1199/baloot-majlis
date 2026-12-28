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

const cleanTalk=t=>typeof t==='string'?t.replace(/[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/g,' ').replace(/\s+/g,' ').trim().slice(0,100):'';
function makeNet(ui){
  const N={on:false,code:null,seat:-1,host:false,started:false};
  let db,uid,room,meta=null,seats={},here={},T=null,acks={},gone={},timer=0,graceTimer=0,tick=0,claiming=false,saves=false,beatAt=0,goneAt=0,tickAt=0,beats=0,hostOffs=[],sent=0,sentAt=0,lastView=null,offs=[],online=true;
  async function connect(){
    const a=await fbAuth(),u=await fbUser()||(await a.signInAnonymously()).user;
    uid=u.uid;db=firebase.database();
  }
  const listen=(ref,ev,f)=>{ref.on(ev,f,()=>{});offs.push(()=>ref.off(ev,f))};
  const KICKED='خرجت من الغرفة لأن الكمبيوتر لعب بدالك 3 مرات ورا بعض. تقدر ترجع من رابط الغرفة.';
  const others=()=>[0,1,2,3].some(s=>seats[s]&&seats[s].uid!==uid&&!(T&&T.out[s]));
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
    if(!N.host)ls.set('arba-room',null);
    else{
      try{const s=JSON.parse(ls.get('arba-room'));if(s&&s.code===code&&s.T){T=s.T;T.out=T.out||[];T.key=null;T.holdAt=Date.now();acks=s.acks||{}}}catch{}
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
  let moving=false;
  async function sit(s){
    if(seats[s]||meta.on||moving)return;moving=true;const old=N.seat,me=seats[old];
    try{await room.child('seats/'+s).set(me);await room.child('seats/'+old).remove()}catch{}
    moving=false;refresh();
  }

  // ---- passing the table on ----
  async function load(){                                       // the saved table, if there is one
    try{const s=JSON.parse((await room.child('save').get()).val());if(s&&s.T){T=s.T;T.out=T.out||[];T.key=null;T.holdAt=Date.now();acks=s.acks||{}}}catch{}
  }
  const save=()=>room.child('save').set(JSON.stringify(T?{T,acks}:{})).then(()=>{saves=true;N.closes=false},()=>{});
  function own(){                                              // from here on this phone runs the table
    N.host=true;N.closes=!saves;beats=0;if(T){T.host=N.seat;T.out[N.seat]=false}else save();
    const ref=room.child('act'),f=s=>{let a;try{a=JSON.parse(s.val())}catch{return}
        if(!a||!(a.n>(acks[s.key]||0)))return;acks[s.key]=a.n;const seat=seatOf(s.key);if(T&&seat>=0){if(a.k==='chat')return say(seat,s.key,a.t);               // must not restart anybody's clock
          if(a.k==='back'){T.out[seat]=false;T.miss[seat]=0;people()}else act(T,seat,a)}changed()};
    for(const ev of ['child_added','child_changed']){ref.on(ev,f,()=>{});hostOffs.push(()=>ref.off(ev,f))}
    if(T){people();changed()}
  }
  function demote(){                                           // someone took over while this phone was away
    hostOffs.forEach(f=>f());hostOffs=[];clearTimeout(timer);clearTimeout(graceTimer);
    N.host=N.closes=false;T=null;acks={};gone={};beatAt=Date.now();ls.set('arba-room',null);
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
      if(kicked(T).includes(N.seat)&&saves&&others()){T.miss[N.seat]=0;return leave(KICKED,true)}
      for(const s of kicked(T))if(s!==N.seat&&seats[s]){T.miss[s]=0;T.occ[s]=T.hum[s]=false;T.out[s]=true}   // his seat is kept: nobody else gets it
      changed()},p.ms);
  }
  function push(){                                             // save the table and send each person his view
    save();
    for(let s=0;s<4;s++){const u=seats[s]&&seats[s].uid;if(!u)continue;
      const v=view(T.g,s);v.ack=acks[u]||0;v.left=turnLeft(T);v.miss=T.miss[s];v.outs=T.out;
      v.chat=(T.chat||[]).map(m=>({i:m.i,p:(m.p-s+4)%4,n:m.n,t:m.t,me:m.u===u}));
      if(u===uid){lastView=v}else room.child('view/'+u).set(JSON.stringify(v)).catch(()=>{})}
    ls.set('arba-room',JSON.stringify({code:N.code,T,acks}));
    refresh();
  }
  // Table talk goes the same way as the moves: to the owner's phone, and from there inside everybody's view.
  function say(p,u,text){
    const t=cleanTalk(text),now=Date.now(),L=T.chat=T.chat||[],mine=L.filter(m=>m.u===u).pop();
    if(!t||(mine&&now-mine.at<600))return push();
    L.push({i:(L.length?L[L.length-1].i:0)+1,p,u,n:cleanName(seats[p].name),t,at:now});T.chat=L.slice(-20);push();
  }
  function chat(text,tries=0){
    if(!N.on||!N.started||!cleanTalk(text))return;
    if(N.host)return say(N.seat,uid,text);
    if(lastView.ack<sent&&Date.now()-sentAt<6000&&tries<30)return void setTimeout(()=>chat(text,tries+1),200);   // let the last move arrive first
    send({k:'chat',t:cleanTalk(text)});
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
    ui.banner(!online?'انقطع اتصالك، نحاول نرجّعك…':!hostHere?'صاحب الغرفة طلع، لحظة ونكمل…':'');
    if(!N.started)return ui.lobby({code:N.code,host:N.host,seat:N.seat,cut:meta.cut,waiting:meta.on,
      seats:[0,1,2,3].map(s=>seats[s]&&{name:cleanName(seats[s].name),here:!!here[seats[s].uid]})});
    // Ignore a view that was made before the owner saw my last move (unless it is taking too long).
    if(!N.host&&sent&&lastView.ack<sent&&Date.now()-sentAt<6000)return;
    const away=[0,1,2,3].map(i=>{const x=seats[(i+N.seat)%4];return !!x&&i>0&&!here[x.uid]});
    ui.show(JSON.parse(JSON.stringify(lastView)),names(),away);
  }
  function quit(msg){
    offs.concat(hostOffs).forEach(f=>f());offs=[];hostOffs=[];clearTimeout(timer);clearTimeout(graceTimer);clearInterval(tick);
    N.on=N.started=N.host=N.closes=saves=claiming=false;beatAt=goneAt=0;N.seat=-1;N.code=null;T=null;meta=null;lastView=null;seats={};here={};acks={};gone={};sent=0;
    history.replaceState(null,'',location.pathname+location.search);ui.banner('');ui.left(msg);
  }
  async function leave(msg='',keep=false){
    const r=room,s=N.seat,h=N.host&&!(saves&&others());
    if(N.host&&!h&&T){T.occ[s]=T.hum[s]=false;T.out[s]=keep;changed()}              // the computer plays on in this seat
    offs.forEach(f=>f());offs=[];r.child('here/'+uid).onDisconnect().cancel();
    ls.set('arba-room',null);
    if(h){r.remove().catch(()=>{})}
    else{r.child('here/'+uid).remove().catch(()=>{});if(!keep)r.child('seats/'+s).remove().catch(()=>{})}
    quit(msg);
  }
  return Object.assign(N,{create,enter,sit,begin,send,chat,leave,setCut:v=>room.child('meta/cut').set(v)});
}
