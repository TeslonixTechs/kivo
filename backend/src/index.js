import "dotenv/config";
import express from "express";
import cors from "cors";

const app = express();
const PORT = process.env.PORT || 4000;
const allowedOrigins = (process.env.ALLOWED_ORIGINS || process.env.CLIENT_URL || "")
  .split(",")
  .map((origin) => origin.trim())
  .map((origin) => origin.replace(/\/$/, ""))
  .filter(Boolean);
app.use((req, res, next) => {
  const requestOrigin = req.headers.origin;
  if (!requestOrigin || allowedOrigins.includes(requestOrigin.replace(/\/$/, "")) || !allowedOrigins.length) {
    res.header("Access-Control-Allow-Origin", requestOrigin || "*");
  }
  res.header("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.header("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});
app.use(cors({
  origin: allowedOrigins.length
    ? (origin, callback) => callback(null, !origin || allowedOrigins.includes(origin.replace(/\/$/, "")))
    : true
}));
app.use(express.json({ limit: "10mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, provider: process.env.GEMINI_API_KEY ? "gemini" : "not-configured" });
});

async function generateWithGemini(prompt) {
  if (!process.env.GEMINI_API_KEY) throw new Error("AI provider is not configured");
  const configuredModel = process.env.GEMINI_MODEL || "gemini-3.8-flash";
  const normalizedConfiguredModel = configuredModel.startsWith("gemini-")
    ? configuredModel
    : configuredModel.startsWith("models/")
      ? configuredModel.slice("models/".length)
      : `gemini-${configuredModel}-flash`;
  const supportedConfiguredModel = normalizedConfiguredModel.includes("3.8")
    ? "gemini-3.8-flash"
    : normalizedConfiguredModel;
  const models = [...new Set([
    "gemini-3.8-flash",
    supportedConfiguredModel,
  ])].filter(Boolean);
  let lastStatus = 500;
  let lastError = "";
  let capacityStatus = false;
  let capacityError = "";
  let quotaExceeded = false;
  let retryCount = 0;

  for (const model of models) {
    while (true) {
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          generationConfig: { responseMimeType: "application/json" },
          contents: [{ parts: [{ text: prompt }] }]
        })
      });
      if (response.ok) {
        const data = await response.json();
        const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("");
        const json = text
          .replace(/^```(?:json)?\s*/i, "")
          .replace(/\s*```$/, "")
          .trim();
        try {
          return JSON.parse(json);
        } catch {
          const start = json.indexOf("{");
          const end = json.lastIndexOf("}");
          if (start >= 0 && end > start) return JSON.parse(json.slice(start, end + 1));
          throw new Error("Gemini returned invalid JSON");
        }
      }
      lastStatus = response.status;
      const providerError = await response.json().catch(() => null);
      lastError = providerError?.error?.message || "";
      const isQuotaError = response.status === 429 || /quota exceeded|billing details|rate.?limit/i.test(lastError);
      if ([429, 503].includes(response.status)) {
        capacityStatus = true;
        capacityError = lastError;
      }
      if (isQuotaError) quotaExceeded = true;

      const isTransientFailure = [500, 502, 503, 504].includes(response.status);
      if (!isQuotaError && isTransientFailure && retryCount < 2) {
        const retryAfter = Number(response.headers.get("retry-after"));
        const delay = Number.isFinite(retryAfter) && retryAfter > 0
          ? Math.min(retryAfter * 1000, 1000)
          : 400 * (2 ** retryCount);
        await new Promise((resolve) => setTimeout(resolve, delay));
        retryCount += 1;
        continue;
      }
      break;
    }
  }

  if (quotaExceeded) {
    const error = new Error("Gemini API quota exceeded. Upgrade billing or use an API key with available quota.");
    error.statusCode = 429;
    throw error;
  }
  if (capacityStatus) {
    lastStatus = 503;
    lastError = capacityError || lastError;
  }
  const error = new Error(`Gemini request failed (${lastStatus})${lastError ? `: ${lastError}` : ""}`);
  error.statusCode = capacityStatus ? 503 : 502;
  throw error;
}

