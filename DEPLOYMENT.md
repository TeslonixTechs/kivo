# Deploy Kivo

## 1. Deploy the backend

### Render
1. Create a new Web Service from this repository.
2. Set the root directory to `backend`.
3. Set the build command to `npm install`.
4. Set the start command to `npm start`.
5. Add these environment variables:
   - `GEMINI_API_KEY`: your Google AI Studio API key
   - `GEMINI_MODEL`: `gemini-3.8-flash` (optional; this is the default)
   - `ALLOWED_ORIGINS`: comma-separated frontend origins, for example `https://kivo-study-app.vercel.app,https://kivo-app.netlify.app`
6. Deploy and copy the backend URL, for example `https://kivo-api.onrender.com`.

## 2. Deploy the frontend

### Vercel
1. Import this repository and set the root directory to `frontend`.
2. Set the build command to `npm run build`.
3. Set the output directory to `dist`.
4. Add `VITE_API_URL=https://YOUR-BACKEND-URL`.
5. Deploy over HTTPS. Install it from the browser menu or the install button.

### Netlify
1. Create a new Netlify site from Git.
2. Set the base directory to `frontend`.
3. Set the build command to `npm run build`.
4. Set the publish directory to `frontend/dist`.
5. Add `VITE_API_URL=https://YOUR-BACKEND-URL`.

The backend always allows `https://kivo-study-app.vercel.app`. Add any other frontend URLs to the comma-separated `ALLOWED_ORIGINS` value, then redeploy or restart the backend.

## Local development

```powershell
npm run dev
```

The frontend proxy uses the local backend at `http://localhost:4000`.

The backend uses `src/server.js` for local and Render startup. Vercel continues to use `src/index.js`, which exports the Express app.
