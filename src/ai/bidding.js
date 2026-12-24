import { conservativeMaxBid, bestSuitEvaluation, partnerSupportScore, evaluateHandStrength } from "./evaluate.js";
import { partnerOf } from "../engine/constants.js";
import { findMarriages } from "../engine/trump.js";

export function nextMinimumBid(currentHigh, minBid) {
  if (currentHigh < minBid) return minBid;
  return currentHigh + 1;
}

export function chooseAiBid({ hand, seat, bid, minBid }) {
  const evalResult = bestSuitEvaluation(hand);
  const partner = partnerOf(seat);
  const partnerHasBid = bid.winner === partner;
  const support = partnerSupportScore(hand, partnerHasBid);
  const marriages = findMarriages(hand);
  let maxBid = conservativeMaxBid(evalResult, minBid);
  if (maxBid > 0) maxBid += Math.min(4, support);
  if (marriages.length && maxBid > 0) maxBid += 2;
  // Fixed 20-card hand with no pass: still allow a playable no-marriage open.
  if (maxBid === 0 && (evalResult.trumpLen >= 6 || evalResult.aces >= 4 || evalResult.meld >= 12)) {
    maxBid = minBid;
  }

  const nextMin = nextMinimumBid(bid.high, minBid);

  if (bid.passed[seat]) return "PASS";

  if (partnerHasBid && nextMin > bid.high) {
    if (maxBid < nextMin + 8) return "PASS";
    if (evalResult.meld < 25 && evalResult.trumpLen < 8) return "PASS";
  }

  if (maxBid < nextMin) return "PASS";

  if (evalResult.totalEst >= nextMin + 18 && maxBid >= nextMin + 5 && bid.high >= minBid) {
    return Math.min(maxBid, nextMin + 5);
  }
  return nextMin;
}

export function chooseAiTrump(hand) {
  const marriages = findMarriages(hand);
  if (marriages.length) {
    let best = marriages[0].suit;
    let bestScore = -Infinity;
    for (const marriage of marriages) {
      const ev = evaluateHandStrength(hand, marriage.suit);
      const score = ev.totalEst + marriage.count * 2;
      if (score > bestScore) {
        bestScore = score;
        best = marriage.suit;
      }
    }
    return best;
  }
  return bestSuitEvaluation(hand).trump;
}
