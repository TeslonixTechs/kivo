# Kivo AI Mobile App Builder Master Prompt

Paste the following prompt into an AI mobile app builder. It describes the current application without claiming missing features are implemented.

---

You are rebuilding Kivo, a local-first study platform. Recreate the current product accurately, but do not invent features that are not listed.

## Product

Kivo turns uploaded/pasted study material into source-aware guides, practice questions, flashcards, and timed tests. It includes onboarding, an academic library, guide editing/export, smart study, test history, study planning, progress, focus timer, guide search, themes, accessibility settings, and ZIP backup/restore.

The current app has no authentication, server database, cloud sync, push notifications, or native mobile app. Preserve local-first behavior unless the user explicitly asks to add accounts/cloud sync.

## Target Platforms

Build Android and iOS mobile applications. Use one shared codebase if it preserves native behavior. Provide responsive layouts and safe-area support.

## Existing Architecture

- React PWA frontend, currently browser-local.
- Express API for generation requests.
- IndexedDB for profile, kits, materials, guides, progress, tests, and activity.
- Optional Python/FastAPI/Ollama service.
- Gemini is the default provider; Grok is available; OpenAI is inactive.

## Required Screens

1. Splash
2. Three-step onboarding
3. Dashboard
4. Create Kit
5. Study Kit with Guide, Materials, Flashcards, Smart Study, Test tabs
6. Tools with Planner, Progress, Focus, Search tabs
7. Settings

## Feature Requirements

- Create a local learner profile with name, goal, and level.
- Create kits with title, difficulty, academic metadata, and note style.
- Add PDF, DOCX, PPTX, TXT, MD, CSV, RTF, image, or pasted text.
- Extract selectable PDF text by page.
- Extract DOCX text and PPTX slide text.
- Record unsupported image/scanned content limitations.
- Generate comprehensive, understanding, or examination guide variants.
- Display source citations and source limitations.
- Edit guide title, intro, overview, objectives, sections, points, and revision summary.
- Copy, read aloud, and export guide PDF.
- Review flashcards with known/review scheduling.
- Import/export flashcard JSON.
- Generate MCQ Smart Study questions and retain up to 50 offline questions.
- Record answer activity and weak topics.
- Generate MCQ/theory tests with difficulty/count/time settings.
- Save up to 20 test attempts.
- Plan by exam date.
- Show focus time, accuracy, weak topics, and seven-day chart.
- Run a 1–180 minute focus timer.
- Search saved guide content.
- Support light/dark theme, text scale, and high contrast.
- Export/import ZIP backups with material blobs.
- Reset local data.

Do not claim the test timer is enforced; the current timer setting is not implemented in the test run. Clearly mark this as a known gap unless the user asks to implement it.

## UI System

- Primary violet `#7C3AED`.
- Cyan `#00D4FF`.
- Midnight `#0B0F24`.
- Secondary navy `#171D38`.
- Cloud white `#F5F7FF`.
- Muted slate `#929BB5`.
- Success `#00A884`.
- Error `#D95B72`.
- Interface font: Inter/system; editorial headings: Georgia.
- 44px minimum touch targets.
- Major cards: 18–28px radius.
- Desktop sidebar; mobile bottom navigation.
- Safe-area support.
- Dark-mode overrides.
- Lucide-style icons.
- Splash moving shapes, burst, and reveal.

## Data Model

Use a local database with:

- profile: id, name, goal, level.
- kits: id, title, difficulty, noteMode, academic, materials, guide, guideVariants, sourceDocuments, progress, examDate, flashcardProgress, smartStudyQuestionReserve, studyActivity, testHistory, createdAt.
- activity: id, type, createdAt, durationSeconds, startedAt.

For mobile, use SQLite or a platform-native database. Keep material blobs locally. Preserve backup compatibility where practical.

## Backend API

The current backend exposes:

- `GET /api/health`
- `POST /api/study-guide`
- `POST /api/analyze`
- `POST /api/questions`

`POST /api/questions` accepts title, difficulty, type, count, source, sourceSections, and sourceDocuments. Count is 1–50.

Use JSON. Validate response shapes. Return explicit provider errors. Do not expose API keys to the mobile app.

## AI Requirements

- Gemini is default.
- Grok is optional.
- Kivo/Ollama is optional.
- OpenAI is inactive.
- Use source-grounded prompts.
- Require exact source IDs/locations.
- Parse structured JSON.
- Validate guide overview/sections.
- Validate MCQ options, answer index, explanations, and theory model answers.
- Explain that citation coverage does not prove factual accuracy.
- Do not claim a proprietary model exists.

## Authentication

The current app has none. If accounts are added, specify auth provider, sign-up/login, recovery, session refresh, authorization, deletion, and account migration before implementation.

## Offline

- Saved guides, materials, flashcards, and progress must remain available offline.
- Guide/question/test generation requires network.
- Saved Smart Study questions may be practiced offline.
- Do not cache `/api/*` responses as PWA content.

## Security

- Keep provider keys server-side.
- Use HTTPS.
- Validate and sanitize all inputs.
- Add authentication and rate limiting if accounts/cloud sync are introduced.
- Encrypt backups if they contain sensitive study material.
- Do not log source content or secrets.

## Development Sequence

1. Establish mobile project and design system.
2. Implement local database and migration.
3. Implement onboarding and navigation.
4. Implement dashboard and kit creation.
5. Implement material import/extraction.
6. Implement guide generation and guide renderer.
7. Implement flashcards and Smart Study.
8. Implement tests and history.
9. Implement tools/settings/backup.
10. Add API integration and provider error states.
11. Test offline behavior, accessibility, Android/iOS, and production deployment.

## Evidence Rule

If a requested feature cannot be verified from this source description, mark it “not implemented” or “requires a new decision.” Do not silently invent it.

---
