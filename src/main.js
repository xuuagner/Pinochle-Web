import { createGame } from "./engine/game.js";
import {
  CARD_POINTS,
  LEGALITY_MODES,
  SAVE_RULES,
  SEAT_FULL,
  SEAT_IDS,
  SEAT_NAMES,
  SUIT_META,
  SUITS
} from "./engine/constants.js";
import { MAX_TRICK_POINTS } from "./game/scoring.js";
import { sfx, setMuted } from "./ui/audio.js";
import { loadSettings, loadStats, resetStats, saveSettings, saveStats, winRate } from "./ui/storage.js";

const settings = loadSettings();
let stats = loadStats();
setMuted(settings.muted);

const game = createGame(settings);
const { state } = game;

const els = {
  scoreUs: document.getElementById("score-us"),
  scoreThem: document.getElementById("score-them"),
  target: document.getElementById("target-label"),
  contract: document.getElementById("contract-chip"),
  banner: document.getElementById("status-banner"),
  trickCounter: document.getElementById("trick-counter"),
  action: document.getElementById("action-box"),
  hand: document.getElementById("hand-cards"),
  handInfo: document.getElementById("hand-info"),
  lastTrickBtn: document.getElementById("btn-last-trick"),
  meldBtn: document.getElementById("btn-meld"),
  muteBtn: document.getElementById("btn-mute"),
  muteMenuBtn: document.getElementById("btn-mute-menu"),
  menuBtn: document.getElementById("btn-menu"),
  menuPanel: document.getElementById("top-menu-panel"),
  modal: document.getElementById("modal-backdrop"),
  modalTitle: document.getElementById("modal-title"),
  modalBody: document.getElementById("modal-body"),
  modalClose: document.getElementById("modal-close"),
  drawer: document.getElementById("settings-drawer")
};

let loopTimer = null;
let modalLock = false;
let onModalClose = null;
let lastDealNonce = 0;
let pendingSweep = false;

function teamMeld(team) {
  if (!state.melds[0]) return 0;
  return team === "us" ? state.melds[0].total + state.melds[2].total : state.melds[1].total + state.melds[3].total;
}

function cardEl(card, { playable = false, selected = false, illegal = false, mini = false, anim = "" } = {}) {
  const meta = SUIT_META[card.suit];
  const div = document.createElement("div");
  div.className = [
    "card",
    meta.color,
    state.trump && card.suit === state.trump ? "trump" : "",
    playable ? "playable" : "",
    selected ? "selected" : "",
    illegal ? "illegal" : "",
    mini ? "mini" : "",
    anim
  ]
    .filter(Boolean)
    .join(" ");
  div.dataset.cardId = String(card.id);
  div.innerHTML = `
    <div class="corner"><span>${card.rank}</span><span>${meta.symbol}</span></div>
    <div class="center-pip">${meta.symbol}</div>
    ${CARD_POINTS[card.rank] ? `<div class="pt-badge">+1</div>` : ""}
  `;
  return div;
}

function showModal(title, html, btn = "Continue", onClose = null) {
  modalLock = true;
  els.modalTitle.textContent = title;
  els.modalBody.innerHTML = html;
  els.modalClose.textContent = btn;
  onModalClose = onClose;
  els.modal.hidden = false;
}

function hideModal() {
  els.modal.hidden = true;
  modalLock = false;
  const cb = onModalClose;
  onModalClose = null;
  if (cb) cb();
  schedule();
}

