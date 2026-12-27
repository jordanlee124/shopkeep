const test = require('node:test');
const assert = require('node:assert');
const G = require('../game.js');
const { BOTS, play } = require('../tools/bots.js');

const atCounter = (s, id) => { G.openShop(s); s.queue = [id, ...s.queue.filter((x) => x !== id)]; return s.heroes[id]; };

test('every bot finishes 300 games with sane numbers', () => {
  for (const bot in BOTS) for (let seed = 1; seed <= 300; seed++) {
    const s = play(bot, seed);
    assert.equal(s.day, G.TUNING.days);
    assert.ok(s.gold >= 0);
    for (const n of Object.values(s.stock)) assert.ok(n > 0);
    for (const h of Object.values(s.heroes)) assert.ok(h.purse >= 0 && h.debt >= 0 && h.trust >= 0 && h.trust <= 5);
  }
});

test('the same seed and choices give the same game', () => {
  assert.deepEqual(play('squads', 42), play('squads', 42));
});

test('a hero who leaves ready always comes home, and no death lacks a cause', () => {
  for (let seed = 1; seed <= 500; seed++) {
    const s = G.newGame(seed);
    while (s.phase !== 'end') {
      if (s.phase === 'morning') G.openShop(s);
      else if (s.phase === 'counter') {
        const h = G.customer(s);
        if (seed % 2) h.skill = 10;
        G.sendOff(s);
      } else {
        const e = s.door[s.doorAt];
        if (e?.kind === 'hero') {
          if (e.short === 0) assert.equal(e.result, 'safe');
          if (e.result === 'dead') assert.ok(e.cause && e.short >= 1);
        }
        G.nextAtDoor(s);
      }
    }
  }
});

test('a silent sale of the cracked shield costs trust when it splits', () => {
  const s = G.newGame(3);
  s.stock.cracked = 1;
  const h = atCounter(s, 'dray');
  h.purse = 50; h.trust = 5;
  assert.equal(G.sell(s, 'cracked', 'silent').amount, G.ITEMS.oak.price);
  assert.ok(G.terms(s, h, 'oak').no, 'he thinks he already has a sound one');
  h.floor = 1; h.skill = 10; h.skill = G.strength(s, h).need - h.weapon - h.armour - 1; // one short
  while (s.phase === 'counter') G.sendOff(s);
  const e = s.door.find((x) => x.id === 'dray');
  if (e.result === 'hurt' || e.result === 'wounded') assert.equal(h.trust, 2);
});

test('credit is lost with the hero and repaid by the living', () => {
  const s = G.newGame(5);
  const h = atCounter(s, 'ylva');
  assert.ok(G.sell(s, 'oak', 'credit'));
  assert.equal(h.debt, 25);
  h.skill = 20;
  const before = s.gold;
  while (s.phase === 'counter') G.sendOff(s);
  assert.equal(h.debt, 0);
  assert.ok(s.gold >= before + 25);
});

test('squad: hired heroes do not shop, lent gear comes back, goods arrive', () => {
  const s = G.newGame(8);
  s.gold = 200; s.heroes.nell.skill = 10;
  const order = { place: 'mine', who: ['nell'], items: ['oak', 'torch'], risk: 'steady' };
  assert.ok(G.sendSquad(s, order));
  assert.equal(s.stock.oak, undefined);
  assert.ok(!G.sendSquad(s, order), 'one squad at a time');
  G.openShop(s);
  assert.ok(!s.queue.includes('nell'));
  while (s.phase === 'counter') G.sendOff(s);
  assert.equal(s.door[0].result, 'safe');
  assert.equal(s.stock.oak, 1);
  assert.equal(s.stock.torch, undefined);
  assert.equal(s.stock.iron, 1);
  assert.equal(s.heroes.nell.away, false);
});

test('a two-night squad can be lost, and is still accounted for', () => {
  let died = 0;
  for (let seed = 1; seed <= 30; seed++) {
    const s = G.newGame(seed);
    assert.ok(G.sendSquad(s, { place: 'woods', who: ['pip'], items: [], risk: 'push' }));
    for (let d = 0; d < 2; d++) {
      if (s.phase === 'morning') G.openShop(s);
      while (s.phase === 'counter') G.sendOff(s);
      if (d === 0) { assert.equal(s.door[0].result, 'away'); while (s.phase === 'door') G.nextAtDoor(s); }
    }
    if (!s.heroes.pip.alive) died++;
    assert.equal(s.squad, null);
  }
  assert.equal(died, 30);
});

test('refused actions change nothing', () => {
  const s = G.newGame(9);
  s.gold = 0;
  const before = JSON.stringify(s);
  assert.ok(!G.buy(s, 0));
  assert.ok(!G.sendSquad(s, { place: 'mine', who: ['pip'], items: [], risk: 'careful' }));
  assert.ok(!G.sell(s, 'oak', 'full'));
  assert.equal(JSON.stringify(s), before);
});
