// Card backs: everyone picks one and the others see it on his cards. Drawn in code, so there is nothing to download.
// free: false = for sale later; until there are accounts and payment nobody can use it, and the room owner's phone refuses it.
let EMBLEMS;                                                   // round badges for the diwaniyas, from the same drawings: name, size, drawing(colour, dark)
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
  // single pictures: animals, fire, and patterns from around the country
  const edge=c=>`<rect x="3.500" y="3.500" width="53" height="78" rx="3" fill="none" stroke="${c}" stroke-width="1.200"/>`;
  const both=s=>`<g>${s}</g><g transform="translate(60 0) scale(-1 1)">${s}</g>`;   // the left half, and its mirror
  const LION=rep(18,i=>`<path d="M30 42q-7-15 0-27 7 12 0 27z" fill="${i%2?'#b4631b':'#7c3d0f'}" transform="rotate(${i*20} 30 42)"/>`)+rep(18,i=>`<path d="M30 42q-5-11 0-20 5 9 0 20z" fill="${i%2?'#e09a35':'#c57a22'}" transform="rotate(${i*20+10} 30 42)"/>`)
    +both(`<circle cx="19.500" cy="31.500" r="4.200" fill="#d98f33"/><circle cx="19.900" cy="32" r="2.200" fill="#5a2a0a"/>`)+`<path d="M30 28q11 0 12 11 0 6-3.500 10-3 7-8.500 7t-8.500-7Q18 45 18 39q1-11 12-11z" fill="#f0b856"/>`
    +both(`<path d="M20.500 36q4-2.500 8 .8l-.6 1.600q-3.600-2-7.200-.9z" fill="#5a2a0a"/><path d="M21.800 39.300q3-2.300 6 .5-3 2-6-.5z" fill="#fff3cf"/><circle cx="25" cy="39.500" r="1.200" fill="#241004"/><path d="M28 40l-1.400 7 3.400 1.200V40z" fill="#d99a3c"/><path d="M30 51.500q-3.500 3-6.500.2M24.500 49.500l-7 .4M24.800 51l-6.500 2" stroke="#5a2a0a" stroke-width=".9" fill="none" stroke-linecap="round"/>`)
    +`<path d="M26.500 46.500h7l-3.500 3.600z" fill="#3a1804"/><path d="M30 50v1.600" stroke="#3a1804" stroke-width="1"/><path d="M27.500 54.500h5l-2.500 2z" fill="#8a4a12"/>`;
  const TIGER=both(`<path d="M13 28q-1-8 5-8 5 1 7 6l-6 7z" fill="#e2791d"/><path d="M15.500 27q0-4 3-4 2.500.8 3.500 4l-3.500 3.500z" fill="#2a1206"/>`)+`<path d="M30 23q17 1 17.500 18 0 8-5.500 13-5 7-12 7t-12-7q-5.500-5-5.500-13Q13 24 30 23z" fill="#ee8a22"/>`
    +both(`<path d="M13.500 47q5-3 8 1 3-3 8.500-2v14.500q-7 0-11-6.500-4-3-5.500-7z" fill="#fff1d6"/><path d="M18 36q5-4 9 1l-1 2.500q-4 2-8-3.500z" fill="#fff1d6"/><path d="M19.500 37.300q4-2 7 1.400-4 1.600-7-1.400z" fill="#ffd23c"/><circle cx="23.500" cy="38.200" r="1.300" fill="#150a04"/><path d="M17.500 35.200q5-3.500 10 1.200" stroke="#150a04" stroke-width="1.300" fill="none"/><path d="M13 38l6 2-6 .8zM13 43.500l6.500.3-6 2.600zM15 50l5-1.500-3.500 4zM19 27.500l4 5-5.500-3zM24.500 24.500l2.300 6.500-4-5.800z" fill="#1c0d05"/><path d="M25.500 52.500l-10 1M25.800 54l-9 3" stroke="#6b4a2a" stroke-width=".7"/>`)
    +`<path d="M30 24l1.600 4-1.600 5-1.600-5z" fill="#1c0d05"/><path d="M26 48.500q4-2 8 0l-4 4.500z" fill="#c2453a"/><path d="M30 53v2q-2.500 2.500-5 1M30 55q2.500 2.500 5 1" stroke="#1c0d05" stroke-width="1.200" fill="none" stroke-linecap="round"/>`;
  const FIRE=`<path d="M31 11q-1 13 8 21 9 9 6 22-3 15-15.500 16Q16 69 14 54q-1-9 5-16 1 6 4.500 8 0-20 7.500-35z" fill="#d6281a"/><path d="M31 25q0 9 6 15 6 7 4 15.500-2 11-11.500 11.500Q20 66 19 56q-.5-6 3-10 1.500 5 5 6 0-16 4-27z" fill="#f4761b"/><path d="M31 42q0 5 3.500 8.500t2.500 8q-1.500 6.500-7 6.500t-6.500-6q-.3-4 2-6 1 3 3.500 3 0-8 2-14z" fill="#ffc531"/><path d="M30.500 54q3.500 4 2.500 7-1 3-3 3t-3-3q0-3 3.500-7z" fill="#fff4c0"/>`+[[13,30],[47,26],[9,45],[51,42],[22,18],[42,14]].map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="${i%2?.9:1.400}" fill="${i%2?'#ffc531':'#f4761b'}"/>`).join('');
  // the edge of a bisht: gold braid down the opening, over a white thobe
  const BISHT=`<path d="M0 0h60v85H0z" fill="#f4f0e6"/><path d="M30 0v85M27 8h6" stroke="#cfc6b2" stroke-width="1"/><circle cx="30" cy="16" r="1.200" fill="#b9ac90"/><circle cx="30" cy="26" r="1.200" fill="#b9ac90"/><circle cx="30" cy="36" r="1.200" fill="#b9ac90"/>`
    +both(`<path d="M0 0h19q1 30 8 52 2 16 2 33H0z" fill="#17130f"/><path d="M3 0q2 45 6 85M10 0q1 45 8 85" stroke="#2e2820" stroke-width="1.500" fill="none"/><path d="M19 0q1 30 8 52 2 16 2 33" fill="none" stroke="#8a5a10" stroke-width="7"/><path d="M19 0q1 30 8 52 2 16 2 33" fill="none" stroke="#e9b23a" stroke-width="5"/><path d="M19 0q1 30 8 52 2 16 2 33" fill="none" stroke="#fff0b8" stroke-width="1.600" stroke-dasharray="1.800 1.800"/>`);
  const SHMAGH=rep(9,r=>rep(6,c=>{const x=c*10+(r%2)*5,y=r*8;return `<path d="M${x} ${y}l4 3.500-4 3.500-4-3.500z" fill="#c1121f"/><path d="M${x} ${y+2}l1.700 1.500-1.700 1.500-1.700-1.500z" fill="#fff"/>`}))+`<path d="M0 70h60v15H0z" fill="#fff"/><path d="M0 71.500h60M0 82h60" stroke="#c1121f" stroke-width="1.800"/>`+rep(8,i=>`<path d="M${i*8-1} 80l4-6.500 4 6.500z" fill="#c1121f"/>`);
  // carved plaster from the houses of Al-Ahsa
  const rose=(x,y,r,c)=>rep(8,i=>`<path d="M${x} ${y}q-${r*.42}-${r*.6} 0-${r} ${r*.42} ${r*.4} 0 ${r}z" fill="${c}" transform="rotate(${i*45} ${x} ${y})"/>`)+`<circle cx="${x}" cy="${y}" r="${r*.2}" fill="#f7efdc"/>`;
  const JISS=`<rect x="3" y="3" width="54" height="79" fill="none" stroke="#2f6f5e" stroke-width="2"/>`+rep(9,i=>`<path d="M${6+i*6} 9.500l-2.500-4h5zM${6+i*6} 75.500l-2.500 4h5z" fill="#2f6f5e"/>`)+`<path d="M10 72V38q0-16 20-25 20 9 20 25v34z" fill="#e6d3ab" stroke="#2f6f5e" stroke-width="1.600"/><path d="M15 72V40q0-12 15-19.500Q45 28 45 40v32z" fill="#27485c"/><path d="M18 72V41q0-10 12-16 12 6 12 16v31z" fill="#f7efdc"/>`+rose(30,44,9,'#2f6f5e')+rose(30,62,7,'#27485c')+[[21.5,54],[38.5,54]].map(([x,y])=>rose(x,y,3.500,'#b5722f')).join('')+rose(11,17,4.500,'#b5722f')+rose(49,17,4.500,'#b5722f');
  const CAMO=[['#8c6a45',[[8,10],[44,22],[14,44],[50,58],[22,76]]],['#5a3d26',[[28,8],[10,28],[36,40],[8,62],[40,76]]],['#e6d5b4',[[48,6],[26,24],[50,40],[26,60],[54,80],[2,82]]]].map(([c,L])=>L.map(([x,y],i)=>`<path d="M${x-11} ${y}q1-6 7-5 3-5 8-2 6-1 7 4 4 5-2 7-2 6-8 3-6 3-8-1-5-1-4-6z" fill="${c}" transform="rotate(${i*47} ${x} ${y})"/>`).join('')).join('');
  const DIAMOND=`<path d="M30 14L49 42.500 30 71 11 42.500z" fill="none" stroke="#e9b23a" stroke-width="1.800"/><path d="M30 20L45 42.500 30 65 15 42.500z" fill="#6d0d18" stroke="#ffe9a6" stroke-width=".7"/>`+both(rep(2,i=>`<g transform="${i?'translate(0 85) scale(1 -1)':''}"><path d="M30 24q-1 8-8 11-3 4 1 5 3 0 2.500-3M30 30q0 7-5 10M18 42q5-1 7-6" fill="none" stroke="#e9b23a" stroke-width="1.500" stroke-linecap="round"/></g>`))+`<path d="M30 34l5 8.500-5 8.500-5-8.500z" fill="#ffe9a6"/><path d="M30 34l5 8.500h-10z" fill="#e9b23a"/>`+[[9,11],[51,11],[9,74],[51,74]].map(([x,y])=>`<path d="M${x} ${y-4}l2.600 4-2.600 4-2.600-4z" fill="#e9b23a"/>`).join('');
  const gem=(x,y,c)=>`<path d="M${x} ${y-4.500}l4.500 4.500-4.500 4.500-4.500-4.500z" fill="${c}" stroke="${GOLD}" stroke-width="1.200"/><path d="M${x} ${y-2.500}l1.500 2.500h-3z" fill="#fff" opacity=".7"/>`;
  const folds=(a,d,l)=>`<rect width="60" height="85" fill="${a}"/>`+rep(7,i=>`<path d="M${i*10-3} 0q5 34-1 85h5q4-46 0-85z" fill="${i%2?d:l}" opacity="${i%2?.45:.28}"/>`)+`<path d="M0 0h60q-10 17-30 17T0 0z" fill="${d}" opacity=".55"/><path d="M6 0h48q-9 11-24 11T6 0z" fill="${l}" opacity=".35"/>`;
  const shield=(k,f)=>`<path d="M30 22q8 5 16 4v16q0 14-16 22-16-8-16-22V26q8 1 16-4z" ${f} transform="translate(${30-30*k} ${43-43*k}) scale(${k})"/>`;
  const crest=(id,name,motif,a,d,l,f,m,g)=>[1,2,3].map(t=>({id:t>1?`${id}-${t}`:id,name,free:false,bg:a,tier:t,of:t>1?id:undefined,price:t*500,art:folds(a,d,l)
    +(t===3?rep(16,i=>`<path d="M30 43l-2.600-46h5.200z" fill="${GOLD}" opacity=".38" transform="rotate(${i*22.5} 30 43)"/>`):'')
    +shield(1.13,`fill="${DEEP}"`)+shield(1.08,`fill="${GOLD}"`)+shield(.98,`fill="${PALE}"`)+shield(.93,`fill="${f}"`)+MOTIF[motif](m,f)
    +(t>1?`<rect x="3" y="3" width="54" height="79" rx="3" fill="none" stroke="${DEEP}" stroke-width="3"/><rect x="3" y="3" width="54" height="79" rx="3" fill="none" stroke="${GOLD}" stroke-width="2"/>`:'')
    +(t===2?[[7,7],[53,7],[7,78],[53,78]].map(([x,y])=>gem(x,y,g)).join(''):'')
    +(t===3?[[0,0,1,1],[60,0,-1,1],[0,85,1,-1],[60,85,-1,-1]].map(([x,y,p,q])=>`<g transform="translate(${x} ${y}) scale(${p} ${q})"><path d="M2 2h22q-3 7-9 5 2 6-4 6 1 7-9 11z" fill="${GOLD}" stroke="${DEEP}" stroke-width=".8"/><path d="M6 6q8-1 13-1M6 6q-1 7-1 12" stroke="${PALE}" stroke-width="1.200" fill="none"/></g>`).join('')+gem(8,8,g)+gem(52,8,g)+gem(8,77,g)+gem(52,77,g)+star(30,11,6.500,PALE)+star(30,75,6.500,PALE):'')}));
  EMBLEMS={
    swords:['سيفين',1,MOTIF.swords],falcon:['صقر',1.050,MOTIF.falcon],horse:['خيل',1,MOTIF.horse],lion:['أسد',.78,()=>LION],tiger:['نمر',.86,()=>TIGER],crown:['تاج',1.150,MOTIF.crown],
    fire:['نار',.6,()=>FIRE],bolt:['برق',1.050,MOTIF.bolt],sun:['شمس',1.100,MOTIF.sun],
    palm:['نخلة',1,(c,d)=>`<path d="M28.500 58q2-10 .8-18h2.400q1.400 9 .8 18z" fill="${c}"/>`+[-78,-42,0,42,78].map(a=>`<path d="M30 41q-6-7-1-17 7 9 1 17z" fill="${c}" stroke="${d}" stroke-width=".7" transform="rotate(${a} 30 41)"/>`).join('')+`<circle cx="26.500" cy="43" r="2" fill="#c9732b"/><circle cx="33.500" cy="43" r="2" fill="#c9732b"/>`],
    dallah:['دلة',.82,(c,d)=>`<path d="M24 32q6-5 12 0l2 5q8 13 3 23H19q-5-10 3-23zM30 28v-6M27 22h6" fill="${c}" stroke="${c}" stroke-width="2" stroke-linejoin="round"/><path d="M38 42q10-3 14-13-9 1-16 6z" fill="${c}"/><path d="M21 41q-13-2-10 9 2 8 9 7" fill="none" stroke="${c}" stroke-width="3.500"/><path d="M20 50h20" stroke="${d}" stroke-width="2"/>`],
    star:['نجمة',1.150,(c,d)=>star(30,42,17,c)+star(30,42,8,d)]};
  return [
    {id:'sadu',name:'سدو',free:true,bg:'#a3262c',art:tri(18,'#fff6e6','#1d1113')+tri(34,'#ffb52e','#8e1b20')+tri(50,'#fff6e6','#1d1113')+tri(66,'#ffb52e','#8e1b20')+tri(80,'#fff6e6','#1d1113')},
    {id:'sea',name:'بحر',free:true,bg:'#1f5a86',art:rep(9,i=>`<path d="M2 ${8+i*9}q7-7 14 0t14 0 14 0 14 0" fill="none" stroke="${i%2?'#bfe3f5':'#6fb3d9'}" stroke-width="2.500"/>`)},
    {id:'palm',name:'نخيل',free:true,bg:'#1d5a3e',art:rep(5,r=>rep(4,c=>`<path d="M${9+c*14+(r%2)*-3} ${17+r*16}v-6m0 0q-5-5-6 1m6-1q5-5 6 1m-6-1q-2-6-5-4m5 4q2-6 5-4" fill="none" stroke="#d9c27a" stroke-width="1.700" stroke-linecap="round"/>`))},
    {id:'royal',name:'ملكي',free:false,bg:'#15100c',art:`<rect x="6" y="6" width="48" height="73" rx="4" fill="none" stroke="#d9a93a" stroke-width="1.500"/>`+star(30,42.5,19,'#d9a93a')+star(30,42.5,10,'#15100c')+star(30,42.5,5.5,'#ffe08a')+star(14,15,6,'#d9a93a')+star(46,15,6,'#d9a93a')+star(14,70,6,'#d9a93a')+star(46,70,6,'#d9a93a')},
    {id:'dallah',name:'دلّة',free:false,bg:'#4a2a18',art:rep(4,i=>`<path d="M0 ${4+i*2.500}h60M0 ${81-i*2.500}h60" stroke="${i%2?'#c98a3c':'#7a4a28'}" stroke-width="1.500"/>`)+`<path d="M24 32q6-5 12 0l2 5q8 13 3 27H19q-5-14 3-27zM30 28v-6M27 22h6" fill="#e3b04b" stroke="#e3b04b" stroke-width="2"/><path d="M38 42q10-3 14-13-9 1-16 6zM21 41q-13-2-10 10 2 8 9 8" fill="none" stroke="#e3b04b" stroke-width="3.500" stroke-linejoin="round"/><path d="M20 50h20" stroke="#4a2a18" stroke-width="2"/>`},
    {id:'desert',name:'ليل البر',free:false,bg:'#1b1740',art:`<circle cx="42" cy="20" r="9" fill="#ffe9b0"/><circle cx="46" cy="17" r="8" fill="#1b1740"/>`+star(14,16,4,'#fff')+star(26,30,3,'#fff')+star(12,40,3,'#ffe9b0')+star(48,42,3,'#fff')+`<path d="M0 60q16-14 34-2t26-3v30H0z" fill="#b5653a"/><path d="M0 71q20-12 36-3t24-2v19H0z" fill="#7d3b27"/>`},
    {id:'lion',name:'الأسد',free:false,bg:'#2a1106',art:edge('#e09a35')+LION},
    {id:'tiger',name:'النمر',free:false,bg:'#10231d',art:edge('#ee8a22')+TIGER},
    {id:'fire',name:'النار',free:false,bg:'#120707',art:edge('#f4761b')+FIRE},
    {id:'bisht',name:'البشت',free:false,bg:'#17130f',art:BISHT},
    {id:'shmagh',name:'الشماغ',free:false,bg:'#fff',art:SHMAGH},
    {id:'jiss',name:'جص الأحساء',free:false,bg:'#d9c090',art:JISS},
    {id:'camo',name:'الكتيبة',free:false,bg:'#b99a6c',art:CAMO},
    {id:'diamond',name:'الديمن',free:false,bg:'#8e1b20',art:edge('#e9b23a')+DIAMOND},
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
const RIMS=[['#8e1b20','#4a0a0e'],['#1f5a86','#0c2b45'],['#1d5a3e','#0a2b1c'],['#232326','#050506'],['#5a2d82','#2a0f42'],['#b4631b','#5a2a08']];   // background, shade
function emblem(id){                                           // 'falcon-2' is the falcon on the third background
  let [k,n]=String(id||'').split('-');if(!Object.hasOwn(EMBLEMS,k))k='star';const [a,d]=RIMS[+n]||RIMS[0],[name,z,draw]=EMBLEMS[k],R=(r,f)=>`<circle cx="30" cy="42" r="${r}" fill="${f}"/>`;
  return `<svg class="emb" viewBox="3 15 54 54" role="img" aria-label="${name}">${R(27,'#6d4510')}${R(26,'#e9b23a')}${R(23.5,'#ffe9a6')}${R(22.5,d)}${R(21.5,a)}<g transform="translate(${30-30*z*.92} ${42-42*z*.92}) scale(${z*.92})">${draw('#ffe9c2',d)}</g></svg>`;
}
const freeBack=id=>BACKS.some(b=>b.id===id&&b.free);
const backCss=()=>BACKS.map(b=>`.b-${b.id}{background-image:url("data:image/svg+xml,${encodeURIComponent(b.svg)}")${b.tier===3?';border-color:#ffd566':''}}`).join('');
if(typeof module!=='undefined')module.exports={BACKS,EMBLEMS,freeBack};
