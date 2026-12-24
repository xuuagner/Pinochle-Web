import { conservativeMaxBid, bestSuitEvaluation, partnerSupportScore } from "./evaluate.js";
import { partnerOf } from "../engine/constants.js";

export function nextMinimumBid(currentHigh, minBid) {
  if (currentHigh < minBid) return minBid;
  return currentHigh + 1;
}

export function chooseAiBid({ hand, seat, bid, minBid }) {
  const evalResult = bestSuitEvaluation(hand);
  const partner = partnerOf(seat);
  const partnerHasBid = bid.winner === partner;
  const support = partnerSupportScore(hand, partnerHasBid);
  let maxBid = conservativeMaxBid(evalResult, minBid);
  if (maxBid > 0) maxBid += Math.min(4, support);

  const nextMin = nextMinimumBid(bid.high, minBid);

  if (bid.passed[seat]) return "PASS";

  // Do not fight partner unless this hand is clearly stronger.
  if (partnerHasBid && nextMin > bid.high) {
    if (maxBid < nextMin + 8) return "PASS";
    if (evalResult.meld < 25 && evalResult.trumpLen < 8) return "PASS";
  }

  if (maxBid < nextMin) return "PASS";

  // Open or raise modestly: take the minimum legal raise unless the hand is huge.
  if (evalResult.totalEst >= nextMin + 18 && maxBid >= nextMin + 5 && bid.high >= minBid) {
    const jump = Math.min(maxBid, nextMin + 5);
    return jump;
  }
  return nextMin;
}

export function chooseAiTrump(hand) {
  return bestSuitEvaluation(hand).trump;
}
