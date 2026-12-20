# Kivo AI System Specification

## 1. Current AI Architecture

Kivo has two distinct AI layers:

1. **Node/Express provider routing** for the browser app.
2. **Optional Python/Ollama educational service** selected by `AI_PROVIDER=kivo`.

The browser never calls model providers directly. It sends source text to `/api/study-guide` or `/api/questions`, and the Node backend selects a provider.

## 2. Providers and Models

| Provider | Current status | Default model |
|---|---|---|
| Gemini | Default and active | `gemini-3.8-flash` |
| Grok | Active when selected | `grok-4.7` |
| Kivo/Ollama | Active when selected | `qwen2.5:3b-instruct` |
| OpenAI | Inactive; implementation commented out | `gpt-4o-mini` |

The repository does not prove that the configured Gemini/Grok model names are valid at the current date. Model availability must be verified externally.

## 3. Provider Routing

`backend/src/services/ai/index.js` reads `AI_PROVIDER` at module load. Invalid values fall back to Gemini.

- Gemini: direct Google Generative Language API.
- Grok: xAI Responses API.
- Kivo: FastAPI endpoints at `KIVO_AI_URL`.
- OpenAI: throws “provider is inactive”.

## 4. Prompt Engineering

### Study guide prompt

The backend prompt:

- Assigns a careful university lecturer role.
- Requests a specific note style.
- Adds academic context.
- Requires source-grounded explanations.
- Requires exact source IDs and locations.
- Separates lecture scope and supplementary references.
- Requests reconciliation of disagreements.
- Requires empty arrays for unsupported content.
- Defines a detailed JSON schema.

The local Kivo engine creates a parallel prompt with source blocks and an explicit JSON schema.

### Question prompt

The backend asks for:

- Unique questions.
- MCQ or theory.
- Source-only facts.
- Citations.
- Explanations.
- Topic labels.
- Four distinct MCQ options.

The local engine validates count, question type, options, answer index, explanation, model answer, and citations.

## 5. Study Guide Generation

Frontend:

1. Extract source text.
2. Build `sourceDocuments`.
3. POST `/api/study-guide`.
4. Validate overview and sections.
5. Save guide variants.

Node:

1. Validate source text exists.
2. Build prompt.
3. Call provider.
4. Parse JSON.
5. Validate overview/sections.
6. Add source count and limitations.

Local Kivo engine:

1. Build source context and citation map.
2. Call Ollama JSON mode.
3. Validate and normalize generated fields.
4. Remove invalid citations.
5. Add references, limitations, source-truncated flag, and quality report.

## 6. Question Generation

The frontend sends a source built from guide overview, objectives, sections, tables, and references.

The backend:

- Clamps count to 1–50.
- Validates explanations.
- Adds a fallback topic.

The local Kivo engine:

- Requires exact count.
- Requires four unique options for MCQ.
- Requires a zero-based integer answer.
- Requires theory options to be empty.
- Requires model answer and explanation.
- Validates source citations.

## 7. Response Processing

Gemini/Grok parse fenced or embedded JSON.

The local engine:

- Parses Ollama JSON.
- Normalizes nested arrays.
- Removes malformed objects.
- Validates citations against source IDs/locations.
- Produces citation quality reports.
- Marks source truncation.

The frontend performs only high-level validation and does not independently verify factual correctness.

## 8. Conversation and Context Management

No conversation management exists.

- No chat history.
- No session memory.
- No vector database.
- No retrieval pipeline.
- No embeddings.
- No RAG framework.
- Context is a one-shot source bundle.
- The frontend sends the guide summary; the backend sends a prompt.
- The local engine caps source text with `KIVO_MAX_SOURCE_CHARACTERS`.

## 9. Error Handling and Restrictions

- Gemini retries transient 500/502/503/504 failures twice.
- Gemini maps quota/rate-limit errors to 429.
- Grok retries 500/502/503/504 and honors bounded `Retry-After`.
- Kivo maps unavailable service to 503.
- Ollama timeout defaults to 300 seconds.
- Backend body limit is 10 MB.
- Question count is capped at 50.
- No provider rate limiting is implemented by Kivo.
- No usage accounting or per-user quotas exist.
- No content moderation system exists.

## 10. Current Limitations

- AI-generated explanations are not fact-checked.
- Citation coverage is not factual accuracy.
- OCR and diagram understanding are absent.
- Automatic contradiction detection is absent.
- No proprietary foundation model exists.
- The TinyGPT checkpoint is a mechanics experiment.
- The local checkpoint in the repository is a 2-step character-level model (`vocab_size=44`, width 64, 4 heads, 2 layers, block size 32).
- The local engine uses Ollama for useful generation; it does not use the TinyGPT checkpoint for study content.
- Fine-tuning is a training prototype, not a production instruction model.
- No evaluation suite measures educational quality or hallucination.
- No conversation management or long-term memory exists.

## 11. Progressive Future Architecture

### Can use existing models now

- Better prompt/version management.
- Structured output schemas.
- Source-aware retrieval.
- Citation verification.
- Response quality scoring.
- Provider fallback.
- Usage quotas and cost tracking.
- Cached generation.
- Streaming UI.
- Model evaluation harness.

### Requires model training/fine-tuning

- A domain-specific Kivo instruction model.
- Better educational explanation style.
- Specialized theory answer evaluation.
- Stronger source-grounded generation.
- Custom tutor behavior.

This requires legal datasets, evaluation, training infrastructure, and human review.

### Requires additional infrastructure

- Vector database and embeddings.
- Document ingestion pipeline.
- Job queue and async generation.
- Object storage for source files.
- Cloud database and accounts.
- GPU serving and autoscaling.
- Observability and safety controls.
- Mobile push notifications.

## 12. Proposed Kivo AI Architecture

1. Mobile app sends a source/document ID and request type.
2. Backend authenticates and authorizes.
3. Ingestion service extracts and chunks source text.
4. Embeddings are stored in a vector database.
5. Retrieval selects relevant chunks.
6. Prompt builder adds source metadata and allowed citations.
7. Model gateway routes to provider/model with cost/quality policy.
8. Structured output validator checks schema and citations.
9. Quality gate flags unsupported claims.
10. Backend stores generation result and provenance.
11. Mobile app displays citations and limitations.

This architecture is a recommendation, not an existing implementation.