function meldHTML() {
  if (!state.melds[0]) return "<p>Meld is declared after trump is named.</p>";
  const usMeld = teamMeld("us");
  const themMeld = teamMeld("them");
  const saveNote = (meld, tricks) => {
    if (state.settings.saveRule === "meld-saves-tricks") {
      return meld >= 20
        ? `<span class="badge-save">SAVED — 20+ meld keeps trick points</span>`
        : `<span class="badge-nosave">NOT SAVED — under 20 meld, tricks will not count</span>`;
    }
    if (state.settings.saveRule === "tricks-save-meld") {
      return tricks >= 20
        ? `<span class="badge-save">On track if this team reaches 20 trick points</span>`
        : `<span class="badge-nosave">Needs 20 trick points to save meld</span>`;
    }
    return `<span class="badge-save">No save rule — meld and tricks both count</span>`;
  };
  const seatBlock = (idx) => {
    const m = state.melds[idx];
    const list = m.items.length ? m.items.map((it) => `${it.label} (+${it.pts})`).join(", ") : "No meld";
    return `<p><strong>${SEAT_FULL[idx]}:</strong> ${m.total} pts — <em>${list}</em></p>`;
  };
  const bidderTeam = state.bid.winner % 2 === 0 ? "US" : "THEM";
  const bidderMeld = bidderTeam === "US" ? usMeld : themMeld;
  return `
    <div class="meld-list">${seatBlock(0)}${seatBlock(2)}
      <p><strong>US meld ${usMeld}</strong> · ${saveNote(usMeld, state.trickPts.us)}</p>
    </div>
    <div class="meld-list">${seatBlock(1)}${seatBlock(3)}
      <p><strong>THEM meld ${themMeld}</strong> · ${saveNote(themMeld, state.trickPts.them)}</p>
    </div>
    <p><strong>Contract:</strong> ${SEAT_FULL[state.bid.winner]} bid <strong>${state.bid.high}</strong> (${bidderTeam}).
    Trump ${SUIT_META[state.trump].name} ${SUIT_META[state.trump].symbol}.
    Bidding team starts with ${bidderMeld} meld toward ${state.bid.high}.</p>
  `;
}

function rulesHTML() {
  return `
    <div class="rules-block">
      <p><strong>Deck:</strong> 80 cards — four copies of A, 10, K, Q, J in every suit. All 80 cards are dealt evenly: 20 to each player. There is no kitty or widow.</p>
      <p><strong>Auction:</strong> Minimum bid is ${state.settings.minBid}. Players may bid even with no marriage in hand. If everyone passes, the dealer takes the minimum.</p>
      <p><strong>Trump:</strong> The bid winner declares trump by laying down their first marriage (King + Queen of the same suit). If they hold more than one marriage, they choose which K+Q to lay down first. If they hold no marriage, they name a trump suit with no lay-down. The laid-down marriage still counts once in meld.</p>
      <p><strong>No passing:</strong> There is no 4-card pass. After trump, meld is scored from the original 20-card hands.</p>
      <p><strong>Auto-set:</strong> After meld, if the bidding team cannot cover <code>bid − team meld</code> with the ${MAX_TRICK_POINTS} available trick points, or cannot meet the active save rule, they are set immediately for −bid.</p>
      <p><strong>Counters:</strong> Every Ace, 10, and King is 1 point (48). Last trick is worth 2. Total ${MAX_TRICK_POINTS} trick points.</p>
      <p><strong>Match:</strong> First partnership to ${state.settings.matchTarget} wins. If both cross on the same hand, the bidding team wins.</p>
    </div>
    <div class="rules-block">
      <p><strong>Meld (double deck):</strong></p>
      <p>Trump run A-10-K-Q-J: 15 / 150 / 300 / 450. Extra trump marriage: 4. Side marriage: 2.</p>
      <p>Pinochle Q♠+J♦: 4 / 30 / 60 / 90.</p>
      <p>Aces around 10/100/200/300 · Kings 8/80/160/240 · Queens 6/60/120/180 · Jacks 4/40/80/120.</p>
    </div>
    <div class="rules-block">
      <p><strong>Active house rules:</strong> ${SAVE_RULES[state.settings.saveRule]} · ${LEGALITY_MODES[state.settings.trickLegality]}.</p>
      <p>Strict play: follow suit and beat the lead if you can; if void, trump; over-trump if you can. Over-trump only: follow suit with any card of that suit; you must still trump when void and over-trump when able.</p>
      <p>The original single-file prototype remains in <code>double_deck_pinochle.html</code>.</p>
    </div>
  `;
}

function statsHTML() {
  return `
    <div class="stats-grid">
      <div class="stat-tile">Matches played<b>${stats.matchesPlayed}</b></div>
      <div class="stat-tile">Wins<b>${stats.wins}</b></div>
      <div class="stat-tile">Win rate<b>${winRate(stats)}%</b></div>
      <div class="stat-tile">Highest hand meld<b>${stats.highestHandMeld}</b></div>
      <div class="stat-tile">Highest bid made<b>${stats.highestBidMade}</b></div>
    </div>
    <p style="margin-top:10px;"><button type="button" id="btn-reset-stats">Reset Stats</button></p>
  `;
}