const materialAdherenceInstructions = `Treat the supplied study material as the primary source of instruction. Follow its topics, structure, terminology, learning objectives, scope, and order where appropriate. Preserve examinable information, including important definitions, classifications, processes, relationships, examples, lists, and details; simplify explanations without removing knowledge or academic depth. Break difficult concepts into logical steps and explain unfamiliar terminology and mechanisms accurately. Do not silently add outside information or replace the source's approach. If clarification requires outside context, label it clearly as additional context. Cover the relevant source systematically and do not claim to have read diagrams, images, pages, or content that is not present in the supplied text; identify such limitations rather than guessing. Transform the material into clear lessons instead of copying or merely paraphrasing it. Use comparisons, step-by-step processes, and practical examples when supported by the source. Keep assessments grounded in the uploaded material. Simplify the explanation, not the knowledge.`;

app.post("/api/study-guide", async (req, res) => {
  const { title = "Study kit", difficulty = "Intermediate", materials = [], sourceText = "" } = req.body;
  const source = sourceText.trim();
  try {
    if (!source) throw new Error("No material text was provided");
    const detailInstructions = {
      beginner: "Use plain language and explain foundational ideas step by step. Keep each section concise, define unfamiliar terms clearly, and include simple examples only when supported by the source.",
      intermediate: "Give clear explanations with enough context to understand each important idea. Define technical terms and connect related concepts without unnecessary detail.",
      advanced: "Give thorough explanations of mechanisms, relationships, and implications in the source. Preserve important nuance and define specialized terminology.",
      expert: "Give the most comprehensive treatment supported by the source, including technical detail, assumptions, relationships, and subtle distinctions. Define specialized terminology precisely.",
    };
    const detailInstruction = detailInstructions[String(difficulty).trim().toLowerCase()] || detailInstructions.intermediate;
    const prompt = `You are a personal learning architect and intelligent tutor. Create a clear study guide from the supplied material for "${title}", for a learner at ${difficulty} level.

Teach for understanding, reasoning, and practical competence, not memorisation alone. Start with foundational ideas and prerequisites, then progress through understanding, mechanisms, examples, and applications. Connect related ideas and introduce technical language only after explaining it simply. Adjust depth and pace to the learner's level.

MATERIAL-BASED LEARNING AND SOURCE ADHERENCE:
${materialAdherenceInstructions}

${detailInstruction}

Use only facts supported by the supplied material. Do not invent prerequisites, examples, applications, misconceptions, or details. When supported by the source, explain how and why a process works, give a practical example, connect the topic to related ideas, and clarify a common misconception. Order the topics from foundational to more advanced. Keep the guide focused and easy to scan: one short overview, clear topic headings, concise explanations, and a few key points per topic. Explain important terms naturally in context; do not add a separate vocabulary or review section. Include a small set of useful term-definition pairs with each topic for the separate flashcard tool.

Return only valid JSON in this simple structure:
{"title":"topic-based title","overview":"short guide overview","sections":[{"heading":"actual topic","content":"progressive, level-appropriate explanation","points":["important idea","supported example or application"],"keyTerms":[{"term":"important term","meaning":"concise source-based definition"}]}]}

Use Markdown **bold** sparingly for important ideas. Do not use generic headings or include information absent from the source.

Uploaded material:
${source.slice(0, 120000)}`;
    const generated = await generateWithGemini(prompt);
    if (!generated?.overview || !Array.isArray(generated.sections)) throw new Error("Invalid AI response");
    res.json({ provider: "gemini", guide: { title, difficulty, ...generated, sourceCount: materials.length } });
  } catch (error) {
    console.error("AI guide generation failed:", error.message);
    const providerNotConfigured = error.message === "AI provider is not configured";
    const quotaExceeded = error.message.startsWith("Gemini API quota exceeded");
    res.status(providerNotConfigured ? 503 : quotaExceeded ? 429 : 502).json({
      error: providerNotConfigured
        ? "AI provider is not configured on the server."
        : error.message || "AI generation failed because the configured provider could not complete the request.",
    });
  }
});

