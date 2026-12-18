const express = require("express");
const cors = require("cors");
const crypto = require("crypto");

const app = express();
app.use(express.json());
app.use(cors({ origin: process.env.ALLOWED_ORIGIN || true }));

const PORT = process.env.PORT || 3000;
const API_BASE = "https://chills-audio-api.onrender.com";
const chunkCache = new Map(); // swap for Redis/disk/R2 in prod

function parseSeed(seedId = "") {
  const parts = String(seedId).split("-");
  const mode = (parts[0] || "edm").toLowerCase();
  const raw = parseInt(parts[1], 36) || 123456;
  const synth = (parts[2] || "anthem").toLowerCase();
  return { mode, raw, synth };
}

app.get("/health", (req, res) => res.status(200).json({ ok: true }));

app.post("/api/render-chunk", async (req, res) => {
  const { seedId, chunkIndex = 0 } = req.body || {};
  if (!seedId) return res.status(400).json({ error: "seedId is required" });

  const key = `${seedId}:${chunkIndex}`;
  if (chunkCache.has(key)) {
    const cached = chunkCache.get(key);
    res.set("Content-Type", cached.mime);
    return res.send(cached.buf);
  }

  const parsed = parseSeed(seedId);
  // TODO: run deterministic bar mixer + ffmpeg/opus encode using private sound-samples/
  // Placeholder response until your PCM mixer is hooked up:
  return res.status(501).json({
    error: "Connect PCM mixer + encoder here",
    seedId,
    chunkIndex,
    parsed
  });
});

app.listen(PORT, () => console.log(`Audio API listening on ${PORT}`));