function lastTrickHTML() {
  const lt = state.lastTrick;
  if (!lt) return "<p>No trick has been completed yet.</p>";
  const cards = lt.plays
    .map(
      (p) => `<figure>${cardEl(p.card, { mini: true }).outerHTML}<figcaption>${SEAT_NAMES[p.seat]}</figcaption></figure>`
    )
    .join("");
  return `
    <p>Trick ${lt.trickNumber}: <strong>${SEAT_FULL[lt.winner]}</strong> won ${lt.pts} point${lt.pts === 1 ? "" : "s"}${
      lt.lastTrickBonus ? " (includes +2 for last trick)" : ""
    }.</p>
    <div class="last-trick-row">${cards}</div>
  `;
}

function handSummaryHTML() {
  const r = state.handResult;
  const bidder = r.bidderIsUs ? "US" : "THEM";
  const madeText = r.autoSet
    ? `${bidder} was automatically set on the ${r.bidAmount} bid.`
    : r.made
      ? `${bidder} made the ${r.bidAmount} bid.`
      : `${bidder} was set on the ${r.bidAmount} bid.`;
  const autoSetBlock = r.autoSet
    ? `<div class="autoset-banner">
        <p><strong>Automatic set.</strong> ${r.autoSet.detail}</p>
        <p>Bid <strong>${r.bidAmount}</strong> · Bidding-team meld <strong>${r.bidderIsUs ? r.usMeld : r.themMeld}</strong> · Trick points needed <strong>${r.autoSet.needed}</strong> · Max available <strong>${r.autoSet.maxTrickPoints}</strong>.</p>
        <p>Penalty: <strong>−${r.bidAmount}</strong>. Defenders keep meld according to the active save rule.</p>
      </div>`
    : "";
  const saveLine = (side, meld, tricks) => {
    if (state.settings.saveRule === "meld-saves-tricks") {
      return side.saved ? "meld saved tricks" : "meld under 20 — tricks wiped";
    }
    if (state.settings.saveRule === "tricks-save-meld") {
      return side.saved ? "tricks saved meld" : "under 20 tricks — meld wiped";
    }
    return "no save rule";
  };
  let matchLine = "";
  if (state.matchResult) {
    matchLine =
      state.matchResult.winner === "us"
        ? `<p class="badge-save"><strong>US wins the match!</strong></p>`
        : `<p class="badge-nosave"><strong>THEM wins the match.</strong></p>`;
  }
  return `
    ${autoSetBlock}
    <p style="color:var(--gold);font-weight:700;">${madeText}</p>
    <div class="meld-list">
      <p><strong>US</strong> meld ${r.usMeld}, tricks ${r.usTricks} → counted ${r.us.effectiveMeld} + ${r.us.effectiveTricks} (${saveLine(r.us)})</p>
      <p>Hand ${r.usDelta >= 0 ? "+" : ""}${r.usDelta} · Match ${state.scores.us} / ${state.settings.matchTarget}</p>
    </div>
    <div class="meld-list">
      <p><strong>THEM</strong> meld ${r.themMeld}, tricks ${r.themTricks} → counted ${r.them.effectiveMeld} + ${r.them.effectiveTricks} (${saveLine(r.them)})</p>
      <p>Hand ${r.themDelta >= 0 ? "+" : ""}${r.themDelta} · Match ${state.scores.them} / ${state.settings.matchTarget}</p>
    </div>
    ${matchLine}
  `;
}

function renderBacks(id, count) {
  const el = document.getElementById(id);
  const n = Math.min(8, Math.max(0, Math.ceil(count / 3)));
  el.innerHTML = Array.from({ length: n }, () => "<i></i>").join("");
}