app.post("/api/analyze", async (req, res) => {
  const { title = "Study kit", difficulty = "Intermediate", materials = [], sourceText = "" } = req.body;
  const source = sourceText.trim();
  try {
    if (!source) throw new Error("No material text was provided");
    const prompt = `You are a personal learning architect and intelligent tutor. Analyze the uploaded class material below and create a clear, detailed study guide for "${title}" at ${difficulty} level.

MATERIAL-BASED LEARNING AND SOURCE ADHERENCE:
${materialAdherenceInstructions}

Organize the actual topics into a progressive, easy-to-follow sequence. Explain difficult ideas in smaller steps, preserve technical terms and examination-relevant details, and use examples or comparisons only when supported by the source. Do not use generic placeholder headings. Each section must be based on a real topic in the supplied material.

Return only valid JSON in this exact shape:
{"overview":"2-4 sentence summary of the uploaded material","sections":[{"heading":"actual topic from the source","content":"clear, complete, level-appropriate explanation using the source","points":["important source-based idea","supported example or application"],"keyTerms":[{"term":"important source term","meaning":"accurate student-friendly definition"}]}],"terms":[{"word":"term from the source","meaning":"clear student-friendly meaning"}]}

Uploaded material:
${source.slice(0, 120000)}`;
    const generated = await generateWithGemini(prompt);
    if (!generated?.overview || !Array.isArray(generated.sections)) throw new Error("Invalid AI response");
    res.json({ provider: "gemini", guide: { title, difficulty, ...generated, sourceCount: materials.length } });
  } catch (error) {
    console.error("AI guide generation failed:", error.message);
    res.status(error.statusCode || 502).json({ error: error.message });
  }
});

app.post("/api/questions", async (req, res) => {
  const count = Math.min(Math.max(Number(req.body.count || 10), 1), 50);
  const { title = "this study kit", difficulty = "Intermediate", type = "MCQ", source = "" } = req.body;
  const prompt = `Generate ${count} unique ${type} questions for a ${difficulty} student about "${title}" using only the supplied study summary. The summary represents the learner's uploaded study material and is the authoritative source: assess the actual concepts and details it contains, preserve technical meaning, and do not introduce outside facts or guess about material that is not present. Simplify question wording without simplifying away the knowledge being assessed.

${source.slice(0, 120000)}

Return valid JSON as {"questions":[{"prompt":string,"options":[4 strings],"answer":number,"topic":"short topic name","explanation":string}]}.
For every question, explanation is required and must briefly explain why the correct option is right, using the supplied study summary.
Set topic to the specific concept being tested so the student can track strengths and topics to revisit.
For Theory questions use 0 options and include a modelAnswer and explanation. MCQ answer must be the zero-based index of the correct option. Include varied concepts, applications, comparisons, and details from the summary.`;
  try {
    const generated = await generateWithGemini(prompt);
    if (!Array.isArray(generated.questions) || !generated.questions.length) throw new Error("Invalid AI response");
    if (generated.questions.some((question) => typeof question.explanation !== "string" || !question.explanation.trim())) {
      throw new Error("AI returned questions without explanations");
    }
    generated.questions = generated.questions.map((question) => ({
      ...question,
      topic: typeof question.topic === "string" && question.topic.trim() ? question.topic.trim() : "General review",
    }));
    res.json({ questions: generated.questions });
  } catch (error) {
    console.error("AI question generation failed:", error.message);
    res.status(error.statusCode || 502).json({ error: error.message });
  }
});

if (!process.env.VERCEL) {
  app.listen(PORT, () => console.log(`Kivo API listening on http://localhost:${PORT}`));
}

export default app;
