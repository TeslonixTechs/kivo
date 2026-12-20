# Kivo UI/UX Design Specification

## 1. Design Principles

- Local-first and calm.
- Editorial headings paired with a clean interface font.
- Violet primary actions, cyan accent, midnight navigation.
- Responsive desktop sidebar and mobile bottom navigation.
- Clear offline and generation states.
- Source limitations are disclosed near generated content.
- Controls use accessible names and visible focus states.

## 2. Brand Identity

Brand name: **Kivo**.

Splash tagline: “Learn deeply. Remember longer.”

Product tone: focused, academic, supportive, and practical.

## 3. Color Palette

| Role | Hex |
|---|---|
| Primary violet | `#7C3AED` |
| Soft violet | `#A78BFA` |
| Cyan accent | `#00D4FF` |
| Midnight navy | `#0B0F24` |
| Secondary navy | `#171D38` |
| Cloud white | `#F5F7FF` |
| Muted slate | `#929BB5` |
| Deep violet | `#3B0764` |
| Success | `#00A884` |
| Error | `#D95B72` |
| Light violet | `#EEE8FF` |
| Light cyan | `#DFF8FF` |
| Warm surface | `#FFF0DE` |

Tailwind additions: ink `#17231C`, cream `#F6F7F2`, lime `#DFF36D`, forest `#234C38`.

## 4. Typography

- Interface: Inter, system-ui, sans-serif.
- Editorial headings: Georgia serif.
- Eyebrow: 10px, uppercase, 0.16em letter spacing, bold.
- Primary button text: 13px, weight ~750.
- Body copy: 12–15px depending on context.
- Large screen heading: 38–44px.
- Mobile heading: 30–32px.

## 5. Spacing and Shapes

- Base controls: 44px minimum touch height.
- Primary buttons: 46px high, 12px radius.
- Major cards: 18–28px radius.
- Sidebar width: 230px desktop, 180px tablet.
- Desktop page padding: 36–42px.
- Mobile page padding: 16–18px.
- Mobile bottom nav: 62px plus safe-area inset.
- `env(safe-area-inset-*)` is used for install, navigation, and app content.

## 6. Icons and Animations

- Lucide React icons.
- Splash: moving shapes, burst ring, brand reveal, loading dots.
- Guide and flashcard interactions use subtle transitions.
- Correct-answer animation has a small pop/shake effect.
- Reduced-motion media query disables the correct-answer animation.
- Loading state uses orbit/pulse/spark animations.

## 7. Reusable Components

- `AppShell`: sidebar/mobile nav/PWA banners.
- `Logo`: image plus wordmark.
- `LoadingState`: label, progress bar, estimated or reported progress.
- `NumberStepper`: bounded integer input with increment/decrement.
- `StudyNotes`: structured guide renderer, source citations, term hints.
- `PwaExperience`: install prompt/offline banner.
- `SplashScreen`: boot animation.

## 8. Screen Specifications

### Splash

- Purpose: app boot.
- Layout: full-screen navy gradient, moving shapes, logo, Kivo title, tagline.
- States: motion, burst, reveal, finish.
- Navigation: automatically proceeds to profile loading.
- Error state: none; boot failures are not surfaced.

### Onboarding

- Purpose: create local learner profile.
- Layout: centered card over cloud-white/radial gradient.
- Steps: name, goal, challenge level.
- Inputs: name, goal, level buttons.
- Actions: Continue, Enter Kivo.
- Loading: none.
- Empty/error: disabled Continue until required text exists.
- Theme: dark card/surface overrides.
- Mobile: card is compact and vertically centered.

### Dashboard

- Purpose: home and library.
- Layout: header, hero, library, insights.
- Components: greeting, streak pill, create CTA, search, grouped kit rows, progress cards.
- Actions: create, import kit, open/delete kit, search, open tools.
- Empty: “Start your first kit”.
- Loading: top-level loading state before profile/kit reads.
- Error: import message.
- Responsive: insights hidden on tablet/mobile; bottom navigation replaces sidebar.
- Theme: dark cards and navy surfaces.

