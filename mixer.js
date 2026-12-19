const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");
const { buildArrangement } = require("./engine");

const SAMPLE_RATE = 44100;
const CHANNELS = 2;
const CHUNK_SECONDS = 6;
const MAX_CACHE_ITEMS = 64;

const SAMPLES_ROOT = path.join(__dirname, "sound-samples");
const wavCache = new Map();
const chunkCache = new Map();

let resolvedFfmpegPath = null;
let ffmpegChecked = false;

function resolveFfmpeg() {
  if (ffmpegChecked) return resolvedFfmpegPath;
  ffmpegChecked = true;
  try {
    const pkg = require("ffmpeg-static");
    if (pkg && fs.existsSync(pkg)) {
      resolvedFfmpegPath = pkg;
      return resolvedFfmpegPath;
    }
  } catch {}
  resolvedFfmpegPath = "ffmpeg";
  return resolvedFfmpegPath;
}

function createSeededRng(seedStr) {
  let h = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  let state = (h >>> 0) % 2147483646 || 1;
  return () => {
    state = (state * 16807) % 2147483647;
    return (state - 1) / 2147483646;
  };
}

function listWavFiles(subDir) {
  const dir = path.join(SAMPLES_ROOT, subDir);
  if (!fs.existsSync(dir)) return [];
  const results = [];
  const walk = (current) => {
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const full = path.join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.toLowerCase().endsWith(".wav")) results.push(full);
    }
  };
  walk(dir);
  return results;
}

function decodeWav(filePath) {
  if (wavCache.has(filePath)) return wavCache.get(filePath);
  const buf = fs.readFileSync(filePath);
  if (buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") {
    return null;
  }

  let offset = 12;
  let audioFormat = 1;
  let numChannels = 1;
  let sampleRate = SAMPLE_RATE;
  let bitsPerSample = 16;
  let dataOffset = -1;
  let dataSize = 0;

  while (offset + 8 <= buf.length) {
    const chunkId = buf.toString("ascii", offset, offset + 4);
    const chunkSize = buf.readUInt32LE(offset + 4);
    if (chunkId === "fmt ") {
      audioFormat = buf.readUInt16LE(offset + 8);
      numChannels = buf.readUInt16LE(offset + 10);
      sampleRate = buf.readUInt32LE(offset + 12);
      bitsPerSample = buf.readUInt16LE(offset + 22);
    } else if (chunkId === "data") {
      dataOffset = offset + 8;
      dataSize = chunkSize;
      break;
    }
    offset += 8 + chunkSize + (chunkSize % 2);
  }

  if (dataOffset < 0 || audioFormat !== 1 || bitsPerSample !== 16) return null;

  const totalFrames = Math.floor(dataSize / (2 * numChannels));
  const left = new Float32Array(totalFrames);
  const right = new Float32Array(totalFrames);

  for (let i = 0; i < totalFrames; i++) {
    const base = dataOffset + i * 2 * numChannels;
    const l = buf.readInt16LE(base) / 32768;
    const r = numChannels > 1 ? buf.readInt16LE(base + 2) / 32768 : l;
    left[i] = l;
    right[i] = r;
  }

  const decoded = { left, right, sampleRate };
  wavCache.set(filePath, decoded);
  return decoded;
}

function mixSample(mixL, mixR, wav, startFrame, gain = 0.8, rate = 1.0) {
  if (!wav) return;
  const ratio = (wav.sampleRate / SAMPLE_RATE) * rate;
  let srcPos = 0;
  for (let i = startFrame; i < mixL.length; i++) {
    const idx = Math.floor(srcPos);
    if (idx >= wav.left.length - 1) break;
    const frac = srcPos - idx;
    mixL[i] += (wav.left[idx] * (1 - frac) + wav.left[idx + 1] * frac) * gain;
    mixR[i] += (wav.right[idx] * (1 - frac) + wav.right[idx + 1] * frac) * gain;
    srcPos += ratio;
  }
}

function mixSynthKick(mixL, mixR, startFrame, gain = 0.85, pitchStart = 155, pitchEnd = 45) {
  const durFrames = Math.floor(SAMPLE_RATE * 0.28);
  for (let i = 0; i < durFrames && startFrame + i < mixL.length; i++) {
    const p = i / durFrames;
    const freq = pitchStart * Math.pow(pitchEnd / pitchStart, Math.min(1, p * 2.5));
    const env = Math.pow(1 - p, 2.2);
    const s = Math.sin((2 * Math.PI * freq * i) / SAMPLE_RATE) * env * gain;
    mixL[startFrame + i] += s;
    mixR[startFrame + i] += s;
  }
}

