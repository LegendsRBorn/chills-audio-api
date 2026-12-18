const SCALES = {
  uplift: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  phryg: [0, 1, 3, 5, 7, 8, 10]
};

const EDM_CYCLE = ["anthem", "moombah", "prog", "future", "bigroom", "bounce", "tropical", "slap"];
const MIX_POOL = ["edm", "lift", "phonk", "afro", "synthwave", "techno"];
const SYNTHS = [
  "anthem", "moombah", "prog", "future", "bigroom", "bounce", "tropical", "slap",
  "guetta", "brass", "pluck", "arp", "felt",
  "phonkCow", "afroLog", "retroWave", "melTechno"
];

const LABELS = {
  anthem: "EUPHORIC · SUPERSAW",
  moombah: "MOOMBAH · TRAP CHOP",
  prog: "FESTIVAL · PROGRESSIVE",
  future: "FUTURE BASS · WOBBLE",
  bigroom: "MAINSTAGE · BIGROOM",
  bounce: "FUTURE BOUNCE · LEAD",
  tropical: "SUNSET · TROPICAL PLUCK",
  slap: "CLUB · SLAP HOUSE",
  guetta: "STADIUM · ELECTRO",
  brass: "AFTERHOURS · ANALOG",
  pluck: "MIDNIGHT · PLUCK",
  arp: "NEON · 80s ARP",
  felt: "DEEP · FELT PIANO",
  phonkCow: "DRIFT PHONK · COWBELL",
  afroLog: "AFRO · AMAPIANO LOG DRUM",
  retroWave: "SYNTHWAVE · 80s OUTRUN",
  melTechno: "TECHNO · MELODIC DRIVE"
};

// Replace these arrays with your exact word list if you want specific names
const NAME_BANKS = {
  edm: {
    adj: ["Solar", "Electric", "Velvet", "Hyper", "Neon", "Golden", "Skyline", "Pulse", "Prism", "Wild"],
    noun: ["Horizon", "Anthem", "Mirage", "Rush", "Echo", "Wave", "Beacon", "Sky", "Flash", "Drift"]
  },
  lift: {
    adj: ["Midnight", "Concrete", "Heavy", "Cold", "Shadow", "Chrome", "Raw", "Late", "Iron", "Ghost"],
    noun: ["Boulevard", "Crown", "Pressure", "Static", "Smoke", "Theory", "District", "Vault", "Cipher", "Run"]
  },
  phonk: {
    adj: ["Tokyo", "Crimson", "Phantom", "Hollow", "Turbo", "Ashen", "Silent", "Vicious", "Night", "Rust"],
    noun: ["Drift", "Cowbell", "Katana", "Bumper", "Overdrive", "Coupe", "Shadow", "Asphalt", "Blade", "Tunnel"]
  },
  afro: {
    adj: ["Sunlit", "Warm", "Amber", "Coastal", "Lush", "Velvet", "Breezy", "Rhythm", "Island", "Pure"],
    noun: ["Groove", "Sunset", "Breeze", "Pulse", "Lagoon", "Motion", "Timber", "Vibe", "Shore", "Heat"]
  },
  synthwave: {
    adj: ["Retro", "Laser", "Chrome", "VHS", "Starlight", "Cyber", "Violet", "Outrun", "Cassette", "Analog"],
    noun: ["Highway", "Sunset", "Arcade", "Vector", "Horizon", "Dream", "Drive", "Nightfall", "Grid", "Comet"]
  },
  techno: {
    adj: ["Berlin", "Obsidian", "Static", "Sub", "Industrial", "Deep", "Kinetic", "Dark", "Endless", "Void"],
    noun: ["Warehouse", "Frequency", "Loop", "Signal", "Circuit", "Monolith", "Basement", "Pulse", "Turbine", "Phase"]
  },
  focus: {
    adj: ["Quiet", "Soft", "Paper", "Distant", "Still", "Cloud", "Warm", "Calm", "Amber", "Slow"],
    noun: ["Rain", "Study", "Window", "Garden", "Sketch", "Evening", "Breath", "Drift", "Page", "Light"]
  }
};