function seatBadges(seat) {
  const bits = [];
  if (state.bid.winner === seat) bits.push(`<span class="badge">Bid ${state.bid.high}</span>`);
  if (state.trump && state.bid.winner === seat) {
    bits.push(`<span class="badge">Trump ${SUIT_META[state.trump].symbol}</span>`);
  }
  if (state.dealer === seat) bits.push(`<span class="badge">Dealer</span>`);
  if (state.melds[seat]) bits.push(`<span class="badge">Meld ${state.melds[seat].total}</span>`);
  return bits.join("");
}

function renderSeats() {
  for (let i = 1; i <= 3; i++) {
    const id = SEAT_IDS[i];
    const seatEl = document.getElementById(`seat-${id}`);
    const active =
      (state.phase === "BIDDING" && state.bid.turn === i) ||
      (state.phase === "TRICK_PLAY" && state.turn === i) ||
      (state.phase === "TRUMP_SELECT" && state.bid.winner === i);
    seatEl.classList.toggle("active-turn", active);
    document.getElementById(`meta-${id}`).textContent = `${state.hands[i].length} cards`;
    document.getElementById(`badges-${id}`).innerHTML = seatBadges(i);
    renderBacks(`backs-${id}`, state.hands[i].length);
  }
  document.getElementById("badges-south").innerHTML = seatBadges(0);
  document.getElementById("hand-area").classList.toggle(
    "active-turn",
    (state.phase === "BIDDING" && state.bid.turn === 0) || (state.phase === "TRICK_PLAY" && state.turn === 0)
  );
}

function renderTrick() {
  for (let i = 0; i < 4; i++) {
    const slot = document.getElementById(`slot-${SEAT_IDS[i]}`);
    const play = state.trick.find((p) => p.seat === i);
    const shown = slot.querySelector(".card");
    if (play && shown?.dataset.cardId === String(play.card.id)) continue;
    slot.innerHTML = "";
    if (play) slot.appendChild(cardEl(play.card, { mini: true, anim: "played-anim" }));
    else slot.innerHTML = `<span>${SEAT_NAMES[i]}</span>`;
  }
}

function groupedHand(hand) {
  const order = state.trump ? [state.trump, ...SUITS.filter((s) => s !== state.trump)] : SUITS;
  return order
    .map((suit) => ({ suit, cards: hand.map((card, idx) => ({ card, idx })).filter((x) => x.card.suit === suit) }))
    .filter((g) => g.cards.length);
}

function renderHand() {
  const legal =
    state.phase === "TRICK_PLAY" && state.turn === 0 ? new Set(game.legalFor(0)) : null;
  const dealing = state.phase === "DEALING" && state.dealNonce !== lastDealNonce;

  els.hand.innerHTML = "";
  let handZ = 1;
  groupedHand(state.hands[0]).forEach((group) => {
    const wrap = document.createElement("div");
    wrap.className = "suit-group";
    wrap.dataset.suit = group.suit;
    group.cards.forEach(({ card, idx }) => {
      const playable = Boolean(legal && legal.has(idx));
      const illegal = Boolean(legal && !legal.has(idx));
      const node = cardEl(card, {
        playable,
        selected: state.selectedIds.has(card.id),
        illegal,
        anim: dealing ? "dealing" : ""
      });
      if (dealing) node.style.animationDelay = `${idx * 28}ms`;
      node.style.zIndex = String(handZ++);
      if (playable) {
        node.addEventListener("click", () => {
          sfx.unlock();
          if (state.phase === "TRICK_PLAY" && state.turn === 0) {
            if (game.playCardById(0, card.id)) {
              sfx.cardFlick();
              render();
              schedule();
            }
          }
        });
      }
      wrap.appendChild(node);
    });
    els.hand.appendChild(wrap);
  });
  if (dealing) lastDealNonce = state.dealNonce;
  fitHandLayout();
}

function resetHandLayout(area) {
  area.classList.remove("hand-fan");
  area.style.gap = "";
  for (const group of area.querySelectorAll(".suit-group")) {
    group.style.marginLeft = "";
    for (const card of group.querySelectorAll(".card")) {
      card.style.marginLeft = "";
    }
  }
}