### Create Kit

- Purpose: create a study topic.
- Layout: centered form card.
- Inputs: topic title, institution, session, level, semester, course code/course, difficulty, note style.
- Actions: Back, create.
- Empty/error: create disabled until title exists.
- Responsive: academic grid collapses to one column.
- Theme: dark form controls.

### Study Kit

- Purpose: workspace for one kit.
- Header: difficulty, title, academic breadcrumb, course edit, progress.
- Tabs: Study guide, Materials, Flashcards, Smart study, Test.
- Navigation: All kits returns dashboard.
- Responsive: horizontal/scrollable tabs with icon and label.
- Theme: dark card, tab, guide, and control overrides.

#### Study guide tab

- Note-style selector and variant switch.
- No materials: upload prompt.
- Loading: reading/generation/saving progress.
- Guide: edit, read aloud, regenerate, copy, download.
- Empty: generate button.
- Error: guide error and retry.
- Offline: generation disabled with connection message.

#### Materials tab

- Upload zone and pasted-text button.
- Material list with role select and delete.
- Empty: no rows.
- Error: extraction/generation errors appear in guide tab.
- Limitations: source limitation note.

#### Flashcards tab

- Term/definition card, reveal, review-all, known/review.
- Import/export JSON.
- Empty: guide required or no terms.
- Error: transfer/save messages.
- Offline: saved cards remain available.

#### Smart Study tab

- Generate questions, practice saved reserve, answer options.
- Feedback: correct/wrong explanation.
- Summary: weak topics and recent sessions.
- Empty: guide required or no questions.
- Offline: saved reserve only.

#### Test tab

- Config: MCQ/theory, difficulty, count, timer.
- Run: question, options/text answer, next/skip, submit confirmation.
- History and review.
- Loading: test generation.
- Offline: generation disabled.
- Problem: timer configuration is not enforced.

### Tools

- Purpose: productivity and progress.
- Tabs: Planner, Progress, Focus, Search.
- Responsive: tab strip and stacked cards.

#### Planner

- Select kit and exam date.
- Generated task plan.
- Empty: no kits, no guide, no date, or no tasks.

#### Progress

- Four summary cards, seven-day chart, weak topics.
- Empty: no activity.

#### Focus

- Number stepper or running timer.
- Start/pause/finish.
- Error: session save failure.

#### Search

- Guide search input and result cards.
- Empty: no query/no match.

### Settings

- Purpose: personalization/data control.
- Cards: appearance, accessibility, backup/restore, profile, reset.
- Actions: theme, text size, contrast, export, restore, reset.
- Loading: backup busy state.
- Error: backup message.
- Theme: dark controls and cards.

## 9. Responsive Behavior

- Desktop: fixed 230px sidebar.
- 641–900px: 180px sidebar, insights hidden.
- ≤640px: sidebar hidden, 4-item bottom nav.
- Mobile safe-area insets are applied.
- Study tabs become compact scrollable icon/text tabs.
- Academic grids and test config collapse.
- Progress stats become 2 columns.
- Guide actions wrap.

## 10. Loading, Empty, and Error Conventions

- `LoadingState` is used for guide/question/test generation.
- Empty states use a large icon, title, explanation, and CTA.
- Errors use `role="alert"` where implemented.
- Some failures use `window.alert` or console logging.
- Offline states are explicit near network-dependent features.

## 11. Accessibility

- Buttons have accessible names where icon-only.
- Tabs have `aria-label`.
- Progress bars expose value and text.
- Dialog uses `role="dialog"` and `aria-modal`.
- Tooltips use `role="tooltip"`.
- High-contrast and text-scale settings exist.
- The app does not prove screen-reader testing or automated accessibility checks.
