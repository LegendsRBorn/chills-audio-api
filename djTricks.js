const TRICKS = ["eq_sweep", "echo_freeze", "stutter_roll", "backspin"];

function pickRandomTrick(seedId, chunkIndex, requestedMode) {
  if (requestedMode && TRICKS.includes(requestedMode)) return requestedMode;
  // Deterministic-friendly + random per transition so retries stay consistent
  const hash = [...`${seedId}:${chunkIndex}`].reduce((a, c) => ((a << 5) - a + c.charCodeAt(0)) | 0, 0);
  const idx = Math.abs(hash) % TRICKS.length;
  return TRICKS[idx];
}

// Operates on interleaved stereo Float32Array PCM in-place/copy (sampleRate e.g. 48000)
function applyBackendDjTrick(pcm, sampleRate, bpm, trick, opts = {}) {
  const out = new Float32Array(pcm);
  const len = out.length;
  if (!len) return { pcm: out, trick, meta: {} };

  const beatSamples = Math.max(1, Math.floor((60 / Math.max(60, bpm || 128)) * sampleRate));

  if (trick === "stutter_roll") {
    const div = opts.divider === 2 ? 2 : 4;
    const slice = Math.max(2, Math.floor(beatSamples / div)) * 2; // stereo frames
    const start = Math.max(0, len - slice * 6);
    for (let i = start; i < len; i++) {
      const srcIdx = start + (i % slice);
      const env = 0.65 + 0.35 * ((i - start) / Math.max(1, len - start));
      out[i] = out[srcIdx] * env;
    }
    return { pcm: out, trick, meta: { divider: div } };
  }

  if (trick === "echo_freeze") {
    const delay = Math.min(len - 2, Math.max(2, Math.floor(beatSamples * 0.75)) * 2);
    const fb = 0.68;
    const tailStart = Math.max(delay, len - beatSamples * 4);
    for (let i = tailStart; i < len; i++) {
      out[i] = out[i] * 0.55 + out[i - delay] * fb;
    }
    return { pcm: out, trick, meta: { delaySamples: delay } };
  }

  if (trick === "backspin") {
    const spinLen = Math.min(len, beatSamples * 2);
    const start = len - spinLen;
    let pos = start;
    for (let i = start; i < len; i += 2) {
      const t = (i - start) / Math.max(1, spinLen);
      const rate = Math.max(0.15, 1 - t * 0.85);
      const idx = Math.min(len - 2, Math.floor(pos) * 2);
      const fade = 1 - t * 0.75;
      out[i] = out[idx] * fade;
      out[i + 1] = out[idx + 1] * fade;
      pos += rate;
    }
    return { pcm: out, trick, meta: { spinSamples: spinLen } };
  }

  // eq_sweep: simple 1-pole tilt/HPF sweep over the second half of the chunk
  const sweepStart = Math.floor(len * 0.5);
  let lpL = 0, lpR = 0;
  for (let i = 0; i < len; i += 2) {
    const p = i < sweepStart ? 0 : (i - sweepStart) / Math.max(1, len - sweepStart);
    const alpha = Math.max(0.04, 0.45 * (1 - p * 0.82));
    lpL += alpha * (out[i] - lpL);
    lpR += alpha * (out[i + 1] - lpR);
    out[i] = out[i] - lpL * (p * 0.85);
    out[i + 1] = out[i + 1] - lpR * (p * 0.85);
  }
  return { pcm: out, trick: "eq_sweep", meta: { sweep: "hpf" } };
}

module.exports = { TRICKS, pickRandomTrick, applyBackendDjTrick };