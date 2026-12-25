# Taro Sudoku 芋球数独

[中文](README.md) · **English**

**[▶ Play now](https://taro-sudoku.mataroro.workers.dev/)**

A small logic game in the browser. Every topping appears once in each row and column. Work out what the **?** is. Play through the levels on your own, or play for your country or region against the rest of the world.

![Screenshot of the game](screenshot.en.png)

**Win a duel and you get a bowl of dessert.**

<img src="dessert.en.png" width="320" alt="Winning a duel earns a bowl of dessert">

## How to play

- **Levels**: Easy and Hard, 5 levels each, from 4×4 to 5×5. A right answer moves you up a level, a wrong one moves you down. You can pencil in guesses and ask for hints, and every answer is explained.
- **Desserts**: get 1 right in Levels and you can finish any time for a dessert and a solving tip. There are 12 to collect, including one from Timed and one from Duel.
- **Timed**: how many can you solve in 6 minutes?
- **World**: 5 puzzles, 30 seconds each. Your accuracy counts toward your country or region in the **Puzzles** ranking.
- **Duel**: race a random player on the same 5 puzzles. Your win rate counts toward the **Duels** ranking. You can also send a link to a friend.

The game is in Chinese and English and has a dark mode. On a computer, press `1`–`5` to pick a topping and `N` for the next puzzle.

## Put it online

World and Duel need a server. This project uses Cloudflare Workers, and the free plan is enough.

1. Put this folder on GitHub
2. Sign up for [Cloudflare](https://dash.cloudflare.com), open Workers & Pages → Create application → GitHub, and choose the repository
3. Keep the default deploy command, `npx wrangler deploy`, and click Deploy. The database is created for you
4. Open the `workers.dev` address it gives you and play

After that, the site updates every time you push to GitHub.

**Run it on your own computer** (install [Node.js](https://nodejs.org) first):

```
npm install
npm run dev
```

If you only want Levels and Timed, just open `public/index.html`. Without a server, World and Duel are hidden.

## Where things are

| File | What it does |
|---|---|
| `public/index.html` | The whole page: graphics, controls, and text in both languages |
| `public/puzzle.js` | Makes puzzles and solves them step by step, the way a person would |
| `src/worker.js` | Server entry point. Deals and checks World puzzles |
| `src/arena.js` | Duel lobby: matches players, checks answers, decides the winner |
| `src/ranks.js` | Database and scoring for both rankings |
| `src/game.js` | Time per puzzle, and how puzzles are drawn from the bank |
| `src/bank.json` | 1,000 ready-made puzzles. Run `npm run bank` to make new ones |

The easiest things to change: colors are in `:root` at the top of `index.html`, text is in `TEXT`, toppings are in `ART`, and desserts are in `SWEETS`. Level difficulty is in `LEVELS` in `puzzle.js`, and `LADDER` in `index.html` sets which levels Easy and Hard use. Comments in the code are in Chinese.

## Design notes

- **Every puzzle can be solved by logic.** The game fills a Latin square, then removes cells one at a time. After each one it solves the puzzle again, and puts the cell back if it gets stuck.
- **The server checks the answers.** The page never receives the answer, and the server keeps the time and the score, so editing the page cannot add points.
- **One lucky answer won't put a small country on top.** Score = (right + 10) ÷ (total + 20), so places with few answers start near 50.
- **Leaving early doesn't help.** Unanswered World puzzles count as wrong, and leaving a duel counts as a loss.
- **You can't farm points.** Duels with friends, or between two people on the same network, don't count toward the ranking.
- **No personal data is stored.** Location comes from the network, and the database only keeps the totals for each country or region. Each visit writes one log line with the country and browser language, nothing else. Find it in the Cloudflare dashboard under Workers & Pages → `taro-sudoku` → Observability.

Known gap: this won't stop someone who writes a program to solve the puzzles. If that becomes a problem, Cloudflare Turnstile can be added.