function mixSynthTone(mixL, mixR, startFrame, durFrames, freq, gain = 0.14, pan = 0) {
  const panL = Math.cos((pan + 1) * Math.PI * 0.25);
  const panR = Math.sin((pan + 1) * Math.PI * 0.25);
  for (let i = 0; i < durFrames && startFrame + i < mixL.length; i++) {
    const p = i / durFrames;
    const env = Math.sin(Math.min(1, p * 8) * (Math.PI / 2)) * (1 - p);
    const saw = 2 * (((freq * i) / SAMPLE_RATE) % 1) - 1;
    const s = saw * env * gain;
    mixL[startFrame + i] += s * panL;
    mixR[startFrame + i] += s * panR;
  }
}

function applyDjDsp(mixL, mixR, { filterCutoff = 1, fxMode = "none" }) {
  const totalFrames = mixL.length;

  if (fxMode === "echo") {
    const delaySamples = Math.floor(SAMPLE_RATE * 0.375);
    const feedback = 0.42;
    for (let i = delaySamples; i < totalFrames; i++) {
      mixL[i] += mixL[i - delaySamples] * feedback;
      mixR[i] += mixR[i - delaySamples] * feedback;
    }
  }

  if (fxMode === "crush") {
    const levels = 32;
    for (let i = 0; i < totalFrames; i++) {
      mixL[i] = Math.round(mixL[i] * levels) / levels;
      mixR[i] = Math.round(mixR[i] * levels) / levels;
    }
  }

  if (filterCutoff < 0.99 || fxMode === "tape") {
    const cutoff = fxMode === "tape" ? Math.min(filterCutoff, 0.55) : filterCutoff;
    const alpha = Math.min(0.95, Math.max(0.04, cutoff * cutoff * 0.85 + 0.04));
    let lpL = 0;
    let lpR = 0;
    for (let i = 0; i < totalFrames; i++) {
      lpL += alpha * (mixL[i] - lpL);
      lpR += alpha * (mixR[i] - lpR);
      mixL[i] = lpL;
      mixR[i] = lpR;
    }
  }
}

function floatToWavBuffer(mixL, mixR) {
  const numFrames = mixL.length;
  const dataSize = numFrames * CHANNELS * 2;
  const out = Buffer.alloc(44 + dataSize);

  out.write("RIFF", 0);
  out.writeUInt32LE(36 + dataSize, 4);
  out.write("WAVE", 8);
  out.write("fmt ", 12);
  out.writeUInt32LE(16, 16);
  out.writeUInt16LE(1, 20);
  out.writeUInt16LE(CHANNELS, 22);
  out.writeUInt32LE(SAMPLE_RATE, 24);
  out.writeUInt32LE(SAMPLE_RATE * CHANNELS * 2, 28);
  out.writeUInt16LE(CHANNELS * 2, 32);
  out.writeUInt16LE(16, 34);
  out.write("data", 36);
  out.writeUInt32LE(dataSize, 40);

  for (let i = 0; i < numFrames; i++) {
    const l = Math.tanh(mixL[i] * 1.25);
    const r = Math.tanh(mixR[i] * 1.25);
    out.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(l * 32767))), 44 + i * 4);
    out.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(r * 32767))), 44 + i * 4 + 2);
  }
  return out;
}

function encodeWavToOpus(wavBuffer) {
  return new Promise((resolve) => {
    const bin = resolveFfmpeg();
    const args = [
      "-hide_banner", "-loglevel", "error",
      "-f", "wav", "-i", "pipe:0",
      "-c:a", "libopus", "-b:a", "96k", "-vbr", "on",
      "-f", "ogg", "pipe:1"
    ];
    const proc = spawn(bin, args);
    const chunks = [];
    let failed = false;

    proc.stdout.on("data", (d) => chunks.push(d));
    proc.on("error", () => { failed = true; resolve(null); });
    proc.on("close", (code) => {
      if (failed || code !== 0 || !chunks.length) return resolve(null);
      resolve(Buffer.concat(chunks));
    });
    proc.stdin.on("error", () => {});
    proc.stdin.end(wavBuffer);
  });
}

function cacheSet(key, value) {
  if (chunkCache.has(key)) chunkCache.delete(key);
  chunkCache.set(key, value);
  if (chunkCache.size > MAX_CACHE_ITEMS) {
    const oldest = chunkCache.keys().next().value;
    chunkCache.delete(oldest);
  }
}

