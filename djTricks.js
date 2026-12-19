const TRICKS = ["eq_sweep", "echo_freeze", "stutter_roll", "backspin"];

function pickRandomTrick(seedId, chunkIndex, requestedMode) {
  const mode = typeof requestedMode === "string" ? requestedMode.toLowerCase().trim() : "";
  if (mode && TRICKS.includes(mode)) return mode;
  const key = `${String(seedId || "")}:${Number(chunkIndex) || 0}`;
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const idx = (hash >>> 0) % TRICKS.length;
  return TRICKS[idx];
}

// Operates on interleaved stereo Float32Array PCM (L, R, L, R...)
function applyBackendDjTrick(pcm, sampleRate, bpm, trick, opts = {}) {
  const out = new Float32Array(pcm);
  const frameCount = Math.floor(out.length / 2);
  if (frameCount < 4) return { pcm: out, trick: "none", meta: {} };

  const sr = Math.max(8000, Number(sampleRate) || 44100);
  const safeBpm = Math.max(60, Math.min(220, Number(bpm) || 128));
  const beatFrames = Math.max(1, Math.floor((60 / safeBpm) * sr));
  const normalizedTrick = String(trick || "none").toLowerCase();

  if (normalizedTrick === "stutter_roll") {
    const div = opts.divider === 2 ? 2 : 4;
    const sliceFrames = Math.max(2, Math.floor(beatFrames / div));
    const rollFrames = Math.min(frameCount, sliceFrames * 6);
    const startFrame = frameCount - rollFrames;
    for (let f = 0; f < rollFrames; f++) {
      const srcFrame = startFrame + (f % sliceFrames);
      const env = 0.65 + 0.35 * (f / Math.max(1, rollFrames));
      const dst = (startFrame + f) * 2;
      const src = srcFrame * 2;
      out[dst] = out[src] * env;
      out[dst + 1] = out[src + 1] * env;
    }
    return { pcm: out, trick: "stutter_roll", meta: { divider: div } };
  }

  if (normalizedTrick === "echo_freeze") {
    const delayFrames = Math.min(frameCount - 1, Math.max(2, Math.floor(beatFrames * 0.75)));
    const fb = 0.62;
    const tailFrames = Math.min(frameCount - delayFrames, beatFrames * 4);
    const startFrame = frameCount - tailFrames;
    for (let f = startFrame; f < frameCount; f++) {
      const dst = f * 2;
      const ref = (f - delayFrames) * 2;
      out[dst] = out[dst] * 0.58 + out[ref] * fb;
      out[dst + 1] = out[dst + 1] * 0.58 + out[ref + 1] * fb;
    }
    return { pcm: out, trick: "echo_freeze", meta: { delayFrames } };
  }

  if (normalizedTrick === "backspin") {
    const spinFrames = Math.min(frameCount, beatFrames * 2);
    const startFrame = frameCount - spinFrames;
    let pos = startFrame;
    for (let f = startFrame; f < frameCount; f++) {
      const t = (f - startFrame) / Math.max(1, spinFrames);
      const rate = Math.max(0.15, 1 - t * 0.85);
      const idxFrame = Math.max(0, Math.min(frameCount - 1, Math.floor(pos)));
      const fade = 1 - t * 0.75;
      const dst = f * 2;
      const src = idxFrame * 2;
      out[dst] = out[src] * fade;
      out[dst + 1] = out[src + 1] * fade;
      pos += rate;
    }
    return { pcm: out, trick: "backspin", meta: { spinFrames } };
  }

  if (normalizedTrick === "eq_sweep") {
    const sweepStart = Math.floor(frameCount * 0.5);
    let lpL = 0;
    let lpR = 0;
    for (let f = 0; f < frameCount; f++) {
      const p = f < sweepStart ? 0 : (f - sweepStart) / Math.max(1, frameCount - sweepStart);
      const alpha = Math.max(0.04, 0.45 * (1 - p * 0.82));
      const idx = f * 2;
      lpL += alpha * (out[idx] - lpL);
      lpR += alpha * (out[idx + 1] - lpR);
      out[idx] = out[idx] - lpL * (p * 0.85);
      out[idx + 1] = out[idx + 1] - lpR * (p * 0.85);
    }
    return { pcm: out, trick: "eq_sweep", meta: { sweep: "hpf" } };
  }

  return { pcm: out, trick: "none", meta: {} };
}

module.exports = { TRICKS, pickRandomTrick, applyBackendDjTrick };