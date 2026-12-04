# Kivo

A full-stack AI study workspace built with React, Tailwind CSS, Node.js, and Express.

## Features

- Create named study kits with a learning difficulty
- Store study kits and uploaded files locally in IndexedDB
- Generate organized AI study guides
- Read guides aloud and use clickable key-term definitions
- Practice with instant-feedback smart-study questions and accuracy tracking
- Configure MCQ or theory tests with difficulty, question count, and timer
- Review test scores and learning achievements
- Track streaks and recent activity

## Run locally

1. Install dependencies:
   `npm run install:all`
2. Start both applications:
   `npm run dev`
3. Open `http://localhost:5173`.

The API runs at `http://localhost:4000`.

## AI provider

The backend uses Gemini for study-guide and question generation. Set `GEMINI_API_KEY` in the backend environment; `GEMINI_MODEL` is optional and defaults to `gemini-3.8-flash`. Grok and OpenAI provider implementations are kept in `backend/src/services/ai/providers/` as inactive alternatives. To switch, select the provider in `backend/src/services/ai/index.js` and configure its matching environment variables.

The backend is organized into `routes/`, `services/ai/providers/`, `services/prompts/`, and `middleware/`. `src/app.js` composes the Express application, while `src/server.js` starts it locally and on Render. `src/index.js` remains the serverless entry point used by Vercel.
