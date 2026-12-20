# Kivo Mobile

Expo React Native implementation of the Kivo web application.

## Included

- Splash, onboarding, dashboard, kit creation, and local profile
- Academic library search and kit import
- Study-kit Guide, Materials, Flashcards, Smart Study, and Test tabs
- Guide generation, editing, copy, text-to-speech, and PDF sharing
- Local materials, source roles, source citations, and extraction limitations
- Smart Study question reserve and answer history
- Test configuration, history, and answer review
- Planner, progress, focus timer, and guide search
- Light/dark theme, text size, and high-contrast preferences
- ZIP backup/restore and local-data reset
- SQLite local persistence
- Safe-area-aware status bar, splash, screen, and bottom navigation layouts
- Current Expo `File`/`Paths` filesystem API for material and backup files

## Run

Install dependencies:

```powershell
npm install
```

Start Expo:

```powershell
npm start
```

Android:

```powershell
npm run android
```

iOS:

```powershell
npm run ios
```

Copy `.env.example` to `.env` and set `EXPO_PUBLIC_API_URL` to the running backend URL:

```dotenv
EXPO_PUBLIC_API_URL=https://YOUR-BACKEND-URL
```

The app does not hardcode a backend URL. `EXPO_PUBLIC_API_URL` is required.

## Backend extraction

PDF, DOCX, and PPTX material extraction uses the backend `/api/extract` route. The backend must be running and reachable by the mobile app. TXT, MD, CSV, JSON, XML, RTF, and image limitations are handled by the app.

The current test timer setting is preserved from the web app but is not enforced in the test run.
