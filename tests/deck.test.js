import { describe, expect, it } from "vitest";
import { RANKS, SUITS } from "../src/engine/constants.js";
import { buildDoubleDeck, dealHands } from "../src/engine/deck.js";

describe("80-card double deck", () => {
  it("creates 80 unique cards with 4 copies of each rank/suit", () => {
    const deck = buildDoubleDeck({ shuffle: false });
    expect(deck).toHaveLength(80);
    expect(new Set(deck.map((c) => c.id)).size).toBe(80);

    for (const suit of SUITS) {
      for (const rank of RANKS) {
        const copies = deck.filter((c) => c.suit === suit && c.rank === rank);
        expect(copies).toHaveLength(4);
      }
    }
  });

  it("deals four 20-card hands that partition the deck", () => {
    const deck = buildDoubleDeck({ shuffle: true, rng: () => 0.42 });
    const hands = dealHands(deck);
    expect(hands).toHaveLength(4);
    for (const hand of hands) expect(hand).toHaveLength(20);
    const ids = hands.flat().map((c) => c.id).sort((a, b) => a - b);
    expect(ids).toEqual(deck.map((c) => c.id).sort((a, b) => a - b));
  });
});
