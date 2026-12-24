/**
 * Maximum trick points in a 20-trick double-deck hand:
 * 48 counters (every Ace, 10, and King) + 2 for last trick.
 */
export const MAX_TRICK_POINTS = 50;

export function tricksNeededToMakeBid(bid, teamMeld) {
  return Math.max(0, bid - teamMeld);
}

/**
 * After meld, decide whether the bidding team is already set.
 * House-rule save checks are included: under "20+ meld saves tricks",
 * a bidding team below 20 meld cannot keep any trick points.
 */
export function autoSetCheck({ bid, teamMeld, saveRule }) {
  const needed = tricksNeededToMakeBid(bid, teamMeld);
  if (saveRule === "meld-saves-tricks" && teamMeld < 20) {
    return {
      autoSet: true,
      needed,
      maxTrickPoints: MAX_TRICK_POINTS,
      reason: "meld-save-impossible",
      detail: `Bidding team meld ${teamMeld} is under 20, so trick points cannot be saved.`
    };
  }
  if (needed > MAX_TRICK_POINTS) {
    return {
      autoSet: true,
      needed,
      maxTrickPoints: MAX_TRICK_POINTS,
      reason: "needed-exceeds-max-tricks",
      detail: `Need ${needed} trick points, but only ${MAX_TRICK_POINTS} are available.`
    };
  }
  return {
    autoSet: false,
    needed,
    maxTrickPoints: MAX_TRICK_POINTS,
    reason: null,
    detail: null
  };
}
