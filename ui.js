// Screens. The rules live in game.js, the drawings in art.js.
{
  const G = Game, { ITEMS, HEROES, PLACES, RISKS, DANGERS, TUNING } = Game;
  const KEY = 'shopkeep-save-1';
  const el = (id) => document.getElementById(id);
  const gold = (n) => `${Art.coin}${n}`;
  let s, tab = 'buy', chosen = null, note = '', opened = false, order = blankOrder(), lastScene = '', restarting = false;

  function blankOrder() { return { place: 'marsh', who: [], items: [], risk: 'steady' }; }

  const LINES = {
    pip: { hi: ["I've got it all planned. I go in, I'm brave, I come out.", 'Is that a real sword? Can I hold it?', "My sister says I should come here first. So I'm here first."],
      ready: 'I look like a proper hero, don\'t I?', risky: "I'll be fine! Probably fine!", talked: "All right. If you say so. But next time I'm going deeper." },
    marta: { hi: ['You open late. Show me the potions.', "Thirty years I've gone down there. It has not got friendlier.", "I don't need advice. I need gear that works."],
      ready: 'That will do.', risky: "I've gone down with less. Not often.", talked: 'Hm. You may have a point. Once.' },
    oswin: { hi: ['Good morrow! Stand aside, fear, for Sir Oswin has arrived!', 'A shield? A shield is a wall for cowards.', 'Have the bards been in? Did they ask about me?'],
      ready: 'They shall sing of this!', risky: 'A true knight laughs at such odds. Ha! Ha.', talked: 'A tactical floor, then. For the bards.' },
    ylva: { hi: ['Peace on this shop. How is your back?', 'Someone will need patching up down there. Usually me.', "I can't pay much, but I always pay."],
      ready: 'Bless you. Truly.', risky: "Then I'll walk softly.", talked: 'You worry well. I will listen.' },
    dray: { hi: ["Put it on my tab. You know I'm good for half of it.", 'I have a feeling about today. A lucky one.', "Two to one says I'm back by breakfast."],
      ready: 'Oh, I like these odds.', risky: "Long shot. They're the ones that pay.", talked: "Fine, I'll fold this hand." },
    nell: { hi: ["Has Pip been in? Don't let him buy anything sharp.", "If he goes down there, so do I. That's the arrangement.", 'Something solid, please. No decorations.'],
      ready: 'Good. Solid.', risky: "It'll have to do.", talked: "You're right. Somebody has to be sensible." },
  };
  const NELL_GRIEF = ["I'm going where he went. Don't talk to me about floors.", 'He was so proud of this shop. Did he say anything, before?', "Just sell me what I need. Please."];
  const lineFor = (h) => {
    if (G.grieving(s, h)) return NELL_GRIEF[s.day % 3];
    if (h.id === 'nell' && s.heroes.pip.away) return "You sent Pip out? You'd better know what you're doing.";
    return LINES[h.id].hi[(s.day + h.wins) % 3];
  };

  function save() { try { localStorage.setItem(KEY, JSON.stringify(view())); } catch { /* private mode: play on without saving */ } }
  const view = () => ({ s, tab, order, opened });
  function load(saved) {
    try { saved = saved?.s ? saved : JSON.parse(localStorage.getItem(KEY)); } catch { saved = null; }
    if (saved?.s?.version === 1) ({ s, tab, order, opened } = saved);
  }
  const start = () => { s = G.newGame((Math.random() * 2 ** 31) | 0); tab = 'buy'; order = blankOrder(); chosen = null; note = ''; opened = false; };

  // ---- pieces ----
  const hearts = (h) => `<span class="hearts" role="img" aria-label="Trust ${h.trust} of ${TUNING.maxTrust}">${'♥'.repeat(h.trust)}${'♡'.repeat(TUNING.maxTrust - h.trust)}</span>`;
  const effect = (id) => ITEMS[id].counters ? `Stops ${DANGERS[ITEMS[id].counters].name.toLowerCase()}` : `+${ITEMS[id].power} strength${ITEMS[id].slot === 'potion' ? ', one trip' : ''}`;
  const names = (ids) => ids.map((id) => HEROES[id].name).join(' and ');
  function pips(power, need) {
    let out = '';
    for (let i = 0; i < Math.max(power, need); i++) out += `<i class="${i < power ? (i < need ? 'full' : 'extra') : 'risk'}"></i>`;
    return `<div class="pips" role="img" aria-label="Strength ${power}, needs ${need}">${out}</div>`;
  }
  const verdict = (m) => m >= 0 ? '<b class="good">Ready. They will come home.</b>' : m === -1 ? '<b>Risky. Likely to get hurt.</b>' :
    m === -2 ? '<b class="bad">Bad. They could die down there.</b>' : '<b class="bad">You don\'t expect to see them again.</b>';

  // ---- screens. Each returns { scene, panel, foot } ----
  function intro() {
    return { scene: Art.door({ label: 'The dungeon hill, seen through the shop door' }),
      panel: `<h2>The last shop before the dungeon</h2>
        <p>Six regulars go down there every day. What you sell them decides who walks back in.</p>
        <ul><li>Each morning, read the rumor and buy stock. You can also hire regulars to fetch goods.</li>
        <li>At the counter, sell at full price, at half, or on credit. The dead don't pay their debts.</li>
        <li>Rent is ${TUNING.rent} gold, due after day ${TUNING.days}.</li></ul>`,
      foot: '<button class="main" data-act="begin">Open the shop</button>' };
  }

  function morning() {
    const d = DANGERS[G.danger(s)];
    const next = s.forecast.length ? `Tomorrow: ${s.forecast.map((x) => DANGERS[x].name.toLowerCase()).join(' or ')}, people say.` : 'Last day. Rent is due once everyone is back.';
    const body = { buy: buyTab, squad: squadTab, people: peopleTab }[tab]();
    return { scene: Art.shop({ stock: s.stock, label: 'Your empty shop in the morning' }),
      panel: `<div class="rumor"><p>${d.rumor}</p><p><b>Today: ${d.name.toLowerCase()}.</b> Anyone without ${ITEMS[d.counter].name.toLowerCase()} needs ${TUNING.dangerNeed} more strength.</p><p class="soft">${next}</p></div>
        <div class="tabs">${[['buy', 'Buy stock'], ['squad', 'Send squad'], ['people', 'Regulars']].map(([id, t]) => `<button data-act="tab" data-v="${id}" aria-pressed="${tab === id}">${t}</button>`).join('')}</div>${body}`,
      foot: '<button class="main" data-act="open">Open for customers</button>' };
  }
  function buyTab() {
    const row = (act, i, m, title, sub) => `<div class="row">${Art.icon(m.id)}<div><h3>${title}</h3><small>${sub}</small></div>
      <button class="price" data-act="${act}" data-v="${i}" ${s.gold < m.cost || m.left === 0 ? 'disabled' : ''} aria-label="Buy ${title} for ${m.cost}">${m.left === 0 ? 'Sold out' : gold(m.cost)}</button></div>`;
    const lots = s.lots.map((l, i) => row('lot', i, l, l.owner ? `${HEROES[l.owner].name}'s ${ITEMS[l.id].name.toLowerCase()}` : ITEMS[l.id].name,
      l.owner ? `${HEROES[l.from].name} carried it back up.` : `${HEROES[l.from].name} found it below. ${effect(l.id)}.`));
    const goods = s.market.map((m, i) => row('buy', i, m, ITEMS[m.id].name,
      `${effect(m.id)}. ${m.left ? m.left + ' left, sells' : 'Sells'} for ${ITEMS[m.id].price}. You have ${s.stock[m.id] || 0}.${ITEMS[m.id].counters === G.danger(s) ? ' <b class="bad">Price doubled.</b>' : ''}`));
    return `<div class="rows">${lots.join('')}${goods.join('')}</div>`;
  }
  const whereabouts = (h) => !h.alive ? 'Dead' : h.away ? 'Out with your squad' : h.rest ? 'Resting today' : h.trust === 0 ? 'Shops elsewhere now' : '';
  function peopleTab() {
    return `<div class="rows">${Object.values(s.heroes).map((h) => {
      const out = whereabouts(h);
      return `<div class="row">${Art.face(h.id, h.rest ? { result: 'hurt' } : {})}<div><h3>${HEROES[h.id].name}</h3><small>${HEROES[h.id].role}</small><small>${out || `Strength ${h.skill + h.weapon + G.seenArmour(h)}, plans floor ${h.floor}`}</small></div>
        <div style="text-align:right">${h.alive ? `${hearts(h)}<br>${gold(h.purse)}${h.debt ? `<br><small class="bad">owes ${h.debt}</small>` : ''}` : ''}</div></div>`;
    }).join('')}</div><button class="quiet" data-act="restart">${restarting ? 'Tap again to lose this week and start over' : 'Start the week over'}</button>`;
  }
  function squadTab() {
    if (s.squad) return `<div class="deal"><h3>${names(s.squad.who)} ${s.squad.who.length > 1 ? 'are' : 'is'} out</h3><p>${PLACES[s.squad.place].name}. ${s.squad.late ? 'They should have been back by now.' : s.squad.nights > 1 ? 'Back in two mornings, if it goes well.' : 'Back tomorrow morning, if it goes well.'}</p></div>`;
    order.who = order.who.filter((id) => G.isAvailable(s.heroes[id]) && s.heroes[id].trust > 0);
    const spare = { ...s.stock };
    order.items = order.items.filter((id) => spare[id]-- > 0);
    const p = G.squadPlan(s, order), place = PLACES[order.place];
    const places = Object.entries(PLACES).map(([id, x]) => `<button data-act="place" data-v="${id}" class="${id === order.place ? 'on' : ''}" aria-pressed="${id === order.place}"><b>${x.name}</b><small>Brings ${[...new Set(x.yields)].map((i) => ITEMS[i].name.toLowerCase()).join(', ')}. Danger: ${DANGERS[x.danger].name.toLowerCase()}.</small></button>`).join('');
    const risks = Object.entries(RISKS).map(([id, r]) => `<button data-act="risk" data-v="${id}" class="${id === order.risk ? 'on' : ''}" aria-pressed="${id === order.risk}"><b>“${r.name}”</b><small>${r.haul} items, ${r.nights} night${r.nights > 1 ? 's' : ''}, needs strength ${r.need}</small></button>`).join('');
    const who = Object.values(s.heroes).filter((h) => h.alive).map((h) => { const out = whereabouts(h), on = order.who.includes(h.id);
      return `<button data-act="who" data-v="${h.id}" class="${on ? 'on' : ''}" aria-pressed="${on}" ${out ? 'disabled' : ''}>${Art.face(h.id)}${HEROES[h.id].name}<small>${out || `strength ${h.skill + h.weapon + h.armour}<br>wage ${G.wage(h)}`}</small></button>`; }).join('');
    const kit = Object.keys(s.stock).filter((id) => ITEMS[id].power || ITEMS[id].counters === place.danger).map((id) => { const n = order.items.filter((x) => x === id).length;
      return `<button data-act="kit" data-v="${id}" class="${n ? 'on' : ''}" aria-pressed="${n > 0}">${Art.icon(id)}<span>${ITEMS[id].name}</span><em>${n ? 'taken' : s.stock[id]}</em></button>`; }).join('');
    return `<p class="soft">Hire up to two regulars. They won't shop today, and swords and shields you lend are off the shelf until they return.</p>
      <h3>Where</h3><div class="pick">${places}</div><h3>Who</h3><div class="faces">${who}</div>
      <h3>What they carry (up to 2)</h3>${kit ? `<div class="shelf">${kit}</div>` : '<p class="soft">Nothing on the shelf would help them.</p>'}
      <h3>Your orders</h3><div class="pick">${risks}</div>
      <div class="deal">${order.who.length ? `<div>${pips(p.power, p.need)}${verdict(p.margin)}<p class="soft">Strength ${p.power}, needs ${p.need}.${p.countered ? '' : ` That includes ${TUNING.dangerNeed} for ${DANGERS[place.danger].name.toLowerCase()}, which lending ${ITEMS[DANGERS[place.danger].counter].name.toLowerCase()} would cancel.`}</p></div>` : '<p>Pick someone to send.</p>'}
      <button class="main" data-act="send" ${!order.who.length || s.gold < p.cost ? 'disabled' : ''}>${!order.who.length ? 'Send squad' : s.gold < p.cost ? `Wages cost ${p.cost}. You have ${s.gold}` : `Pay ${p.cost} and send them`}</button></div>`;
  }

  function counter() {
    const h = G.customer(s), st = G.strength(s, h), d = DANGERS[G.danger(s)], talk = G.canTalkDown(s, h);
    const shelf = Object.keys(s.stock).map((id) => ({ id, t: G.terms(s, h, id) })).sort((a, b) => !!a.t.no - !!b.t.no).map(({ id, t }) => {
     
      return `<button data-act="item" data-v="${id}" class="${chosen === id ? 'on' : ''} ${t.no ? 'no' : ''}" aria-pressed="${chosen === id}">${Art.icon(id)}<span>${ITEMS[id].name}</span><em>${s.stock[id]}</em></button>`; }).join('');
    return { scene: Art.shop({ stock: s.stock, hero: h.id, state: { ...h, mood: st.margin < -1 ? 'worried' : '' }, label: `${HEROES[h.id].name} at the counter` }),
      panel: `<p class="say">${note || lineFor(h)}</p>
        <div class="who"><div><h2>${HEROES[h.id].name}</h2><p class="soft">${HEROES[h.id].role}</p></div><div>${hearts(h)}<p>Has ${gold(h.purse)}${h.debt ? `, <span class="bad">owes ${h.debt}</span>` : ''}</p></div></div>
        <div class="stick"><h3>Going to floor ${h.floor}. Strength ${st.power}, needs ${st.need}</h3>${pips(st.power, st.need)}${verdict(st.margin)}</div>
        <p class="soft">${st.countered ? `Ready for the ${d.name.toLowerCase()}.` : `No ${ITEMS[d.counter].name.toLowerCase()}, so they need ${TUNING.dangerNeed} more today.`}</p>
        ${shelf ? `<div class="shelf">${shelf}</div>` : '<p class="soft">Your shelf is empty.</p>'}
        ${chosen && s.stock[chosen] ? deal(h, chosen) : ''}
        <button class="quiet" data-act="talk" ${talk.no ? 'disabled' : ''}>${talk.no ? "Can't talk them down" : `Talk them down to floor ${h.floor - 1}`}<small>${talk.no || `Costs 1 trust. They earn less: ${TUNING.floorGold[h.floor - 1]} gold instead of ${TUNING.floorGold[h.floor]}.`}</small></button>`,
      foot: `<button class="main" data-act="off">${h.bought ? 'Send them off' : 'Send them off with nothing'}${s.queue.length > 1 ? ` (${s.queue.length - 1} waiting)` : ''}</button>` };
  }
  function deal(h, id) {
    const t = G.terms(s, h, id), head = `<div><h3>${ITEMS[id].name}</h3><p class="soft">${effect(id)}</p></div>`;
    if (t.no) return `<div class="deal">${head}<p>${t.no}</p></div>`;
    const b = (mode, label, price, ok) => `<button class="price" data-act="sell" data-v="${mode}" ${ok ? '' : 'disabled'}><small>${label}</small><span>${gold(price)}</span></button>`;
    const pips = s.keepsakes.some((k) => k.id === id && k.owner === 'pip') && h.id === 'nell';
    const why = pips ? "This one was Pip's. She'll know it the moment she sees it." :
      id === 'cracked' ? `Tell them it's cracked, or let them think it's sound. If it splits, they'll know${t.scoffs ? '. But shields are beneath this knight at any real price' : ''}.` :
      t.scoffs ? 'He laughs at shields. He might take one at half price.' : HEROES[h.id].potionPays && id === 'potion' ? 'She pays double for these.' : t.full ? '' : `Can't afford ${t.fullPrice}.`;
    const btns = id === 'cracked' ? b('silent', 'Say nothing', t.silentPrice, t.silent) + b('full', 'Admit the crack', t.fullPrice, t.full) + b('half', 'Admit, half', t.halfPrice, t.half)
      : b('full', 'Full price', t.fullPrice, t.full) + b('half', 'Half', t.halfPrice, t.half) + b('credit', 'On credit', ITEMS[id].price, t.credit);
    return `<div class="deal">${head}${why ? `<p>${why}</p>` : ''}<div class="btns">${btns}</div></div>`;
  }

  function door() {
    const e = s.door[s.doorAt], last = s.doorAt === s.door.length - 1;
    const final = s.day >= TUNING.days;
    if (!e) return { scene: Art.door({ label: 'The open shop door. Nobody is on the road.', empty: true }), panel: '<h2>Nobody went down today</h2><p>There was nobody left to go.</p>', foot: '<button class="main" data-act="next">Go on</button>' };
    if (!opened) {
      const left = s.door.length - s.doorAt;
      return { scene: Art.door({ label: 'The open shop door. The road is empty.' }),
        panel: `<h2>${s.doorAt ? 'You keep waiting' : 'The next morning'}</h2><p>${s.doorAt ? `${left === 1 ? 'One more' : left + ' more'} to hear about.` : 'You put the kettle on and watch the road.'}</p>`,
        foot: '<button class="main" data-act="reveal">See who comes</button>' };
    }
    const r = e.kind === 'squad' ? squadNews(e) : heroNews(e);
    return { scene: Art.door({ people: r.people, empty: !r.people.length, label: r.title }), panel: `<h2>${r.title}</h2>${r.html}`,
      foot: `<button class="main" data-act="next">${last ? (final ? 'Face the landlord' : `Start day ${s.day + 1}`) : 'Next'}</button>` };
  }
  function heroNews(e) {
    const h = s.heroes[e.id], n = HEROES[e.id].name;
    if (e.result === 'dead') return { people: [], title: `${n} doesn't come back`, html: `<p>${e.cause}</p><p class="soft">${e.short} more strength on floor ${e.floor} would have brought them home.</p>
      ${e.owed ? `<p class="bad">They owed you ${e.owed} gold.</p>` : ''}${e.gear ? `<p>${HEROES[e.finder].name} carried their ${ITEMS[e.gear].name.toLowerCase()} back up. It's for sale this morning.</p>` : ''}
      ${e.silent ? '<p class="bad">People heard about the shield you sold them. Everyone trusts you less.</p>' : ''}${e.id === 'pip' && s.heroes.nell.alive ? "<p>Nell is standing across the road. She hasn't come in.</p>" : ''}` };
    const words = {
      safe: [`${n} is back`, `Floor ${e.floor}, there and home again.`],
      hurt: [`${n} is back, bleeding`, `${e.cause} They got away with their life.`],
      wounded: [`${n} crawls in`, `${e.cause} They'll be in bed all day.`],
    }[e.result];
    return { people: [{ ...h, result: e.result }], title: words[0], html: `<p>${words[1]}</p><p>Earned ${gold(e.earned)}${e.paid ? `, and paid back ${gold(e.paid)}` : ''}${e.owed ? `. Still owes ${e.owed}` : ''}.</p>
      ${e.grew ? '<p class="good">They learned something down there. Skill went up by 1.</p>' : ''}${e.found ? `<p>They found something: ${ITEMS[e.found].name.toLowerCase()}. You can buy it cheap this morning.</p>` : ''}
      ${e.foundCrack ? '<p class="bad">The shield split. They know you knew.</p>' : ''}` };
  }
  function squadNews(e) {
    const n = names(e.who), are = e.who.length > 1, place = PLACES[e.place].name.toLowerCase();
    const goods = e.goods?.length ? `<div class="goods" role="img" aria-label="${e.goods.map((i) => ITEMS[i].name).join(', ')}">${e.goods.map(Art.icon).join('')}</div><p class="soft">On your shelf now.</p>` : '';
    const lent = e.back?.length ? `<p class="soft">They returned what you lent them.</p>` : '';
    const alive = e.who.filter((id) => id !== e.dead).map((id) => ({ ...s.heroes[id], result: e.result === 'dead' ? 'wounded' : e.result }));
    return {
      away: { people: [], title: 'No sign of your squad yet', html: `<p>You told ${n} not to come home without it. They're still at the ${place}.</p>` },
      overdue: { people: [], title: 'Your squad is late', html: `<p>${n} should have been back from the ${place} by now.</p>` },
      safe: { people: alive, title: 'Your squad is back', html: `<p>${n} did what you asked at the ${place}.</p>${goods}${lent}` },
      hurt: { people: alive, title: 'Your squad is back, limping', html: `<p>${n} turned around halfway through the ${place}. They got part of it.</p>${goods}${lent}` },
      late: { people: alive, title: 'Your squad made it', html: `<p>${n} ${are ? 'are' : 'is'} a day late and hurt. They need a day in bed.</p>${goods}${lent}` },
      dead: { people: alive, title: e.dead ? `You sent ${HEROES[e.dead].name} to die` : '', html: `<p>${e.cause || ''}</p>${alive.length ? `<p>${names(e.who.filter((x) => x !== e.dead))} came back alone, and won't look at you.</p>` : '<p>Nobody else was there. You only know because the search party told you.</p>'}<p class="soft">They came back with nothing, and what you lent them is gone.</p>` },
    }[e.result];
  }

  function end() {
    const living = Object.values(s.heroes).filter((h) => h.alive), n = living.length;
    const title = s.paidRent ? (n === 6 ? 'Rent paid, and everyone came home' : n ? 'Rent paid' : 'Rent paid. The shop is very quiet') : 'The landlord takes the keys';
    const line = s.paidRent ? `You had ${s.final} gold and needed ${TUNING.rent}.` : `You had ${s.final} gold. The rent was ${TUNING.rent}.`;
    return { scene: Art.door({ people: living.slice(0, 2), empty: !n, label: title }),
      panel: `<h2>${title}</h2><p>${line} ${n === 6 ? '' : `${n} of 6 regulars are alive.`}</p>
        <div class="rows">${Object.values(s.heroes).map((h) => { const g = s.graves.find((x) => x.id === h.id);
          return `<div class="row">${Art.face(h.id, g ? { mood: 'worried' } : {})}<div><h3>${HEROES[h.id].name}</h3><small>${g ? `Died on day ${g.day}, ${g.where}. ${g.cause}` : h.trust === 0 ? 'Alive, and shops elsewhere.' : 'Alive'}</small></div><div>${g ? '' : hearts(h)}</div></div>`; }).join('')}</div>`,
      foot: '<button class="main" data-act="again">Try another week</button>' };
  }

  // ---- draw and handle taps ----
  function render(toTop) {
    const screen = !s ? intro() : { morning, counter, door, end }[s.phase]();
    el('top').innerHTML = s ? `<h1>${s.phase === 'end' ? 'Rent day' : s.phase === 'door' ? (s.day < TUNING.days ? `Day ${s.day + 1}, dawn` : 'Rent day, dawn') : `Day ${s.day}`}</h1><span aria-label="${s.gold} gold">${gold(s.gold)}</span><span class="rent">Rent ${TUNING.rent}</span>` : '<h1>Shopkeep</h1>';
    const key = !s ? 'intro' : [s.day, s.phase, s.queue?.[0], s.doorAt, opened].join();
    el('scene').className = key === lastScene ? '' : 'enter';
    lastScene = key;
    const keep = el('panel').scrollTop;
    el('scene').innerHTML = screen.scene;
    el('panel').innerHTML = screen.panel;
    el('foot').innerHTML = screen.foot;
    el('panel').scrollTop = toTop ? 0 : keep;
  }
  const toggle = (list, v, max) => { const i = list.indexOf(v); if (i >= 0) list.splice(i, 1); else if (list.length < max) list.push(v); };
  const ACT = {
    begin() { start(); return true; }, again() { start(); return true; },
    restart() { if (restarting) { start(); restarting = false; return true; } restarting = true; },
    tab(v) { tab = v; },
    buy(v) { G.buy(s, +v); }, lot(v) { G.buyLot(s, +v); },
    place(v) { order.place = v; order.items = order.items.filter((id) => ITEMS[id].power); },
    risk(v) { order.risk = v; }, who(v) { toggle(order.who, v, 2); }, kit(v) { toggle(order.items, v, 2); },
    send() { if (G.sendSquad(s, order)) { order = blankOrder(); return true; } },
    open() { G.openShop(s); chosen = null; note = ''; opened = false; tab = 'buy'; return true; },
    item(v) { chosen = chosen === v ? null : v; },
    sell(mode) {
      const h = G.customer(s), r = G.sell(s, chosen, mode);
      if (!r) return;
      note = r.keepsake ? (mode === 'full' ? "“That was his. You're charging me for it?”" : '“That was his.” She holds it for a while. “Thank you.”') : G.strength(s, h).margin >= 0 ? LINES[h.id].ready : LINES[h.id].risky;
      chosen = null;
      return true;
    },
    talk() { const h = G.customer(s); if (G.talkDown(s)) { note = LINES[h.id].talked; return true; } },
    off() { G.sendOff(s); chosen = null; note = ''; opened = false; return true; },
    reveal() { opened = true; return true; },
    next() { opened = false; G.nextAtDoor(s); return true; },
  };
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const { act, v } = b.dataset;
    if (act !== 'restart') restarting = false;
    const toTop = ACT[act](v) === true;
    if (s) save();
    render(toTop);
    // Redrawing replaces the pressed button, so put keyboard focus back on it.
    (document.querySelector(`[data-act="${act}"]${v ? `[data-v="${v}"]` : ''}:not(:disabled)`) || document.querySelector('.main'))?.focus({ preventScroll: true });
    if (act === 'item' && chosen) document.querySelector('.deal')?.scrollIntoView({ block: 'nearest' });
  });

  const hot = window.claude?.hot;
  hot?.snapshot(() => (s ? view() : null));
  const boot = (saved) => { load(saved); render(true); };
  if (hot?.ready) hot.ready(boot); else boot(hot?.data);
}
