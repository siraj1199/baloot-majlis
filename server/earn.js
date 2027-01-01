// Gold coins for nothing but playing: a daily present, wins in ranked games, and each rank reached for the first time.
// Coins earned this way can be spent but not given to a friend, so nobody collects them with many accounts.
import Prices from '../prices.js';
import Ranks from '../ranks.js';
const {DAILY,WIN_COINS,WIN_DAY,RANK_COINS,dayOf}=Prices;

export default {
  earnInit(){this.sql.exec('CREATE TABLE IF NOT EXISTS daily(uid TEXT PRIMARY KEY,day INTEGER,run INTEGER)')},   // the last day taken, and which present of the seven it was
  today(){return dayOf(Date.now())+(+this.env.DAY||0)},          // DAY: tests only
  dailyOf(uid){return this.sql.exec('SELECT day,run FROM daily WHERE uid=?',uid).toArray()[0]||{day:0,run:0}},
  daily(uid){                                                  // one present a day; a missed day starts again from the first
    const day=this.today(),had=this.dailyOf(uid),run=had.day===day-1?had.run%DAILY.length+1:1;let n=0;
    if(had.day<day)this.ctx.storage.transactionSync(()=>{
      if(this.coins(uid,DAILY[run-1],'daily',`daily:${uid}:${day}`)!=='ok')return;
      n=DAILY[run-1];this.sql.exec('INSERT INTO daily(uid,day,run) VALUES(?,?,?) ON CONFLICT(uid) DO UPDATE SET day=excluded.day,run=excluded.run',uid,day,run)});
    this.send(uid,{k:'daily',n,coins:this.me(uid).coins,daily:this.dailyOf(uid)});
  },
  winCoins(uid,half,game){                                     // after his points were counted: what this win brought him
    const from=dayOf(Date.now())*864e5-3*36e5,sum=this.sql.exec("SELECT TOTAL(n) n FROM coins WHERE uid=? AND why='win' AND at>=?",uid,from).one().n;
    const n=Math.min(WIN_COINS[half?1:0],Math.max(0,WIN_DAY-sum)),out={win:0,rank:0};
    if(n&&this.coins(uid,n,'win',`win:${game}:${uid}`)==='ok')out.win=n;
    for(let i=Ranks.rankOf_(this.me(uid).pts);i>0;i--)if(this.coins(uid,RANK_COINS[i],'rank',`rank:${uid}:${i}`)==='ok')out.rank+=RANK_COINS[i];
    return out;
  },
  canGive(uid){                                                // what he spends comes out of the earned coins first, so the bought ones stay free to give
    const q=w=>this.sql.exec('SELECT TOTAL(n) n FROM coins WHERE uid=? AND '+w,uid).one().n;
    return this.me(uid).coins-Math.max(0,q("why IN('daily','win','rank')")+q("n<0 AND why<>'gift'"));
  }
};
