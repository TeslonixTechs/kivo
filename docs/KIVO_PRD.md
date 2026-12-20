# Kivo Product Requirements Document

## 1. Product Summary

Kivo is a browser-based, local-first study workspace. It turns uploaded or pasted study material into source-aware guides, practice questions, flashcards, and timed tests. It also provides a study planner, progress summaries, guide search, focus timer, themes, accessibility settings, and ZIP backup/restore.

The current application is a React PWA plus an Express API. It is not a cloud account system. User profiles, kits, source blobs, guides, progress, tests, and activity are stored in browser IndexedDB.

## 2. Target Users

- University and professional students organizing course material.
- Learners who need source-grounded revision notes.
- Students who want MCQ/theory practice and flashcards.
- Learners who want local study progress and focus tracking.
- Users who need a PWA that can retain saved content while offline.

The repository does not contain user research, personas, or market sizing.

## 3. Problems Solved

- Converts heterogeneous source files into readable study content.
- Keeps source roles and locations for citations.
- Provides multiple note styles.
- Creates practice questions and test questions from a saved guide.
- Makes review work available offline after generation.
- Organizes kits by academic hierarchy.
- Provides a local backup/restore mechanism.

## 4. Status Legend

- **Implemented:** present and exercised by source code.
- **Partial:** UI or logic exists but is incomplete or not fully integrated.
- **Missing:** no implementation found.
- **Unverified:** source does not prove runtime behavior.

## 5. Functional Requirements and Feature Inventory

| Feature | Purpose / interaction | Screen | Implementation | Status | Outstanding issues |
|---|---|---|---|---|---|
| Animated splash | Introduces Kivo during boot | Splash | `SplashScreen.jsx`, timed phases | Implemented | Fixed 5-second duration |
| Profile onboarding | Name, learning goal, challenge level | Onboarding | Three local steps; profile saved to IndexedDB | Implemented | No account or server sync |
| Dashboard | Personalized home and library overview | Dashboard | Search, grouped kits, create/import, progress summary | Implemented | Streak is passed as zero; no real streak calculation |
| Academic library | Group kits by institution/session/level/semester/course | Dashboard | In-memory grouping and search | Implemented | Search does not include guide content |
| Create kit | Create topic with difficulty and note style | Create Kit | Local UUID kit record | Implemented | No server-side validation or account ownership |
| Academic metadata | Institution, session, level, semester, course code/course | Create Kit, Study Kit | Stored inside kit | Implemented | No controlled vocabulary |
| Material upload | Add PDF/DOC/DOCX/PPT/PPTX/TXT/MD/CSV/RTF/images | Materials | Browser file input and drag/drop; Blob stored in IndexedDB | Implemented | No upload size limit in UI; .doc/.ppt are listed but extraction is not implemented |
| Pasted notes | Add copied text as a `.txt` Blob | Materials | Creates a local material record | Implemented | No explicit character limit |
| Source roles | Lecturer, textbook, notes, exam, other | Materials | Role stored per material | Implemented | No server-side role validation |
| PDF extraction | Extract selectable text by page | Guide generation | PDF.js | Implemented | Scanned pages and diagrams are not interpreted |
| DOCX extraction | Extract raw text | Guide generation | Mammoth | Implemented | Page references are unavailable |
| PPTX extraction | Extract slide text | Guide generation | JSZip XML parsing | Implemented | Images and diagrams are not interpreted |
| Text extraction | TXT/MD/CSV/JSON/XML | Guide generation | Blob text | Implemented | JSON/XML are accepted by extraction but UI accept attribute does not list them |
| RTF extraction | Basic text cleanup | Guide generation | Regex cleanup | Implemented | Formatting/layout lost |
| Image handling | Record unsupported limitation | Materials/Guide | Browser MIME/extension detection | Implemented | No OCR or image understanding |
| Guide generation | Create guide from source text | Guide | Frontend extraction + `/api/study-guide` | Implemented | Network-dependent; provider availability varies |
| Three note styles | Comprehensive, understanding, examination | Guide | Kit noteMode and generated variants | Implemented | Style behavior depends on provider |
| Generate all styles | Create all three variants | Guide | Sequential frontend requests | Implemented | No per-mode partial failure recovery |
| Guide editing | Edit title, intro, overview, objectives, sections, revision summary | Guide | Local draft and kit update | Implemented | Editor does not expose every generated field |
| Read aloud | Browser speech synthesis | Guide | `SpeechSynthesisUtterance` | Implemented | Browser support varies |
| Copy guide | Copy assembled notes | Guide | Clipboard API | Implemented | Clipboard permission can fail |
| Download guide | Export guide to PDF | Guide | jsPDF | Implemented | PDF layout is manually generated |
| Clickable key terms | Show inline definitions | Guide | `StudyNotes` term hints | Implemented | Matching is simple regex |
| Source citations | Show source name/location | Guide | `sourceRefs` mapped to source documents | Implemented | Citation correctness depends on model |
| Flashcard review | Reveal term/definition and rate known/review | Flashcards | Guide terms + spaced scheduling | Implemented | Simple interval logic, not a full SRS |
| Flashcard import/export | JSON deck transfer | Flashcards | Validated JSON + kit update | Implemented | 2 MB/500-card limits |
| Smart Study | Generate MCQ practice | Smart Study | `/api/questions`, local question reserve | Implemented | 20 questions per generated session |
| Offline question reserve | Practice saved questions offline | Smart Study | Up to 50 unique questions in kit | Implemented | Reserve is not a separate store |
| Study activity | Record answers, topics, accuracy, recent sessions | Smart Study | `kit.studyActivity`, capped at 500 | Implemented | No server sync |
| Test creation | MCQ/theory, difficulty, count, timer setting | Test | Frontend config + `/api/questions` | Partial | Timer is displayed/configurable but not enforced |
| Test run | Answer questions and submit | Test | Local state | Implemented | Leaving the tab loses the active test |
| Test history | Save/review up to 20 attempts | Test | `kit.testHistory` | Implemented | No test timer or server history |
| Study planner | Set exam date and pace guide sections/weak topics/due cards | Tools/Planner | In-memory task generation | Implemented | No calendar integration or completion tracking |
| Progress | Accuracy, focus time, weak topics, 7-day chart | Tools/Progress | Derived from kits/activity | Implemented | Only Smart Study answers and focus sessions |
| Focus timer | 1–180 minute timer | Tools/Focus | Session storage + activity store | Implemented | Timer persistence is session-scoped |
| Guide search | Search saved guide text | Tools/Search | In-memory search | Implemented | Search is limited to selected guide fields |
| Theme | Light/dark | Settings | `data-theme` + localStorage | Implemented | No system-theme auto-selection |
| Text scale | Default/large/extra-large | Settings | `data-text-size` + localStorage | Implemented | The app sets `kivo:text-scale`, while CSS expects `data-text-size` |
| High contrast | Contrast filter | Settings | `data-high-contrast` + localStorage | Implemented | CSS filter affects entire app |
| Backup | Export profile/kits/activity/material blobs | Settings | JSZip manifest | Implemented | 200 MB import limit; no encryption |
| Restore | Restore backup with duplicate handling | Settings/Dashboard | Validated ZIP and IndexedDB writes | Implemented | No merge conflict UI |
| Reset local data | Delete IndexedDB database | Settings | `indexedDB.deleteDatabase("kivo")` | Implemented | Reloads page; no selective reset |
| PWA install | Browser install prompt | AppShell | `beforeinstallprompt` | Implemented | iOS install behavior is browser-dependent |
| Offline banner | Warn that app is offline | AppShell | `navigator.onLine` events | Implemented | Network state can be inaccurate in some environments |

