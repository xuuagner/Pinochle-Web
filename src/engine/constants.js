export const SUITS = ["S", "H", "C", "D"];

export const SUIT_META = {
  S: { symbol: "♠", name: "Spades", color: "black" },
  H: { symbol: "♥", name: "Hearts", color: "red" },
  C: { symbol: "♣", name: "Clubs", color: "black" },
  D: { symbol: "♦", name: "Diamonds", color: "red" }
};

/** Rank power: A (4) > 10 (3) > K (2) > Q (1) > J (0) */
export const RANKS = ["J", "Q", "K", "10", "A"];
export const RANK_POWER = { J: 0, Q: 1, K: 2, "10": 3, A: 4 };
export const CARD_POINTS = { A: 1, "10": 1, K: 1, Q: 0, J: 0 };

export const SEAT_NAMES = ["You", "West", "Partner", "East"];
export const SEAT_FULL = ["You (South)", "West", "Partner (North)", "East"];
export const SEAT_IDS = ["south", "west", "north", "east"];

export const TEAM_US = 0;
export const TEAM_THEM = 1;

export const DEFAULT_SETTINGS = {
  matchTarget: 350,
  minBid: 50,
  saveRule: "meld-saves-tricks",
  trickLegality: "strict",
  muted: false
};

export const SAVE_RULES = {
  "meld-saves-tricks": "20+ Meld saves tricks",
  "tricks-save-meld": "20+ Trick pts saves meld",
  none: "No save rule"
};

export const LEGALITY_MODES = {
  strict: "Strict (must beat any lead suit)",
  "overtrump-only": "Must over-trump only"
};

export function teamOf(seat) {
  return seat % 2;
}

export function partnerOf(seat) {
  return (seat + 2) % 4;
}

export function teamKey(seat) {
  return teamOf(seat) === TEAM_US ? "us" : "them";
}
