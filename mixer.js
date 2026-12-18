const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const SAMPLE_RATE = 44100;
const CHANNELS = 2;
const CHUNK_SECONDS = 6; // ~2-3 bars depending on BPM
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
    // Optional: npm install ffmpeg-static if you don't want system ffmpeg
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

function parseSeedId(seedId = "") {
  const parts = String(seedId).split("-");
  const mode = (parts[0] || "edm").toLowerCase();
  const raw = parseInt(parts[1], 36) || 123456;
  const synth = (parts[2] || "anthem").toLowerCase();
  const bpmMap = {
    edm: 128,
    lift: 144,
    phonk: 132,
    afro: 112,
    synthwave: 108,
    techno: 132,
    focus: 94
  };
  return { mode, raw, synth, bpm: bpmMap[mode] || 128 };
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

// Minimal PCM WAV decoder (supports 16-bit PCM; returns stereo Float32Arrays)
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

  const bytesPerSample = 2;
  const totalFrames = Math.floor(dataSize / (bytesPerSample * numChannels));
  const left = new Float32Array(totalFrames);
  const right = new Float32Array(totalFrames);

  for (let i = 0; i < totalFrames; i++) {
    const base = dataOffset + i * bytesPerSample * numChannels;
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
  const maxFrames = mixL.length;
  let srcPos = 0;

  for (let i = startFrame; i < maxFrames; i++) {
    const idx = Math.floor(srcPos);
    if (idx >= wav.left.length - 1) break;
    const frac = srcPos - idx;
    const l = wav.left[idx] * (1 - frac) + wav.left[idx + 1] * frac;
    const r = wav.right[idx] * (1 - frac) + wav.right[idx + 1] * frac;
    mixL[i] += l * gain;
    mixR[i] += r * gain;
    srcPos += ratio;
  }
}

function mixSynthKick(mixL, mixR, startFrame, gain = 0.85, pitchStart = 155, pitchEnd = 45) {
  const durFrames = Math.floor(SAMPLE_RATE * 0.28);
  for (let i = 0; i < durFrames && startFrame + i < mixL.length; i++) {
    const p = i / durFrames;
    const freq = pitchStart * Math.pow(pitchEnd / pitchStart, Math.min(1, p * 2.5));
    const phase = (2 * Math.PI * freq * i) / SAMPLE_RATE;
    const env = Math.pow(1 - p, 2.2);
    const s = Math.sin(phase) * env * gain;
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
    const saw = 2 * ((freq * i / SAMPLE_RATE) % 1) - 1;
    const s = saw * env * gain;
    mixL[startFrame + i] += s * panL;
    mixR[startFrame + i] += s * panR;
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
  out.writeUInt16LE(1, 20); // PCM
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
      "-hide_banner",
      "-loglevel", "error",
      "-f", "wav",
      "-i", "pipe:0",
      "-c:a", "libopus",
      "-b:a", "96k",
      "-vbr", "on",
      "-f", "ogg",
      "pipe:1"
    ];

    const proc = spawn(bin, args);
    const chunks = [];
    let failed = false;

    proc.stdout.on("data", (d) => chunks.push(d));
    proc.on("error", () => {
      failed = true;
      resolve(null);
    });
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
    const oldestKey = chunkCache.keys().next().value;
    chunkCache.delete(oldestKey);
  }
}

async function renderChunk(seedId, chunkIndex = 0) {
  const safeIndex = Math.max(0, Number(chunkIndex) || 0);
  const cacheKey = `${seedId}:${safeIndex}`;
  if (chunkCache.has(cacheKey)) return chunkCache.get(cacheKey);

  const meta = parseSeedId(seedId);
  const rng = createSeededRng(`${seedId}:${safeIndex}`);

  const kicks = listWavFiles("drums/kick").map(decodeWav).filter(Boolean);
  const snares = listWavFiles("drums/snare").map(decodeWav).filter(Boolean);
  const hats = listWavFiles("drums/hats").map(decodeWav).filter(Boolean);
  const cowbells = listWavFiles("drums/cowbell").map(decodeWav).filter(Boolean);

  const totalFrames = SAMPLE_RATE * CHUNK_SECONDS;
  const mixL = new Float32Array(totalFrames);
  const mixR = new Float32Array(totalFrames);

  const stepSec = 60 / meta.bpm / 4;
  const stepsInChunk = Math.floor(CHUNK_SECONDS / stepSec);
  const scaleSemis = meta.mode === "phonk" ? [0, 1, 3, 5, 7, 8, 10] : [0, 2, 3, 5, 7, 8, 10];
  const rootMidi = 45 + (meta.raw % 7);

  for (let s = 0; s < stepsInChunk; s++) {
    const t = s * stepSec;
    const frame = Math.floor(t * SAMPLE_RATE);
    const barStep = (s + safeIndex * stepsInChunk) % 16;

    // Four-on-the-floor for EDM/Techno, syncopated for Trap/Phonk/Afro
    const isKick =
      meta.mode === "edm" || meta.mode === "techno"
        ? barStep % 4 === 0
        : [0, 6, 10, 14].includes(barStep);

    if (isKick) {
      if (kicks.length) mixSample(mixL, mixR, kicks[meta.raw % kicks.length], frame, 0.88);
      else mixSynthKick(mixL, mixR, frame, 0.85);
    }

    if (barStep === 4 || barStep === 12) {
      if (snares.length) mixSample(mixL, mixR, snares[(meta.raw + safeIndex) % snares.length], frame, 0.55);
    }

    if (barStep % 2 === 0 && hats.length) {
      mixSample(mixL, mixR, hats[safeIndex % hats.length], frame, 0.25);
    }

    // Hook/cowbell/synth accent
    if (barStep % 2 === 0 || (meta.mode === "phonk" && rng() > 0.45)) {
      const deg = scaleSemis[Math.floor(rng() * scaleSemis.length)];
      const midi = rootMidi + deg + (meta.mode === "phonk" ? 24 : 12);
      const freq = 440 * Math.pow(2, (midi - 69) / 12);

      if (meta.mode === "phonk" && cowbells.length) {
        const rate = Math.pow(2, (midi - 66) / 12);
        mixSample(mixL, mixR, cowbells[0], frame, 0.55, rate);
      } else {
        const durFrames = Math.floor(stepSec * 1.4 * SAMPLE_RATE);
        const pan = (rng() * 2 - 1) * 0.65;
        mixSynthTone(mixL, mixR, frame, durFrames, freq, 0.14, pan);
      }
    }
  }

  // Short edge fades so adjacent chunks splice cleanly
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