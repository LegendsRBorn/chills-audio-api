const express = require("express");
const app = express();

app.use(express.json());

const PORT = process.env.PORT || 3000;

app.get("/health", (req, res) => {
  res.status(200).json({ ok: true });
});

app.post("/api/render-chunk", (req, res) => {
  const { seedId, chunkIndex = 0 } = req.body || {};
  if (!seedId) {
    return res.status(400).json({ error: "seedId is required" });
  }
  // TODO: load private samples, mix chunkIndex deterministically, encode to Opus/AAC
  res.status(501).json({
    error: "Renderer not wired yet",
    seedId,
    chunkIndex
  });
});

app.listen(PORT, () => {
  console.log(`Listening on ${PORT}`);
});