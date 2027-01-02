// Short table sounds, generated in code so there is nothing to download.
function playSound(ac,out,name,at=ac.currentTime){
  const noise=(t,len,freq,q,vol)=>{                            // a card: a short burst of filtered noise
    const b=ac.createBuffer(1,Math.ceil(ac.sampleRate*len),ac.sampleRate),d=b.getChannelData(0);
    for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*(1-i/d.length)**3;
    const s=ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain();
    s.buffer=b;f.type='bandpass';f.frequency.value=freq;f.Q.value=q;g.gain.value=vol;
    s.connect(f).connect(g).connect(out);s.start(t)};
  const tone=(t,freq,len,vol,to=freq,type='sine')=>{
    const o=ac.createOscillator(),g=ac.createGain();o.type=type;
    o.frequency.setValueAtTime(freq,t);o.frequency.exponentialRampToValueAtTime(to,t+len);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.008);g.gain.exponentialRampToValueAtTime(.0001,t+len);
    o.connect(g).connect(out);o.start(t);o.stop(t+len+.02)};
  if(name==='card'){noise(at,.07,1900,.8,1.1);tone(at,170,.09,.5,75)}
  else if(name==='sweep')for(let i=0;i<4;i++)noise(at+i*.035,.09,1100+i*250,.7,.4);
  else if(name==='deal')for(let i=0;i<8;i++)noise(at+i*.07,.05,2300,.9,.6);
  else if(name==='turn'){tone(at,660,.14,.16);tone(at+.09,880,.2,.16)}
  else if(name==='say'){tone(at,520,.1,.22,560,'triangle');tone(at+.08,780,.18,.22,800,'triangle')}
  else if(name==='win')[523,659,784,1047].forEach((f,i)=>tone(at+i*.12,f,.32,.22,f,'triangle'));
  else if(name==='lose')[392,330,262].forEach((f,i)=>tone(at+i*.17,f,.36,.22,f,'triangle'));
}
// Which sounds belong to the change between two moments of the game ({n: cards played, tr: on the table, hand, say, turn, phase, k})
function soundsFor(a,b){
  if(!a)return [];
  const o=[];
  if(b.n>a.n)o.push('card');else if(a.tr&&!b.tr&&b.n===a.n)o.push('sweep');
  if(b.phase!==a.phase&&(b.phase==='done'||b.phase==='over'))o.push(b.good?'win':'lose');
  else if(b.hand>a.hand)o.push('deal');
  else if(b.say.some((x,i)=>x&&x!==a.say[i]))o.push('say');
  else if(b.turn&&!a.turn)o.push('turn');
  return o;
}
// The calls, read aloud by the phone's own Arabic voice. Vowel marks help it say them the way players do.
const SPOKEN={'بس':'بَسّ','ولا':'وَلا','صن':'صَنّ','حكم':'حُكُم','أشكل':'أَشْكَل','دبل':'دَبَلْ','ثري':'ثْري','فور':'فور','قهوة':'قَهْوَة','سرا':'سِرا','خمسين':'خَمْسين','مية':'مِيَّة','أربعمية':'أَرْبَعْ مِيَّة','بلوت':'بَلوت','إكه':'إِكَّه','سوا':'سَوا','قيد':'قَيْد','سبيت':'سْبيت','هاص':'هاصْ','شريا':'شِرِيَّا','ديمن':'دَيْمَنْ'};
const spokenText=s=>s.replace(/!/g,'').split(' و').map(p=>p.split(' ').map(w=>SPOKEN[w]||w).join(' ')).join(' وْ ');
const arabicVoice=()=>{const v=speechSynthesis.getVoices().filter(x=>/^ar/i.test(x.lang));return v.find(x=>/^ar[-_](SA|001)/i.test(x.lang))||v[0]||null};
const VOICE={base:1,each:true,who:'faisal'};                                // pitch, and whether every seat sounds different
// "صوت أبو فيصل": calls recorded by the game's owner. The phone's own voice is used only when it is chosen in the settings.
const CLIPS={'صن':'sun','حكم':'hokum','أشكل':'ashkal','بس':'bas','ولا':'wala','سبيت':'spade','هاص':'heart','شريا':'club','ديمن':'diamond','دبل':'dbl','ثري':'thri','فور':'four','قهوة':'coffee',
  'سرا':'sira','خمسين':'fifty','مية':'mia','أربعمية':'fourh','بلوت':'baloot','إكه':'ikka','سوا':'sawa','قيد':'qaid'},clips={};
