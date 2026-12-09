import { Router } from "express";
import { activeProvider } from "../services/ai/index.js";

const router = Router();

router.get("/health", async (_req, res) => {
  let providerReady = {
    gemini: Boolean(process.env.GEMINI_API_KEY),
    grok: Boolean(process.env.GROK_API_KEY),
    openai: Boolean(process.env.OPENAI_API_KEY),
  }[activeProvider];

  if (activeProvider === "kivo") {
    const baseUrl = String(process.env.KIVO_AI_URL || "http://localhost:8000").replace(/\/+$/, "");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);
    try {
      const response = await fetch(`${baseUrl}/v1/health`, { signal: controller.signal });
      const payload = response.ok ? await response.json() : null;
      providerReady = payload?.ok === true;
    } catch {
      providerReady = false;
    } finally {
      clearTimeout(timeout);
    }
  }

  res.json({
    ok: true,
    provider: providerReady ? activeProvider : "not-configured",
    configuredProvider: activeProvider,
    aiAvailable: providerReady,
  });
});

export default router;