function fitHandLayout() {
  const area = els.hand;
  const groups = [...area.querySelectorAll(".suit-group")];
  const cards = [...area.querySelectorAll(".card")];
  if (!groups.length || !cards.length) return;

  resetHandLayout(area);

  const styles = getComputedStyle(area);
  const avail =
    area.clientWidth - parseFloat(styles.paddingLeft || "0") - parseFloat(styles.paddingRight || "0");
  if (avail <= 0) return;
  if (area.scrollWidth <= area.clientWidth + 1) return;

  const cardW = cards[0].offsetWidth;
  const n = cards.length;
  const minPeek = Math.max(12, Math.round(cardW * 0.34));
  let suitGap = groups.length > 1 ? 4 : 0;
  let step = (avail - cardW - suitGap * (groups.length - 1)) / Math.max(1, n - 1);
  if (step < minPeek) {
    suitGap = 0;
    step = (avail - cardW) / Math.max(1, n - 1);
  }
  step = Math.max(11, step);

  area.classList.add("hand-fan");
  area.style.gap = "0px";
  groups.forEach((group, gi) => {
    const groupCards = [...group.querySelectorAll(".card")];
    if (gi > 0) group.style.marginLeft = `${step - cardW + suitGap}px`;
    groupCards.forEach((card, i) => {
      card.style.marginLeft = i === 0 ? "0px" : `${step - cardW}px`;
    });
  });
}

function bidButtons() {
  const minNext = state.bid.high < state.settings.minBid ? state.settings.minBid : state.bid.high + 1;
  const options = [
    { label: `+1 · ${minNext}`, value: minNext },
    { label: `+5 · ${Math.max(minNext, (state.bid.high < state.settings.minBid ? state.settings.minBid : state.bid.high) + 5)}`, value: Math.max(minNext, (state.bid.high < state.settings.minBid ? state.settings.minBid : state.bid.high) + 5) },
    { label: `+10 · ${Math.max(minNext, (state.bid.high < state.settings.minBid ? state.settings.minBid : state.bid.high) + 10)}`, value: Math.max(minNext, (state.bid.high < state.settings.minBid ? state.settings.minBid : state.bid.high) + 10) }
  ];
  const seen = new Set();
  for (const opt of options) {
    if (seen.has(opt.value)) continue;
    seen.add(opt.value);
    const btn = document.createElement("button");
    btn.className = "primary";
    btn.type = "button";
    btn.textContent = opt.label;
    btn.addEventListener("click", () => {
      sfx.unlock();
      if (game.submitBid(0, opt.value)) {
        sfx.bidChime();
        render();
        schedule();
      }
    });
    els.action.appendChild(btn);
  }
  const pass = document.createElement("button");
  pass.type = "button";
  pass.textContent = "Pass";
  pass.addEventListener("click", () => {
    sfx.unlock();
    if (game.submitBid(0, "PASS")) {
      render();
      schedule();
    }
  });
  els.action.appendChild(pass);
}

