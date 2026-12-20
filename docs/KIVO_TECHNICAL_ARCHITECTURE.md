# Kivo Technical Architecture

## 1. Audit Summary

Kivo is a three-part repository:

```text
frontend/   React PWA and browser-local persistence
backend/    Express API and provider routing
ai_engine/  Python/Ollama educational prototype and tiny Transformer experiments
```

The current worktree contains pre-existing modifications in `ai_engine/README.md`, `ai_engine/kivo_ai/generation.py`, and `ai_engine/tests/test_generation.py`. The audit uses the current files as the source of truth.

Validation performed:

- Frontend production build: passed.
- Backend Node tests: 5 passed.
- AI-engine Python tests: 31 passed.
- Build warning: main JS bundle exceeds 500 kB; PDF worker and jsPDF chunks are large.

## 2. Repository Structure

| Path | Responsibility |
|---|---|
| `frontend/src/App.jsx` | Main screen/state coordinator |
| `frontend/src/screens/*` | Dashboard, onboarding, create kit, study kit, tools, settings |
| `frontend/src/components/*` | App shell, logo, loading, PWA install/offline, number stepper, guide renderer |
| `frontend/src/lib/db.js` | IndexedDB abstraction |
| `frontend/src/lib/backup.js` | ZIP backup validation and restoration |
| `frontend/src/lib/api.js` | API base URL resolution |
| `frontend/src/styles.css` | Main visual system and responsive/dark-mode rules |
| `frontend/vite.config.js` | Vite, PWA manifest, Workbox caching, dev proxy |
| `backend/src/app.js` | Express middleware and route mounting |
| `backend/src/routes/*` | Health, guide/analyze, questions |
| `backend/src/services/ai/*` | Provider selection and provider adapters |
| `backend/src/services/prompts/*` | Prompt construction |
| `backend/src/middleware/cors.js` | Origin allow-list |
| `ai_engine/kivo_ai/api.py` | FastAPI endpoints |
| `ai_engine/kivo_ai/generation.py` | Ollama calls, schemas, citation validation |
| `ai_engine/kivo_ai/educational.py` | Extractive local fallback helpers; not used for normal generation |
| `ai_engine/kivo_ai/model.py` | Tiny GPT experiment |
| `ai_engine/kivo_ai/train.py` | Tiny model training/sample |
| `ai_engine/kivo_ai/fine_tune.py` | Instruction fine-tuning experiment |

Python dependencies are `torch>=2.10`, `fastapi>=0.115`, `uvicorn[standard]>=0.34`, and `python-dotenv>=1.0`. No Python version is pinned in a project config.

## 3. Frontend Architecture

- React 19.3.1 resolved in the lockfile; manifest allows `^19.1.1`.
- Vite 7.3.7 resolved; manifest allows `^7.1.7`.
- JSX is used without TypeScript.
- State is component-local plus top-level `App.jsx`.
- No Redux, Zustand, Context, router, or React Query.
- `App.jsx` uses a string `screen` state rather than URL routes.
- IndexedDB is the durable database.
- `localStorage` stores theme, text scale, and high contrast.
- `sessionStorage` stores focus-timer state.
- Browser APIs handle clipboard, speech synthesis, file extraction, and downloads.

### Frontend dependencies

| Dependency | Resolved version |
|---|---|
| React / React DOM | 19.3.1 |
| Vite | 7.3.7 |
| `@vitejs/plugin-react` | 4.7.0 |
| `vite-plugin-pwa` | 2.0.0 |
| Tailwind CSS | 3.4.19 |
| PDF.js | 5.7.284 |
| jsPDF | 3.0.4 |
| JSZip | 3.10.2 |
| Mammoth | 1.13.0 |
| Lucide React | 0.544.0 |

`pptx2json` is declared in `frontend/package.json` but is not imported by current source. `sharp` is a dev dependency for icon generation.

## 4. Backend Architecture

- Node.js ES modules.
- Express 5.3.0 resolved.
- `dotenv` 17.4.2.
- `cors` 2.8.6.
- `src/server.js` listens on `PORT` or 4000.
- `src/index.js` exports the app for serverless deployment.
- No controller/service database layer.
- Provider routing is a simple module-level `activeProvider`.

### Important dependency mismatch

`backend/package.json` declares `mammoth`, `multer`, and `pdf-parse`, but `backend/package-lock.json` top-level package data only records `cors`, `dotenv`, and `express`. The backend source does not import these packages. This should be resolved before a mobile rebuild.

## 5. Navigation and State

The app has no URL router. `App.jsx` renders:

- Splash
- Loading
- Onboarding
- Dashboard
- Create Kit
- Study Kit
- Tools
- Settings

Study Kit owns a `tab` state: guide, materials, flashcards, smart, test. Tools owns: planner, progress, focus, search.

Top-level updates always save the entire kit through `db.kits.save()`. This is simple but may be inefficient for large blobs.

## 6. IndexedDB Schema

Database: `kivo`, version 1.

### `profile`

Key path `id`.

```text
id: "current"
name: string
goal: string
level: string
```

### `kits`

Key path `id`.

Important fields:

```text
id, title, difficulty, noteMode, academic, materials[], guide,
guideVariants{}, sourceDocuments[], progress, examDate,
flashcardProgress{}, smartStudyQuestionReserve[], studyActivity[],
testHistory[], createdAt
```

