# Shopkeep

You run the last shop before the dungeon. Sell gear to six regulars, send squads to fetch stock, and wait to see who walks back in. Seven days, then rent is due.

A prototype for phones, in plain HTML, CSS and JavaScript with no build step.

- **Play:** open `index.html` in a browser.
- **Test:** `node --test test/*.test.js`
- **Check balance:** `node tools/simulate.js` plays thousands of games with simple bots.

| File | What it holds |
| --- | --- |
| `game.js` | All rules. Prices, rent, luck and other numbers are at the top. |
| `ui.js` | Screens and dialogue |
| `art.js` | Drawings, as SVG |

A hero who leaves with enough strength always comes home. Luck only matters for one who leaves short, and every death states its cause.
