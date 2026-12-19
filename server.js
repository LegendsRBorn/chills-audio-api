const express = require("express");
const cors = require("cors");
const path = require("path");
const { buildArrangement } = require("./engine");
const { renderChunk } = require("./mixer");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname)));

app.post("/api/render-chunk", async (req, res) => {
  try {
    const {
      seedId,
      chunkIndex = 0,
      fx = {},
      deck = {}
    } = req.body || {};

    if (!seedId || typeof seedId !== "string") {
      return res.status(400).json({ error: "seedId is required" });
    }

    const plan = buildArrangement(seedId);
    const rendered = await renderChunk(seedId, Number(chunkIndex) || 0, { fx, deck });

    res.setHeader("Content-Type", rendered.mime);
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Track-Name", encodeURIComponent(plan.name || seedId));
    res.setHeader("X-Track-Mode", plan.mode || "edm");
    res.setHeader("X-Track-Bpm", String(plan.bpm || 128));
    res.setHeader("X-Chunk-Index", String(Number(chunkIndex) || 0));

    return res.send(rendered.buffer);
  } catch (err) {
    console.error("render-chunk error:", err);
    return res.status(500).json({ error: "Failed to render audio chunk" });
  }
});

app.listen(PORT, () => {
  console.log(`Chills server listening on http://localhost:${PORT}`);
});