function renderActions() {
  els.action.innerHTML = "";
  els.banner.classList.toggle("banner-nowrap", state.phase === "BIDDING");
  if (state.phase === "DEALING") {
    els.banner.textContent = "Dealing 20 cards to each seat…";
    els.action.innerHTML = "<span>Shuffling the double deck</span>";
    return;
  }
  if (state.phase === "BIDDING") {
    const last = state.bid.history[state.bid.history.length - 1] || `Opening bid · minimum ${state.settings.minBid}`;
    els.banner.textContent = `Bidding — ${last}`;
    if (state.bid.turn === 0 && !state.bid.passed[0]) bidButtons();
    else els.action.innerHTML = `<span>Waiting for ${SEAT_FULL[state.bid.turn]} to bid…</span>`;
    return;
  }
  if (state.phase === "TRUMP_SELECT") {
    const marriages = game.marriagesFor(state.bid.winner);
    els.banner.textContent = `${SEAT_FULL[state.bid.winner]} won the bid at ${state.bid.high}`;
    if (state.bid.winner === 0) {
      if (marriages.length) {
        els.action.innerHTML = "<span>Lay down your first marriage to declare trump:</span>";
        for (const m of marriages) {
          const btn = document.createElement("button");
          btn.className = "primary";
          btn.type = "button";
          btn.textContent = `K${SUIT_META[m.suit].symbol} Q${SUIT_META[m.suit].symbol} · ${SUIT_META[m.suit].name}`;
          btn.addEventListener("click", () => {
            game.declareTrump(m.suit);
            sfx.bidChime();
            render();
            schedule();
          });
          els.action.appendChild(btn);
        }
      } else {
        els.action.innerHTML = "<span>No marriage in hand — name trump:</span>";
        for (const s of SUITS) {
          const btn = document.createElement("button");
          btn.className = "primary";
          btn.type = "button";
          btn.textContent = `${SUIT_META[s].name} ${SUIT_META[s].symbol}`;
          btn.addEventListener("click", () => {
            game.declareTrump(s);
            sfx.bidChime();
            render();
            schedule();
          });
          els.action.appendChild(btn);
        }
      }
    } else {
      els.action.innerHTML = marriages.length
        ? `<span>${SEAT_FULL[state.bid.winner]} is laying down a marriage to declare trump…</span>`
        : `<span>${SEAT_FULL[state.bid.winner]} has no marriage and is naming trump…</span>`;
    }
    return;
  }
  if (state.phase === "MELD_SHOW") {
    els.banner.textContent = `Meld declared · Trump ${SUIT_META[state.trump].name}`;
    els.action.innerHTML = "<span>Review meld, then start trick play.</span>";
    return;
  }
  if (state.phase === "TRICK_PLAY" || state.phase === "TRICK_RESOLVE") {
    els.banner.textContent =
      state.phase === "TRICK_RESOLVE"
        ? "Trick complete"
        : state.turn === 0
          ? "Your turn — play a gold-highlighted card"
          : `Trick ${state.trickNumber}/20 — ${SEAT_FULL[state.turn]} to play`;
    els.action.innerHTML = `<span>Trump ${SUIT_META[state.trump].symbol} · ${SAVE_RULES[state.settings.saveRule]}</span>`;
    return;
  }
  if (state.phase === "HAND_OVER" || state.phase === "MATCH_OVER") {
    els.banner.textContent = state.phase === "MATCH_OVER" ? "Match complete" : "Hand complete";
  }
}

function render() {
  els.scoreUs.textContent = String(state.scores.us);
  els.scoreThem.textContent = String(state.scores.them);
  els.target.textContent = String(state.settings.matchTarget);
  const bidTxt = state.bid.winner === -1 ? "—" : `${SEAT_NAMES[state.bid.winner]} ${state.bid.high}`;
  const trumpTxt = state.trump ? `${SUIT_META[state.trump].name} ${SUIT_META[state.trump].symbol}` : "—";
  els.contract.textContent = `Bid ${bidTxt} · Trump ${trumpTxt}`;
  els.trickCounter.textContent = `Trick ${Math.min(state.trickNumber, 20)} / 20 · US ${state.trickPts.us} · THEM ${state.trickPts.them}`;
  els.handInfo.textContent = `${state.hands[0].length} cards · ${state.melds[0] ? "Meld" : "Est. meld"} ${game.estimatedMeldForHuman()}`;
  els.lastTrickBtn.disabled = !state.lastTrick;
  els.meldBtn.disabled = !state.melds[0];
  const muteLabel = settings.muted ? "Sound Off" : "Sound On";
  const mutePressed = settings.muted ? "true" : "false";
  els.muteBtn.textContent = muteLabel;
  els.muteBtn.setAttribute("aria-pressed", mutePressed);
  if (els.muteMenuBtn) {
    els.muteMenuBtn.textContent = muteLabel;
    els.muteMenuBtn.setAttribute("aria-pressed", mutePressed);
  }
  renderSeats();
  renderTrumpLaydown();
  renderTrick();
  renderActions();
  renderHand();
}

function renderTrumpLaydown() {
  const box = document.getElementById("trump-laydown");
  const decl = state.trumpDeclaration;
  if (!decl) {
    box.hidden = true;
    box.innerHTML = "";
    return;
  }
  box.hidden = false;
  if (decl.fromMarriage && decl.cards.length === 2) {
    box.innerHTML = `<div class="laydown-label">${SEAT_FULL[decl.seat]} laid down the first marriage · Trump ${SUIT_META[decl.suit].name} ${SUIT_META[decl.suit].symbol}</div>
      <div class="laydown-cards">${decl.cards.map((c) => cardEl(c, { mini: true }).outerHTML).join("")}</div>`;
  } else {
    box.innerHTML = `<div class="laydown-label">${SEAT_FULL[decl.seat]} named trump ${SUIT_META[decl.suit].name} ${SUIT_META[decl.suit].symbol} · no marriage to lay down</div>`;
  }
}

