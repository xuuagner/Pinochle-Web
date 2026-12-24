import { CARD_POINTS, RANK_POWER, teamOf } from "../engine/constants.js";
import { getLegalCardIndices, getTrickWinner } from "../engine/legality.js";

function isCounter(card) {
  return CARD_POINTS[card.rank] > 0;
}

function wouldWin(trick, seat, card, trump) {
  return getTrickWinner([...trick, { seat, card }], trump).seat === seat;
}

function cheapestWinner(hand, legal, trick, seat, trump) {
  const winners = legal.filter((i) => wouldWin(trick, seat, hand[i], trump));
  if (!winners.length) return null;
  winners.sort((a, b) => {
    const aTrump = hand[a].suit === trump ? 1 : 0;
    const bTrump = hand[b].suit === trump ? 1 : 0;
    if (aTrump !== bTrump) return aTrump - bTrump;
    return RANK_POWER[hand[a].rank] - RANK_POWER[hand[b].rank];
  });
  return winners[0];
}

function lowestNonCounter(hand, legal, trump) {
  const non = legal.filter((i) => !isCounter(hand[i]));
  const pool = non.length ? non : legal;
  pool.sort((a, b) => {
    const aTen = hand[a].rank === "10" ? 1 : 0;
    const bTen = hand[b].rank === "10" ? 1 : 0;
    if (aTen !== bTen) return aTen - bTen;
    const aTrump = hand[a].suit === trump ? 1 : 0;
    const bTrump = hand[b].suit === trump ? 1 : 0;
    if (aTrump !== bTrump) return aTrump - bTrump;
    return RANK_POWER[hand[a].rank] - RANK_POWER[hand[b].rank];
  });
  return pool[0];
}

function bestCounterFeed(hand, legal, trump) {
  const counters = legal.filter((i) => isCounter(hand[i]) && hand[i].suit !== trump);
  if (!counters.length) return null;
  counters.sort((a, b) => {
    const rankScore = (c) => (c.rank === "A" ? 3 : c.rank === "10" ? 2 : 1);
    return rankScore(hand[b]) - rankScore(hand[a]);
  });
  return counters[0];
}

function trumpRemainingEstimate(playedCards, trump) {
  const played = playedCards.filter((c) => c.suit === trump).length;
  return Math.max(0, 20 - played);
}

/**
 * Smarter trick play: pull trump as bidding team, cash side Aces,
 * feed counters to a locked partner, slough J/Q and protect 10s.
 */
export function chooseAiPlay({
  hand,
  seat,
  trick,
  trump,
  legality,
  bidWinner,
  playedCards,
  hands
}) {
  const legal = getLegalCardIndices(hand, trick, trump, legality);
  if (legal.length === 1) return legal[0];

  const biddingTeam = teamOf(bidWinner) === teamOf(seat);
  const trumpLeft = trumpRemainingEstimate(playedCards, trump);
  const myTrump = hand.filter((c) => c.suit === trump).length;
  const partnerSeat = (seat + 2) % 4;
  const partnerTrump = (hands?.[partnerSeat] || []).filter((c) => c.suit === trump).length;
  const teamTrumpPower = myTrump + partnerTrump;

  if (trick.length === 0) {
    const sideAces = legal.filter((i) => hand[i].rank === "A" && hand[i].suit !== trump);
    if (sideAces.length) {
      sideAces.sort((a, b) => RANK_POWER[hand[b].rank] - RANK_POWER[hand[a].rank]);
      return sideAces[0];
    }

    if (biddingTeam && teamTrumpPower >= 8 && trumpLeft > 4) {
      const trumpLeads = legal.filter((i) => hand[i].suit === trump);
      if (trumpLeads.length) {
        trumpLeads.sort((a, b) => RANK_POWER[hand[b].rank] - RANK_POWER[hand[a].rank]);
        return trumpLeads[0];
      }
    }

    const trumpAces = legal.filter((i) => hand[i].suit === trump && hand[i].rank === "A");
    if (trumpAces.length && trumpLeft <= 6) return trumpAces[0];

    const safeLead = legal.filter((i) => hand[i].suit !== trump && !isCounter(hand[i]));
    if (safeLead.length) {
      safeLead.sort((a, b) => RANK_POWER[hand[a].rank] - RANK_POWER[hand[b].rank]);
      return safeLead[0];
    }
    return lowestNonCounter(hand, legal, trump);
  }

  const winner = getTrickWinner(trick, trump);
  const partnerWinning = teamOf(winner.seat) === teamOf(seat);
  const lastToPlay = trick.length === 3;
  const trickHasCounters = trick.some((p) => isCounter(p.card));

  if (partnerWinning && lastToPlay) {
    const feed = bestCounterFeed(hand, legal, trump);
    if (feed != null) return feed;
    return lowestNonCounter(hand, legal, trump);
  }

  if (partnerWinning && !lastToPlay) {
    const winCheap = cheapestWinner(hand, legal, trick, seat, trump);
    if (winCheap != null && trickHasCounters) return winCheap;
    return lowestNonCounter(hand, legal, trump);
  }

  const winnerIdx = cheapestWinner(hand, legal, trick, seat, trump);
  if (winnerIdx != null) {
    const winningCard = hand[winnerIdx];
    const expensive =
      winningCard.suit === trump && RANK_POWER[winningCard.rank] >= 3 && !trickHasCounters && !lastToPlay;
    if (!expensive || trickHasCounters || lastToPlay) {
      return winnerIdx;
    }
  }

  return lowestNonCounter(hand, legal, trump);
}
