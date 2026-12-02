import { Router } from "express";

const router = Router();

router.get("/health", (_req, res) => {
  res.json({ ok: true, provider: process.env.GROK_API_KEY ? "grok" : "not-configured" });
});

export default router;
