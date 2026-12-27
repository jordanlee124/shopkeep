// node tools/simulate.js [games]   Plays many games per bot and prints how they went.
const { BOTS, play } = require('./bots.js');
const games = Number(process.argv[2]) || 2000;
for (const bot in BOTS) {
  const gold = [], dead = [];
  let paid = 0;
  for (let i = 1; i <= games; i++) {
    const s = play(bot, i * 7919);
    gold.push(s.final); dead.push(s.graves.length); paid += s.paidRent;
  }
  gold.sort((a, b) => a - b);
  const at = (p) => gold[Math.floor(p * (games - 1))];
  console.log(bot.padEnd(9), `rent paid ${(100 * paid / games).toFixed(0)}%`.padEnd(16),
    `gold ${at(0.1)} / ${at(0.5)} / ${at(0.9)}`.padEnd(24), `deaths ${(dead.reduce((a, b) => a + b) / games).toFixed(1)} of 6`);
}
