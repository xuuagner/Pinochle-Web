import { SUIT_META, SUITS } from "./constants.js";
import { countBySuitRank } from "./deck.js";

const RUN_TABLE = [0, 15, 150, 300, 450];
const PINOCHLE_TABLE = [0, 4, 30, 60, 90];
const AROUND_DEFS = [
  { rank: "A", name: "Aces Around", table: [0, 10, 100, 200, 300] },
  { rank: "K", name: "Kings Around", table: [0, 8, 80, 160, 240] },
  { rank: "Q", name: "Queens Around", table: [0, 6, 60, 120, 180] },
  { rank: "J", name: "Jacks Around", table: [0, 4, 40, 80, 120] }
];

/**
 * Standard double-deck meld (50-min / 350-target scale used by the prototype).
 * Runs, pinochles, and arounds score 1x–4x from the tables above.
 */
export function evaluateMeld(hand, trump) {
  const counts = countBySuitRank(hand);
  const items = [];
  let total = 0;

  if (trump) {
    const t = counts[trump];
    const runs = Math.min(t.A, t["10"], t.K, t.Q, t.J);
    if (runs > 0) {
      const runPts = RUN_TABLE[runs];
      items.push({
        kind: "run",
        count: runs,
        label: runs === 1 ? "Trump Run" : `${runs}x Trump Run`,
        pts: runPts
      });
      total += runPts;
    }
    const extraMarriages = Math.min(t.K - runs, t.Q - runs);
    if (extraMarriages > 0) {
      const pts = extraMarriages * 4;
      items.push({
        kind: "royal-marriage",
        count: extraMarriages,
        label: `${extraMarriages}x Royal Marriage (${SUIT_META[trump].symbol})`,
        pts
      });
      total += pts;
    }
  }

  for (const s of SUITS) {
    if (s === trump) continue;
    const m = Math.min(counts[s].K, counts[s].Q);
    if (m > 0) {
      const pts = m * 2;
      items.push({
        kind: "marriage",
        suit: s,
        count: m,
        label: `${m}x Marriage (${SUIT_META[s].symbol})`,
        pts
      });
      total += pts;
    }
  }

  const pinochles = Math.min(counts.S.Q, counts.D.J);
  if (pinochles > 0) {
    const pPts = PINOCHLE_TABLE[pinochles];
    items.push({
      kind: "pinochle",
      count: pinochles,
      label: pinochles === 1 ? "Pinochle" : `${pinochles}x Pinochle`,
      pts: pPts
    });
    total += pPts;
  }

  for (const def of AROUND_DEFS) {
    const sets = Math.min(counts.S[def.rank], counts.H[def.rank], counts.C[def.rank], counts.D[def.rank]);
    if (sets > 0) {
      const pts = def.table[sets];
      items.push({
        kind: "around",
        rank: def.rank,
        count: sets,
        label: sets === 1 ? def.name : `${sets}x ${def.name}`,
        pts
      });
      total += pts;
    }
  }

  return { total, items, counts };
}

export function bestTrumpForHand(hand) {
  let bestTrump = "S";
  let bestMeld = -1;
  for (const s of SUITS) {
    const meld = evaluateMeld(hand, s).total;
    const trumpLen = hand.filter((c) => c.suit === s).length;
    const score = meld * 10 + trumpLen;
    if (score > bestMeld) {
      bestMeld = score;
      bestTrump = s;
    }
  }
  return { trump: bestTrump, meld: evaluateMeld(hand, bestTrump).total };
}
