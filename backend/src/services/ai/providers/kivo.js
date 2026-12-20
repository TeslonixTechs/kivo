export default async function generateWithKivo(_prompt, options = {}) {
  const baseUrl = String(process.env.KIVO_AI_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");
  const task = options.task || "study-guide";
  const paths = {
    "study-guide": "/v1/study-guide",
    analyze: "/v1/analyze",
    questions: "/v1/questions",
    "evaluate-answer": "/v1/evaluate-answer",
  };
  const path = paths[task];
  if (!path) throw new Error(`Unsupported Kivo AI task: ${task}`);

  const body = task === "questions"
    ? {
        count: options.count,
        title: options.title,
        difficulty: options.difficulty,
        type: options.type,
        source: options.source,
        sourceSections: options.sourceSections,
        sourceDocuments: options.sourceDocuments,
      }
    : task === "evaluate-answer"
      ? {
          answer: options.answer,
          modelAnswer: options.modelAnswer,
        }
      : {
          title: options.title,
          difficulty: options.difficulty,
          source: options.source,
          sourceDocuments: options.sourceDocuments,
          academic: options.academic,
          mode: options.mode,
        };

  let response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch (error) {
    const serviceError = new Error(
      "Kivo AI service is unavailable. Start it on " + baseUrl + " or set KIVO_AI_URL to a running service.",
    );
    serviceError.statusCode = 503;
    throw serviceError;
  }

  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = typeof payload?.detail === "string"
      ? payload.detail
      : "Kivo AI request failed.";
    const error = new Error(detail);
    error.statusCode = response.status === 422 ? 422 : response.status === 503 ? 503 : 502;
    throw error;
  }
  if (task === "questions" || task === "evaluate-answer") return payload;
  return payload?.guide || payload;
}