async function renderChunk(seedId, chunkIndex = 0, opts = {}) {
  const safeIndex = Math.max(0, Number(chunkIndex) || 0);
  const fx = (opts && opts.fx) || {};
  const deck = (opts && opts.deck) || {};
  const tempoScale = Math.min(1.25, Math.max(0.8, Number(deck.tempoScale) || 1));
  const filterCutoff = Math.min(1, Math.max(0.1, Number(fx.filter) ?? 1));
  const fxMode = String(fx.mode || "none");

  const cacheKey = `${seedId}:${safeIndex}:${tempoScale.toFixed(2)}:${filterCutoff.toFixed(2)}:${fxMode}`;
  if (chunkCache.has(cacheKey)) return chunkCache.get(cacheKey);

  const plan = buildArrangement(seedId);
  const rng = createSeededRng(`${plan.seedId}:${safeIndex}`);

  const kicks = listWavFiles("drums/kick").map(decodeWav).filter(Boolean);
  const snares = listWavFiles("drums/snare").map(decodeWav).filter(Boolean);
  const hats = listWavFiles("drums/hats").map(decodeWav).filter(Boolean);
  const cowbells = listWavFiles("drums/cowbell").map(decodeWav).filter(Boolean);

  const totalFrames = SAMPLE_RATE * CHUNK_SECONDS;
  const mixL = new Float32Array(totalFrames);
  const mixR = new Float32Array(totalFrames);

  const stepSec = plan.stepSec / tempoScale;
  const stepsInChunk = Math.max(1, Math.floor(CHUNK_SECONDS / stepSec));
  const startStep = safeIndex * stepsInChunk;

  for (let s = 0; s < stepsInChunk; s++) {
    const gStep = startStep + s;
    const barIdx = Math.floor(gStep / 16) % plan.bars.length;
    const barInfo = plan.bars[barIdx];
    const barStep = gStep & 15;
    const frame = Math.floor(s * stepSec * SAMPLE_RATE);

    const isBeat = barInfo.section === "hook" || barInfo.section === "verse";
    const kickSteps = barInfo.section === "hook" ? plan.kickPair.hook : plan.kickPair.verse;

    if (isBeat && kickSteps.includes(barStep)) {
      if (kicks.length) mixSample(mixL, mixR, kicks[plan.raw % kicks.length], frame, 0.88 * Math.min(1.2, plan.punch));
      else mixSynthKick(mixL, mixR, frame, 0.85);
    }

    if (isBeat && Array.isArray(plan.snares) && plan.snares.includes(barStep)) {
      if (snares.length) mixSample(mixL, mixR, snares[(plan.raw + safeIndex) % snares.length], frame, 0.55);
    }

    if (isBeat && barStep % 2 === 0 && hats.length) {
      mixSample(mixL, mixR, hats[safeIndex % hats.length], frame, 0.25);
    }

    const chord = plan.chords[barIdx % plan.chords.length];
    const motifNotes = plan.motif[barIdx % plan.motif.length] || [];
    for (const n of motifNotes) {
      if (n.s === barStep) {
        const freq = 440 * Math.pow(2, (n.midi - 69) / 12);
        if (plan.mode === "phonk" && cowbells.length) {
          mixSample(mixL, mixR, cowbells[0], frame, 0.55, Math.pow(2, (n.midi - 66) / 12));
        } else {
          const durFrames = Math.floor(n.l * stepSec * SAMPLE_RATE);
          mixSynthTone(mixL, mixR, frame, durFrames, freq, 0.14, (rng() * 2 - 1) * 0.65);
        }
      }
    }

    if (barStep === 0 && chord) {
      const bassFreq = 440 * Math.pow(2, (chord.base - 69) / 12);
      mixSynthTone(mixL, mixR, frame, Math.floor(stepSec * 12 * SAMPLE_RATE), bassFreq, 0.12, 0);
    }
  }

  applyDjDsp(mixL, mixR, { filterCutoff, fxMode });

  const fadeFrames = Math.floor(SAMPLE_RATE * 0.015);
  for (let i = 0; i < fadeFrames && i < totalFrames; i++) {
    const gIn = i / fadeFrames;
    const gOut = (totalFrames - 1 - i) / fadeFrames;
    mixL[i] *= gIn;
    mixR[i] *= gIn;
    mixL[totalFrames - 1 - i] *= Math.max(0, gOut);
    mixR[totalFrames - 1 - i] *= Math.max(0, gOut);
  }

  const wavBuf = floatToWavBuffer(mixL, mixR);
  const opusBuf = await encodeWavToOpus(wavBuf);
  const result = opusBuf
    ? { buffer: opusBuf, mime: "audio/ogg" }
    : { buffer: wavBuf, mime: "audio/wav" };

  cacheSet(cacheKey, result);
  return result;
}

module.exports = { renderChunk };