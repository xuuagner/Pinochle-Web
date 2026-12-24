import { describe, expect, it } from "vitest";
import { getLegalCardIndices, getTrickWinner } from "../src/engine/legality.js";

const C = (suit, rank, id) => ({ id, suit, rank });

describe("trick winner", () => {
  it("lets a later higher trump beat an earlier trump of lower rank", () => {
    const trick = [
      { seat: 0, card: C("H", "K", 1) },
      { seat: 1, card: C("H", "A", 2) }
    ];
    expect(getTrickWinner(trick, "H").seat).toBe(1);
  });

  it("keeps the first of two identical ranks", () => {
    const trick = [
      { seat: 0, card: C("S", "A", 1) },
      { seat: 1, card: C("S", "A", 2) }
    ];
    expect(getTrickWinner(trick, "H").seat).toBe(0);
  });
});

describe("strict legality — must beat any lead suit", () => {
  const trump = "H";

  it("requires following and beating the lead suit when able", () => {
    const hand = [C("S", "J", 1), C("S", "A", 2), C("C", "A", 3)];
    const trick = [{ seat: 1, card: C("S", "K", 9) }];
    expect(getLegalCardIndices(hand, trick, trump, "strict")).toEqual([1]);
  });

  it("allows any lead-suit card when unable to beat", () => {
    const hand = [C("S", "J", 1), C("S", "Q", 2), C("C", "A", 3)];
    const trick = [{ seat: 1, card: C("S", "A", 9) }];
    expect(getLegalCardIndices(hand, trick, trump, "strict").sort()).toEqual([0, 1]);
  });

  it("requires trump when void in the lead suit", () => {
    const hand = [C("H", "J", 1), C("C", "A", 2)];
    const trick = [{ seat: 1, card: C("S", "A", 9) }];
    expect(getLegalCardIndices(hand, trick, trump, "strict")).toEqual([0]);
  });

  it("requires over-trumping when void and able", () => {
    const hand = [C("H", "Q", 1), C("H", "A", 2), C("C", "K", 3)];
    const trick = [
      { seat: 1, card: C("S", "A", 9) },
      { seat: 2, card: C("H", "K", 8) }
    ];
    expect(getLegalCardIndices(hand, trick, trump, "strict")).toEqual([1]);
  });
});

describe("over-trump-only legality", () => {
  const trump = "H";

  it("allows any lead-suit card even when a beating card is held", () => {
    const hand = [C("S", "J", 1), C("S", "A", 2), C("C", "A", 3)];
    const trick = [{ seat: 1, card: C("S", "K", 9) }];
    expect(getLegalCardIndices(hand, trick, trump, "overtrump-only").sort()).toEqual([0, 1]);
  });

  it("still requires trump when void", () => {
    const hand = [C("H", "J", 1), C("C", "A", 2)];
    const trick = [{ seat: 1, card: C("S", "10", 9) }];
    expect(getLegalCardIndices(hand, trick, trump, "overtrump-only")).toEqual([0]);
  });

  it("still requires over-trumping when trump is winning and a higher trump is held", () => {
    const hand = [C("H", "J", 1), C("H", "A", 2)];
    const trick = [
      { seat: 1, card: C("S", "K", 9) },
      { seat: 2, card: C("H", "Q", 8) }
    ];
    expect(getLegalCardIndices(hand, trick, trump, "overtrump-only")).toEqual([1]);
  });
});
