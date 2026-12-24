import { RANKS, RANK_POWER, SUITS } from "./constants.js";

export function buildDoubleDeck({ shuffle = true, rng = Math.random } = {}) {
  const deck = [];
  let uid = 1;
  for (let copy = 0; copy < 4; copy++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        deck.push({ id: uid++, suit, rank, copy });
      }
    }
  }
  if (shuffle) {
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
  }
  return deck;
}

export function dealHands(deck) {
  if (deck.length !== 80) {
    throw new Error(`Expected 80-card deck, got ${deck.length}`);
  }
  return [0, 1, 2, 3].map((i) => deck.slice(i * 20, (i + 1) * 20));
}

export function sortHand(hand, trump = null) {
  const suitOrder = trump ? [trump, ...SUITS.filter((s) => s !== trump)] : ["S", "H", "C", "D"];
  hand.sort((a, b) => {
    const sDiff = suitOrder.indexOf(a.suit) - suitOrder.indexOf(b.suit);
    if (sDiff !== 0) return sDiff;
    const rDiff = RANK_POWER[b.rank] - RANK_POWER[a.rank];
    if (rDiff !== 0) return rDiff;
    return a.id - b.id;
  });
  return hand;
}

export function countBySuitRank(hand) {
  const counts = {};
  for (const s of SUITS) {
    counts[s] = { A: 0, "10": 0, K: 0, Q: 0, J: 0 };
  }
  for (const c of hand) {
    counts[c.suit][c.rank]++;
  }
  return counts;
}

export function cardsOfSuit(hand, suit) {
  return hand.filter((c) => c.suit === suit);
}
