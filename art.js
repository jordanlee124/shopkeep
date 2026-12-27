// All drawings, as SVG strings. Light always comes from the upper left.
(function (root) {
  const LOOK = {
    pip:   { skin: '#f0b48c', shade: '#d98f69', coat: '#e2b13c', coat2: '#b98420', hair: '#b4472b', wide: 40, tall: 0.88 },
    marta: { skin: '#a86b48', shade: '#85502f', coat: '#6f2f3c', coat2: '#4d1c29', hair: '#e9e2ea', wide: 50, tall: 1 },
    oswin: { skin: '#f3c3a4', shade: '#d69a78', coat: '#8fa3b8', coat2: '#64788e', hair: '#d9a441', wide: 56, tall: 1.04 },
    ylva:  { skin: '#e9b99b', shade: '#c98f6e', coat: '#f4efe6', coat2: '#cbbfb4', hair: '#f4efe6', wide: 44, tall: 0.97 },
    dray:  { skin: '#c98d62', shade: '#a26a42', coat: '#2f6b6a', coat2: '#1d4a4b', hair: '#1f1622', wide: 46, tall: 1.03 },
    nell:  { skin: '#f0b48c', shade: '#d98f69', coat: '#4d6fa8', coat2: '#334f80', hair: '#b4472b', wide: 44, tall: 0.96 },
  };
  const HEAD = {
    pip: (c) => `<path d="M34 50q-6-32 26-34 34 0 27 34-4-12-9-15l-6 6-5-8-7 8-7-7-6 8-6-4q-4 4-7 12z" fill="${c.hair}"/><path d="M42 20l-5-9 11 6 5-10 7 10 8-8 1 11z" fill="${c.hair}"/><g fill="#c4714a"><circle cx="45" cy="62" r="1.6"/><circle cx="50" cy="65" r="1.6"/><circle cx="72" cy="65" r="1.6"/><circle cx="77" cy="62" r="1.6"/></g>`,
    marta: (c) => `<path d="M33 54q-7-38 27-39 34 1 27 39l-7-19q-20-8-40 0z" fill="${c.hair}"/><path d="M84 30q16 8 10 40-3 14-10 18 2-26-4-44z" fill="${c.hair}"/><path d="M34 40l53 17" stroke="#2a1530" stroke-width="3"/><path d="M64 49l18 5q-1 11-9 11-9-2-9-16z" fill="#2a1530"/>`,
    oswin: (c) => `<path d="M31 54q-5-43 29-43t29 43l-7-13H38z" fill="#b9c8d6"/><path d="M60 11q29 0 29 43l-7-13H62z" fill="#8fa3b8"/><path d="M59 13q-4-15 12-13 22 2 23 24-10-14-29-10z" fill="#d8412f"/><path d="M45 72q8-6 15 0 7-6 15 0 5 1 8-4-3 13-15 10-5 0-8-3-3 3-8 3-12 3-15-10 3 5 8 4z" fill="${c.hair}"/>`,
    ylva: () => `<path d="M60 9q35 0 34 45 0 28 8 44H18q8-16 8-44 0-45 34-45zm0 17q-25 0-24 28 1 26 24 27 23-1 24-27 1-28-24-28z" fill="#f4efe6" fill-rule="evenodd"/><path d="M60 9q35 0 34 45 0 28 8 44H86q-4-14-2-44 1-28-24-28z" fill="#d6cabf"/><path d="M57 11h6v5h5v5h-5v6h-6v-6h-5v-5h5z" fill="#d8412f"/>`,
    dray: (c) => `<path d="M35 58q-5-18 0-26h50q5 8 0 26l-5-18H40z" fill="${c.hair}"/><path d="M16 35q44-13 88 0-7 7-20 4H36q-13 3-20-4z" fill="#3b2340"/><path d="M36 33q1-25 15-24 9 5 18 0 14-1 15 24-24-7-48 0z" fill="#53305a"/><path d="M36 33q24-7 48 0v-6q-24-7-48 0z" fill="#e2b13c"/><path d="M52 78q8 8 16 0l-8 14z" fill="${c.hair}"/>`,
    nell: (c) => `<path d="M33 60q-9-45 27-46 36 1 27 46l-6-20q-12-1-20-9-8 9-22 9z" fill="${c.hair}"/><path d="M35 50q-13 14-8 46 9-1 10-8 2-20-2-38zM85 50q13 14 8 46-9-1-10-8-2-20 2-38z" fill="#97381f"/><path d="M26 88h11M83 88h11" stroke="#f4efe6" stroke-width="4"/>`,
  };
  const sword = (metal) => `<path d="M0-52l5 7v41h-10v-41z" fill="${metal}"/><path d="M0-52l5 7v41H0z" fill="#2a1530" opacity=".22"/><path d="M-12-5h24v5h-24z" fill="#c98a1e"/><path d="M-3 0h6v15h-6z" fill="#6b3a2c"/><circle cy="17" r="4" fill="#c98a1e"/>`;
  const shield = (kind) => ({
    cracked: `<path d="M-19-22h38v20q0 20-19 28-19-8-19-28z" fill="#a8683f"/><path d="M0-22h19v20q0 20-19 28z" fill="#8a4f2e"/><path d="M3-22l-7 14 8 9-9 12 5 13" stroke="#2a1530" stroke-width="2.6" fill="none"/>`,
    oak: `<path d="M-19-22h38v20q0 20-19 28-19-8-19-28z" fill="#c98a4f"/><path d="M0-22h19v20q0 20-19 28z" fill="#a8683f"/><path d="M-19-22h38v20q0 20-19 28-19-8-19-28z" fill="none" stroke="#5d6b7d" stroke-width="4"/><circle r="6" fill="#aebccb"/>`,
  }[kind]);

  function hero(id, state = {}) {
    const c = LOOK[id], w = c.wide, hurt = state.result === 'hurt' || state.result === 'wounded' || state.result === 'late';
    const worried = state.mood === 'worried' || hurt;
    const eye = id === 'marta' ? '<circle cx="48" cy="54" r="3.4"/>' : '<circle cx="49" cy="54" r="3.4"/><circle cx="71" cy="54" r="3.4"/>';
    const armour = state.armour || 0;
    const mail = armour >= 3 || id === 'oswin';
    return `<g transform="translate(60 160) scale(${c.tall}) translate(-60 -160)">
      ${state.weapon ? `<g transform="translate(${60 + w - 4} 100) rotate(24)">${sword(state.weapon > 1 ? '#dbe5ee' : '#c08a68')}</g>` : ''}
      <path d="M${60 - w} 170q-2-62 ${w - 14}-74h28q${w - 12} 12 ${w - 14} 74z" fill="${c.coat}"/>
      <path d="M66 96h8q${w - 12} 12 ${w - 14} 74H70q10-40-4-74z" fill="${c.coat2}"/>
      ${mail ? `<path d="M${60 - w + 12} 122q${w - 12} 20 ${2 * w - 24} 0v48h-${2 * w - 24}z" fill="${armour >= 3 ? '#aebccb' : '#b9c8d6'}"/><g stroke="#64788e" stroke-width="1.6" fill="none" stroke-dasharray="5 3"><path d="M${60 - w + 12} 134q${w - 12} 20 ${2 * w - 24} 0M${60 - w + 12} 144q${w - 12} 20 ${2 * w - 24} 0M${60 - w + 12} 154q${w - 12} 20 ${2 * w - 24} 0"/></g>` : ''}
      <path d="M50 80h20v18q-10 10-20 0z" fill="${c.shade}"/>
      <path d="M36 50q0-26 24-26t24 26q0 32-24 36-24-4-24-36z" fill="${c.skin}"/>
      <path d="M66 24q18 4 18 26 0 32-24 36 16-14 14-34-1-18-8-28z" fill="${c.shade}" opacity=".55"/>
      <g fill="#2a1530">${eye}</g>
      <path d="${worried ? 'M43 47l10-4M77 47l-10-4' : 'M43 45q5-4 10-1M67 44q5-3 10 1'}" stroke="#2a1530" stroke-width="2.6" fill="none" stroke-linecap="round"/>
      <path d="${worried ? 'M53 75q7-6 14 0' : 'M52 72q8 7 16 0'}" stroke="#2a1530" stroke-width="2.6" fill="none" stroke-linecap="round"/>
      <path d="M60 56l-3 9h5" stroke="${c.shade}" stroke-width="2.4" fill="none" stroke-linecap="round"/>
      ${HEAD[id](c)}
      ${hurt ? '<path d="M35 36l50-10 2 9-51 11z" fill="#fffaf5"/><path d="M68 28l9-2 2 9-9 2z" fill="#d8412f"/><path d="M42 66l9 6" stroke="#b3261a" stroke-width="2.4"/>' : ''}
      ${armour === 1 || armour === 2 ? `<g transform="translate(${60 - w + 12} 132)">${shield(armour === 1 && !state.hiddenCrack ? 'cracked' : 'oak')}</g>` : ''}
    </g>`;
  }
  // Head and shoulders in a small frame.
  const face = (id, state) => `<svg viewBox="8 0 104 112" aria-hidden="true">${hero(id, { ...state, weapon: 0, armour: 0 })}</svg>`;

  const ICON = {
    rusty: `<g transform="translate(16 45) rotate(38) scale(.82)">${sword('#c08a68')}</g>`,
    iron: `<g transform="translate(16 45) rotate(38) scale(.82)">${sword('#dbe5ee')}</g>`,
    cracked: `<g transform="translate(30 29)">${shield('cracked')}</g>`,
    oak: `<g transform="translate(30 29)">${shield('oak')}</g>`,
    mail: `<path d="M18 8q12 9 24 0l12 9-6 13-6-3v25H18V27l-6 3-6-13z" fill="#aebccb"/><path d="M34 11q4-1 8-3l12 9-6 13-6-3v25h-8z" fill="#8295a9"/><path d="M20 28h20M20 35h20M20 42h20" stroke="#5d6b7d" stroke-width="2" stroke-dasharray="4 3"/>`,
    potion: `<path d="M24 8h12v14l12 21q3 9-7 10H19q-10-1-7-10l12-21z" fill="#fbe3e6"/><path d="M19 32h22l7 12q2 8-7 9H19q-9-1-7-9z" fill="#d8412f"/><path d="M34 32h7l7 12q2 8-7 9h-6q6-8-1-21z" fill="#a52a1f"/><path d="M22 5h16v7H22z" fill="#a8683f"/><circle cx="24" cy="42" r="3" fill="#f4968a"/>`,
    torch: `<path d="M26 28h9l-2 27h-5z" fill="#8a4f2e"/><path d="M22 24h17l-3 8H25z" fill="#5d6b7d"/><path d="M30 2q14 13 7 23H23q-6-9 7-23z" fill="#f08a3a"/><path d="M30 12q7 7 3 13h-7q-3-5 4-13z" fill="#ffd76a"/>`,
    antidote: `<path d="M22 12h16v8q10 5 10 17v12q0 5-5 5H17q-5 0-5-5V37q0-12 10-17z" fill="#5b8f55"/><path d="M34 20h4q10 5 10 17v12q0 5-5 5h-7q6-18-2-34z" fill="#3e6b3c"/><path d="M20 6h20v8H20z" fill="#e8d8c0"/><path d="M19 33h22v13H19z" fill="#fffaf5"/><path d="M24 43q2-8 12-7-1 8-12 7z" fill="#5b8f55"/>`,
    cloak: `<path d="M20 12q10-7 20 0 9 16 11 41-21 6-42 0 2-25 11-41z" fill="#6f4a86"/><path d="M34 9l6 3q9 16 11 41-7 2-13 3 4-25-4-47z" fill="#4d2f63"/><path d="M14 13q16-13 32 0l-3 10q-13 7-26 0z" fill="#f4e8dc"/><path d="M27 23h6v5h-6z" fill="#e2b13c"/>`,
    salt: `<path d="M20 20q-14 14-10 28 2 7 20 7t20-7q4-14-10-28z" fill="#e6d3b8"/><path d="M36 20h4q14 14 10 28-2 7-18 7 13-13 4-35z" fill="#c4a988"/><path d="M17 10q13 7 26 0l-4 11H21z" fill="#e6d3b8"/><path d="M19 19h22v4H19z" fill="#d8412f"/><path d="M27 31h6v5h5v5h-5v7h-6v-7h-5v-5h5z" fill="#fffaf5"/>`,
  };
  const icon = (id) => `<svg viewBox="0 0 60 60" aria-hidden="true">${ICON[id]}</svg>`;

  // Hill with the dungeon mouth. Drawn in a 200 x 150 box.
  const hill = (night) => `<rect width="200" height="150" fill="url(#${night ? 'dusk' : 'dawn'})"/>
    <circle cx="44" cy="${night ? 34 : 62}" r="${night ? 12 : 20}" fill="${night ? '#fbe9dc' : '#fff0c9'}"/>
    <path d="M0 96q30-26 62-14 30-32 66-12 34-20 72 6v74H0z" fill="${night ? '#8b4f78' : '#e58b86'}"/>
    <path d="M40 150q10-56 60-78l12-20 10 8 8-10 14 22q44 22 56 78z" fill="${night ? '#4b2650' : '#a34a63'}"/>
    <path d="M130 50l14 22q44 22 56 78h-52q8-60-18-100z" fill="${night ? '#351a3b' : '#7d3452'}"/>
    <path d="M98 126q-2-34 20-36 22 2 20 36z" fill="#1d0d22"/><path d="M104 126q0-26 14-29 14 3 14 29z" fill="${night ? '#d8412f' : '#3a1a3c'}" opacity="${night ? 0.75 : 1}"/>
    <path d="M94 126q-2-40 24-41 26 1 24 41h-6q1-34-18-35-19 1-18 35z" fill="${night ? '#6f3c66' : '#d58a83'}"/>
    <path d="M102 126h32q-6 12-40 24H40q58-10 62-24z" fill="${night ? '#a8667f' : '#f6c9a6'}"/>`;
  const DEFS = `<defs><linearGradient id="dawn" x2="0" y2="1"><stop stop-color="#f7a98c"/><stop offset="1" stop-color="#ffdcb2"/></linearGradient>
    <linearGradient id="dusk" x2="0" y2="1"><stop stop-color="#5b2a63"/><stop offset="1" stop-color="#ee7d6a"/></linearGradient></defs>`;

  // Inside the shop: window, shelves showing the real stock, a hero at the counter.
  function shop(o) {
    const goods = [];
    for (const id in o.stock) for (let i = 0; i < Math.min(2, o.stock[id]); i++) goods.push(id);
    const slot = (id, i) => `<svg x="${258 + (i % 4) * 33}" y="${17 + Math.floor(i / 4) * 47}" width="31" height="31" viewBox="0 0 60 60">${ICON[id]}</svg>`;
    return `<svg viewBox="0 0 400 230" preserveAspectRatio="xMidYMax slice" role="img" aria-label="${o.label}">${DEFS}
      <rect width="400" height="230" fill="#6b3355"/><path d="M0 0h400v9H0z" fill="#4a2040"/>
      <path d="M50 9v170M100 130v60M150 9v170M200 9v170M250 9v170" stroke="#5d2a4a" stroke-width="2"/>
      <path d="M12 18h124v108H12z" fill="#3a1a3c"/><svg x="18" y="24" width="112" height="96" viewBox="25 0 175 150" preserveAspectRatio="xMidYMid slice">${hill(o.night)}</svg>
      <path d="M72 24v96M18 70h112" stroke="#3a1a3c" stroke-width="5"/><path d="M6 124h136v9H6z" fill="#a8683f"/>
      <path d="M252 49h140v7H252zM252 96h140v7H252zM252 143h140v7H252z" fill="#a8683f"/><path d="M252 56h140v4H252zM252 103h140v4H252zM252 150h140v4H252z" fill="#4a2040"/>
      ${goods.slice(0, 12).map(slot).join('')}
      ${o.hero ? `<g class="walk"><g transform="translate(134 37) scale(1.05)">${hero(o.hero, o.state)}</g></g>` : ''}
      <path d="M0 192h400v38H0z" fill="#8a4a35"/><path d="M0 186h400v13H0z" fill="#c67b4e"/><path d="M0 199h400v4H0z" fill="#5e2d28"/>
      <path d="M22 172h40v14H22z" fill="#d8412f"/><path d="M26 166h40v14H26z" fill="#fbe3d4"/><path d="M58 166h8v14h-8z" fill="#d9b8a4"/>
      <g fill="#c98a1e"><ellipse cx="92" cy="184" rx="11" ry="4"/><ellipse cx="94" cy="179" rx="11" ry="4" fill="#e8b33c"/><ellipse cx="91" cy="174" rx="11" ry="4" fill="#ffd76a"/></g></svg>`;
  }
  // The open door, seen from inside, with somebody in it or nobody.
  function door(o) {
    const people = o.people || [];
    return `<svg viewBox="0 0 400 230" preserveAspectRatio="xMidYMax slice" role="img" aria-label="${o.label}">${DEFS}
      <rect width="400" height="230" fill="#4a2040"/><path d="M0 206h400v24H0z" fill="#2f1430"/>
      <path d="M92 10h216v200H92z" fill="#8a4a35"/><path d="M296 10h12v200h-12z" fill="#5e2d28"/>
      <svg x="104" y="22" width="192" height="188" viewBox="28 0 150 150" preserveAspectRatio="xMidYMid slice">${hill(false)}</svg>
      <path d="M104 22L46 8v216l58-14z" fill="#a8603f"/><path d="M94 60L58 54v52l36 1zM94 124l-36 2v56l36-8z" fill="#8a4a35"/><circle cx="55" cy="118" r="5" fill="#e8b33c"/>
      <path d="M104 210h192l44 20H60z" fill="#ffdcb2" opacity=".32"/>
      ${people.map((p, i) => `<g class="walk"><g transform="translate(${people.length > 1 ? 104 + i * 74 : 140} 68) scale(${people.length > 1 ? 0.92 : 1})">${hero(p.id, p)}</g></g>`).join('')}
      ${o.empty ? '<path d="M262 210q-2-22 16-22t16 22z" fill="#5e2d28"/><path d="M278 188q0-16-4-22" stroke="#6b3a2c" stroke-width="3" fill="none"/>' : ''}
      </svg>`;
  }
  const coin = '<svg class="coin" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#c98a1e"/><circle cx="9.4" cy="9.4" r="7.4" fill="#ffd76a"/><path d="M9.4 5.4v8" stroke="#c98a1e" stroke-width="2.2"/></svg>';
  root.Art = { face, icon, shop, door, coin };
})(this);
