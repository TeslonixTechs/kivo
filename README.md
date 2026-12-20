# Kivo Developer Guide

Kivo is a browser-based study workspace for turning source materials into organized guides, practice questions, flashcards, and timed tests. It is built as a React progressive web app with an Express API and browser-local persistence.

This guide covers the application, frontend behavior, backend routes, and developer workflow.

## Product Overview

Kivo supports a complete study journey:

1. Create a learner profile.
2. Create and organize study kits.
3. Add PDFs, Word documents, PowerPoint slides, text, Markdown, CSV, RTF, or pasted notes.
4. Generate a study guide from the source text.
5. Review, edit, copy, read aloud, or download the guide.
6. Practice with smart questions and flashcards.
7. Create timed MCQ or theory tests.
8. Plan revisions, review progress, search guides, and run focus sessions.

The application is designed to remain useful when the network is unavailable. Saved guides, materials, flashcards, and study progress stay in IndexedDB; network-dependent generation and test creation require a connection.

## Technology Map

| Area | Implementation |
| --- | --- |
| Frontend | React 19, Vite 7, Tailwind CSS 3, Lucide icons |
| PWA | `vite-plugin-pwa`, fullscreen/standalone manifest, offline asset caching |
| Local persistence | IndexedDB via `frontend/src/lib/db.js` |
| Backend | Node.js, Express 5, CORS middleware |
| File handling | PDF.js, Mammoth, JSZip, browser file APIs |
| API transport | JSON `fetch` calls through `frontend/src/lib/api.js` |
| Deployment | Vercel services or separate frontend/backend hosting |

The repository is split into:

```text
frontend/   React PWA, UI, browser extraction, IndexedDB, and PWA setup
backend/    Express API, route handlers, middleware, and generation orchestration
```

## App Journey and Implementation Phases

### Phase 1: Splash and onboarding

The app starts with an animated splash screen. After boot, `App.jsx` loads the profile, kits, and activity records from IndexedDB.

If no profile exists, the user completes three onboarding steps:

1. Name
2. Learning goal
3. Challenge level: Beginner, Intermediate, Advanced, or Expert

The profile is saved as the `current` record in the `profile` IndexedDB store.

### Phase 2: Dashboard and library

The dashboard is the main landing screen:

- Personalized greeting and date
- Create-study-kit call to action
- Searchable academic library
- Kits grouped by institution, academic session, level, semester, and course
- Study-kit import from a Kivo backup ZIP
- Focus time and answered-question totals
- Link to study tools

Kits are sorted newest first and stored as individual records in the `kits` object store.

### Phase 3: Create a study kit

A kit requires a topic name and supports:

- Difficulty: Beginner, Intermediate, Advanced, or Expert
- Optional institution
- Optional academic session
- Optional level
- Optional semester
- Optional course code
- Optional course name
- Note style:
  - Comprehensive notes
  - Help me understand
  - Examination preparation
  - Generate all three

Creating a kit saves it locally and immediately opens the study workspace.

### Phase 4: Add source materials

The Materials tab accepts:

- PDF
- DOC/DOCX
- PPT/PPTX
- TXT
- MD
- CSV
- RTF
- PNG, JPG/JPEG, WEBP, GIF, and BMP
- Pasted text

The frontend extracts readable text before a guide request:

- PDF: selectable text by page
- DOCX: raw text through Mammoth
- PPTX: text from slide XML
- TXT/MD/CSV/JSON/XML: direct text
- RTF: basic text cleanup
- Images: recorded as an extraction limitation

Each material can be labeled as lecturer material, textbook/reference, student notes, past exam/exam guide, or another source type. Changing a material or adding/removing a source clears the previous generated guide so the content is not presented as current.

### Phase 5: Generate and review a guide

The Guide tab:

- Reads and extracts all material text
- Sends the source text and source metadata to the backend
- Generates one or three note variants based on the kit's note style
- Saves the generated guide and source references locally
- Shows generation progress and extraction limitations
- Supports guide editing and saving
- Supports copy-to-clipboard
- Supports browser text-to-speech
- Downloads a PDF
- Provides a section learning-path navigation

Guide variants are stored independently as `guideVariants`; the selected variant is exposed as `kit.guide`.

### Phase 6: Practice and testing

The Flashcards tab creates review cards from guide key terms and supports:

- Reveal-and-review interaction
- Review-all mode
- Due-card scheduling
- Import/export of flashcard decks

