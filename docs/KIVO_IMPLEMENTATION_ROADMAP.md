# Kivo Implementation Roadmap

## 1. Priority Levels

- **P0:** Blocks correctness/security/deployment.
- **P1:** Required for a reliable mobile rebuild.
- **P2:** Important product enhancements.
- **P3:** Research or future AI capabilities.

## 2. Current Defects to Resolve First

| Priority | Problem | Action |
|---|---|---|
| P0 | No authentication/authorization | Decide account model before cloud sync |
| P0 | No server database/storage | Decide local-only or cloud architecture |
| P0 | No rate limiting or abuse controls | Add gateway limits and quotas |
| P0 | Provider keys are server-side but no secret-management workflow | Use hosting secret manager |
| P1 | Test timer is not enforced | Implement countdown and submission behavior |
| P1 | Text-scale state mismatch | Align localStorage key and CSS data attribute |
| P1 | Backend package manifest/lock mismatch | Reconcile dependencies and regenerate lock |
| P1 | OpenAI provider inactive | Either enable/test or remove it |
| P1 | Placeholder Android assetlinks package | Replace with actual package/signing certificate |
| P1 | Large frontend bundle | Split PDF/jsPDF and heavy extraction code |
| P1 | No UI test suite | Add end-to-end and component tests |
| P1 | No backup encryption | Decide threat model and encrypt sensitive backups |
| P1 | “Study kits” nav has no dedicated screen branch | Implement a kits screen or remove/redirect the nav item |
| P1 | IndexedDB boot failure has no catch | Add explicit boot error/retry state |
| P2 | Real streak not calculated | Define streak semantics |
| P2 | No server sync | Define conflict resolution |
| P2 | No push notifications | Define opt-in notification use |
| P3 | Proprietary model | Requires data/evaluation/training infrastructure |

## 3. Milestone 0 — Architecture Decision

- Decide local-only vs account/cloud model.
- Decide mobile framework.
- Decide local database.
- Decide API hosting and provider strategy.
- Define privacy, retention, and backup policy.
- Define minimum Android/iOS versions.

Exit criteria: architecture decision record and testable acceptance criteria.

## 4. Milestone 1 — Mobile Foundation

- Create project and design system.
- Implement navigation.
- Implement local database and migrations.
- Implement profile onboarding.
- Implement safe-area and responsive layout.
- Implement theme/text/contrast preferences.

Tests:

- Fresh install.
- Database migration.
- Theme persistence.
- Accessibility labels.
- Android/iOS layout.

## 5. Milestone 2 — Library and Materials

- Implement dashboard and kit creation.
- Implement academic grouping/search.
- Implement material import/paste.
- Implement PDF/DOCX/PPTX/text extraction.
- Store material blobs and source metadata.
- Add extraction limitation UI.

Tests:

- File types.
- Large files.
- Corrupt files.
- Scanned PDF.
- Pasted text.
- Storage failure.

## 6. Milestone 3 — Guide Generation

- Implement API client and provider error states.
- Implement guide request/response validation.
- Implement guide renderer and citations.
- Implement note variants.
- Implement edit/copy/read-aloud/PDF export.
- Implement offline guide availability.

Tests:

- Provider unavailable.
- Invalid JSON.
- Missing source.
- Citation validation.
- Multiple note styles.
- Offline guide.

## 7. Milestone 4 — Practice and Tests

- Implement flashcard review/import/export.
- Implement Smart Study reserve.
- Implement answer activity and weak topics.
- Implement MCQ/theory test generation.
- Implement countdown timer and submit confirmation.
- Implement test history/review.

Tests:

- Timer expiry.
- Background/foreground.
- Answer persistence.
- Offline reserve.
- Theory review.
- History cap.

## 8. Milestone 5 — Productivity and Settings

- Implement planner, progress, focus timer, and guide search.
- Implement backup/restore/reset.
- Implement PWA-equivalent mobile install behavior.
- Implement offline banner.

Tests:

- Backup round-trip.
- Corrupt backup.
- Large backup.
- Focus timer restoration.
- Search.
- Reset.

## 9. Milestone 6 — Production Hardening

- Add telemetry and structured error reporting.
- Add API rate limiting and quotas.
- Add security headers and input validation.
- Add automated E2E tests.
- Add performance budgets.
- Add accessibility audit.
- Add CI/CD.
- Add environment-specific configuration.

Exit criteria: no P0 defects, documented runbook, tested rollback.

## 10. Milestone 7 — Cloud and AI Expansion

Only after the mobile baseline is stable:

- Add accounts and cloud sync.
- Add server database/object storage.
- Add retrieval and embeddings.
- Add model gateway and quality scoring.
- Add async generation queue.
- Add evaluation datasets.
- Add fine-tuning only after legal/data/evaluation readiness.

## 11. Testing Matrix

- Unit: parsing, extraction, DB, backup, schemas.
- Integration: mobile app ↔ backend.
- Provider: Gemini/Grok/Kivo failure modes.
- E2E: onboarding to guide to practice/test.
- Offline: saved content and network-dependent actions.
- Accessibility: screen reader, contrast, touch targets.
- Platform: Android and iOS.
- Performance: startup, bundle size, large files, DB writes.
- Security: secrets, input limits, auth, rate limiting.

## 12. Deployment Sequence

1. Build and test backend.
2. Configure secrets and CORS.
3. Deploy backend.
4. Configure mobile API base.
5. Build Android/iOS release artifacts.
6. Test release candidates.
7. Publish to stores.
8. Monitor errors and provider availability.
9. Roll back or disable provider if needed.