## 6. Feature-to-Implementation Mapping

| Feature group | Frontend | Backend/API | IndexedDB fields | Auth |
|---|---|---|---|---|
| Profile/onboarding | `Onboarding.jsx`, `App.jsx` | None | `profile.current`: name, goal, level | None |
| Dashboard/library | `Dashboard.jsx` | None | `kits[]`, `activity[]` | None |
| Kit creation | `CreateKit.jsx` | None | `kits`: id/title/difficulty/noteMode/academic/materials/guide/createdAt | None |
| Materials | `StudyKit.jsx` | None | `kits.materials[]`: id/name/size/type/blob/role/createdAt | None |
| Guide generation | `StudyKit.jsx` | `POST /api/study-guide` | `kits.guide`, `guideVariants`, `sourceDocuments`, `progress` | None |
| Guide editing/export | `StudyKit.jsx`, `StudyNotes.jsx` | None | `kits.guide`, `guideVariants` | None |
| Flashcards | `StudyKit.jsx` | None | `kits.guide.terms`, `guide.sections.keyTerms`, `flashcardProgress` | None |
| Smart Study | `StudyKit.jsx` | `POST /api/questions` | `kits.smartStudyQuestionReserve`, `studyActivity` | None |
| Tests | `StudyKit.jsx` | `POST /api/questions` | `kits.testHistory` | None |
| Planner | `Tools.jsx` | None | `kits.examDate`, guide, studyActivity, flashcardProgress | None |
| Progress/focus | `Tools.jsx`, `App.jsx` | None | `activity[]`, `kits.studyActivity` | None |
| Search | `Tools.jsx` | None | `kits.guide` | None |
| Backup/restore | `Settings.jsx`, `backup.js` | None | Entire profile/kits/activity; material blobs | None |
| Theme/accessibility | `App.jsx`, `Settings.jsx` | None | localStorage; no IndexedDB field | None |

Every current feature is unauthenticated. A future account model must be introduced deliberately rather than inferred from the current UI.

## 7. Account and Authentication Requirements

**Current:** No authentication, authorization, account creation, login, or server ownership model exists.

The app has a local learner profile but it is not an authenticated account. The backend accepts all CORS-allowed requests without a user identity.

**Required for a future mobile rebuild:** Decide whether the rebuilt app requires accounts. If yes, define sign-up/login, account recovery, session refresh, authorization, and account deletion before implementation.

## 8. Non-Functional Requirements

- Local-first persistence.
- Responsive desktop/mobile layouts.
- Light/dark themes.
- Accessibility names for controls.
- PWA installation and offline asset caching.
- Browser-local backup and restore.
- Network-dependent generation with explicit offline messaging.
- Source limitation disclosure.
- No secret exposure in frontend code.

## 9. Missing or Planned Capabilities

The codebase does not prove:

- Cloud accounts or sync.
- Push notifications.
- Native Android/iOS applications.
- Native camera or OCR.
- Real-time collaboration.
- Subscription/billing.
- Server-side database.
- Server-side file storage.
- Conversation/chat memory.
- Proprietary foundation model.
- Model fine-tuning used for study content.
- Automated factual verification.
- Real streak calculation.
- Enforced test timer.
- Offline generation.

## 10. Acceptance Expectations

A reconstruction should preserve current implemented behavior, but any mobile rebuild should explicitly decide whether to keep local-only persistence or introduce cloud accounts. The builder must not infer missing features as implemented.
