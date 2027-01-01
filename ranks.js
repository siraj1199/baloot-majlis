// Shared by the page and the server.
const RANKS=[['مبتدئ',0],['هاوي',100],['محترف',300],['خبير',600],['أسطورة',1000],['حريف',2000]],WIN=25,LOSS=15,HALF=[12,7];   // HALF: win/loss when the computer filled empty seats
const rankOf_=n=>RANKS.reduce((r,x,i)=>n>=x[1]?i:r,0);
const lineOf=n=>Math.min(rankOf_(n),4);                         // who waits with whom: the two highest ranks play together, there are few of them
// Swear words are starred, in names and in chats. Whole words only, so ordinary words that contain one are left alone.
const plain=w=>w.toLowerCase().replace(/[\u064b-\u0652\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ة/g,'ه').replace(/ى/g,'ي').replace(/(.)\1+/gu,'$1');
const RUDE=new Set('كس كسك كسمك كسامك كسختك كساختك كسم زب زبي زبك طيز طيزك طيزي شرموط شرموطه شراميط قحبه قحاب قحبتك منيوك منيوكه منيك نيك نيكك انيك انيكك ينيك ينيكك متناك عاهره عاهرات ديوث لوطي لواط خنيث معرص fuck fucker fucking motherfucker shit bitch dick pussy cunt whore slut nigger faggot'.split(' ').map(plain));
const decent=s=>s.replace(/[\p{L}\p{M}\u0640]+/gu,w=>{const p=plain(w);return RUDE.has(p)||RUDE.has(p.replace(/^(وال|بال|يال|ال|يا|و|ب)/,''))?'***':w});
const cleanName=(s,n=12)=>decent(String(s||'').replace(/[<>&"'`\\\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2060-\u2069]/g,'').trim()).slice(0,n);
if(typeof module!=='undefined')module.exports={RANKS,WIN,LOSS,HALF,rankOf_,lineOf,cleanName,decent};
