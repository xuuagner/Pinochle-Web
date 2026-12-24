import { CARD_POINTS, RANK_POWER, SUITS } from "../engine/constants.js";
import { countBySuitRank } from "../engine/deck.js";
import { bestTrumpForHand, evaluateMeld } from "../engine/meld.js";
import { findMarriages } from "../engine/trump.js";

export function evaluateHandStrength(hand, trump) {
  const meld = evaluateMeld(hand, trump);
  const counts = countBySuitRank(hand);
  const trumpCards = hand.filter((c) => c.suit === trump);
  const trumpLen = trumpCards.length;
  const trumpAces = counts[trump].A;
  const trumpTens = counts[trump]["10"];
  const aces = hand.filter((c) => c.rank === "A").length;
  const sideAces = aces - trumpAces;
  const counters = hand.filter((c) => CARD_POINTS[c.rank] > 0).length;

  const trickEst = Math.min(
    32,
    trumpLen * 1.7 +
      trumpAces * 1.6 +
      trumpTens * 0.7 +
      sideAces * 1.35 +
      (trumpLen >= 8 ? 4 : 0) +
      (trumpLen >= 10 ? 3 : 0)
  );

  const totalEst = meld.total + trickEst;
  return {
    trump,
    meld: meld.total,
    meldItems: meld.items,
    trumpLen,
    trumpAces,
    aces,
    sideAces,
    counters,
    trickEst,
    totalEst
  };
}

export function bestSuitEvaluation(hand) {
  const marriageSuits = new Set(findMarriages(hand).map((m) => m.suit));
  let best = null;
  let bestScore = -Infinity;
  for (const suit of SUITS) {
    const ev = evaluateHandStrength(hand, suit);
    const score = ev.totalEst + (marriageSuits.has(suit) ? 5 : 0);
    if (!best || score > bestScore || (score === bestScore && ev.meld > best.meld)) {
      best = ev;
      bestScore = score;
    }
  }
  return best;
}

export function conservativeMaxBid(evalResult, minBid) {
  const { totalEst, meld, trumpLen, aces } = evalResult;
  if (meld < 8 && trumpLen < 6 && aces < 3) return 0;
  if (totalEst < minBid - 4 && meld < 20) return 0;

  let cap = Math.floor(totalEst * 0.86);
  if (meld >= 40) cap += 4;
  if (trumpLen >= 9 && aces >= 5) cap += 3;
  cap = Math.min(cap, 90);
  if (meld >= 80) cap = Math.min(110, Math.floor(totalEst * 0.9));
  if (cap < minBid) {
    if (meld >= 15 || trumpLen >= 7 || aces >= 4) return minBid;
    return 0;
  }
  return cap;
}

export function partnerSupportScore(hand, partnerBidKnown) {
  if (!partnerBidKnown) return 0;
  const { meld } = bestTrumpForHand(hand);
  const aces = hand.filter((c) => c.rank === "A").length;
  return Math.min(12, Math.floor(meld / 6) + aces);
}
