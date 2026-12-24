import { SUITS } from "./constants.js";
import { countBySuitRank } from "./deck.js";

export function findMarriages(hand) {
  const counts = countBySuitRank(hand);
  return SUITS.filter((suit) => counts[suit].K > 0 && counts[suit].Q > 0).map((suit) => ({
    suit,
    count: Math.min(counts[suit].K, counts[suit].Q)
  }));
}

export function marriagePair(hand, suit) {
  const king = hand.find((c) => c.suit === suit && c.rank === "K");
  const queen = hand.find((c) => c.suit === suit && c.rank === "Q");
  if (!king || !queen) return null;
  return [king, queen];
}

export function hasMarriage(hand) {
  return findMarriages(hand).length > 0;
}
