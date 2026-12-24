import { describe, expect, it } from "vitest";
import { applySaveRule, resolveMatchWinner, scoreHand, trickPoints } from "../src/engine/scoring.js";

describe("save rules", () => {
  it("wipes trick points when meld is under 20", () => {
    const result = applySaveRule(18, 24, "meld-saves-tricks");
    expect(result.saved).toBe(false);
    expect(result.effectiveMeld).toBe(18);
    expect(result.effectiveTricks).toBe(0);
  });

  it("keeps tricks when meld is 20 or more", () => {
    const result = applySaveRule(20, 24, "meld-saves-tricks");
    expect(result.saved).toBe(true);
    expect(result.effectiveTricks).toBe(24);
  });

  it("wipes meld when trick points are under 20", () => {
    const result = applySaveRule(32, 19, "tricks-save-meld");
    expect(result.saved).toBe(false);
    expect(result.effectiveMeld).toBe(0);
    expect(result.effectiveTricks).toBe(19);
  });

  it("keeps meld when trick points are 20 or more", () => {
    const result = applySaveRule(32, 20, "tricks-save-meld");
    expect(result.saved).toBe(true);
    expect(result.effectiveMeld).toBe(32);
  });

  it("counts both meld and tricks when there is no save rule", () => {
    const result = applySaveRule(8, 11, "none");
    expect(result.saved).toBe(true);
    expect(result.effectiveMeld).toBe(8);
    expect(result.effectiveTricks).toBe(11);
  });
});

describe("hand scoring", () => {
  it("awards meld plus tricks when the bidding team makes a saved contract", () => {
    const scored = scoreHand({
      usMeld: 30,
      themMeld: 22,
      usTricks: 28,
      themTricks: 22,
      bidAmount: 50,
      bidderIsUs: true,
      saveRule: "meld-saves-tricks"
    });
    expect(scored.made).toBe(true);
    expect(scored.usDelta).toBe(58);
    expect(scored.themDelta).toBe(44);
  });

  it("sets the bidding team for the bid amount when they miss", () => {
    const scored = scoreHand({
      usMeld: 24,
      themMeld: 20,
      usTricks: 20,
      themTricks: 30,
      bidAmount: 50,
      bidderIsUs: true,
      saveRule: "meld-saves-tricks"
    });
    expect(scored.made).toBe(false);
    expect(scored.usDelta).toBe(-50);
    expect(scored.themDelta).toBe(50);
  });

  it("sets a bidding team that fails the prototype meld-save rule", () => {
    const scored = scoreHand({
      usMeld: 16,
      themMeld: 28,
      usTricks: 40,
      themTricks: 10,
      bidAmount: 50,
      bidderIsUs: true,
      saveRule: "meld-saves-tricks"
    });
    expect(scored.made).toBe(false);
    expect(scored.outcome).toBe("set-save");
    expect(scored.usDelta).toBe(-50);
    expect(scored.themDelta).toBe(38);
  });

  it("sets a bidding team that fails the classic trick-save rule", () => {
    const scored = scoreHand({
      usMeld: 40,
      themMeld: 18,
      usTricks: 18,
      themTricks: 32,
      bidAmount: 52,
      bidderIsUs: true,
      saveRule: "tricks-save-meld"
    });
    expect(scored.made).toBe(false);
    expect(scored.us.effectiveMeld).toBe(0);
    expect(scored.usDelta).toBe(-52);
    expect(scored.themDelta).toBe(50);
  });

  it("lets a low-meld team make the bid when there is no save rule", () => {
    const scored = scoreHand({
      usMeld: 12,
      themMeld: 10,
      usTricks: 40,
      themTricks: 10,
      bidAmount: 50,
      bidderIsUs: true,
      saveRule: "none"
    });
    expect(scored.made).toBe(true);
    expect(scored.usDelta).toBe(52);
    expect(scored.themDelta).toBe(20);
  });
});

describe("match and trick totals", () => {
  it("counts A/10/K as 1 and adds 2 for last trick", () => {
    const trick = [
      { card: { rank: "A" } },
      { card: { rank: "10" } },
      { card: { rank: "K" } },
      { card: { rank: "Q" } }
    ];
    expect(trickPoints(trick, false)).toBe(3);
    expect(trickPoints(trick, true)).toBe(5);
  });

  it("gives the bidding team the match when both cross the target", () => {
    const result = resolveMatchWinner({
      usScore: 360,
      themScore: 355,
      target: 350,
      bidderIsUs: false
    });
    expect(result.over).toBe(true);
    expect(result.winner).toBe("them");
  });
});
