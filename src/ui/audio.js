let ctx = null;
let muted = false;

function getCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}

export function setMuted(value) {
  muted = Boolean(value);
}

export function isMuted() {
  return muted;
}

function tone({ freq, dur = 0.12, type = "sine", gain = 0.05, slide = 0 }) {
  if (muted) return;
  const audio = getCtx();
  if (!audio) return;
  const now = audio.currentTime;
  const osc = audio.createOscillator();
  const g = audio.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), now + dur);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.exponentialRampToValueAtTime(gain, now + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(g);
  g.connect(audio.destination);
  osc.start(now);
  osc.stop(now + dur + 0.02);
}

function noiseBurst(dur = 0.06, gain = 0.04) {
  if (muted) return;
  const audio = getCtx();
  if (!audio) return;
  const buffer = audio.createBuffer(1, Math.floor(audio.sampleRate * dur), audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = audio.createBufferSource();
  const g = audio.createGain();
  const filter = audio.createBiquadFilter();
  filter.type = "highpass";
  filter.frequency.value = 1200;
  src.buffer = buffer;
  g.gain.value = gain;
  src.connect(filter);
  filter.connect(g);
  g.connect(audio.destination);
  src.start();
}

export const sfx = {
  unlock() {
    getCtx();
  },
  cardFlick() {
    noiseBurst(0.05, 0.035);
    tone({ freq: 420, dur: 0.05, type: "triangle", gain: 0.02, slide: -80 });
  },
  deal() {
    noiseBurst(0.04, 0.025);
  },
  bidChime() {
    tone({ freq: 660, dur: 0.12, type: "sine", gain: 0.045 });
    setTimeout(() => tone({ freq: 880, dur: 0.16, type: "sine", gain: 0.04 }), 70);
  },
  pass() {
    tone({ freq: 320, dur: 0.1, type: "triangle", gain: 0.03, slide: 80 });
  },
  trickWin() {
    tone({ freq: 520, dur: 0.1, type: "square", gain: 0.025 });
    setTimeout(() => tone({ freq: 780, dur: 0.14, type: "triangle", gain: 0.03 }), 80);
  },
  fanfare() {
    [523, 659, 784, 1046].forEach((f, i) => {
      setTimeout(() => tone({ freq: f, dur: 0.22, type: "sine", gain: 0.05 }), i * 110);
    });
  },
  setHorn() {
    tone({ freq: 220, dur: 0.28, type: "sawtooth", gain: 0.03, slide: -60 });
  }
};
