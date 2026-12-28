// Prices, in gold coins. Shared by the page and the server, so both always agree.
const ROOM_PRICE=2500,OPEN_PRICE=1800,RENT=500,RENT_DAYS=7;    // a private session, a public session, an item without its own price
const PACKS=[[550,7.99],[1500,19.99],[4000,49.99],[12000,89.99]];   // coins, riyals
const GIFTS=[100,500,1000,2500],GIFT_DAY=5000;                   // what a player can give a friend at once, and in 24 hours
if(typeof module!=='undefined')module.exports={ROOM_PRICE,OPEN_PRICE,RENT,RENT_DAYS,PACKS,GIFTS,GIFT_DAY};
