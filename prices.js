// Prices, in gold coins. Shared by the page and the server, so both always agree.
const ROOM_PRICE=2500,OPEN_PRICE=1800,RENT=500,RENT_DAYS=7;    // a private session, a public session, an item without its own price
const PACKS=[[550,7.99],[1500,19.99],[4000,49.99],[12000,89.99]];   // coins, riyals
const GIFTS=[100,500,1000,2500],GIFT_DAY=5000;                   // what a player can give a friend at once, and in 24 hours
const SUBS=[['أسبوعي',9.99,12.99],['شهري',24.99,34.99],['سنوي',199.99,289.99]];   // riyals: the opening price, and the price after the opening
// earned, never bought: the seven daily presents, a ranked win (with four people, with the computer), the most from wins in a day, each rank once
const DAILY=[20,30,40,50,60,80,120],WIN_COINS=[10,5],WIN_DAY=50,RANK_COINS=[0,100,200,400,1000,2500];
const dayOf=t=>Math.floor((t+3*36e5)/864e5);                     // the day in Riyadh
if(typeof module!=='undefined')module.exports={ROOM_PRICE,OPEN_PRICE,RENT,RENT_DAYS,PACKS,GIFTS,GIFT_DAY,SUBS,DAILY,WIN_COINS,WIN_DAY,RANK_COINS,dayOf};
