import { DEFAULT_SETTINGS } from "../engine/constants.js";

const SETTINGS_KEY = "pinochle.settings.v1";
const STATS_KEY = "pinochle.stats.v1";
const MUTE_KEY = "pinochle.muted.v1";

export const DEFAULT_STATS = {
  matchesPlayed: 0,
  wins: 0,
  highestHandMeld: 0,
  highestBidMade: 0
};

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return { ...fallback };
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return { ...fallback };
  }
}

export function loadSettings() {
  const stored = readJSON(SETTINGS_KEY, DEFAULT_SETTINGS);
  const mutedRaw = localStorage.getItem(MUTE_KEY);
  return {
    matchTarget: [250, 350, 500].includes(Number(stored.matchTarget)) ? Number(stored.matchTarget) : 350,
    minBid: [50, 52].includes(Number(stored.minBid)) ? Number(stored.minBid) : 50,
    saveRule: ["meld-saves-tricks", "tricks-save-meld", "none"].includes(stored.saveRule)
      ? stored.saveRule
      : "meld-saves-tricks",
    trickLegality: ["strict", "overtrump-only"].includes(stored.trickLegality)
      ? stored.trickLegality
      : "strict",
    muted: mutedRaw == null ? Boolean(stored.muted) : mutedRaw === "1"
  };
}

export function saveSettings(settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  localStorage.setItem(MUTE_KEY, settings.muted ? "1" : "0");
}

export function loadStats() {
  return readJSON(STATS_KEY, DEFAULT_STATS);
}

export function saveStats(stats) {
  localStorage.setItem(STATS_KEY, JSON.stringify(stats));
}

export function resetStats() {
  saveStats({ ...DEFAULT_STATS });
  return { ...DEFAULT_STATS };
}

export function winRate(stats) {
  if (!stats.matchesPlayed) return 0;
  return Math.round((stats.wins / stats.matchesPlayed) * 1000) / 10;
}
