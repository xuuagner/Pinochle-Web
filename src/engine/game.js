import { chooseAiBid, chooseAiTrump } from "../ai/bidding.js";
import { chooseAiPlay } from "../ai/play.js";
import { bestSuitEvaluation } from "../ai/evaluate.js";
import { autoSetCheck } from "../game/scoring.js";
import {
  DEFAULT_SETTINGS,
  SEAT_FULL,
  teamKey
} from "./constants.js";
import { buildDoubleDeck, dealHands, sortHand } from "./deck.js";
import { getLegalCardIndices, getTrickWinner } from "./legality.js";
import { evaluateMeld } from "./meld.js";
import { resolveMatchWinner, scoreHand, trickPoints } from "./scoring.js";
import { findMarriages, marriagePair } from "./trump.js";

function cloneSettings(settings) {
  return { ...DEFAULT_SETTINGS, ...settings };
}

export function createGame(initialSettings = {}) {
  const state = {
    settings: cloneSettings(initialSettings),
    pendingSettings: null,
    scores: { us: 0, them: 0 },
    dealer: 3,
    phase: "IDLE",
    hands: [[], [], [], []],
    kitty: [],
    melds: [null, null, null, null],
    bid: emptyBid(50),
    trump: null,
    trumpDeclaration: null,
    selectedIds: new Set(),
    trick: [],
    lastTrick: null,
    leadSeat: 0,
    turn: 0,
    trickNumber: 1,
    trickPts: { us: 0, them: 0 },
    playedCards: [],
    handResult: null,
    matchResult: null,
    autoSet: null,
    dealNonce: 0
  };

  function emptyBid(minBid) {
    return {
      high: minBid - 1,
      winner: -1,
      passed: [false, false, false, false],
      turn: 0,
      history: []
    };
  }

  function applyPendingSettings() {
    if (state.pendingSettings) {
      state.settings = cloneSettings(state.pendingSettings);
      state.pendingSettings = null;
    }
  }

  function queueSettings(next) {
    state.pendingSettings = cloneSettings({ ...state.settings, ...next });
  }

  function startMatch() {
    applyPendingSettings();
    state.scores = { us: 0, them: 0 };
    // startHand rotates dealer; 2 -> 3 so East deals and You bid first.
    state.dealer = 2;
    state.matchResult = null;
    startHand();
  }

  function startHand() {
    applyPendingSettings();
    state.dealer = (state.dealer + 1) % 4;
    const deck = buildDoubleDeck();
    const dealt = dealHands(deck);
    for (let i = 0; i < 4; i++) {
      state.hands[i] = dealt[i];
      sortHand(state.hands[i]);
      state.melds[i] = null;
    }
    state.kitty = [];
    state.trump = null;
    state.trumpDeclaration = null;
    state.selectedIds = new Set();
    state.trick = [];
    state.lastTrick = null;
    state.trickNumber = 1;
    state.trickPts = { us: 0, them: 0 };
    state.playedCards = [];
    state.handResult = null;
    state.autoSet = null;
    state.dealNonce += 1;

    const firstBidder = (state.dealer + 1) % 4;
    state.bid = emptyBid(state.settings.minBid);
    state.bid.turn = firstBidder;
    state.phase = "DEALING";
  }

  function finishDealing() {
    if (state.phase !== "DEALING") return;
    state.phase = "BIDDING";
    advanceForcedPasses();
  }

  function advanceForcedPasses() {
    if (state.phase !== "BIDDING") return;
    const active = state.bid.passed.filter((p) => !p).length;
    if (active === 1 && state.bid.winner !== -1) {
      finishBidding();
      return;
    }
    if (active === 0) {
      state.bid.high = state.settings.minBid;
      state.bid.winner = state.dealer;
      state.bid.history.push(`${SEAT_FULL[state.dealer]} takes the bid at ${state.settings.minBid}`);
      finishBidding();
      return;
    }
    while (state.bid.passed[state.bid.turn]) {
      state.bid.turn = (state.bid.turn + 1) % 4;
    }
  }

  function submitBid(seat, amount) {
    if (state.phase !== "BIDDING" || state.bid.turn !== seat || state.bid.passed[seat]) {
      return false;
    }
    if (amount === "PASS") {
      state.bid.passed[seat] = true;
      state.bid.history.push(`${SEAT_FULL[seat]} passed`);
    } else {
      const n = Number(amount);
      const minNext = state.bid.high < state.settings.minBid ? state.settings.minBid : state.bid.high + 1;
      if (!Number.isFinite(n) || n < minNext) return false;
      state.bid.high = n;
      state.bid.winner = seat;
      state.bid.history.push(`${SEAT_FULL[seat]} bid ${n}`);
    }
    state.bid.turn = (seat + 1) % 4;
    advanceForcedPasses();
    return true;
  }

  function finishBidding() {
    state.phase = "TRUMP_SELECT";
  }

  function marriagesFor(seat) {
    return findMarriages(state.hands[seat] || []);
  }

  function declareTrump(suit) {
    if (state.phase !== "TRUMP_SELECT") return false;
    if (!["S", "H", "C", "D"].includes(suit)) return false;
    const winner = state.bid.winner;
    const hand = state.hands[winner];
    const marriages = findMarriages(hand);
    if (marriages.length > 0 && !marriages.some((m) => m.suit === suit)) {
      return false;
    }
    const pair = marriages.length > 0 ? marriagePair(hand, suit) : null;
    state.trump = suit;
    state.trumpDeclaration = {
      seat: winner,
      suit,
      fromMarriage: Boolean(pair),
      cards: pair ? pair.map((c) => ({ ...c })) : []
    };
    for (let i = 0; i < 4; i++) sortHand(state.hands[i], state.trump);
    scoreMelds();
    return true;
  }

  function scoreMelds() {
    for (let i = 0; i < 4; i++) {
      state.melds[i] = evaluateMeld(state.hands[i], state.trump);
    }
    state.leadSeat = state.bid.winner;
    state.turn = state.bid.winner;
    const bidderIsUs = state.bid.winner % 2 === 0;
    const teamMeld = bidderIsUs
      ? state.melds[0].total + state.melds[2].total
      : state.melds[1].total + state.melds[3].total;
    state.autoSet = autoSetCheck({
      bid: state.bid.high,
      teamMeld,
      saveRule: state.settings.saveRule
    });
    state.phase = "MELD_SHOW";
  }

  function startTrickPlay() {
    if (state.phase !== "MELD_SHOW") return false;
    if (state.autoSet?.autoSet) {
      applyAutoSet();
      return false;
    }
    state.phase = "TRICK_PLAY";
    return true;
  }

  function applyAutoSet() {
    state.trickPts = { us: 0, them: 0 };
    finishHand();
    if (state.handResult) {
      state.handResult.autoSet = state.autoSet;
      state.handResult.outcome = "auto-set";
      state.handResult.made = false;
    }
  }

  function legalFor(seat) {
    return getLegalCardIndices(state.hands[seat], state.trick, state.trump, state.settings.trickLegality);
  }

  function playCard(seat, handIdx) {
    if (state.phase !== "TRICK_PLAY" || state.turn !== seat) return false;
    const legal = legalFor(seat);
    if (!legal.includes(handIdx)) return false;
    const card = state.hands[seat].splice(handIdx, 1)[0];
    state.trick.push({ seat, card });
    state.playedCards.push(card);
    if (state.trick.length < 4) {
      state.turn = (seat + 1) % 4;
      return true;
    }
    state.phase = "TRICK_RESOLVE";
    return true;
  }

  function playCardById(seat, cardId) {
    const idx = state.hands[seat].findIndex((c) => c.id === cardId);
    if (idx < 0) return false;
    return playCard(seat, idx);
  }

  function resolveTrick() {
    if (state.phase !== "TRICK_RESOLVE") return null;
    const winner = getTrickWinner(state.trick, state.trump);
    const isLast = state.trickNumber === 20;
    const pts = trickPoints(state.trick, isLast);
    const key = teamKey(winner.seat);
    state.trickPts[key] += pts;
    state.lastTrick = {
      plays: state.trick.map((p) => ({ ...p })),
      winner: winner.seat,
      pts,
      trickNumber: state.trickNumber,
      lastTrickBonus: isLast
    };
    state.trick = [];
    if (isLast) {
      finishHand();
    } else {
      state.trickNumber += 1;
      state.leadSeat = winner.seat;
      state.turn = winner.seat;
      state.phase = "TRICK_PLAY";
    }
    return state.lastTrick;
  }

  function finishHand() {
    const usMeld = state.melds[0].total + state.melds[2].total;
    const themMeld = state.melds[1].total + state.melds[3].total;
    const bidderIsUs = state.bid.winner % 2 === 0;
    const scored = scoreHand({
      usMeld,
      themMeld,
      usTricks: state.trickPts.us,
      themTricks: state.trickPts.them,
      bidAmount: state.bid.high,
      bidderIsUs,
      saveRule: state.settings.saveRule
    });
    if (state.autoSet?.autoSet) {
      if (bidderIsUs) {
        scored.usDelta = -state.bid.high;
        scored.made = false;
        scored.outcome = "auto-set";
      } else {
        scored.themDelta = -state.bid.high;
        scored.made = false;
        scored.outcome = "auto-set";
      }
    }
    state.scores.us += scored.usDelta;
    state.scores.them += scored.themDelta;
    const match = resolveMatchWinner({
      usScore: state.scores.us,
      themScore: state.scores.them,
      target: state.settings.matchTarget,
      bidderIsUs
    });
    state.handResult = {
      ...scored,
      usMeld,
      themMeld,
      usTricks: state.trickPts.us,
      themTricks: state.trickPts.them,
      bidAmount: state.bid.high,
      bidderIsUs,
      bidderSeat: state.bid.winner,
      autoSet: state.autoSet?.autoSet ? state.autoSet : null
    };
    state.matchResult = match.over ? match : null;
    state.phase = match.over ? "MATCH_OVER" : "HAND_OVER";
  }

  function continueAfterHand() {
    if (state.phase === "MATCH_OVER") {
      startMatch();
      return;
    }
    if (state.phase === "HAND_OVER") startHand();
  }

  function runAiIfNeeded() {
    if (state.phase === "BIDDING" && state.bid.turn !== 0 && !state.bid.passed[state.bid.turn]) {
      const seat = state.bid.turn;
      const action = chooseAiBid({
        hand: state.hands[seat],
        seat,
        bid: state.bid,
        minBid: state.settings.minBid
      });
      submitBid(seat, action);
      return { type: "bid", seat, action };
    }
    if (state.phase === "TRUMP_SELECT" && state.bid.winner !== 0) {
      const suit = chooseAiTrump(state.hands[state.bid.winner]);
      declareTrump(suit);
      return { type: "trump", suit };
    }
    if (state.phase === "TRICK_PLAY" && state.turn !== 0) {
      const seat = state.turn;
      const idx = chooseAiPlay({
        hand: state.hands[seat],
        seat,
        trick: state.trick,
        trump: state.trump,
        legality: state.settings.trickLegality,
        bidWinner: state.bid.winner,
        playedCards: state.playedCards,
        hands: state.hands
      });
      playCard(seat, idx);
      return { type: "play", seat, idx };
    }
    return null;
  }

  function estimatedMeldForHuman() {
    if (state.melds[0]) return state.melds[0].total;
    return bestSuitEvaluation(state.hands[0]).meld;
  }

  return {
    state,
    startMatch,
    startHand,
    finishDealing,
    submitBid,
    declareTrump,
    selectTrump: declareTrump,
    marriagesFor,
    startTrickPlay,
    applyAutoSet,
    playCard,
    playCardById,
    resolveTrick,
    continueAfterHand,
    runAiIfNeeded,
    legalFor,
    queueSettings,
    applyPendingSettings,
    estimatedMeldForHuman
  };
}