function recordHandStats() {
  const usMeld = teamMeld("us");
  if (usMeld > stats.highestHandMeld) stats.highestHandMeld = usMeld;
  if (state.handResult?.made && state.handResult.bidderIsUs && state.bid.high > stats.highestBidMade) {
    stats.highestBidMade = state.bid.high;
  }
  saveStats(stats);
}

function recordMatchStats() {
  stats.matchesPlayed += 1;
  if (state.matchResult?.winner === "us") stats.wins += 1;
  saveStats(stats);
}

function afterMeldModal() {
  const auto = state.autoSet?.autoSet;
  showModal(
    `Meld Declared — ${SUIT_META[state.trump].name} ${SUIT_META[state.trump].symbol}`,
    meldHTML() +
      (auto
        ? `<div class="autoset-banner"><p><strong>Automatic set pending.</strong> ${state.autoSet.detail}</p></div>`
        : ""),
    auto ? "Show Auto-Set Result" : "Start Trick Play",
    () => {
      if (auto) {
        game.startTrickPlay();
        render();
        afterHandModal();
        return;
      }
      game.startTrickPlay();
      render();
      schedule();
    }
  );
}

function afterHandModal() {
  recordHandStats();
  if (state.matchResult) {
    recordMatchStats();
    if (state.matchResult.winner === "us") sfx.fanfare();
    else sfx.setHorn();
  } else if (state.handResult?.made && state.handResult.bidderIsUs) {
    sfx.trickWin();
  }
  showModal(
    state.handResult?.autoSet
      ? "Automatic Set"
      : state.phase === "MATCH_OVER"
        ? "Match Complete"
        : "Hand Scoring",
    handSummaryHTML(),
    state.phase === "MATCH_OVER" ? "Start New Match" : "Deal Next Hand",
    () => {
      game.continueAfterHand();
      render();
      schedule();
    }
  );
}

function schedule() {
  clearTimeout(loopTimer);
  if (modalLock) return;

  if (state.phase === "DEALING") {
    loopTimer = setTimeout(() => {
      game.finishDealing();
      render();
      schedule();
    }, 720);
    return;
  }

  if (state.phase === "MELD_SHOW") {
    afterMeldModal();
    return;
  }

  if (state.phase === "TRICK_RESOLVE") {
    loopTimer = setTimeout(() => {
      document.querySelectorAll(".trick-slot .card").forEach((c) => c.classList.add("sweep"));
      pendingSweep = true;
      loopTimer = setTimeout(() => {
        const result = game.resolveTrick();
        pendingSweep = false;
        if (result) sfx.trickWin();
        render();
        if (state.phase === "HAND_OVER" || state.phase === "MATCH_OVER") afterHandModal();
        else schedule();
      }, 380);
    }, 620);
    return;
  }

  const aiPhases = ["BIDDING", "TRUMP_SELECT", "TRICK_PLAY"];
  if (aiPhases.includes(state.phase)) {
    const humanTurn =
      (state.phase === "BIDDING" && state.bid.turn === 0 && !state.bid.passed[0]) ||
      (state.phase === "TRUMP_SELECT" && state.bid.winner === 0) ||
      (state.phase === "TRICK_PLAY" && state.turn === 0);
    if (!humanTurn) {
      loopTimer = setTimeout(() => {
        const ev = game.runAiIfNeeded();
        if (ev?.type === "bid" && ev.action !== "PASS") sfx.bidChime();
        if (ev?.type === "play" || ev?.type === "trump") sfx.cardFlick();
        render();
        if (state.phase === "MELD_SHOW") afterMeldModal();
        else schedule();
      }, 560);
    }
  }
}