The Smart Study tab:

- Generates questions from the saved guide
- Keeps up to 50 unique questions in an offline reserve
- Supports saved-question practice when offline
- Records answer correctness and topic
- Displays explanations and source references
- Summarizes weak topics and recent sessions

The Test tab:

- Configures MCQ or theory mode
- Configures difficulty, question count, and timer
- Runs a timed test
- Supports answer review and submission confirmation
- Saves test history and score
- Displays answer-by-answer review

### Phase 7: Study tools

The Tools page has four tabs:

| Tab | Function |
| --- | --- |
| Planner | Select a kit, set an exam date, and build a day-by-day list of guide sections, weak topics, and due flashcards |
| Progress | Show answer count, answer accuracy, focus time, completed sessions, seven-day focus chart, and weak topics |
| Focus | Run a 1–180 minute timer and save completed focus sessions |
| Search | Search saved guide titles, overviews, sections, key terms, and revision notes across the library |

### Phase 8: Personalization and data control

The Settings page provides:

- Light or dark theme
- Default, large, or extra-large text
- High-contrast mode
- Full backup download
- Backup restore
- Learning-profile summary
- Local-data reset

Backups are ZIP files containing `manifest.json`, profile data, kits, activities, and uploaded source files.

## Navigation and Tabs

### Main navigation

The desktop sidebar and mobile bottom navigation expose:

- Home
- Study kits
- Tools
- Settings

The `screen` state in `App.jsx` controls the currently rendered page. The sidebar is hidden on narrow screens and replaced by the bottom navigation.

### Study-kit tabs

Each study kit exposes five tabs:

| Tab | Purpose |
| --- | --- |
| Study guide | Generate, view, edit, export, and read guide content |
| Materials | Upload, paste, label, and remove source files |
| Flashcards | Review terms and manage the card deck |
| Smart study | Generate and answer practice questions |
| Test | Configure, run, and review tests |

### Tools tabs

The Tools page exposes Planner, Progress, Focus, and Search.

## Frontend Architecture

### Main state

`frontend/src/App.jsx` owns:

- Boot/loading state
- Theme
- Text scale
- High-contrast preference
- Current profile
- Study kits
- Activity records
- Current screen
- Selected kit

It coordinates IndexedDB reads and writes, then passes focused callbacks into each screen.

### IndexedDB model

`frontend/src/lib/db.js` opens database `kivo` at version 1.

| Store | Key | Purpose |
| --- | --- | --- |
| `profile` | `id` | One profile record, stored as `current` |
| `kits` | `id` | Study kits, guides, materials metadata, progress, and test data |
| `activity` | `id` | Focus sessions and other activity records with a `createdAt` index |

The database stores file blobs inside kit material records. Backup creation extracts those blobs into a ZIP and restores them from stored paths.

### API URL behavior

`frontend/src/lib/api.js` resolves API URLs:

- `VITE_API_URL` overrides the API base.
- In development, requests default to `http://localhost:4000`.
- In production, requests use the same origin unless `VITE_API_URL` is set.

Vite proxies `/api` to `http://localhost:4000` during local development.

### PWA behavior

`frontend/vite.config.js` defines:

- App name and short name: Kivo
- Fullscreen/standalone display
- Portrait orientation
- PWA icons
- Automatic update registration
- Offline caching for application assets
- `NetworkOnly` handling for `/api/*`

The PWA shell can be cached, but generation requests still require a live backend.

## Brand and Visual Language

Kivo uses a deep navy, vivid violet, and cyan visual system with a soft cloud-white canvas.

### Core colors

| Role | Hex |
| --- | --- |
| Primary violet | `#7C3AED` |
| Cyan accent | `#00D4FF` |
| Midnight navy | `#0B0F24` |
| Secondary navy | `#171D38` |
| Cloud white | `#F5F7FF` |
| Soft violet | `#A78BFA` |
| Muted slate | `#929BB5` |
| Deep violet | `#3B0764` |

The PWA manifest uses `#7C3AED` as its theme color and `#F5F7FF` as its background color.

### Supporting palette

| Role | Hex |
| --- | --- |
| Success | `#00A884` |
| Error/destructive | `#D95B72` |
| Light violet surface | `#EEE8FF` |
| Light cyan surface | `#DFF8FF` |
| Warm accent surface | `#FFF0DE` |

The Tailwind configuration also declares:

- Ink: `#17231C`
- Cream: `#F6F7F2`
- Lime: `#DFF36D`
- Forest: `#234C38`

### Typography and shape

- Interface font: Inter with system fallbacks
- Editorial headings: Georgia serif
- Primary controls: 12px rounded corners
- Major cards and panels: 18–28px rounded corners
- Primary buttons use violet with a soft violet shadow
- The splash, onboarding, and hero use violet/cyan gradients
- Dark mode uses midnight navy surfaces and softened violet/cyan accents

## Backend Architecture

`backend/src/app.js` creates the Express app and mounts all route groups under `/api`.

The backend uses:

- `express.json({ limit: "10mb" })`
- Shared CORS middleware
- Route modules for health, guide/analyze, and questions
- `src/server.js` for local and Render startup
- `src/index.js` for serverless/Vercel export

### Route map

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Report API readiness and configured generation availability |
| `POST` | `/api/study-guide` | Create a guide from source text and source metadata |
| `POST` | `/api/analyze` | Create an analyzed guide variant from source text |
| `POST` | `/api/questions` | Create practice or test questions from guide source text |

### `GET /api/health`

Returns:

```json
{
  "ok": true,
  "provider": "gemini",
  "configuredProvider": "gemini",
  "aiAvailable": true
}
```

`provider` becomes `not-configured` when the selected provider is not ready. The route performs a short readiness check for the configured provider.

### `POST /api/study-guide`

Accepted body fields:

- `title`
- `difficulty`
- `materials`
- `sourceText`
- `sourceDocuments`
- `academic`
- `mode`

The route:

1. Trims and validates `sourceText`.
2. Builds the study-guide request.
3. Validates the returned overview and sections.
4. Returns the guide plus provider, note mode, source count, and extraction limitations.

Example response:

```json
{
  "provider": "gemini",
  "guide": {
    "title": "Brachial Plexus",
    "difficulty": "Intermediate",
    "overview": "...",
    "sections": [],
    "noteMode": "comprehensive",
    "sourceCount": 2,
    "extractionLimitations": []
  }
}
```

Errors are returned with a provider-not-configured `503` or an upstream/request `502` status.

### `POST /api/analyze`

Uses the same source and academic fields as `/api/study-guide`, but requests the analysis-oriented guide shape. It validates the overview and sections and returns the guide with note mode, source count, and extraction limitations.

### `POST /api/questions`

Accepted body fields:

- `title`
- `difficulty`
- `type`
- `count`
- `source`
- `sourceSections`
- `sourceDocuments`

The route:

1. Clamps `count` to 1–50.
2. Defaults title, difficulty, and type.
3. Builds the question request.
4. Validates that questions are returned with explanations.
5. Adds a default topic when one is missing.
6. Returns `{ "questions": [...] }`.

The frontend uses this route for Smart Study and test generation.

## Local Development

Prerequisites:

- Node.js with npm
- A supported browser with IndexedDB

Install frontend and backend dependencies:

```powershell
npm run install:all
```

Start both applications:

```powershell
npm run dev
```

Local URLs:

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:4000`

The frontend Vite server proxies `/api` to the backend.

Build the frontend:

```powershell
npm run build
```

The production build is written to `frontend/dist`.

## Deployment

The repository supports:

- Separate frontend and backend services
- Vercel's multi-service configuration
- Render for the Express backend
- Vercel or Netlify for the frontend

For a separate deployment:

1. Deploy `backend/` and configure its environment variables.
2. Deploy `frontend/` with `VITE_API_URL` set to the backend URL.
3. Add frontend origins to `ALLOWED_ORIGINS` or `CLIENT_URL`.
4. Serve the frontend over HTTPS so PWA installation works.

The backend is also exposed through `backend/src/index.js` for serverless deployment.

## Developer Notes

- Keep browser-only file extraction in the frontend.
- Keep route validation and response-shape checks in the backend.
- Preserve the `kit.guide`, `kit.guideVariants`, `kit.sourceDocuments`, and `kit.materials` shapes when changing guide behavior.
- Use `db.kits.save()` for kit updates; do not bypass IndexedDB.
- Clear guide variants whenever materials or source roles change.
- Keep `/api/*` requests `NetworkOnly` in the PWA configuration.
- Test both light and dark themes and narrow-screen navigation.
- Preserve accessible names and keyboard behavior for controls.
- Use `frontend/src/styles.css` as the source of truth for the current visual palette.