let clipAc=null,clipEnd=0,clipOn=[];const raw={},src={};
const decodeClips=()=>{if(clipAc)for(const [k,b] of Object.entries(raw)){delete raw[k];new Promise((ok,no)=>clipAc.decodeAudioData(b.slice(0),ok,no)).then(x=>{clips[k]=x},()=>{if(!clips[k])raw[k]=b})}};
function fetchClips(n=0){                                       // as soon as the page opens; what failed is asked for again
  const miss=Object.entries(CLIPS).filter(([k])=>!src[k]);
  Promise.all(miss.map(([k,f])=>fetch('voice/'+f+'.mp3?2').then(r=>{if(!r.ok)throw 0;return r.arrayBuffer()}).then(b=>{src[k]='data:audio/mpeg;base64,'+btoa(String.fromCharCode(...new Uint8Array(b)));raw[k]=b;decodeClips()}).catch(()=>1))).then(r=>{if(r.some(Boolean))setTimeout(()=>fetchClips(n+1),Math.min(2000*2**n,30000))});
}
function loadClips(ac){clipAc=ac;decodeClips()}                // on every touch: the phone may have given us a new audio context
// iOS stops the audio context when something else speaks, or after a phone call; an <audio> element goes on. It has to be started by a touch once.
let tape=null,tapeOk=false,tapeOn=false,tapeQ=[];
const SILENT='data:audio/wav;base64,UklGRkQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YSAAAACAgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgA==';
function unlockTape(){if(tapeOk)return;tape=tape||new Audio();tape.src=SILENT;const p=tape.play();if(p)p.then(()=>{tapeOk=true},()=>{})}
function tapeNext(){
  const x=tapeQ.shift();if(!x){tapeOn=false;return}tapeOn=true;let over=false;const next=()=>{if(!over){over=true;clearTimeout(t);tapeNext()}},t=setTimeout(next,2500);
  tape.onended=tape.onerror=next;tape.preservesPitch=tape.webkitPreservesPitch=false;tape.src=src[x.w];tape.defaultPlaybackRate=tape.playbackRate=x.rate;const p=tape.play();if(p)p.catch(next);
}
function playTape(L,rate){if(tapeQ.length>3)tapeQ=[];tapeQ.push(...L.map(w=>({w,rate})));if(!tapeOn)tapeNext();return true}
let beatAt=-1,stuck=false;if(typeof window!=="undefined")setInterval(()=>{if(clipAc){stuck=clipAc.state==='running'&&clipAc.currentTime===beatAt;beatAt=clipAc.currentTime}},1000);   // says it runs, but its clock stands still
const voiceState=()=>`${Object.keys(src).length} / ${Object.keys(CLIPS).length} ${clipAc?stuck?'stuck':clipAc.state:'none'} ${tapeOk?1:0}`;
const wordsOf=text=>text.replace(/!/g,'').split(' و').join(' ').split(' ').filter(Boolean);
function playClip(text,seat){                                  // false: not loaded yet
  const W=wordsOf(text),L=W.map(w=>clips[w]),rate=1+(VOICE.base*(VOICE.each?[1,1.2,.75,.9][seat]:1)-1)*.35;   // the settings only shade his voice
  if('speechSynthesis' in window&&(speechSynthesis.speaking||speechSynthesis.pending))speechSynthesis.cancel();   // one voice at a time
  if(!clipAc||clipAc.state!=='running'||stuck||tapeOn||L.some(b=>!b))return tapeOk&&W.every(w=>src[w])?playTape(W,rate):false;
  const now=clipAc.currentTime;
  let at=clipEnd;if(at<now||at>now+1.2){if(at>now)clipOn.forEach(s=>{try{s.stop()}catch{}});at=now}   // wait for the last call, but never fall behind the game
  clipOn=clipOn.filter(s=>s.end>now);
  for(const b of L){const s=clipAc.createBufferSource();s.buffer=b;s.playbackRate.value=rate;s.connect(clipAc.destination);s.start(at);at+=b.duration/rate-.06;s.end=at;clipOn.push(s)}
  clipEnd=at;return true;
}
function speak(text,seat,tries=15){                            // false when this device cannot say it
  if(VOICE.who==='faisal'){                                    // never the phone's voice: on iOS it also stops the recordings
    if(!wordsOf(text).every(w=>CLIPS[w]))return false;
    if(playClip(text,seat))return true;
    if(tries>0)setTimeout(()=>{if(!document.hidden)speak(text,seat,tries-1)},100);return tries>0}
  if(!('speechSynthesis' in window))return false;
  const v=arabicVoice();if(!v)return false;
  if(speechSynthesis.pending)speechSynthesis.cancel();         // never fall behind the game
  const u=new SpeechSynthesisUtterance(spokenText(text));u.voice=v;u.lang=v.lang;u.rate=1.1;u.pitch=VOICE.base*(VOICE.each?[1,1.2,.75,.9][seat]:1);
  speechSynthesis.speak(u);return true;
}
if(typeof module!=='undefined')module.exports={playSound,soundsFor};
