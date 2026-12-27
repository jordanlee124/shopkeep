// Rules for the game. No DOM in here, so the same code runs in the browser,
// in the tests (test/) and in the balance simulator (tools/simulate.js).
(function (root) {
  const TUNING = {
    days: 7,
    startGold: 60,
    rent: 320,
    need: [0, 3, 5, 8],          // strength a floor asks for
    dangerNeed: 2,               // extra strength asked when the day's danger isn't countered
    floorGold: [0, 14, 30, 52],  // what a hero earns on each floor
    luck: [[-2, 0.05], [-1, 0.25], [0, 0.45], [1, 0.25]],
    maxDebt: 45,
    rumorMarkup: 2,              // market price multiplier for today's counter
    maxTrust: 5,
  };

  // slot: weapon / armour stay with a hero. potion / charm are used up in one trip.
  const ITEMS = {
    rusty:    { name: 'Rusty sword',    slot: 'weapon', power: 1, cost: 6,  price: 11 },
    iron:     { name: 'Iron sword',     slot: 'weapon', power: 2, cost: 16, price: 28 },
    cracked:  { name: 'Cracked shield', slot: 'armour', power: 1, cost: 4,  price: 10 },
    oak:      { name: 'Oak shield',     slot: 'armour', power: 2, cost: 14, price: 25 },
    mail:     { name: 'Chain mail',     slot: 'armour', power: 3, cost: 30, price: 50 },
    potion:   { name: 'Healing potion', slot: 'potion', power: 2, cost: 13, price: 24 },
    torch:    { name: 'Torch',          slot: 'charm',  power: 0, cost: 4,  price: 10, counters: 'dark' },
    antidote: { name: 'Antidote',       slot: 'charm',  power: 0, cost: 6,  price: 14, counters: 'venom' },
    cloak:    { name: 'Fur cloak',      slot: 'charm',  power: 0, cost: 7,  price: 16, counters: 'frost' },
    salt:     { name: 'Blessed salt',   slot: 'charm',  power: 0, cost: 6,  price: 14, counters: 'bones' },
  };

  const DANGERS = {
    dark:  { name: 'Dark',  counter: 'torch',    rumor: 'The lamps below have all gone out. Nobody lit them again.', killed: 'The dark got them. They had no torch.', nearly: 'The dark nearly had them. They had no torch.' },
    venom: { name: 'Venom', counter: 'antidote', rumor: 'Spiders are nesting on the stairs, and they are not small.', killed: 'It was the venom. They had no antidote.', nearly: 'The venom nearly had them. They had no antidote.' },
    frost: { name: 'Frost', counter: 'cloak',    rumor: 'The well froze solid overnight. The cold is coming from below.', killed: 'The cold took them. They had no cloak.', nearly: 'The cold nearly had them. They had no cloak.' },
    bones: { name: 'Bones', counter: 'salt',     rumor: 'The old graves on the hill are open. From the inside.', killed: 'The dead pulled them down. They had no blessed salt.', nearly: 'The dead got hold of them. They had no blessed salt.' },
  };

  const HEROES = {
    pip:   { name: 'Pip',         role: 'Rookie, first week',      skill: 1, purse: 16, weapon: 0, armour: 0, trust: 3, bold: 1 },
    marta: { name: 'Marta',       role: 'Veteran, one good eye',   skill: 4, purse: 60, weapon: 2, armour: 2, trust: 1, bold: 0, potionPays: 2 },
    oswin: { name: 'Sir Oswin',   role: 'Knight, by his account',  skill: 2, purse: 38, weapon: 2, armour: 0, trust: 2, bold: 1, scoffs: 'armour' },
    ylva:  { name: 'Sister Ylva', role: 'Healer, always pays',     skill: 2, purse: 26, weapon: 1, armour: 1, trust: 3, bold: 0 },
    dray:  { name: 'Dray',        role: 'Gambler, slow to pay',    skill: 3, purse: 22, weapon: 1, armour: 0, trust: 2, bold: 0, welsher: true },
    nell:  { name: 'Nell',        role: "Pip's older sister",      skill: 2, purse: 30, weapon: 1, armour: 1, trust: 2, bold: 0 },
  };

  const PLACES = {
    marsh: { name: 'Herb marsh', danger: 'venom', yields: ['potion', 'antidote', 'potion'] },
    mine:  { name: 'Old mine',   danger: 'dark',  yields: ['iron', 'salt', 'salt'] },
    woods: { name: 'Pine woods', danger: 'frost', yields: ['cloak', 'torch', 'oak'] },
  };

  const RISKS = {
    careful: { name: 'Turn back at the first sign of trouble', short: 'Careful', need: 3,  haul: 2, nights: 1 },
    steady:  { name: 'Do the job, but come home',              short: 'Steady',  need: 7,  haul: 3, nights: 1 },
    push:    { name: "Don't come home without it",             short: 'Push',    need: 10, haul: 7, nights: 2 },
  };

  // Seeded generator kept inside the state, so a saved game continues identically.
  function rand(s) {
    s.seed = (s.seed + 0x6d2b79f5) | 0;
    let t = s.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const pick = (s, list) => list[Math.floor(rand(s) * list.length)];
  function shuffle(s, list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rand(s) * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function rollLuck(s) {
    let r = rand(s);
    for (const [value, chance] of TUNING.luck) if ((r -= chance) < 0) return value;
    return 0;
  }
  const changeTrust = (h, by) => { h.trust = Math.max(0, Math.min(TUNING.maxTrust, h.trust + by)); };

  function newGame(seed) {
    const s = {
      version: 1, seed: seed | 0, day: 0, phase: 'morning', gold: TUNING.startGold,
      stock: { rusty: 1, oak: 1, potion: 1, torch: 1 }, keepsakes: [], heroes: {}, dangers: [],
      squad: null, door: [], doorAt: 0, lots: [], graves: [],
    };
    for (const id in HEROES) {
      const { skill, purse, weapon, armour, trust } = HEROES[id];
      s.heroes[id] = { id, skill, purse, weapon, armour, trust, alive: true, debt: 0, rest: 0, away: false, hiddenCrack: false, floor: 1, wins: 0 };
    }
    const ids = Object.keys(DANGERS);
    for (let d = 0; d <= TUNING.days; d++) s.dangers.push(pick(s, ids.filter((x) => x !== s.dangers[d - 1])));
    startDay(s);
    return s;
  }

  const danger = (s) => s.dangers[s.day - 1];
  const isAvailable = (h) => h.alive && !h.away && h.rest === 0;
  const visitors = (s) => Object.values(s.heroes).filter((h) => isAvailable(h) && h.trust > 0);

  function planFloor(s, h) {
    const p = h.skill + h.weapon + seenArmour(h);
    let floor = p >= 8 ? 3 : p >= 4 ? 2 : 1;
    floor += HEROES[h.id].bold;
    if (h.id === 'nell' && !s.heroes.pip.alive) floor += 1;
    return Math.min(3, floor);
  }

  function startDay(s) {
    s.day++;
    s.phase = 'morning';
    const today = danger(s);
    // Two possibilities for tomorrow, one of them true. Enough to plan a squad around.
    if (s.day < TUNING.days) {
      const real = s.dangers[s.day];
      const other = pick(s, Object.keys(DANGERS).filter((x) => x !== real && x !== today));
      s.forecast = shuffle(s, [real, other]);
    } else s.forecast = [];

    const supply = { rusty: 1, iron: 1, cracked: 1, oak: 1, mail: s.day >= 2 ? 1 : 0, potion: 1, torch: 1, antidote: 1, cloak: 1, salt: 1 };
    supply[DANGERS[today].counter] = 2;
    s.market = Object.keys(ITEMS).filter((id) => supply[id]).map((id) => ({
      id, left: supply[id],
      cost: ITEMS[id].cost * (ITEMS[id].counters === today ? TUNING.rumorMarkup : 1),
    }));
    for (const h of Object.values(s.heroes)) {
      h.floor = planFloor(s, h);
      h.talked = false; h.charm = null; h.potion = 0; h.bought = 0;
    }
  }

  function buy(s, index) {
    const m = s.market[index];
    if (s.phase !== 'morning' || !m || !m.left || s.gold < m.cost) return false;
    s.gold -= m.cost; m.left--;
    s.stock[m.id] = (s.stock[m.id] || 0) + 1;
    return true;
  }
  function buyLot(s, index) {
    const lot = s.lots[index];
    if (s.phase !== 'morning' || !lot || s.gold < lot.cost) return false;
    s.gold -= lot.cost;
    s.stock[lot.id] = (s.stock[lot.id] || 0) + 1;
    if (lot.owner) s.keepsakes.push({ id: lot.id, owner: lot.owner });
    s.lots.splice(index, 1);
    return true;
  }
  function takeStock(s, id) {
    s.stock[id]--;
    if (!s.stock[id]) delete s.stock[id];
    if (s.keepsakes.filter((k) => k.id === id).length > (s.stock[id] || 0)) {
      s.keepsakes.splice(s.keepsakes.findIndex((k) => k.id === id), 1);
    }
  }

  // ---- squads ----
  const wage = (h) => 7 + h.skill * 4;
  function squadPlan(s, order) {
    const who = order.who.map((id) => s.heroes[id]);
    const place = PLACES[order.place], risk = RISKS[order.risk];
    const countered = order.items.some((id) => ITEMS[id].counters === place.danger);
    const power = who.reduce((n, h) => n + h.skill + h.weapon + h.armour, 0) +
      order.items.reduce((n, id) => n + ITEMS[id].power, 0);
    const need = risk.need + (countered ? 0 : TUNING.dangerNeed);
    return { power, need, countered, margin: power - need, cost: who.reduce((n, h) => n + wage(h), 0) };
  }
  function sendSquad(s, order) {
    if (s.phase !== 'morning' || s.squad || !order.who.length || order.who.length > 2 || order.items.length > 2) return false;
    if (new Set(order.who).size !== order.who.length) return false;
    if (!order.who.every((id) => isAvailable(s.heroes[id]) && s.heroes[id].trust > 0)) return false;
    const want = {};
    for (const id of order.items) want[id] = (want[id] || 0) + 1;
    for (const id in want) if ((s.stock[id] || 0) < want[id]) return false;
    const plan = squadPlan(s, order);
    if (s.gold < plan.cost) return false;
    s.gold -= plan.cost;
    order.items.forEach((id) => takeStock(s, id));
    for (const id of order.who) { const h = s.heroes[id]; h.away = true; h.purse += wage(h); }
    s.squad = { ...order, nights: RISKS[order.risk].nights, margin: plan.margin, countered: plan.countered, late: false };
    return true;
  }

  // ---- the counter ----
  function openShop(s) {
    if (s.phase !== 'morning') return false;
    s.queue = shuffle(s, visitors(s).map((h) => h.id));
    s.phase = 'counter';
    if (!s.queue.length) closeShop(s);
    return true;
  }
  const customer = (s) => (s.phase === 'counter' ? s.heroes[s.queue[0]] : null);
  // A hidden crack looks like a sound oak shield to its owner.
  const seenArmour = (h) => (h.hiddenCrack ? 2 : h.armour);

  function strength(s, h) {
    const countered = !!h.charm && ITEMS[h.charm].counters === danger(s);
    const power = h.skill + h.weapon + h.armour + h.potion;
    const need = TUNING.need[h.floor] + (countered ? 0 : TUNING.dangerNeed);
    return { power, need, countered, margin: power - need };
  }

  function priceFor(h, id, silent) {
    if (id === 'cracked' && silent) return ITEMS.oak.price;
    return id === 'potion' ? ITEMS.potion.price * (HEROES[h.id].potionPays || 1) : ITEMS[id].price;
  }
  // Which of an item's terms this hero would take right now, and why not.
  function terms(s, h, id) {
    const item = ITEMS[id];
    if (!s.stock[id]) return { no: 'None left.' };
    if (item.slot === 'weapon' && h.weapon >= item.power) return { no: 'Already carries one as good.' };
    if (item.slot === 'armour' && seenArmour(h) >= item.power) return { no: 'Already wears something as good.' };
    if (item.slot === 'potion' && h.potion) return { no: 'Already has a potion for this trip.' };
    if (item.slot === 'charm' && h.charm === id) return { no: 'Already has one.' };
    if (item.slot === 'charm' && item.counters !== danger(s)) return { no: "Doesn't need it today." };
    const full = priceFor(h, id), half = Math.ceil(ITEMS[id].price / 2);
    const scoffs = HEROES[h.id].scoffs === item.slot;
    const out = { full: !scoffs && h.purse >= full ? full : 0, half: h.purse >= half ? half : 0, fullPrice: full, halfPrice: half, scoffs };
    if (id === 'cracked') {
      out.silentPrice = priceFor(h, id, true);
      out.silent = !scoffs && h.purse >= out.silentPrice && seenArmour(h) < 2 ? out.silentPrice : 0;
    } else out.credit = !scoffs && h.debt + ITEMS[id].price <= TUNING.maxDebt ? ITEMS[id].price : 0;
    return out;
  }

  function sell(s, id, mode) {
    const h = customer(s);
    if (!h) return false;
    const t = terms(s, h, id), amount = t[mode];
    if (!['full', 'half', 'credit', 'silent'].includes(mode) || !amount) return false;
    if (mode === 'credit') h.debt += amount;
    else { h.purse -= amount; s.gold += amount; }
    if (mode === 'half' || mode === 'credit') changeTrust(h, 1);
    if (id === 'cracked' && mode === 'full') changeTrust(h, 1); // you told them about the crack
    let keepsake = false;
    if (h.id === 'nell') {
      const k = s.keepsakes.findIndex((x) => x.id === id && x.owner === 'pip');
      if (k >= 0) { s.keepsakes.splice(k, 1); keepsake = true; if (mode === 'full') changeTrust(h, -2); else changeTrust(h, 1); }
    }
    takeStock(s, id);
    const item = ITEMS[id];
    if (item.slot === 'weapon') h.weapon = item.power;
    if (item.slot === 'armour') { h.armour = item.power; h.hiddenCrack = mode === 'silent'; }
    if (item.slot === 'potion') h.potion = item.power;
    if (item.slot === 'charm') h.charm = id;
    h.bought++;
    return { amount, mode, keepsake };
  }

  const grieving = (s, h) => h.id === 'nell' && !s.heroes.pip.alive;
  function canTalkDown(s, h) {
    if (h.floor <= 1) return { no: "Floor 1 is as shallow as it gets." };
    if (h.talked) return { no: "They've heard you out once today." };
    if (grieving(s, h)) return { no: "She's going where Pip went. She won't hear it." };
    if (h.trust < 2) return { no: "They don't trust you enough to listen." };
    return {};
  }
  function talkDown(s) {
    const h = customer(s);
    if (!h || canTalkDown(s, h).no) return false;
    h.floor--; h.talked = true; changeTrust(h, -1);
    return true;
  }
  function sendOff(s) {
    if (s.phase !== 'counter') return false;
    s.queue.shift();
    if (!s.queue.length) closeShop(s);
    return true;
  }

  // ---- night ----
  function causeOf(s, h, st, died) {
    if (!st.countered) return DANGERS[danger(s)][died ? 'killed' : 'nearly'];
    if (h.hiddenCrack) return "The shield split at the first blow. You knew it would.";
    if (h.armour === 0) return 'They had nothing to stop a blow.';
    if (h.weapon <= 1) return "The blade wasn't up to it.";
    return `Floor ${h.floor} was too deep for them.`;
  }

  function closeShop(s) {
    s.phase = 'door';
    s.doorAt = 0;
    s.door = [];
    s.lots = [];
    const went = visitors(s);
    for (const h of Object.values(s.heroes)) if (h.rest > 0) h.rest--;
    const dead = [];
    for (const h of went) {
      const st = strength(s, h), luck = rollLuck(s);
      const m = st.margin + (st.margin < 0 ? luck : 0); // a hero who left ready always comes home
      const e = { kind: 'hero', id: h.id, floor: h.floor, short: Math.max(0, -st.margin), unlucky: st.margin < 0 && luck < 0, trust: 0, paid: 0, earned: 0, owed: 0 };
      if (m >= 0) e.result = 'safe'; else if (m === -1) e.result = 'hurt'; else if (m === -2) e.result = 'wounded'; else e.result = 'dead';
      if (e.result !== 'safe') e.cause = causeOf(s, h, st, e.result === 'dead');
      if (e.result === 'dead') {
        e.owed = h.debt;
        e.silent = h.hiddenCrack;
        dead.push(h);
      } else {
        e.earned = Math.round(TUNING.floorGold[h.floor] * { safe: 1, hurt: 0.5, wounded: 0.25 }[e.result]);
        h.purse += e.earned;
        if (h.hiddenCrack && e.result !== 'safe') { e.foundCrack = true; changeTrust(h, -3); h.hiddenCrack = false; h.armour = 0; }
        if (e.result === 'hurt') h.armour = Math.max(0, h.armour - 1);
        if (e.result === 'wounded') { h.armour = 0; h.rest = 1; }
        if (e.result === 'safe') {
          if (h.bought) changeTrust(h, 1);
          if (h.floor >= 2 && ++h.wins <= 2) { h.skill++; e.grew = true; }
          if (h.floor >= 2 && rand(s) < 0.3) {
            const id = pick(s, h.floor === 3 ? ['mail', 'iron', 'potion'] : ['iron', 'oak', 'potion']);
            s.lots.push({ id, cost: Math.round(ITEMS[id].cost * 0.6), from: h.id });
            e.found = id;
          }
        }
        repay(s, h, e);
      }
      s.door.push(e);
    }
    for (const h of dead) {
      const e = s.door.find((x) => x.id === h.id);
      const finder = s.door.find((x) => x.result !== 'dead' && x.floor >= h.floor);
      if (finder && !h.hiddenCrack) {
        const id = h.weapon ? (h.weapon >= 2 ? 'iron' : 'rusty') : h.armour ? ['', 'cracked', 'oak', 'mail'][h.armour] : null;
        if (id) { s.lots.push({ id, cost: Math.round(ITEMS[id].cost * 0.6), from: finder.id, owner: h.id }); e.gear = id; e.finder = finder.id; }
      }
      bury(s, h, e.cause, `floor ${h.floor}`);
      if (e.silent) for (const o of Object.values(s.heroes)) if (o.alive) changeTrust(o, -1);
    }
    // The dead come last: the longer you wait, the worse it looks.
    const order = { safe: 0, hurt: 1, wounded: 2, dead: 3 };
    s.door = shuffle(s, s.door).sort((a, b) => (order[a.result] === 3) - (order[b.result] === 3));
    if (s.squad) resolveSquad(s);
  }
  function bury(s, h, cause, where) {
    h.alive = false; h.away = false;
    s.graves.push({ id: h.id, day: s.day, cause, where, owed: h.debt });
    h.debt = 0;
  }
  function repay(s, h, e) {
    if (!h.debt) return;
    const due = HEROES[h.id].welsher ? Math.ceil(h.debt / 2) : h.debt;
    e.paid = Math.min(due, h.purse);
    h.purse -= e.paid; h.debt -= e.paid; s.gold += e.paid;
    e.owed = h.debt;
  }

  function resolveSquad(s) {
    const q = s.squad;
    if (--q.nights > 0) return s.door.unshift({ kind: 'squad', result: 'away', who: q.who, place: q.place });
    const haul = (n) => Array.from({ length: n }, (_, i) => PLACES[q.place].yields[i % 3]);
    const full = RISKS[q.risk].haul;
    if (q.late) return comeHome(s, { result: 'late', goods: haul(Math.floor(full / 2)) });
    const m = q.margin + (q.margin < 0 ? rollLuck(s) : 0);
    if (m >= 0) return comeHome(s, { result: 'safe', goods: haul(full) });
    if (m === -1) return comeHome(s, { result: 'hurt', goods: haul(Math.floor(full / 2)) });
    if (m === -2) {
      q.late = true; q.nights = 1;
      return s.door.unshift({ kind: 'squad', result: 'overdue', who: q.who, place: q.place });
    }
    const weakest = q.who.map((id) => s.heroes[id]).sort((a, b) => (a.skill + a.weapon + a.armour) - (b.skill + b.weapon + b.armour))[0];
    const cause = q.countered ? 'Your orders asked too much of too few.' : DANGERS[PLACES[q.place].danger].killed;
    bury(s, weakest, cause, PLACES[q.place].name.toLowerCase());
    q.items = [];
    comeHome(s, { result: 'dead', dead: weakest.id, goods: [], cause });
  }
  function comeHome(s, e) {
    const q = s.squad;
    // Loaned swords and shields come back to the shelf. Potions and charms are used up.
    const back = q.items.filter((id) => ['weapon', 'armour'].includes(ITEMS[id].slot));
    for (const id of [...e.goods, ...back]) s.stock[id] = (s.stock[id] || 0) + 1;
    for (const id of q.who) {
      const h = s.heroes[id];
      h.away = false;
      if (h.alive && (e.result === 'late' || e.result === 'dead')) h.rest = 1;
      if (h.alive && e.result === 'safe') changeTrust(h, 1);
      if (h.alive && e.result === 'dead') changeTrust(h, -2);
    }
    s.door.unshift({ kind: 'squad', who: q.who, place: q.place, back, ...e });
    s.squad = null;
  }

  // Step past the current arrival. After the last one, a new day or the landlord.
  function nextAtDoor(s) {
    if (s.phase !== 'door') return false;
    if (++s.doorAt < s.door.length) return true;
    if (s.day >= TUNING.days) {
      s.phase = 'end';
      s.paidRent = s.gold >= TUNING.rent;
      s.final = s.gold;
    } else startDay(s);
    return true;
  }

  const Game = {
    TUNING, ITEMS, DANGERS, HEROES, PLACES, RISKS, newGame, danger, isAvailable, visitors, buy, buyLot, wage, squadPlan, sendSquad,
    openShop, customer, strength, terms, sell, canTalkDown, talkDown, sendOff, nextAtDoor, seenArmour, grieving,
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = Game;
  else root.Game = Game;
})(this);
