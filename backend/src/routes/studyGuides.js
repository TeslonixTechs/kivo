import { Router } from "express";
import generateStructuredContent, { activeProvider } from "../services/ai/index.js";
import { buildAnalyzePrompt, buildStudyGuidePrompt } from "../services/prompts/studyGuides.js";

const router = Router();

router.post("/study-guide", async (req, res) => {
  const { title = "Study kit", difficulty = "Intermediate", materials = [], sourceText = "" } = req.body;
  const source = sourceText.trim();

  try {
    if (!source) throw new Error("No material text was provided");
    const generated = await generateStructuredContent(buildStudyGuidePrompt({ title, difficulty, source }));
    if (!generated?.overview || !Array.isArray(generated.sections)) throw new Error("Invalid AI response");
    res.json({ provider: activeProvider, guide: { title, difficulty, ...generated, sourceCount: materials.length } });
  } catch (error) {
    console.error("AI guide generation failed:", error.message);
    const providerNotConfigured = error.message === "AI provider is not configured";
    res.status(providerNotConfigured ? 503 : error.statusCode || 502).json({
      error: providerNotConfigured
        ? "AI provider is not configured on the server."
        : error.message || "AI generation failed because the configured provider could not complete the request.",
    });
  }
});

router.post("/analyze", async (req, res) => {
  const { title = "Study kit", difficulty = "Intermediate", materials = [], sourceText = "" } = req.body;
  const source = sourceText.trim();

  try {
    if (!source) throw new Error("No material text was provided");
    const generated = await generateStructuredContent(buildAnalyzePrompt({ title, difficulty, source }));
    if (!generated?.overview || !Array.isArray(generated.sections)) throw new Error("Invalid AI response");
    res.json({ provider: activeProvider, guide: { title, difficulty, ...generated, sourceCount: materials.length } });
  } catch (error) {
    console.error("AI guide generation failed:", error.message);
    res.status(error.statusCode || 502).json({ error: error.message });
  }
});

export default router;
