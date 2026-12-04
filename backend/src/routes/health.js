import { Router } from "express";
import { activeProvider } from "../services/ai/index.js";

const router = Router();

router.get("/health", (_req, res) => {
  const providerConfigured = {
    gemini: Boolean(process.env.GEMINI_API_KEY),
    grok: Boolean(process.env.GROK_API_KEY),
    openai: Boolean(process.env.OPENAI_API_KEY),
  }[activeProvider];
  res.json({ ok: true, provider: providerConfigured ? activeProvider : "not-configured" });
});

export default router;
