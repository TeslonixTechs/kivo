/*
Optional OpenAI provider implementation. It is intentionally inactive.
To switch, enable this provider in ../index.js and configure OPENAI_API_KEY
and optionally OPENAI_MODEL.

const parseJson = (text) => {
  const json = text.replace(/^```(?:json)?(?:\r?\n)?/i, "").replace(/\s*```$/, "").trim();
  try {
    return JSON.parse(json);
  } catch {
    const start = json.indexOf("{");
    const end = json.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(json.slice(start, end + 1));
    throw new Error("OpenAI returned invalid JSON");
  }
};

export default async function generateWithOpenAI(prompt) {
  if (!process.env.OPENAI_API_KEY) throw new Error("AI provider is not configured");

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || "gpt-4o-mini",
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
    }),
  });

  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const message = data?.error?.message || "";
    const error = new Error(`OpenAI request failed (${response.status})${message ? `: ${message}` : ""}`);
    error.statusCode = response.status === 429 ? 429 : [500, 502, 503, 504].includes(response.status) ? 503 : 502;
    throw error;
  }

  return parseJson(data.choices?.[0]?.message?.content || "");
}
*/

export default async function generateWithOpenAI(_prompt) {
  throw new Error("OpenAI provider is inactive. Configure and enable a provider implementation.");
}
