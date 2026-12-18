const express = require("express");
const cors = require("cors");
const { buildArrangement } = require("./engine");
const { renderChunk } = require("./mixer");

const app = express();
const PORT = process.env.PORT || 3000;

const allowedOrigins = (process.env.ALLOWED_ORIGIN || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

app.use(express.json({ limit: "64kb" }));
app.use(
  cors({
    origin(origin, cb) {
      if (!origin || !allowedOrigins.length || allowedOrigins.includes(origin)) {
        return cb(null, true);
      }
      return cb(new Error("Not allowed by CORS"));
    }
  })
);

app.get("/health", (req, res) => {
  res.status(200).json({ ok: true, service: "chills-audio-api" });
});

app.post("/api/render-chunk", async (req, res) => {
  const { seedId, chunkIndex = 0 } = req.body || {};
  if (!seedId || typeof seedId !== "string") {
    return res.status(400).json({ error: "seedId is required" });
  }

  const safeIndex = Number.isInteger(chunkIndex) && chunkIndex >= 0 ? chunkIndex : 0;

  try {
    const plan = buildArrangement(seedId.trim());
    const { buffer, mime } = await renderChunk(plan.seedId, safeIndex);

    res.set({
      "Content-Type": mime,
      "Cache-Control": "public, max-age=3600",
      "X-Track-Name": encodeURIComponent(plan.name),
      "X-Track-Mode": plan.mode,
      "X-Track-Bpm": String(plan.bpm),
      "X-Chunk-Index": String(safeIndex)
    });

    return res.status(200).send(buffer);
  } catch (err) {
    console.error("render-chunk error:", err);
    return res.status(500).json({ error: "Failed to render audio chunk" });
  }
});

app.use((err, req, res, next) => {
  if (err && err.message === "Not allowed by CORS") {
    return res.status(403).json({ error: "Origin not allowed" });
  }
  return next(err);
});

app.listen(PORT, () => {
  console.log(`chills-audio-api listening on port ${PORT}`);
});