const MODES = {
  edm: {
    tempos: [104, 118, 126, 128, 130, 134],
    scales: ["uplift", "minor", "dorian", "phryg"],
    loops: [[5, 3, 0, 4], [0, 5, 2, 6], [0, 4, 5, 3], [0, 1, 0, 6], [3, 5, 0, 4]],
    kicks: [
      { hook: [0, 4, 8, 12], verse: [0, 4, 8, 12] },
      { hook: [0, 4, 8, 12], verse: [0, 8] },
      { hook: [0, 6, 8, 14], verse: [0, 8] }
    ],
    snares: [[4, 12], [8]],
    sw: 0.03,
    introBars: 2,
    punch: 1.38,
    duckDepth: 0.78
  },
  lift: {
    tempos: [134, 142, 148, 154],
    scales: ["dorian", "minor", "uplift"],
    loops: [[0, 5, 2, 6], [0, 5, 3, 4], [0, 3, 5, 4], [0, 6, 5, 4]],
    kicks: [
      { hook: [0, 7, 10, 14], verse: [0, 10] },
      { hook: [0, 3, 7, 10], verse: [0, 7, 10] },
      { hook: [0, 6, 10, 13], verse: [0, 6, 10] },
      { hook: [0, 4, 7, 10], verse: [0, 8, 10] }
    ],
    snares: [[8], [4, 12]],
    sw: 0.05,
    introBars: 1,
    punch: 1.25,
    duckDepth: 0.45
  },
  phonk: {
    tempos: [120, 128, 136, 145],
    scales: ["phryg", "minor"],
    loops: [[0, 1, 0, 6], [0, 5, 1, 0], [0, 1, 3, 2], [0, 6, 5, 1]],
    kicks: [
      { hook: [0, 3, 6, 10, 14], verse: [0, 6, 10] },
      { hook: [0, 7, 10, 13], verse: [0, 10] },
      { hook: [0, 4, 7, 10, 14], verse: [0, 4, 10] }
    ],
    snares: [[4, 12], [8]],
    sw: 0.02,
    introBars: 1,
    punch: 1.42,
    duckDepth: 0.62
  },
  afro: {
    tempos: [104, 108, 112, 116],
    scales: ["dorian", "uplift", "minor"],
    loops: [[0, 3, 5, 4], [5, 3, 0, 4], [0, 5, 2, 6], [3, 4, 0, 5]],
    kicks: [
      { hook: [0, 3, 8, 11], verse: [0, 8] },
      { hook: [0, 6, 10, 12], verse: [0, 6, 10] },
      { hook: [0, 4, 8, 11, 14], verse: [0, 8, 14] }
    ],
    snares: [[4, 12], [6, 14]],
    sw: 0.08,
    introBars: 2,
    punch: 1.15,
    duckDepth: 0.42
  },
  synthwave: {
    tempos: [98, 104, 108, 112],
    scales: ["minor", "dorian", "uplift"],
    loops: [[0, 5, 3, 4], [5, 3, 0, 4], [0, 6, 5, 6], [0, 3, 5, 2]],
    kicks: [
      { hook: [0, 4, 8, 12], verse: [0, 8] },
      { hook: [0, 4, 8, 12], verse: [0, 6, 10] }
    ],
    snares: [[4, 12]],
    sw: 0.02,
    introBars: 2,
    punch: 1.22,
    duckDepth: 0.56
  },
  techno: {
    tempos: [128, 130, 133, 136],
    scales: ["phryg", "minor", "dorian"],
    loops: [[0, 0, 1, 0], [0, 5, 0, 6], [0, 1, 0, 4], [0, 2, 1, 0]],
    kicks: [
      { hook: [0, 4, 8, 12], verse: [0, 4, 8, 12] },
      { hook: [0, 4, 8, 12, 14], verse: [0, 4, 8, 12] }
    ],
    snares: [[4, 12]],
    sw: 0.01,
    introBars: 2,
    punch: 1.44,
    duckDepth: 0.80
  },
  focus: {
    tempos: [86, 92, 98, 104],
    scales: ["dorian", "uplift", "minor"],
    loops: [[0, 5, 2, 6], [3, 4, 2, 5], [0, 4, 5, 3], [0, 6, 5, 6]],
    kicks: [
      { hook: [0, 7, 10], verse: [0, 10] },
      { hook: [0, 6, 10], verse: [0, 7] },
      { hook: [0, 3, 10, 14], verse: [0, 10, 14] },
      { hook: [0, 8, 10], verse: [0, 8] }
    ],
    snares: [[4, 12]],
    sw: 0.09,
    introBars: 2,
    punch: 0.85,
    duckDepth: 0.32
  }
};

