const A=require('assert'),E=require('./engine.js');
const P={k:'pass'},ks=g=>E.bidOptions(g).map(x=>x.k).join();
const mk=(up=3)=>{const g=E.newGame();g.dealer=3;g.turn=0;g.up=up;return g};
// each seat order buys hokum; the other three are asked in turn, never the buyer
for(const round of [1,2])for(let b=0;b<4;b++){const g=mk();if(round===2)for(let i=0;i<4;i++)E.doBid(g,P);
 for(let i=0;i<b;i++)E.doBid(g,P);E.doBid(g,{k:'hokum',s:round===1?0:1});
 for(let i=1;i<4;i++){A.equal(g.phase,'bid');A.equal(g.turn,(b+i)%4);A.equal(ks(g),round===1&&g.turn>1?'sun,ashkal,pass':'sun,pass');E.doBid(g,P)}
 A.equal(g.phase,'bid');A.equal(g.turn,b);A.equal(ks(g),'sun,pass');const c=JSON.parse(JSON.stringify(g));E.doBid(c,{k:'sun'});A(c.t===-1&&c.buyer===b&&c.taker===b&&c.phase!=='bid');
 E.doBid(g,P);A.equal(g.say[b],'حكم');A.equal(g.phase,'dbl');A.equal(g.buyer,b);A(g.t>=0)}
// a player who passed takes it as sun / ashkal
let g=mk();E.doBid(g,P);E.doBid(g,{k:'hokum',s:0});E.doBid(g,P);E.doBid(g,P);A.equal(g.turn,0);E.doBid(g,{k:'sun'});A(g.t===-1&&g.buyer===0);
g=mk();E.doBid(g,P);E.doBid(g,P);E.doBid(g,P);E.doBid(g,{k:'hokum',s:0});E.doBid(g,P);E.doBid(g,P);E.doBid(g,{k:'ashkal'});A(g.t===-1&&g.buyer===2&&g.taker===0);
g=mk(7);E.doBid(g,P);E.doBid(g,P);A.equal(ks(g),'hokum,sun,pass');                       // ace: no ashkal
g=mk();for(let i=0;i<8;i++)E.doBid(g,P);A.equal(g.phase,'redeal');
g=mk();E.doBid(g,P);E.doBid(g,{k:'hokum',s:0});g.left=2;E.doBid(g,P);E.doBid(g,P);A.equal(g.phase,'dbl');   // game saved by the old version
let n=0,sun=0,h=0;for(let i=0;i<150;i++){const g=E.newGame();while(g.phase==='bid')E.doBid(g,E.rateBids(g)[0]);if(g.t===null)n++;else g.t<0?sun++:h++}console.log('bids ok',{redeal:n,sun,hokum:h});
