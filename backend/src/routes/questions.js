import { Router } from "express";
import generateStructuredContent from "../services/ai/index.js";
import { buildQuestionPrompt } from "../services/prompts/questions.js";

const router = Router();

router.post("/questions", async (req, res) => {
  const count = Math.min(Math.max(Number(req.body.count || 10), 1), 50);
  const {
    title = "this study kit",
    difficulty = "Intermediate",
    type = "MCQ",
    source = "",
    sourceSections = [],
    sourceDocuments = [],
  } = req.body;

  try {
    const generated = await generateStructuredContent(
      buildQuestionPrompt({ count, title, difficulty, type, source }),
      {
        task: "questions",
        count,
        title,
        difficulty,
        type,
        source,
        sourceSections,
        sourceDocuments,
      },
    );
    if (!Array.isArray(generated.questions) || !generated.questions.length) throw new Error("Invalid AI response");
    if (generated.questions.some((question) => typeof question.explanation !== "string" || !question.explanation.trim())) {
      throw new Error("AI returned questions without explanations");
    }
    generated.questions = generated.questions.map((question) => ({
      ...question,
      topic: typeof question.topic === "string" && question.topic.trim() ? question.topic.trim() : "General review",
    }));
    res.json({
      questions: generated.questions,
      ...(generated.qualityReport ? { qualityReport: generated.qualityReport } : {}),
    });
  } catch (error) {
    console.error("AI question generation failed:", error.message);
    res.status(error.statusCode || 502).json({ error: error.message });
  }
});

export default router;
