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

The backend uses Gemini by default. Set `GEMINI_API_KEY` in `backend/.env`; `GEMINI_MODEL` is optional and defaults to `gemini-3.8-flash`. Kivo's local Ollama-powered model remains available by setting `AI_PROVIDER=kivo` and configuring the Python engine as described below. Grok and OpenAI are also opt-in providers.

The backend is organized into `routes/`, `services/ai/providers/`, `services/prompts/`, and `middleware/`. `src/app.js` composes the Express application, while `src/server.js` starts it locally and on Render. `src/index.js` remains the serverless entry point used by Vercel.

## Optional Kivo local AI engine

The [`ai_engine/`](./ai_engine/README.md) Python service can be used instead of Gemini for study-guide and question requests. Install its dependencies once:

```powershell
npm run ai:install
```

Install Ollama for Windows, then download the default local model and create the engine config:

```powershell
ollama pull qwen2.5:3b-instruct
Copy-Item ai_engine\.env.example ai_engine\.env
```

Set `AI_PROVIDER=kivo` in `backend/.env`, then run `npm run dev:kivo` to start the frontend, Node API, and local Kivo service together. Ollama must also be running. Set `KIVO_AI_URL` if the Python service is hosted elsewhere. Production deployments must host both the Python service and Ollama/model separately and configure their URLs. For the default Gemini setup, use `npm run dev`.
