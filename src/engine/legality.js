import { RANK_POWER } from "./constants.js";

export function getTrickWinner(trick, trump) {
  if (!trick.length) return null;
  const leadSuit = trick[0].card.suit;
  let best = trick[0];

  for (let i = 1; i < trick.length; i++) {
    const cur = trick[i];
    const bestIsTrump = best.card.suit === trump;
    const curIsTrump = cur.card.suit === trump;

    if (curIsTrump && !bestIsTrump) {
      best = cur;
    } else if (curIsTrump && bestIsTrump) {
      if (RANK_POWER[cur.card.rank] > RANK_POWER[best.card.rank]) {
        best = cur;
      }
    } else if (!curIsTrump && !bestIsTrump && cur.card.suit === leadSuit) {
      if (RANK_POWER[cur.card.rank] > RANK_POWER[best.card.rank]) {
        best = cur;
      }
    }
  }
  return best;
}

/**
 * @param {object[]} hand
 * @param {{seat:number, card:object}[]} trick
 * @param {string} trump
 * @param {"strict"|"overtrump-only"} mode
 */
export function getLegalCardIndices(hand, trick, trump, mode = "strict") {
  if (!trick.length) {
    return hand.map((_, i) => i);
  }

  const leadSuit = trick[0].card.suit;
  const currentWinner = getTrickWinner(trick, trump);
  const sameSuitIndices = [];
  const trumpIndices = [];

  hand.forEach((c, idx) => {
    if (c.suit === leadSuit) sameSuitIndices.push(idx);
    if (c.suit === trump) trumpIndices.push(idx);
  });

  if (sameSuitIndices.length > 0) {
    if (mode === "strict" && currentWinner.card.suit === leadSuit) {
      const beating = sameSuitIndices.filter(
        (idx) => RANK_POWER[hand[idx].rank] > RANK_POWER[currentWinner.card.rank]
      );
      if (beating.length > 0) return beating;
    }
    return sameSuitIndices;
  }

  if (trumpIndices.length > 0) {
    if (currentWinner.card.suit === trump) {
      const overTrumps = trumpIndices.filter(
        (idx) => RANK_POWER[hand[idx].rank] > RANK_POWER[currentWinner.card.rank]
      );
      if (overTrumps.length > 0) return overTrumps;
    }
    return trumpIndices;
  }

  return hand.map((_, i) => i);
}

export function isLegalPlay(hand, trick, trump, handIdx, mode = "strict") {
  return getLegalCardIndices(hand, trick, trump, mode).includes(handIdx);
}