const WEIGHTS = {
  edm: { tempo: [0.8, 0.9, 1.4, 1.6, 1.3, 1], scale: [1.5, 1.4, 1.2, 1.1], loop: [1.5, 1.5, 1.3, 1.2, 1.3], kick: [1.6, 1.1, 0.9], synth: [1.4, 1.4, 1.4, 1.4, 1.4, 1.4, 1.4, 1.4, 0.6, 0.3, 0.3, 0.3, 0.1, 0, 0, 0, 0] },
  lift: { tempo: [1, 1, 1, 1], scale: [1.3, 1.2, 1], loop: [1, 1, 1, 1], kick: [1, 1, 1, 1], synth: [0.2, 0.3, 0.2, 0.3, 0.2, 0.2, 0.2, 0.3, 0.3, 1.4, 1.4, 1.2, 0.8, 0, 0, 0, 0] },
  phonk: { tempo: [1, 1.3, 1.4, 1.1], scale: [1.6, 1.1], loop: [1.5, 1.3, 1.1, 1.2], kick: [1.5, 1.2, 1], synth: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0] },
  afro: { tempo: [1.1, 1.3, 1.4, 1.1], scale: [1.3, 1.4, 1.1], loop: [1.4, 1.3, 1.2, 1.2], kick: [1.4, 1.2, 1.1], synth: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0] },
  synthwave: { tempo: [1, 1.3, 1.4, 1.2], scale: [1.4, 1.2, 1.2], loop: [1.5, 1.3, 1.2, 1.1], kick: [1.5, 1.1], synth: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0.4, 0, 0.5, 0, 0, 0, 3, 0] },
  techno: { tempo: [1.2, 1.4, 1.3, 1.1], scale: [1.5, 1.3, 1], loop: [1.5, 1.3, 1.2, 1.1], kick: [1.6, 1.1], synth: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0.3, 0.4, 0, 0, 0, 0, 3] },
  focus: { tempo: [1, 1, 1, 1], scale: [1.2, 1.2, 1], loop: [1, 1, 1, 1], kick: [1, 1, 1, 1], synth: [0.1, 0.1, 0.2, 0.2, 0.1, 0.1, 0.5, 0.1, 0.1, 1.2, 1.1, 0.9, 1.5, 0, 0, 0, 0] }
};

function createRng(seed) {
  let state = (Math.abs(Number(seed) || 123456) % 2147483646) || 1;
  const next = () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
  const rnd = (a, b) => a + next() * (b - a);
  const pick = (arr) => (arr && arr.length ? arr[Math.floor(next() * arr.length)] : null);
  const weightedPick = (arr, w) => {
    const sum = w.reduce((acc, v) => acc + v, 0);
    let r = next() * sum;
    for (let i = 0; i < arr.length; i++) {
      r -= w[i];
      if (r <= 0) return i;
    }
    return arr.length - 1;
  };
  return { next, rnd, pick, weightedPick };
}

function generateTrackName(rng, mode) {
  const bank = NAME_BANKS[mode] || NAME_BANKS.edm;
  return `${rng.pick(bank.adj)} ${rng.pick(bank.noun)}`;
}

function parseSeedId(seedId = "") {
  const parts = String(seedId).split("-");
  const mode = MODES[(parts[0] || "").toLowerCase()] ? parts[0].toLowerCase() : "edm";
  const raw = parseInt(parts[1], 36) || 123456;
  const synth = SYNTHS.includes((parts[2] || "").toLowerCase()) ? parts[2].toLowerCase() : "anthem";
  return {
    seedId: seedId || `${mode.toUpperCase()}-${raw.toString(36).toUpperCase()}-${synth.toUpperCase()}`,
    mode,
    raw,
    synth
  };
}

