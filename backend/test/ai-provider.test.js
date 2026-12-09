import test from "node:test";
import assert from "node:assert/strict";

import generateWithKivo from "../src/services/ai/providers/kivo.js";

test("Gemini is the default AI provider", async () => {
  const previousProvider = process.env.AI_PROVIDER;
  delete process.env.AI_PROVIDER;
  try {
    const { activeProvider } = await import("../src/services/ai/index.js?default-provider-test");
    assert.equal(activeProvider, "gemini");
  } finally {
    if (previousProvider === undefined) delete process.env.AI_PROVIDER;
    else process.env.AI_PROVIDER = previousProvider;
  }
});

test("Gemini can be selected explicitly", async () => {
  const previousProvider = process.env.AI_PROVIDER;
  process.env.AI_PROVIDER = "gemini";
  try {
    const { activeProvider } = await import("../src/services/ai/index.js?explicit-gemini-test");
    assert.equal(activeProvider, "gemini");
  } finally {
    if (previousProvider === undefined) delete process.env.AI_PROVIDER;
    else process.env.AI_PROVIDER = previousProvider;
  }
});

test("Kivo study-guide requests preserve source metadata", async () => {
  const originalFetch = globalThis.fetch;
  const originalUrl = process.env.KIVO_AI_URL;
  let requestUrl;
  let requestBody;
  process.env.KIVO_AI_URL = "http://127.0.0.1:8000";
  globalThis.fetch = async (url, options) => {
    requestUrl = url;
    requestBody = JSON.parse(options.body);
    return {
      ok: true,
      json: async () => ({ guide: { overview: "Source-grounded", sections: [] } }),
    };
  };

  try {
    await generateWithKivo("ignored prompt", {
      task: "study-guide",
      title: "Anatomy",
      source: "Source text",
      sourceDocuments: [{ name: "Lecture.pdf", role: "lecture" }],
      academic: { course: "Human Anatomy" },
      mode: "comprehensive",
    });

    assert.equal(requestUrl, "http://127.0.0.1:8000/v1/study-guide");
    assert.deepEqual(requestBody.sourceDocuments, [{ name: "Lecture.pdf", role: "lecture" }]);
    assert.deepEqual(requestBody.academic, { course: "Human Anatomy" });
    assert.equal(requestBody.mode, "comprehensive");
  } finally {
    globalThis.fetch = originalFetch;
    if (originalUrl === undefined) delete process.env.KIVO_AI_URL;
    else process.env.KIVO_AI_URL = originalUrl;
  }
});
