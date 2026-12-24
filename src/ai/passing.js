import { RANK_POWER } from "../engine/constants.js";
import { evaluateMeld } from "../engine/meld.js";

function meldDropIfRemoved(hand, idx, trump) {
  const base = evaluateMeld(hand, trump).total;
  const without = hand.filter((_, i) => i !== idx);
  return base - evaluateMeld(without, trump).total;
}

function completesMeldForBidder(card, bidderHand, trump) {
  const combined = [...bidderHand, card];
  const before = evaluateMeld(bidderHand, trump).total;
  const after = evaluateMeld(combined, trump).total;
  return after - before;
}

/**
 * Partner pass: trump, Aces, and meld-completing cards first.
 */
export function choosePartnerPass(partnerHand, bidderHand, trump) {
  const scored = partnerHand.map((card, idx) => {
    let val = 0;
    if (card.suit === trump) val += 60 + RANK_POWER[card.rank] * 5;
    if (card.rank === "A") val += 36;
    if (card.rank === "10") val += 8;
    val += completesMeldForBidder(card, bidderHand, trump) * 4;
    if ((card.suit === "S" && card.rank === "Q") || (card.suit === "D" && card.rank === "J")) {
      val += 16;
    }
    // Prefer not to strip partner of their own save-level meld if possible.
    const drop = meldDropIfRemoved(partnerHand, idx, trump);
    if (drop >= 10) val -= drop;
    return { idx, val };
  });
  scored.sort((a, b) => b.val - a.val);
  return scored.slice(0, 4).map((x) => x.idx);
}

/**
 * Bidder return: keep trump, Aces, and meld; shed low non-trump losers.
 */
export function chooseBidderReturn(bidderHand, trump) {
  const scored = bidderHand.map((card, idx) => {
    if (card.suit === trump) return { idx, keepVal: 1000 + RANK_POWER[card.rank] };
    const drop = meldDropIfRemoved(bidderHand, idx, trump);
    let keepVal = drop * 12;
    if (card.rank === "A") keepVal += 50;
    else if (card.rank === "10") keepVal += 12;
    else if (card.rank === "K") keepVal += 8;
    else keepVal += RANK_POWER[card.rank];
    if ((card.suit === "S" && card.rank === "Q") || (card.suit === "D" && card.rank === "J")) {
      keepVal += 10;
    }
    return { idx, keepVal };
  });
  scored.sort((a, b) => a.keepVal - b.keepVal);
  return scored.slice(0, 4).map((x) => x.idx);
}