function buildHook(rng, mode) {
  const templatesByMode = {
    phonk: [
      [[[0, 2, 0], [3, 2, 0], [6, 2, 3], [8, 2, 2], [11, 2, 0], [14, 2, -1]], [[0, 2, 0], [3, 2, 0], [6, 2, 5], [8, 2, 3], [11, 2, 2], [14, 2, 0]], [[0, 2, 0], [2, 2, 0], [4, 2, 3], [6, 2, 2], [8, 2, 0], [12, 2, -1], [14, 2, 0]], [[0, 2, 3], [3, 2, 2], [6, 2, 0], [8, 4, -1]]],
      [[[0, 1, 0], [2, 1, 0], [4, 2, 3], [7, 1, 2], [8, 2, 0], [11, 2, 3], [14, 2, 2]], [[0, 2, 0], [3, 2, 5], [6, 2, 3], [8, 2, 2], [10, 2, 0]], [[0, 1, 0], [2, 1, 0], [4, 2, 7], [7, 1, 5], [8, 2, 3], [11, 2, 2], [14, 2, 0]], [[0, 2, 2], [3, 2, 0], [6, 2, -1], [8, 2, -1]]]
    ],
    techno: [
      [[[0, 2, 0], [3, 2, 0], [6, 2, 2], [10, 2, 0], [12, 2, 3], [14, 2, 2]], [[0, 2, 0], [3, 2, 0], [6, 2, 2], [10, 2, 0], [12, 2, 5], [14, 2, 3]], [[0, 2, 0], [3, 2, 0], [6, 2, 2], [10, 2, 0], [12, 2, 3], [14, 2, 2]], [[0, 2, 0], [4, 2, 2], [8, 2, 3], [12, 4, 0]]],
      [[[2, 2, 0], [6, 2, 0], [10, 2, 2], [14, 2, 3]], [[2, 2, 0], [6, 2, 0], [10, 2, 2], [14, 2, 5]], [[2, 2, 0], [6, 2, 0], [10, 2, 2], [14, 2, 3]], [[2, 2, 2], [6, 2, 0], [10, 4, -1]]]
    ],
    default: [
      [[[0, 2, 4], [3, 2, 4], [6, 2, 2], [8, 4, 4], [14, 2, 2]], [[0, 2, 0], [3, 2, 2], [6, 2, 4], [8, 4, 2], [14, 2, 0]], [[0, 2, 4], [3, 2, 5], [6, 2, 4], [8, 4, 2], [14, 2, 4]], [[0, 3, 2], [3, 3, 0], [6, 2, -1], [8, 6, 0]]],
      [[[0, 3, 0], [3, 3, 2], [6, 2, 4], [8, 3, 5], [11, 3, 4], [14, 2, 2]], [[0, 3, 0], [3, 3, 2], [6, 2, 4], [8, 4, 7], [12, 4, 5]], [[0, 3, 4], [3, 3, 5], [6, 2, 4], [8, 3, 2], [11, 3, 0], [14, 2, 2]], [[0, 4, 4], [4, 4, 2], [8, 6, 0]]]
    ]
  };
  const pool = templatesByMode[mode] || templatesByMode.default;
  const tpl = rng.pick(pool);
  return tpl.map((bar) => bar.map(([s, l, o]) => ({ s, l, o })));
}

function buildArrangement(seedId) {
  const parsed = parseSeedId(seedId);
  const cfg = MODES[parsed.mode];
  const weights = WEIGHTS[parsed.mode];
  const rng = createRng(parsed.raw);

  const tempoIdx = rng.weightedPick(cfg.tempos, weights.tempo);
  const scaleIdx = rng.weightedPick(cfg.scales, weights.scale);
  const loopIdx = rng.weightedPick(cfg.loops, weights.loop);
  const kickIdx = rng.weightedPick(cfg.kicks, weights.kick);

  const bpm = cfg.tempos[tempoIdx];
  const scaleName = cfg.scales[scaleIdx];
  const scale = SCALES[scaleName];
  const loop = cfg.loops[loopIdx];
  const rootMidi = 36 + Math.floor(rng.next() * 12);
  const deg = (d) => scale[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);

  const chords = [0, 1, 2, 3].map((i) => {
    const d = loop[i % loop.length];
    let base = rootMidi + deg(d);
    while (base > 47) base -= 12;
    while (base < 36) base += 12;
    return { d, base, tri: [0, 2, 4].map((k) => rootMidi + 24 + deg(d + k)) };
  });

  const hook = buildHook(rng, parsed.mode);
  const motif = chords.map((c, bi) =>
    (hook[bi] || []).map((n) => {
      let midi = rootMidi + 24 + deg(c.d + n.o);
      while (midi > 81) midi -= 12;
      while (midi < 60) midi += 12;
      return { s: n.s, l: n.l, midi };
    })
  );

  const structure =
    parsed.mode === "techno"
      ? [["intro", 8], ["hook", 16], ["verse", 16], ["break", 8], ["hook", 16]]
      : [["intro", cfg.introBars], ["hook", 8], ["verse", 8], ["hook", 8], ["break", 4], ["hook", 8]];

  const bars = [];
  for (const [section, len] of structure) {
    for (let i = 0; i < len; i++) bars.push({ section, i, len });
  }

  return {
    ...parsed,
    name: generateTrackName(rng, parsed.mode),
    label: LABELS[parsed.synth] || parsed.synth.toUpperCase(),
    bpm,
    scaleName,
    scale,
    loop,
    chords,
    motif,
    bars,
    kickPair: cfg.kicks[kickIdx],
    snares: rng.pick(cfg.snares),
    stepSec: 60 / bpm / 4,
    swing: cfg.sw,
    punch: cfg.punch,
    duckDepth: cfg.duckDepth
  };
}

module.exports = {
  SCALES,
  EDM_CYCLE,
  MIX_POOL,
  SYNTHS,
  LABELS,
  NAME_BANKS,
  MODES,
  WEIGHTS,
  createRng,
  generateTrackName,
  parseSeedId,
  buildHook,
  buildArrangement
};