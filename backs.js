// Card backs: everyone picks one and the others see it on his cards. Drawn in code, so there is nothing to download.
// free: false = for sale later; until there are accounts and payment nobody can use it, and the room owner's phone refuses it.
const BACKS=(()=>{
  const rep=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join(''),star=(x,y,r,c)=>`<path d="M${x} ${y-r}l${r*.3} ${r*.7} ${r*.7} ${r*.3}-${r*.7} ${r*.3}-${r*.3} ${r*.7}-${r*.3}-${r*.7}-${r*.7}-${r*.3} ${r*.7}-${r*.3}z" fill="${c}"/>`;
  const tri=(y,a,b)=>rep(5,i=>`<path d="M${4+i*10.4} ${y}l5.2-9 5.2 9z" fill="${a}"/><path d="M${6.4+i*10.4} ${y}l2.8-4.800 2.800 4.800z" fill="${b}"/>`);
  // team colours only: no club names or badges
  const fan=(id,name,a,b,c)=>({id,name,free:false,bg:a,art:rep(4,i=>`<rect x="${3+i*15}" width="7.500" height="85" fill="${b}"/>`)+`<rect x="4" y="4" width="52" height="77" rx="4" fill="none" stroke="${c}" stroke-width="2"/><circle cx="30" cy="42.500" r="19" fill="${c}"/><circle cx="30" cy="42.500" r="15.500" fill="#fff"/><path d="M30 36l6.200 4.500-2.400 7.300h-7.600l-2.400-7.300z" fill="#1d1113"/>`+rep(5,i=>`<g transform="rotate(${i*72} 30 42.500)"><path d="M30 36v-5.500" stroke="#1d1113" stroke-width="1.600"/><path d="M25.500 28l4.500 3 4.500-3a15.500 15.500 0 0 0-9 0z" fill="#1d1113"/></g>`)+star(30,14,6,c)+star(30,71,6,c)});
  return [
    {id:'sadu',name:'سدو',free:true,bg:'#a3262c',art:tri(18,'#fff6e6','#1d1113')+tri(34,'#ffb52e','#8e1b20')+tri(50,'#fff6e6','#1d1113')+tri(66,'#ffb52e','#8e1b20')+tri(80,'#fff6e6','#1d1113')},
    {id:'sea',name:'بحر',free:true,bg:'#1f5a86',art:rep(9,i=>`<path d="M2 ${8+i*9}q7-7 14 0t14 0 14 0 14 0" fill="none" stroke="${i%2?'#bfe3f5':'#6fb3d9'}" stroke-width="2.500"/>`)},
    {id:'palm',name:'نخيل',free:true,bg:'#1d5a3e',art:rep(5,r=>rep(4,c=>`<path d="M${9+c*14+(r%2)*-3} ${17+r*16}v-6m0 0q-5-5-6 1m6-1q5-5 6 1m-6-1q-2-6-5-4m5 4q2-6 5-4" fill="none" stroke="#d9c27a" stroke-width="1.700" stroke-linecap="round"/>`))},
    {id:'royal',name:'ملكي',free:false,bg:'#15100c',art:`<rect x="6" y="6" width="48" height="73" rx="4" fill="none" stroke="#d9a93a" stroke-width="1.500"/>`+star(30,42.5,19,'#d9a93a')+star(30,42.5,10,'#15100c')+star(30,42.5,5.5,'#ffe08a')+star(14,15,6,'#d9a93a')+star(46,15,6,'#d9a93a')+star(14,70,6,'#d9a93a')+star(46,70,6,'#d9a93a')},
    {id:'dallah',name:'دلّة',free:false,bg:'#4a2a18',art:rep(4,i=>`<path d="M0 ${4+i*2.500}h60M0 ${81-i*2.500}h60" stroke="${i%2?'#c98a3c':'#7a4a28'}" stroke-width="1.500"/>`)+`<path d="M24 32q6-5 12 0l2 5q8 13 3 27H19q-5-14 3-27zM30 28v-6M27 22h6" fill="#e3b04b" stroke="#e3b04b" stroke-width="2"/><path d="M38 42q10-3 14-13-9 1-16 6zM21 41q-13-2-10 10 2 8 9 8" fill="none" stroke="#e3b04b" stroke-width="3.500" stroke-linejoin="round"/><path d="M20 50h20" stroke="#4a2a18" stroke-width="2"/>`},
    {id:'desert',name:'ليل البر',free:false,bg:'#1b1740',art:`<circle cx="42" cy="20" r="9" fill="#ffe9b0"/><circle cx="46" cy="17" r="8" fill="#1b1740"/>`+star(14,16,4,'#fff')+star(26,30,3,'#fff')+star(12,40,3,'#ffe9b0')+star(48,42,3,'#fff')+`<path d="M0 60q16-14 34-2t26-3v30H0z" fill="#b5653a"/><path d="M0 71q20-12 36-3t24-2v19H0z" fill="#7d3b27"/>`},
    {id:'falcon',name:'صقر',free:false,bg:'#5b1030',art:`<path d="M30 25q5 0 6 5 12-9 21-7-6 5-7 11-7 12-14 15l3 14-9-6-9 6 3-14q-7-3-14-15-1-6-7-11 9-2 21 7 1-5 6-5z" fill="#f2d9a0"/><path d="M30 34v14M22 38l3 8M38 38l-3 8" stroke="#5b1030" stroke-width="1.800" stroke-linecap="round"/>`+star(30,13,5,'#f2d9a0')+star(30,74,5,'#f2d9a0')},
    fan('fan-blue','أزرق وأبيض','#1556b0','#f4f8ff','#0b2f66'),fan('fan-sun','أصفر وأزرق','#f6c916','#1f57b8','#0f2f6b'),
    fan('fan-coal','أصفر وأسود','#1b1b1d','#f4c60f','#1b1b1d'),fan('fan-green','أخضر وأبيض','#0f7a43','#f5fff9','#084a28'),
  ].map(b=>({...b,svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 85"><rect width="60" height="85" fill="${b.bg}"/>${b.art}</svg>`}));
})();
const freeBack=id=>BACKS.some(b=>b.id===id&&b.free);
const backCss=()=>BACKS.map(b=>`.b-${b.id}{background-image:url("data:image/svg+xml,${encodeURIComponent(b.svg)}")}`).join('');
if(typeof module!=='undefined')module.exports={BACKS,freeBack};
