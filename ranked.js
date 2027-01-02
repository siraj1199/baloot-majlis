// Ranked games: sign-in, waiting for four people of the same rank, and the connection to server/worker.js.
const SERVER='wss://baloot-majlis.arba-harareef.workers.dev/';  // the Cloudflare server; empty = ranked play is hidden
const GOOGLE=false;                                            // show Google sign-in: turn on after enabling it in Firebase

function makeRanked(ui){
  const R={on:false,ranked:true,started:true,host:false,finding:false,ended:null,pts:0,coins:0,daily:null,earn:null,user:null};
  try{R.pts=+ls.get('arba-rank')||0}catch{}
  let ws=null,want=false,tries=0,retry=0,beat=0,heard=0,sent=0,sentAt=0,view=null,gone=false,worn='',erased=null,quiet=false,leaving=false;   // leaving: walked out, the server has not confirmed yet
  // quiet: connected in the background, only to be seen by friends and to get their invitations
  const save=()=>ls.set('arba-rank',String(R.pts));
  const auth=async()=>{const a=await fbAuth(),u=await fbUser();R.user=u&&!u.isAnonymous?u:null;return a};
  const push=o=>{if(ws&&ws.readyState===1)ws.send(JSON.stringify(o))};
  function drop(){clearTimeout(retry);clearInterval(beat);const w=ws;ws=null;if(w){w.onclose=w.onmessage=null;try{w.close()}catch{}}}
  async function connect(bg=false){
    drop();want=true;quiet=bg;
    let token;try{await auth();if(!R.user)throw 0;token=await R.user.getIdToken()}catch{if(R.user)return again();return expired()}
    if(!want)return;
    const w=ws=new WebSocket(SERVER);
    w.onopen=()=>{w.send(JSON.stringify({k:'hi',token,name:cleanName(ls.get('arba-name')),bg:quiet}));heard=Date.now();
      beat=setInterval(()=>{if(Date.now()-heard>45000)return lost();try{w.send('p')}catch{}},20000)};
    w.onmessage=e=>{heard=Date.now();if(e.data==='p')return;let m;try{m=JSON.parse(e.data)}catch{return}got(m)};
    w.onclose=e=>{if(ws!==w)return;
      if(e.code===4001){want=false;drop();const was=R.on;stopAll();return was?ui.left('فتحت حسابك من جهاز ثاني، فوقف هنا.'):ui.screen('home','فتحت حسابك من جهاز ثاني.')}
      if(e.code===4007){want=false;const q=quiet;drop();stopAll();ls.set('arba-acct',null);return q?0:ui.banned()}
      if(e.code===4006){want=false;return drop()}
      if(e.code===4003)return expired();
      lost()};
  }
  function expired(){const was=R.on;want=false;drop();stopAll();if(quiet)return;if(was)ui.left('سجّل دخولك من جديد من زر أونلاين، وترجع لصكتك.');else ui.screen('sign',R.user?'سجّل دخولك من جديد.':'')}
  function lost(){if(!want)return;drop();again()}
  function again(){if(R.on&&!R.ended)ui.banner('انقطع اتصالك، نحاول نرجّعك…');else ui.screen(R.finding?'find':'home','انقطع الاتصال بالسيرفر، نحاول مرة ثانية…');
    retry=setTimeout(()=>connect(quiet),Math.min(1500*++tries,8000))}
  function got(m){
    if(m.k==='me'){tries=0;ui.banner('');Object.assign(R,{pts:m.pts,wins:m.wins,losses:m.losses,name:m.name,code:m.code,coins:+m.coins||0,daily:m.daily||null,cups:+m.cups||0,shop:!!m.shop,boss:m.boss});ui.boss({k:'boss',n:m.boss});save();ls.set('arba-acct','1');worn='';ui.mine(m.owned);ui.coins();
      if(leaving&&m.playing)return push({k:'leave'});leaving=false;
      if(m.playing)return;                                     // the table follows
      if(R.on&&!R.ended){stopAll();ls.set('arba-ranked',null);return ui.left(R.cup?'انتهت المباراة وأنت غايب. شف جدول البطولة.':'انتهت الصكة وأنت غايب. نقاطك الحين '+m.pts+'.')}
      ls.set('arba-ranked',null);
      if(R.finding)push({k:'find'});
      push({k:'friends'});push({k:'diw',do:R.goal==='diw'?'see':'who'});push({k:'tour',do:'see'});if(R.goal==='tour'){push({k:'tour',do:'list'});push({k:'league',do:'see'})}if(R.goal==='hall')push({k:'hall',do:'see'});
      if(R.goal==='top')push({k:'top'});else ui.screen(R.finding?'find':R.goal||'home')}
    else if(m.k==='friends'){R.pals=m;ui.pals()}
    else if(m.k==='pal')ui.pal(m);
    else if(m.k==='news')ui.news(m);
    else if(m.k==='boss'&&m.quiet){R.coins=+m.coins||0;ui.coins()}
    else if(['boss','reports','panel'].includes(m.k)){if(m.coins>=0){R.coins=m.coins;ui.coins()}ui.boss(m)}
    else if(m.k==='invite')ui.invite(m);
    else if(['diw','diwno','dtalk','dfind'].includes(m.k))ui.diw(m);
    else if(['hall','htalk','hallno'].includes(m.k))ui.hall(m);
    else if(m.k==='league')ui.league(m);
    else if(['tour','tours','tourno'].includes(m.k)){if(m.k==='tourno')R.finding=false;ui.tour(m)}
    else if(m.k==='bought'){R.coins=+m.coins||0;ui.mine(m.owned);ui.coins(m)}
    else if(m.k==='gifted'){R.coins=+m.coins||0;ui.coins(m)}
    else if(m.k==='daily'){R.coins=+m.coins||0;R.daily=m.daily;ui.coins(m)}
    else if(m.k==='top'){R.board=m;if(R.goal==='top')ui.screen('top')}
    else if(m.k==='erased'){want=false;gone=true;drop();if(erased)erased()}
    else if(m.k==='wait'){R.waiting=m;if(R.finding)ui.screen('find')}
    else if(m.k==='end'){leaving=false;R.gain=m.gain;R.earn=m.earn||null;Object.assign(R,{pts:m.pts,wins:m.wins,losses:m.losses,coins:+m.coins||0,cups:+m.cups||0});save();ls.set('arba-ranked',null);ui.coins();
      if(m.out&&R.on&&m.tour){stopAll();return ui.left('خرجت من البطولة لأن وقتك خلص 3 مرات وما رجعت خلال دقيقة.')}
      if(m.out&&R.on){stopAll();return ui.left(`خرجت من الصكة لأن وقتك خلص 3 مرات وما رجعت خلال دقيقة، وانحسبت عليك خسارة. نقاطك الحين ${m.pts}.`)}
      if(R.on)R.ended=m}
    else if(m.k==='view'){
      if(leaving)return;                                       // sent before he walked out
      if(R.on&&m.g!==R.gid)R.on=false;                         // the next match of a tournament
      R.gid=m.g;R.cup=!!m.tour;
      if(!R.on){R.on=true;R.finding=false;R.ended=null;sent=0;ls.set('arba-ranked','1');ui.enter()}
      view=m;R.half=m.half;render()}
  }
  function render(){                                           // skip views made before the server saw my last move
    if(!view||!R.on||(sent&&view.v.ack<sent&&Date.now()-sentAt<6000))return;
    const n=view.names.map(n=>cleanName(n));n[0]='أنت';ui.show(JSON.parse(JSON.stringify(view.v)),n,view.away);
  }
  function send(a){sent=Math.max(Date.now(),sent+1);sentAt=Date.now();push({k:'act',n:sent,a});setTimeout(render,6100)}
  function stopAll(){R.on=R.finding=false;R.ended=null;view=null;sent=0;ui.banner('')}
  const blank=()=>{R.user=null;Object.assign(R,{pts:0,wins:0,losses:0,name:'',board:null,code:'',coins:0,daily:null,cups:0,pals:null,boss:undefined});ui.boss({k:'boss'});save();ui.diw({k:'diw',d:null});ui.tour({k:'tour',t:null,why:''});ls.set('arba-acct',null);ui.pals();ui.mine([]);ui.coins()};
  Object.assign(R,{auth,connect,send,
    stay(){if(!ws&&!want&&ls.get('arba-acct'))connect(true)},
    linked:()=>!!ws&&ws.readyState===1&&!!R.code,
    pal(k,code,more){push({k,code,...more})},
    gift(){push({k:'daily'})},
    rent(item,id){push({k:'rent',item,id})},
    skin(b){if(R.linked()&&b!==worn){worn=b;push({k:'skin',d:b})}},   // the card back that the others see
    top(){quiet=false;R.goal='top';if(ws&&ws.readyState===1)push({k:'top'});else connect()},
    async erase(pass){                                         // first the points on our server, then the sign-in itself
      const u=R.user,A=firebase.auth;
      if(R.byMail())await u.reauthenticateWithCredential(A.EmailAuthProvider.credential(u.email,pass));else await u.reauthenticateWithPopup(new A.GoogleAuthProvider());
      if(!gone)await new Promise((ok,no)=>{const t=setTimeout(()=>{erased=null;no(new Error('no answer'))},10000);
        erased=()=>{clearTimeout(t);erased=null;ok()};push({k:'erase'})});
      await u.delete();gone=false;ls.set('arba-ranked',null);blank()},
    byMail(){return R.user.providerData.some(p=>p.providerId==='password')},
    find(){quiet=false;R.goal='';R.finding=true;R.waiting=null;if(ws&&ws.readyState===1){push({k:'me'});push({k:'find'});ui.screen('find')}else{ui.screen('find');connect()}},
    stop(){R.finding=false;push({k:'stop'})},
    leave(){if(!R.ended){leaving=true;push({k:'leave'})}ls.set('arba-ranked',null);stopAll();ui.left('')},
    close(){R.goal='';if(R.finding)push({k:'stop'});stopAll();quiet=true},   // still connected: friends see him online
    async out(){want=false;drop();stopAll();R.user=null;await (await fbAuth()).signOut();blank()},
    async google(){const a=firebase.auth();await a.signInWithPopup(new firebase.auth.GoogleAuthProvider())},
    async email(mail,pass,fresh){const a=firebase.auth();await (fresh?a.createUserWithEmailAndPassword(mail,pass):a.signInWithEmailAndPassword(mail,pass))},
    async reset(mail){const a=firebase.auth();a.languageCode='ar';await a.sendPasswordResetEmail(mail)}});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&want&&(!ws||Date.now()-heard>25000)){clearTimeout(retry);connect(quiet)}});
  return R;
}
