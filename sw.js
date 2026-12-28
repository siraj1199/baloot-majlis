// Only for announcements on the phone. The knock has no text in it: the newest announcement is read from our server.
const NEWS='https://baloot-majlis.arba-harareef.workers.dev/news';
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>e.waitUntil((async()=>{
  let n=null;try{n=(await (await fetch(NEWS,{cache:'no-store'})).json())[0]}catch{}
  await self.registration.showNotification(n?n.title:'أربع حراريف',{body:n?n.text:'فيه إعلان جديد، افتح اللعبة وشفه.',tag:'news'+(n?n.id:''),icon:'icon-512.png',lang:'ar',dir:'rtl'});
})()));
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil((async()=>{
  const L=await self.clients.matchAll({type:'window',includeUncontrolled:true}),c=L.find(c=>c.url.startsWith(self.registration.scope));
  if(c){await c.focus();return c.postMessage('news')}
  return self.clients.openWindow('./#news');
})())});
