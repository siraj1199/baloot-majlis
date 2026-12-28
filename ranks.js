// Shared by the page and the server.
const RANKS=[['مبتدئ',0],['هاوي',100],['محترف',300],['خبير',600],['أسطورة',1000]],WIN=25,LOSS=15,HALF=[12,7];   // HALF: win/loss when the computer filled empty seats
const rankOf_=n=>RANKS.reduce((r,x,i)=>n>=x[1]?i:r,0);
const cleanName=(s,n=12)=>String(s||'').replace(/[<>&"'`\\\u0000-\u001f\u200b-\u200f\u202a-\u202e\u2060-\u2069]/g,'').trim().slice(0,n);
if(typeof module!=='undefined')module.exports={RANKS,WIN,LOSS,HALF,rankOf_,cleanName};
