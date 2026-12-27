// Simple automatic players, used to check that no single habit wins the game.
const G = require('../game.js');

const stockCount = (s, id) => s.stock[id] || 0;
const cheapFirst = (s) => s.market.map((m, i) => i).sort((a, b) => s.market[a].cost - s.market[b].cost);

function buyStock(s, reserve) {
  const today = G.DANGERS[G.danger(s)].counter;
  const callers = G.visitors(s).length;
  const tryBuy = (id, upTo) => {
    const i = s.market.findIndex((m) => m.id === id);
    while (i >= 0 && stockCount(s, id) < upTo && s.gold - s.market[i].cost >= reserve && G.buy(s, i));
  };
  for (let i = s.lots.length - 1; i >= 0; i--) if (s.gold - s.lots[i].cost >= reserve) G.buyLot(s, i);
  tryBuy(today, callers);
  tryBuy('potion', 2); tryBuy('oak', 1); tryBuy('rusty', 1); tryBuy('iron', 1); tryBuy('mail', 1);
}

const useful = ['charm', 'armour', 'weapon', 'potion'];
const shelf = (s) => Object.keys(s.stock).sort((a, b) =>
  useful.indexOf(G.ITEMS[a].slot) - useful.indexOf(G.ITEMS[b].slot) || G.ITEMS[b].power - G.ITEMS[a].power);

function sendSquad(s) {
  if (s.squad || s.day >= G.TUNING.days) return;
  const free = Object.values(s.heroes).filter((h) => G.isAvailable(h) && h.trust > 0 && h.id !== 'marta');
  const want = { venom: 'marsh', bones: 'mine', dark: 'woods', frost: 'woods' };
  const place = want[s.forecast.find((d) => !stockCount(s, G.DANGERS[d].counter)) || 'venom'];
  let best = null;
  for (const a of free) for (const b of [null, ...free]) {
    if (a === b) continue;
    const who = b ? [a.id, b.id] : [a.id];
    for (const risk of ['steady', 'careful']) {
      const order = { place, who, items: [], risk };
      const p = G.squadPlan(s, order);
      const value = G.RISKS[risk].haul * 11 - p.cost - who.length * 5;
      if (p.margin >= 0 && p.cost <= s.gold && (!best || value > best.value)) best = { order, value };
    }
  }
  if (best && best.value > 0) G.sendSquad(s, best.order);
}

const BOTS = {
  // Full price or nothing, never a warning.
  greedy: { reserve: 0, squad: false, serve(s) {
    for (const id of shelf(s)) if (!G.sell(s, id, 'silent')) G.sell(s, id, 'full');
  } },
  // Half price for everybody, and always talks people out of deep floors.
  kind: { reserve: 0, squad: false, serve(s) {
    for (const id of shelf(s)) G.sell(s, id, 'half');
    if (G.strength(s, G.customer(s)).margin < 0) G.talkDown(s);
  } },
  // Full price first, then whatever terms it takes to get the hero home.
  sensible: { reserve: 0, squad: false, serve: sensible },
  squads: { reserve: 0, squad: true, serve: sensible },
  // Buys nothing and says nothing.
  idle: { reserve: Infinity, squad: false, serve() {} },
};
function sensible(s) {
  const h = G.customer(s);
  for (const id of shelf(s)) if (id !== 'cracked') G.sell(s, id, 'full');
  if (G.strength(s, h).margin < 0) for (const id of shelf(s)) {
    if (G.strength(s, h).margin >= 0) break;
    if (!G.sell(s, id, 'half')) G.sell(s, id, 'credit');
  }
  if (G.strength(s, h).margin < -1) G.talkDown(s);
}

function play(bot, seed) {
  const s = G.newGame(seed), b = BOTS[bot];
  for (let guard = 0; s.phase !== 'end'; guard++) {
    if (guard > 1000) throw new Error('game did not finish');
    if (s.phase === 'morning') { if (b.squad) sendSquad(s); buyStock(s, b.reserve); G.openShop(s); }
    else if (s.phase === 'counter') { b.serve(s); G.sendOff(s); }
    else G.nextAtDoor(s);
  }
  return s;
}
module.exports = { BOTS, play };
