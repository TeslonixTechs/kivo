const parseJson = (text) => {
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
    throw new Error("Grok returned invalid JSON");
  }
};

const getOutputText = (data) => {
  if (typeof data.output_text === "string") return data.output_text;
  return (data.output || [])
    .filter((item) => item.type === "message")
    .flatMap((item) => item.content || [])
    .filter((item) => item.type === "output_text" && typeof item.text === "string")
    .map((item) => item.text)
    .join("");
};

const getProviderError = (data) => data?.error?.message || data?.message || "";

export default async function generateWithGrok(prompt) {
  if (!process.env.GROK_API_KEY) throw new Error("AI provider is not configured");
  const model = process.env.GROK_MODEL || "grok-4.7";
  let lastStatus = 500;
  let lastError = "";
  let capacityStatus = false;
  let capacityError = "";
  let quotaExceeded = false;

  for (let retryCount = 0; ; retryCount += 1) {
    const response = await fetch("https://api.x.ai/v1/responses", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.GROK_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        input: [{ role: "user", content: prompt }],
        text: { format: { type: "json_object" } },
        store: false,
      }),
    });

    if (response.ok) {
      const data = await response.json();
      return parseJson(getOutputText(data));
    }

    lastStatus = response.status;
    const providerError = await response.json().catch(() => null);
    lastError = getProviderError(providerError);
    const isQuotaError = response.status === 429 || /quota exceeded|insufficient[_ ]quota|billing details/i.test(lastError);

    if ([429, 503].includes(response.status)) {
      capacityStatus = true;
      capacityError = lastError;
    }
    if (isQuotaError) quotaExceeded = true;

    const isTransientFailure = [500, 502, 503, 504].includes(response.status);
    if (isQuotaError || !isTransientFailure || retryCount >= 2) break;

    const retryAfter = Number(response.headers.get("retry-after"));
    const delay = Number.isFinite(retryAfter) && retryAfter > 0
      ? Math.min(retryAfter * 1000, 1000)
      : 400 * (2 ** retryCount);
    await new Promise((resolve) => setTimeout(resolve, delay));
  }

  if (quotaExceeded) {
    const error = new Error("Grok API rate limit or quota exceeded. Check your xAI billing and API key quota.");
    error.statusCode = 429;
    throw error;
  }
  if (capacityStatus) {
    lastStatus = 503;
    lastError = capacityError || lastError;
  }

  const error = new Error(`Grok request failed (${lastStatus})${lastError ? `: ${lastError}` : ""}`);
  error.statusCode = capacityStatus ? 503 : lastStatus === 429 ? 429 : 502;
  throw error;
}
