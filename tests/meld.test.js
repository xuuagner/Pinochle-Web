import { describe, expect, it } from "vitest";
import { evaluateMeld } from "../src/engine/meld.js";

function cards(spec) {
  let id = 1;
  const hand = [];
  for (const [suit, ranks] of Object.entries(spec)) {
    for (const rank of ranks) hand.push({ id: id++, suit, rank });
  }
  return hand;
}

function copies(suit, rank, n) {
  return Array.from({ length: n }, (_, i) => ({ id: 1000 + i + suit.charCodeAt(0) * 10, suit, rank }));
}

describe("double-deck meld scoring", () => {
  it("scores trump runs 1x through 4x", () => {
    const expected = [15, 150, 300, 450];
    for (let n = 1; n <= 4; n++) {
      const hand = [
        ...copies("H", "A", n),
        ...copies("H", "10", n),
        ...copies("H", "K", n),
        ...copies("H", "Q", n),
        ...copies("H", "J", n)
      ];
      const meld = evaluateMeld(hand, "H");
      const run = meld.items.find((it) => it.kind === "run");
      expect(run.count).toBe(n);
      expect(run.pts).toBe(expected[n - 1]);
    }
  });

  it("scores extra trump marriages at 4 and side marriages at 2", () => {
    const trumpMarriage = evaluateMeld(cards({ S: ["K", "Q"] }), "S");
    expect(trumpMarriage.total).toBe(4);

    const twoRoyal = evaluateMeld(cards({ S: ["K", "K", "Q", "Q"] }), "S");
    expect(twoRoyal.items.find((it) => it.kind === "royal-marriage").pts).toBe(8);

    const side = evaluateMeld(cards({ H: ["K", "Q"], D: ["K", "K", "Q"] }), "S");
    expect(side.items.find((it) => it.suit === "H").pts).toBe(2);
    expect(side.items.find((it) => it.suit === "D").pts).toBe(2);
  });

  it("does not double-count marriages already used in a run", () => {
    const hand = cards({ C: ["A", "10", "K", "Q", "J", "K", "Q"] });
    const meld = evaluateMeld(hand, "C");
    expect(meld.items.find((it) => it.kind === "run").pts).toBe(15);
    expect(meld.items.find((it) => it.kind === "royal-marriage").pts).toBe(4);
    expect(meld.total).toBe(19);
  });

  it("scores pinochles 1x through 4x", () => {
    const expected = [4, 30, 60, 90];
    for (let n = 1; n <= 4; n++) {
      const hand = [...copies("S", "Q", n), ...copies("D", "J", n)];
      const meld = evaluateMeld(hand, "H");
      const p = meld.items.find((it) => it.kind === "pinochle");
      expect(p.count).toBe(n);
      expect(p.pts).toBe(expected[n - 1]);
    }
  });

  it("scores arounds 1x through 4x for aces, kings, queens, and jacks", () => {
    const tables = {
      A: [10, 100, 200, 300],
      K: [8, 80, 160, 240],
      Q: [6, 60, 120, 180],
      J: [4, 40, 80, 120]
    };
    for (const rank of ["A", "K", "Q", "J"]) {
      for (let n = 1; n <= 4; n++) {
        const hand = [
          ...copies("S", rank, n),
          ...copies("H", rank, n),
          ...copies("C", rank, n),
          ...copies("D", rank, n)
        ];
        const meld = evaluateMeld(hand, "H");
        const around = meld.items.find((it) => it.kind === "around" && it.rank === rank);
        expect(around.count).toBe(n);
        expect(around.pts).toBe(tables[rank][n - 1]);
      }
    }
  });
});
