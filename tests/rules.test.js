import { describe, expect, it } from "vitest";
import { createGame } from "../src/engine/game.js";
import { buildDoubleDeck, dealHands } from "../src/engine/deck.js";
import { evaluateMeld } from "../src/engine/meld.js";
import { findMarriages } from "../src/engine/trump.js";
import { MAX_TRICK_POINTS, autoSetCheck } from "../src/game/scoring.js";
import { chooseAiBid, chooseAiTrump } from "../src/ai/bidding.js";

function card(suit, rank, id) {
  return { id, suit, rank };
}

describe("deal has no kitty", () => {
  it("deals all 80 cards as four 20-card hands", () => {
    const deck = buildDoubleDeck({ shuffle: false });
    const hands = dealHands(deck);
    expect(hands.map((h) => h.length)).toEqual([20, 20, 20, 20]);
    expect(hands.flat()).toHaveLength(80);
    const game = createGame();
    game.startMatch();
    expect(game.state.kitty).toEqual([]);
    expect(game.state.hands.every((h) => h.length === 20)).toBe(true);
    expect(game.state.hands.flat()).toHaveLength(80);
  });
});

describe("no passing phase", () => {
  it("goes from trump declaration straight to meld", () => {
    const game = createGame();
    game.startMatch();
    game.finishDealing();
    game.state.bid.winner = 0;
    game.state.bid.high = 50;
    game.state.phase = "TRUMP_SELECT";
    game.state.hands[0] = [
      card("H", "K", 1),
      card("H", "Q", 2),
      card("S", "A", 3)
    ];
    expect(game.declareTrump("H")).toBe(true);
    expect(game.state.phase).toBe("MELD_SHOW");
    expect(["PASS_TO_BIDDER", "PASS_BACK"]).not.toContain(game.state.phase);
    expect(game.state.hands[0]).toHaveLength(3);
  });
});

describe("first-marriage trump declaration", () => {
  it("requires laying down a held marriage when one exists", () => {
    const game = createGame();
    game.startMatch();
    game.state.bid.winner = 0;
    game.state.phase = "TRUMP_SELECT";
    game.state.hands[0] = [card("H", "K", 1), card("H", "Q", 2), card("S", "A", 3)];
    expect(game.declareTrump("S")).toBe(false);
    expect(game.declareTrump("H")).toBe(true);
    expect(game.state.trump).toBe("H");
    expect(game.state.trumpDeclaration.fromMarriage).toBe(true);
    expect(game.state.trumpDeclaration.cards.map((c) => c.rank).sort()).toEqual(["K", "Q"]);
  });

  it("allows naming any suit when the bid winner has no marriage", () => {
    const game = createGame();
    game.startMatch();
    game.state.bid.winner = 0;
    game.state.phase = "TRUMP_SELECT";
    game.state.hands[0] = [card("S", "A", 1), card("C", "J", 2), card("D", "10", 3)];
    expect(findMarriages(game.state.hands[0])).toEqual([]);
    expect(game.declareTrump("C")).toBe(true);
    expect(game.state.trumpDeclaration.fromMarriage).toBe(false);
    expect(game.state.trump).toBe("C");
  });

  it("counts a laid-down royal marriage once", () => {
    const hand = [card("H", "K", 1), card("H", "Q", 2), card("S", "A", 3)];
    const meld = evaluateMeld(hand, "H");
    const royal = meld.items.filter((it) => it.kind === "royal-marriage");
    expect(royal).toHaveLength(1);
    expect(royal[0].pts).toBe(4);
    expect(meld.total).toBe(4);
  });

  it("lets AI declare trump from its strongest marriage", () => {
    const hand = [
      card("H", "K", 1),
      card("H", "Q", 2),
      card("H", "A", 3),
      card("H", "10", 4),
      card("S", "K", 5),
      card("S", "Q", 6)
    ];
    expect(chooseAiTrump(hand)).toBe("H");
  });
});

describe("automatic set after meld", () => {
  it("uses MAX_TRICK_POINTS of 50", () => {
    expect(MAX_TRICK_POINTS).toBe(50);
  });

  it("auto-sets when bid minus team meld exceeds max trick points", () => {
    const check = autoSetCheck({ bid: 80, teamMeld: 20, saveRule: "none" });
    expect(check.needed).toBe(60);
    expect(check.autoSet).toBe(true);
    expect(check.reason).toBe("needed-exceeds-max-tricks");
  });

  it("does not auto-set when the bid is still mathematically possible", () => {
    const check = autoSetCheck({ bid: 70, teamMeld: 20, saveRule: "none" });
    expect(check.needed).toBe(50);
    expect(check.autoSet).toBe(false);
  });

  it("auto-sets under the meld-save rule when bidding meld is under 20", () => {
    const check = autoSetCheck({ bid: 50, teamMeld: 16, saveRule: "meld-saves-tricks" });
    expect(check.autoSet).toBe(true);
    expect(check.reason).toBe("meld-save-impossible");
  });

  it("sets the bidding team immediately for -bid and lets defenders keep meld", () => {
    const game = createGame({ saveRule: "none" });
    game.startMatch();
    game.state.bid.winner = 0;
    game.state.bid.high = 80;
    game.state.phase = "TRUMP_SELECT";
    game.state.hands = [
      [card("H", "K", 1), card("H", "Q", 2)],
      [card("S", "K", 3), card("S", "Q", 4)],
      [card("C", "A", 5)],
      [card("D", "A", 6)]
    ];
    expect(game.declareTrump("H")).toBe(true);
    expect(game.state.autoSet.autoSet).toBe(true);
    game.startTrickPlay();
    expect(game.state.phase === "HAND_OVER" || game.state.phase === "MATCH_OVER").toBe(true);
    expect(game.state.handResult.autoSet.autoSet).toBe(true);
    expect(game.state.scores.us).toBe(-80);
    expect(game.state.scores.them).toBe(game.state.handResult.them.effectiveMeld);
  });
});

describe("bidding without a marriage", () => {
  it("does not force an AI pass solely because the hand has no marriage", () => {
    const hand = [];
    let id = 1;
    for (const suit of ["S", "H", "C", "D"]) {
      for (const rank of ["A", "A", "10", "K", "J"]) {
        hand.push(card(suit, rank, id++));
      }
    }
    expect(findMarriages(hand)).toEqual([]);
    const action = chooseAiBid({
      hand,
      seat: 1,
      bid: { high: 49, winner: -1, passed: [false, false, false, false] },
      minBid: 50
    });
    expect(action).not.toBe("PASS");
  });
});
