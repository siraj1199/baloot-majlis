// Card backs: everyone picks one and the others see it on his cards. Drawn in code, so there is nothing to download.
// free: false = for sale later; until there are accounts and payment nobody can use it, and the room owner's phone refuses it.
const BACKS=(()=>{
  const rep=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join(''),star=(x,y,r,c)=>`<path d="M${x} ${y-r}l${r*.3} ${r*.7} ${r*.7} ${r*.3}-${r*.7} ${r*.3}-${r*.3} ${r*.7}-${r*.3}-${r*.7}-${r*.7}-${r*.3} ${r*.7}-${r*.3}z" fill="${c}"/>`;
  const tri=(y,a,b)=>rep(5,i=>`<path d="M${4+i*10.4} ${y}l5.2-9 5.2 9z" fill="${a}"/><path d="M${6.4+i*10.4} ${y}l2.8-4.800 2.800 4.800z" fill="${b}"/>`);
  // Our own crests in team colours, each in three grades. They are not club badges and must not be made to look like them.
  const GOLD='#e9b23a',PALE='#ffe9a6',DEEP='#8a5a10';
  const MOTIF={
    wave:c=>`<path d="M20 47q5-9 10-3t10-3M20 53q5-9 10-3t10-3" fill="none" stroke="${c}" stroke-width="2.600" stroke-linecap="round"/><path d="M30 29c3 4 6.500 5.500 6.500 9a3.300 3.300 0 0 1-5.500 2.200l1 2.300h-4l1-2.300a3.300 3.300 0 0 1-5.500-2.200c0-3.500 3.500-5 6.500-9z" fill="${c}"/>`,
    sun:c=>rep(12,i=>`<path d="M30 28l1.900 6h-3.800z" fill="${c}" transform="rotate(${i*30} 30 42)"/>`)+`<circle cx="30" cy="42" r="6.500" fill="${c}"/>`,
    bolt:c=>`<path d="M33.500 27l-11 17h6.500l-3.500 14 12-18h-6.500z" fill="${c}"/>`,
    gem:c=>`<path d="M22 37l4.500-6h7l4.500 6-8 17z" fill="${c}"/><path d="M22 37h16M26.500 31l3.500 6 3.500-6M30 37v16" fill="none" stroke="#084a28" stroke-width="1"/>`,
    // head in profile, looking right: hooked beak, brow and nape feathers
    falcon:(c,d)=>`<path d="M19 57q0-6 1.500-9l-3.500 1q1.500-4 3-6.500l-3 .2q2-4 4.500-6.500Q24.500 28.500 32 28.500q6 0 8.500 5 3.500 1 3.500 6.500 0 2.500-1.800 4.500-.4-3.500-3-4-1.700 3-5.200 3.500 2.500 6.500 1 14-7 3-16-1z" fill="${c}"/><path d="M39.500 35.500q3.300.6 3.200 4.500M31 35.300q4-2.300 7.500-.6" stroke="${d}" stroke-width="1.300" fill="none" stroke-linecap="round"/><circle cx="35" cy="36.800" r="1.700" fill="${d}"/><path d="M33.500 40.500q-1 5-4.500 7M24 40q-1 4-.5 8M28.500 50q-1 3-.8 6M23.500 52l-.5 4" stroke="${d}" stroke-width="1.300" fill="none" stroke-linecap="round"/>`,
    // head and neck in profile, looking right
    horse:(c,d)=>`<path d="M19.500 58q-1.500-13 4-20 3-4 6-5.200l.3-5.300 3.700 4.200q4 1.300 5.500 5.300l4 7.500q1 2.500-1 4.300-2 1.500-4 .2l-2-2.200q-3 .7-5.500-.3 0 4 2.500 6.800 2 2.500 1.500 4.700-7 3.500-15 0z" fill="${c}"/><path d="M26.500 35.500q-5 5-5.300 11M24.800 42q-3 5-2.300 11M27 47q-1.500 4-.7 8" stroke="${d}" stroke-width="1.500" fill="none" stroke-linecap="round"/><circle cx="34.700" cy="37.800" r="1.300" fill="${d}"/><circle cx="40.700" cy="45.300" r=".8" fill="${d}"/><path d="M36 45.500q-2-1-2.500-3.500" stroke="${d}" stroke-width="1.100" fill="none" stroke-linecap="round"/>`,
    swords:(c,d)=>[-1,1].map(s=>`<g transform="translate(${30-s*1.5} 44) scale(${s} 1) rotate(38)"><path d="M-2 7Q-5-7 3.500-19 2.800-6 2.200 7z" fill="${c}"/><path d="M.3 5Q-1-6 2.300-14" stroke="${d}" stroke-width=".8" fill="none"/><path d="M-4.800 7.500q4.800 2.200 9.600 0" stroke="#ffd45e" stroke-width="2.400" fill="none" stroke-linecap="round"/><path d="M0 9v5" stroke="#ffd45e" stroke-width="2.600"/><circle cx="0" cy="15.500" r="2.200" fill="#ffd45e"/></g>`).join(''),
    crown:c=>`<path d="M20.500 35l4 6.500 5.500-10 5.500 10 4-6.500-2 16h-15z" fill="${c}"/><path d="M22.500 54h15" stroke="${c}" stroke-width="2.600"/>`+[[20.5,34],[30,30],[39.5,34]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1.900" fill="${c}"/>`).join('')};
  const gem=(x,y,c)=>`<path d="M${x} ${y-4.500}l4.500 4.500-4.500 4.500-4.500-4.500z" fill="${c}" stroke="${GOLD}" stroke-width="1.200"/><path d="M${x} ${y-2.500}l1.500 2.500h-3z" fill="#fff" opacity=".7"/>`;
  const folds=(a,d,l)=>`<rect width="60" height="85" fill="${a}"/>`+rep(7,i=>`<path d="M${i*10-3} 0q5 34-1 85h5q4-46 0-85z" fill="${i%2?d:l}" opacity="${i%2?.45:.28}"/>`)+`<path d="M0 0h60q-10 17-30 17T0 0z" fill="${d}" opacity=".55"/><path d="M6 0h48q-9 11-24 11T6 0z" fill="${l}" opacity=".35"/>`;
  const shield=(k,f)=>`<path d="M30 22q8 5 16 4v16q0 14-16 22-16-8-16-22V26q8 1 16-4z" ${f} transform="translate(${30-30*k} ${43-43*k}) scale(${k})"/>`;
  const crest=(id,name,motif,a,d,l,f,m,g)=>[1,2,3].map(t=>({id:t>1?`${id}-${t}`:id,name,free:false,bg:a,tier:t,of:t>1?id:undefined,price:t*500,art:folds(a,d,l)
    +(t===3?rep(16,i=>`<path d="M30 43l-2.600-46h5.200z" fill="${GOLD}" opacity=".38" transform="rotate(${i*22.5} 30 43)"/>`):'')
    +shield(1.13,`fill="${DEEP}"`)+shield(1.08,`fill="${GOLD}"`)+shield(.98,`fill="${PALE}"`)+shield(.93,`fill="${f}"`)+MOTIF[motif](m,f)
    +(t>1?`<rect x="3" y="3" width="54" height="79" rx="3" fill="none" stroke="${DEEP}" stroke-width="3"/><rect x="3" y="3" width="54" height="79" rx="3" fill="none" stroke="${GOLD}" stroke-width="2"/>`:'')
    +(t===2?[[7,7],[53,7],[7,78],[53,78]].map(([x,y])=>gem(x,y,g)).join(''):'')
    +(t===3?[[0,0,1,1],[60,0,-1,1],[0,85,1,-1],[60,85,-1,-1]].map(([x,y,p,q])=>`<g transform="translate(${x} ${y}) scale(${p} ${q})"><path d="M2 2h22q-3 7-9 5 2 6-4 6 1 7-9 11z" fill="${GOLD}" stroke="${DEEP}" stroke-width=".8"/><path d="M6 6q8-1 13-1M6 6q-1 7-1 12" stroke="${PALE}" stroke-width="1.200" fill="none"/></g>`).join('')+gem(8,8,g)+gem(52,8,g)+gem(8,77,g)+gem(52,77,g)+star(30,11,6.500,PALE)+star(30,75,6.500,PALE):'')}));
  return [
    {id:'sadu',name:'سدو',free:true,bg:'#a3262c',art:tri(18,'#fff6e6','#1d1113')+tri(34,'#ffb52e','#8e1b20')+tri(50,'#fff6e6','#1d1113')+tri(66,'#ffb52e','#8e1b20')+tri(80,'#fff6e6','#1d1113')},
    {id:'sea',name:'بحر',free:true,bg:'#1f5a86',art:rep(9,i=>`<path d="M2 ${8+i*9}q7-7 14 0t14 0 14 0 14 0" fill="none" stroke="${i%2?'#bfe3f5':'#6fb3d9'}" stroke-width="2.500"/>`)},
    {id:'palm',name:'نخيل',free:true,bg:'#1d5a3e',art:rep(5,r=>rep(4,c=>`<path d="M${9+c*14+(r%2)*-3} ${17+r*16}v-6m0 0q-5-5-6 1m6-1q5-5 6 1m-6-1q-2-6-5-4m5 4q2-6 5-4" fill="none" stroke="#d9c27a" stroke-width="1.700" stroke-linecap="round"/>`))},
    {id:'royal',name:'ملكي',free:false,bg:'#15100c',art:`<rect x="6" y="6" width="48" height="73" rx="4" fill="none" stroke="#d9a93a" stroke-width="1.500"/>`+star(30,42.5,19,'#d9a93a')+star(30,42.5,10,'#15100c')+star(30,42.5,5.5,'#ffe08a')+star(14,15,6,'#d9a93a')+star(46,15,6,'#d9a93a')+star(14,70,6,'#d9a93a')+star(46,70,6,'#d9a93a')},
    {id:'dallah',name:'دلّة',free:false,bg:'#4a2a18',art:rep(4,i=>`<path d="M0 ${4+i*2.500}h60M0 ${81-i*2.500}h60" stroke="${i%2?'#c98a3c':'#7a4a28'}" stroke-width="1.500"/>`)+`<path d="M24 32q6-5 12 0l2 5q8 13 3 27H19q-5-14 3-27zM30 28v-6M27 22h6" fill="#e3b04b" stroke="#e3b04b" stroke-width="2"/><path d="M38 42q10-3 14-13-9 1-16 6zM21 41q-13-2-10 10 2 8 9 8" fill="none" stroke="#e3b04b" stroke-width="3.500" stroke-linejoin="round"/><path d="M20 50h20" stroke="#4a2a18" stroke-width="2"/>`},
    {id:'desert',name:'ليل البر',free:false,bg:'#1b1740',art:`<circle cx="42" cy="20" r="9" fill="#ffe9b0"/><circle cx="46" cy="17" r="8" fill="#1b1740"/>`+star(14,16,4,'#fff')+star(26,30,3,'#fff')+star(12,40,3,'#ffe9b0')+star(48,42,3,'#fff')+`<path d="M0 60q16-14 34-2t26-3v30H0z" fill="#b5653a"/><path d="M0 71q20-12 36-3t24-2v19H0z" fill="#7d3b27"/>`},
    ...crest('fan-blue','الموج','wave','#1556b0','#082a63','#6fa8f0','#0e3f8c','#ffffff','#4fb4ff'),
    ...crest('fan-sun','الشمس','sun','#f3c20f','#b98306','#fff0a0','#17408b','#ffd21f','#2f6fe0'),
    ...crest('fan-coal','البرق','bolt','#232326','#000000','#77777d','#111113','#ffcf14','#ffcf14'),
    ...crest('fan-green','الزمرد','gem','#0f7a43','#053d20','#74d6a0','#f5fff9','#12a35a','#2fe08a'),
    ...crest('falcon','الصقر','falcon','#7a4a22','#3a1f0c','#c08a52','#2c1709','#f6deb0','#e8892b'),
    ...crest('horse','الحصان','horse','#5a1a33','#2a0815','#a9527a','#f8ecd6','#5a1a33','#c81e4a'),
    ...crest('swords','السيفين','swords','#a3262c','#560d14','#e0686d','#1d1113','#f1f3f6','#e8e8ee'),
    ...crest('royal-white','التاج','crown','#f1eee6','#a9a394','#ffffff','#7d1230','#ffd45e','#c81e4a'),
  ].map(b=>({...b,svg:`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 85"><rect width="60" height="85" fill="${b.bg}"/>${b.art}</svg>`}));
})();
const freeBack=id=>BACKS.some(b=>b.id===id&&b.free);
const backCss=()=>BACKS.map(b=>`.b-${b.id}{background-image:url("data:image/svg+xml,${encodeURIComponent(b.svg)}")${b.tier===3?';border-color:#ffd566':''}}`).join('');
if(typeof module!=='undefined')module.exports={BACKS,freeBack};
