import express from "express";
import { corsMiddleware } from "./middleware/cors.js";
import healthRouter from "./routes/health.js";
import questionRouter from "./routes/questions.js";
import studyGuideRouter from "./routes/studyGuides.js";

const app = express();

app.use(corsMiddleware);
app.use(express.json({ limit: "10mb" }));

app.use("/api", healthRouter);
app.use("/api", studyGuideRouter);
app.use("/api", questionRouter);

export default app;