function persistSettingsFromForm() {
  settings.matchTarget = Number(document.getElementById("set-target").value);
  settings.minBid = Number(document.getElementById("set-minbid").value);
  settings.saveRule = document.getElementById("set-save").value;
  settings.trickLegality = document.getElementById("set-legal").value;
  settings.muted = document.getElementById("set-mute").checked;
  saveSettings(settings);
  setMuted(settings.muted);
  game.queueSettings(settings);
  if (["IDLE", "HAND_OVER", "MATCH_OVER", "DEALING"].includes(state.phase)) {
    game.applyPendingSettings();
  }
}

function fillSettingsForm() {
  document.getElementById("set-target").value = String(settings.matchTarget);
  document.getElementById("set-minbid").value = String(settings.minBid);
  document.getElementById("set-save").value = settings.saveRule;
  document.getElementById("set-legal").value = settings.trickLegality;
  document.getElementById("set-mute").checked = settings.muted;
}

function closeTopMenu() {
  if (!els.menuPanel || !els.menuBtn) return;
  els.menuPanel.hidden = true;
  els.menuBtn.setAttribute("aria-expanded", "false");
}

function toggleTopMenu() {
  if (!els.menuPanel || !els.menuBtn) return;
  const open = els.menuPanel.hidden;
  els.menuPanel.hidden = !open;
  els.menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
}

function openRules() {
  closeTopMenu();
  showModal("Rules & Meld Reference", rulesHTML(), "Close");
}

function bindStatsReset() {
  document.getElementById("btn-reset-stats")?.addEventListener("click", () => {
    stats = resetStats();
    els.modalBody.innerHTML = statsHTML();
    bindStatsReset();
  });
}

function openStats() {
  closeTopMenu();
  showModal("Stats", statsHTML(), "Close");
  bindStatsReset();
}

function openSettings() {
  closeTopMenu();
  fillSettingsForm();
  els.drawer.hidden = false;
}

function toggleMute() {
  sfx.unlock();
  settings.muted = !settings.muted;
  saveSettings(settings);
  setMuted(settings.muted);
  render();
}

document.getElementById("btn-last-trick").addEventListener("click", () => {
  showModal("Last Trick", lastTrickHTML(), "Close");
});
document.getElementById("btn-meld").addEventListener("click", () => {
  showModal("Meld Breakdown", meldHTML(), "Close");
});
document.getElementById("btn-rules").addEventListener("click", openRules);
document.getElementById("btn-stats").addEventListener("click", openStats);
document.getElementById("btn-settings").addEventListener("click", openSettings);
document.getElementById("settings-close").addEventListener("click", () => {
  els.drawer.hidden = true;
});
document.getElementById("settings-apply").addEventListener("click", () => {
  persistSettingsFromForm();
  els.drawer.hidden = true;
  render();
});
document.getElementById("btn-mute").addEventListener("click", toggleMute);
els.menuBtn?.addEventListener("click", (e) => {
  e.stopPropagation();
  toggleTopMenu();
});
els.menuPanel?.addEventListener("click", (e) => {
  const action = e.target.closest("[data-menu-action]")?.dataset.menuAction;
  if (!action) return;
  if (action === "rules") openRules();
  if (action === "stats") openStats();
  if (action === "settings") openSettings();
  if (action === "mute") {
    toggleMute();
    closeTopMenu();
  }
});
document.addEventListener("click", (e) => {
  if (!els.menuPanel || els.menuPanel.hidden) return;
  if (e.target.closest("#top-menu")) return;
  closeTopMenu();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeTopMenu();
});
document.getElementById("btn-new").addEventListener("click", () => {
  closeTopMenu();
  clearTimeout(loopTimer);
  modalLock = false;
  els.modal.hidden = true;
  game.startMatch();
  render();
  schedule();
});
els.modalClose.addEventListener("click", hideModal);
els.modal.addEventListener("click", (e) => {
  if (e.target === els.modal && els.modalClose.textContent === "Close") hideModal();
});

window.addEventListener("pointerdown", () => sfx.unlock(), { once: true });
window.addEventListener("resize", () => {
  closeTopMenu();
  fitHandLayout();
});
if (typeof ResizeObserver === "function") {
  new ResizeObserver(() => fitHandLayout()).observe(els.hand);
}

game.startMatch();
render();
schedule();
