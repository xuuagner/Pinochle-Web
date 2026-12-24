export { MAX_TRICK_POINTS, autoSetCheck, tricksNeededToMakeBid } from "../game/scoring.js";

/**
 * Apply a save rule to one team's meld and trick points.
 * @param {number} meld
 * @param {number} trickPts
 * @param {"meld-saves-tricks"|"tricks-save-meld"|"none"} saveRule
 */
export function applySaveRule(meld, trickPts, saveRule) {
  if (saveRule === "meld-saves-tricks") {
    const saved = meld >= 20;
    return {
      saved,
      effectiveMeld: meld,
      effectiveTricks: saved ? trickPts : 0,
      reason: saved ? "saved-by-meld" : "meld-under-20"
    };
  }
  if (saveRule === "tricks-save-meld") {
    const saved = trickPts >= 20;
    return {
      saved,
      effectiveMeld: saved ? meld : 0,
      effectiveTricks: trickPts,
      reason: saved ? "saved-by-tricks" : "tricks-under-20"
    };
  }
  return {
    saved: true,
    effectiveMeld: meld,
    effectiveTricks: trickPts,
    reason: "no-save-rule"
  };
}

export function scoreHand({
  usMeld,
  themMeld,
  usTricks,
  themTricks,
  bidAmount,
  bidderIsUs,
  saveRule
}) {
  const us = applySaveRule(usMeld, usTricks, saveRule);
  const them = applySaveRule(themMeld, themTricks, saveRule);

  const bidder = bidderIsUs ? us : them;
  const bidderTotal = bidder.effectiveMeld + bidder.effectiveTricks;
  const made = bidder.saved && bidderTotal >= bidAmount;

  let usDelta;
  let themDelta;
  let outcome;

  if (bidderIsUs) {
    if (made) {
      usDelta = bidderTotal;
      outcome = "made";
    } else {
      usDelta = -bidAmount;
      outcome = bidder.saved ? "set-short" : "set-save";
    }
    themDelta = them.effectiveMeld + them.effectiveTricks;
  } else {
    if (made) {
      themDelta = bidderTotal;
      outcome = "made";
    } else {
      themDelta = -bidAmount;
      outcome = bidder.saved ? "set-short" : "set-save";
    }
    usDelta = us.effectiveMeld + us.effectiveTricks;
  }

  return {
    us,
    them,
    usDelta,
    themDelta,
    made,
    bidderTotal,
    needed: Math.max(0, bidAmount - (bidderIsUs ? usMeld : themMeld)),
    outcome
  };
}

export function resolveMatchWinner({ usScore, themScore, target, bidderIsUs }) {
  const usWon = usScore >= target;
  const themWon = themScore >= target;
  if (!usWon && !themWon) {
    return { over: false, winner: null, reason: null };
  }
  if (usWon && themWon) {
    return {
      over: true,
      winner: bidderIsUs ? "us" : "them",
      reason: "both-crossed-bidder-wins"
    };
  }
  if (usWon) return { over: true, winner: "us", reason: "us-reached-target" };
  return { over: true, winner: "them", reason: "them-reached-target" };
}

export function trickPoints(trick, isLastTrick) {
  let pts = 0;
  for (const play of trick) {
    const rank = play.card.rank;
    if (rank === "A" || rank === "10" || rank === "K") pts += 1;
  }
  if (isLastTrick) pts += 2;
  return pts;
}
