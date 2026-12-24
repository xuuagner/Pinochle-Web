# Double-Deck Pinochle

A polished four-player **Double-Deck Pinochle** browser game. You sit South with Partner at North against West and East.

The original single-file prototype is preserved at [`double_deck_pinochle.html`](./double_deck_pinochle.html).

**Play online:** [https://xuuagner.github.io/Pinochle-Web/](https://xuuagner.github.io/Pinochle-Web/)

## Features

- Classic emerald felt table with mahogany and brass rails, ivory cards, trump/legal gold highlights, and muted illegal cards
- Deal, play, and trick-sweep motion, four-seat layout, active-turn glow, bid/trump badges, and a trick counter
- Last Trick, Meld Breakdown, Rules & Meld Reference, and Stats modals, plus a House Rules drawer
- Optional Web Audio table sounds with a mute toggle saved in `localStorage`
- Stronger AI for bidding, first-marriage trump declaration, and trick play
- Quick human bids: **+1**, **+5**, **+10**, and **Pass**
- House rules: match target `250` / `350` / `500`, minimum bid `50` / `52`, three save rules, and two trick-legality modes
- Persistent stats: matches played, wins, win rate, highest hand meld, highest bid made

## How a hand plays

1. Deal an 80-card double deck (A, 10, K, Q, J × 4 copies × 4 suits). All 80 cards are dealt: 20 to each player, with no kitty.
2. Bid. A marriage is not required to bid. The winner declares trump by laying down their first marriage (K+Q), or names a suit if they hold none.
3. Meld is scored from the original 20-card hands. If the bid cannot be covered with the 50 available trick points, the bidding team is set immediately.
4. Otherwise 20 tricks are played. Aces, 10s, and Kings are counters; last trick is worth 2.
5. The bidding team must make the contract under the active save rule. First partnership to the match target wins.

Default house rules match the prototype: minimum bid 50, match to 350, 20+ meld saves tricks, and strict trick play.

## Local development

```bash
npm install
npm run dev
```

```bash
npm test
npm run build
npm run preview
```

The production build uses `base: './'` so the same `dist/` output works at `/` and at `/Pinochle-Web/`.

## Project layout

- `src/engine/` — deck, meld, trick legality, and scoring
- `src/ai/` — bidding, trump declaration, and trick-play AI
- `src/game/scoring.js` — `MAX_TRICK_POINTS` and the automatic-set check
- `src/ui/` — audio and `localStorage` helpers
- `src/main.js` — table UI and match flow
- `tests/` — unit tests for deck, meld, legality, and scoring
- `.github/workflows/deploy-pages.yml` — GitHub Pages deploy on push to `main`

## GitHub Pages

Pushes to `main` build the Vite app and deploy `dist/` with `actions/configure-pages@v5`, `actions/upload-pages-artifact@v3`, and `actions/deploy-pages@v4`. The configure step uses `enablement: true` so the first deploy can turn GitHub Pages on and set the source to GitHub Actions.