`materials[]` contains `{id,name,size,type,blob,role,createdAt}`. `sourceDocuments[]` contains extracted metadata and locations but not raw text. `studyActivity[]` records `{id,sessionId,question,topic,correct,answeredAt}`. `testHistory[]` contains attempts with questions, answers, score, and completion time.

### `activity`

Key path `id`, index `createdAt`.

```text
id, type, createdAt, durationSeconds, startedAt
```

No server database or cloud schema exists.

## 7. API Contracts

All routes are mounted under `/api`.

### `GET /api/health`

Returns provider readiness:

```json
{"ok":true,"provider":"gemini","configuredProvider":"gemini","aiAvailable":true}
```

If provider is not configured, `provider` becomes `"not-configured"`.

### `POST /api/study-guide`

Request:

```json
{
  "title":"Brachial Plexus",
  "difficulty":"Intermediate",
  "materials":[{"id":"...","name":"lecture.pdf","role":"lecture"}],
  "sourceText":"...",
  "sourceDocuments":[{"id":"...","name":"lecture.pdf","role":"lecture","segments":[{"sourceId":"...","location":"Page 4","text":"..."}]}],
  "academic":{"courseCode":"ANA 231","course":"Human Anatomy"},
  "mode":"comprehensive"
}
```

Response:

```json
{"provider":"gemini","guide":{"title":"...","difficulty":"Intermediate","overview":"...","sections":[],"noteMode":"comprehensive","sourceCount":1,"extractionLimitations":[]}}
```

Errors:

- 503 provider not configured.
- 502/429 provider failures.
- 502 invalid model response.

### `POST /api/analyze`

Same request shape as study-guide. It invokes the same prompt builder with the selected mode.

### `POST /api/questions`

Request:

```json
{"title":"Brachial Plexus","difficulty":"Intermediate","type":"MCQ","count":20,"source":"...","sourceSections":[],"sourceDocuments":[]}
```

Count is clamped to 1–50. Response:

```json
{"questions":[{"prompt":"...","options":["..."],"answer":0,"topic":"...","explanation":"...","sourceRefs":[]}]}
```

## 8. Authentication and Security

- No authentication or authorization.
- CORS allow-list only.
- JSON body limit 10 MB.
- API keys remain server-side.
- No rate limiting.
- No request quotas.
- No CSRF protection.
- No server-side input schema library.
- No server-side file upload route.
- No security headers middleware.
- No audit logs.
- No encryption at rest in the app.
- Backup ZIP is not encrypted.

The CORS middleware allows no-origin requests and configured origins. It does not authenticate callers.

## 9. Environment Configuration

| Variable | Purpose |
|---|---|
| `PORT` | Express port |
| `AI_PROVIDER` | `gemini`, `grok`, `openai`, or `kivo` |
| `GEMINI_API_KEY` | Gemini credential |
| `GEMINI_MODEL` | Gemini model |
| `GROK_API_KEY` | xAI credential |
| `GROK_MODEL` | xAI model |
| `OPENAI_API_KEY` | OpenAI credential |
| `OPENAI_MODEL` | OpenAI model |
| `KIVO_AI_URL` | Python service URL |
| `CLIENT_URL` | Allowed frontend origin |
| `ALLOWED_ORIGINS` | Comma-separated origins |
| `VITE_API_URL` | Frontend API base |
| `OLLAMA_BASE_URL` | Ollama URL |
| `OLLAMA_MODEL` | Ollama model |
| `OLLAMA_NUM_CTX` | Context size |
| `OLLAMA_MAX_OUTPUT_TOKENS` | Output cap |
| `OLLAMA_TIMEOUT_SECONDS` | Ollama timeout |
| `KIVO_MAX_SOURCE_CHARACTERS` | Local source input cap |

Actual `.env` files exist locally and are ignored by Git. Never place real secrets in documentation.

## 10. Error Handling

- Frontend catches and displays guide, question, backup, flashcard, timer, and save errors.
- Test generation failure uses `window.alert`.
- Backend catches provider errors and maps status codes.
- Provider adapters retry transient Gemini/Grok failures.
- No centralized frontend error boundary.
- No centralized backend error middleware.
- No telemetry or structured logging.

## 11. Deployment

- `frontend/vite.config.js` builds PWA assets.
- `backend/src/server.js` is used locally and by Render.
- `backend/src/index.js` is exported for Vercel.
- `vercel.json` defines backend/frontend services and rewrites.
- `DEPLOYMENT.md` documents Render, Vercel, and Netlify.
- `assetlinks.json` contains a placeholder Android package `com.example.kivo`.
- No database connection configuration exists.
- No media storage service exists.

## 12. Current Technical Debt

1. No authentication/account model.
2. No server database.
3. Test timer is not enforced.
4. Text-scale state mismatch (`kivo:text-scale` vs CSS `data-text-size`).
5. OpenAI provider implementation is commented out and inactive.
6. Backend package manifest/lock mismatch.
7. PWA assetlinks package is a placeholder.
8. Large frontend bundle and chunk warning.
9. No route-level validation schemas.
10. No rate limiting or abuse protection.
11. No automated UI tests.
12. No native mobile implementation.
13. `AppShell` links “Study kits” to `screen="kits"`, but `App.jsx` has no kits branch; it falls back to Dashboard.
14. Boot/profile loading uses `Promise.all(...).then(...)` without a catch, so IndexedDB failures can leave the app loading.
