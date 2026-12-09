import generateWithGemini from "./providers/gemini.js";
import generateWithGrok from "./providers/grok.js";
import generateWithOpenAI from "./providers/openai.js";
import generateWithKivo from "./providers/kivo.js";

const providerName = String(process.env.AI_PROVIDER || "gemini").trim().toLowerCase();
export const activeProvider = ["gemini", "kivo", "grok", "openai"].includes(providerName)
  ? providerName
  : "gemini";

const providers = {
  gemini: generateWithGemini,
  grok: generateWithGrok,
  openai: generateWithOpenAI,
  kivo: generateWithKivo,
};

export default async function generateStructuredContent(prompt, options = {}) {
  return providers[activeProvider](prompt, options);
}
