/*
Historical Gemini provider implementation. It is intentionally inactive.
To switch, enable this provider in ../index.js and configure GEMINI_API_KEY
and optionally GEMINI_MODEL.

const parseJson = (text) => {
  const json = text.replace(/^```(?:json)?(?:\r?\n)?/i, "").replace(/\s*```$/, "").trim();
  try {
    return JSON.parse(json);
  } catch {
    const start = json.indexOf("{");
    const end = json.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(json.slice(start, end + 1));
    throw new Error("Gemini returned invalid JSON");
  }
};

export default async function generateWithGemini(prompt) {
  if (!process.env.GEMINI_API_KEY) throw new Error("AI provider is not configured");
  const configuredModel = process.env.GEMINI_MODEL || "gemini-3.8-flash";
  const model = configuredModel.startsWith("models/")
    ? configuredModel.slice("models/".length)
    : configuredModel;
  let retryCount = 0;

  while (true) {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          generationConfig: { responseMimeType: "application/json" },
          contents: [{ parts: [{ text: prompt }] }],
        }),
      },
    );

    if (response.ok) {
      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.map((part) => part.text || "").join("") || "";
      return parseJson(text);
    }

    const providerError = await response.json().catch(() => null);
    const message = providerError?.error?.message || "";
    const isQuotaError = response.status === 429 || /quota exceeded|billing details|rate.?limit/i.test(message);
    const isTransientFailure = [500, 502, 503, 504].includes(response.status);
    if (!isQuotaError && isTransientFailure && retryCount < 2) {
      await new Promise((resolve) => setTimeout(resolve, 400 * (2 ** retryCount)));
      retryCount += 1;
      continue;
    }

    const error = new Error(isQuotaError
      ? "Gemini API quota exceeded. Check billing or use an API key with available quota."
      : `Gemini request failed (${response.status})${message ? `: ${message}` : ""}`);
    error.statusCode = isQuotaError ? 429 : [429, 503].includes(response.status) ? 503 : 502;
    throw error;
  }
}
*/
