const express = require("express");
const cors = require("cors");
const path = require("path");
const { buildArrangement } = require("./engine");
const { renderChunk } = require("./mixer");
const { pickRandomTrick } = require("./djTricks");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

app.get("/health", (req, res) => {
  res.status(200).json({ ok: true, service: "chills-audio-api" });
});

app.post("/api/render-chunk", async (req, res) => {
  try {
    const {
      seedId,
      chunkIndex = 0,
      fx = {},
      deck = {},
      autoTrick = true
    } = req.body || {};

    if (!seedId || typeof seedId !== "string") {
      return res.status(400).json({ error: "seedId is required" });
    }

    const safeIndex = Number.isInteger(Number(chunkIndex)) && Number(chunkIndex) >= 0
      ? Number(chunkIndex)
      : 0;

    const plan = buildArrangement(seedId.trim());

    // Pick a random/deterministic backend DJ trick per chunk or transition
    const requestedTrick = typeof fx.trick === "string" ? fx.trick.toLowerCase() : "";
    const activeTrick = (safeIndex === 0 && autoTrick !== false) || req.body?.forceTrick
      ? pickRandomTrick(plan.seedId, safeIndex, requestedTrick)
      : "none";
    const nextTrick = pickRandomTrick(plan.seedId, safeIndex + 1);

    const rendered = await renderChunk(plan.seedId, safeIndex, {
      fx: { ...fx, trick: activeTrick },
      deck
    });

    const resolvedTrick = rendered.trick || activeTrick;

    res.setHeader("Content-Type", rendered.mime || "audio/ogg");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Track-Name", encodeURIComponent(plan.name || plan.seedId));
    res.setHeader("X-Track-Mode", plan.mode || "edm");
    res.setHeader("X-Track-Bpm", String(plan.bpm || 128));
    res.setHeader("X-Chunk-Index", String(safeIndex));
    res.setHeader("X-DJ-Trick", resolvedTrick);
    res.setHeader("X-Next-Trick", nextTrick);
    res.setHeader(
      "Access-Control-Expose-Headers",
      "X-Track-Name, X-Track-Mode, X-Track-Bpm, X-Chunk-Index, X-DJ-Trick, X-Next-Trick"
    );

    return res.status(200).send(rendered.buffer);
  } catch (err) {
    console.error("render-chunk error:", err);
    return res.status(500).json({ error: "Failed to render audio chunk" });
  }
});

app.listen(PORT, () => {
  console.log(`Chills server listening on http://localhost:${PORT}`);
});