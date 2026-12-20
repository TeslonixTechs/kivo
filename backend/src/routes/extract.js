import { Router } from "express";
import multer from "multer";
import mammoth from "mammoth";
import JSZip from "jszip";
import { PDFParse } from "pdf-parse";

const router = Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 200 * 1024 * 1024 },
});

const sourceId = (request, fallback) =>
  String(request.body?.sourceId || fallback);

router.post("/extract", upload.single("file"), async (request, response) => {
  if (!request.file) {
    response.status(400).json({ error: "A file is required." });
    return;
  }

  const name = String(request.body?.name || request.file.originalname || "Uploaded material");
  const id = sourceId(request, `source-${Date.now()}`);
  const role = String(request.body?.role || "lecture");
  const mime = String(request.file.mimetype || "").toLowerCase();
  const lowerName = name.toLowerCase();
  const source = {
    id,
    name,
    role,
    segments: [],
    limitations: [],
  };

  try {
    if (/\.pdf$/i.test(lowerName) || mime === "application/pdf") {
      const parser = new PDFParse({ data: request.file.buffer });
      try {
        const info = await parser.getInfo({ parsePageInfo: true });
        for (let pageNumber = 1; pageNumber <= info.total; pageNumber += 1) {
          const result = await parser.getText({ partial: [pageNumber] });
          source.segments.push({
            sourceId: `${id}-page-${pageNumber}`,
            location: `Page ${pageNumber}`,
            text: String(result.text || "").trim(),
          });
        }
        if (source.segments.every((segment) => !segment.text)) {
          source.limitations.push(
            "No selectable text was found; scanned pages and diagrams were not analyzed.",
          );
        }
      } finally {
        await parser.destroy();
      }
    } else if (/\.docx$/i.test(lowerName) ||
      mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
      const result = await mammoth.extractRawText({ buffer: request.file.buffer });
      source.segments.push({
        sourceId: `${id}-document`,
        location: "Document",
        text: result.value.trim(),
      });
      source.limitations.push(
        "Document text is extracted without reliable page references.",
      );
    } else if (/\.pptx$/i.test(lowerName) ||
      mime === "application/vnd.openxmlformats-officedocument.presentationml.presentation") {
      const zip = await JSZip.loadAsync(request.file.buffer);
      const slideFiles = Object.keys(zip.files)
        .filter((path) => /^ppt\/slides\/slide\d+\.xml$/i.test(path))
        .sort((a, b) => Number(a.match(/(\d+)/)?.[1]) - Number(b.match(/(\d+)/)?.[1]));
      for (const slideFile of slideFiles) {
        const xml = await zip.file(slideFile).async("text");
        const text = [...xml.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)]
          .map((match) => match[1]
            .replace(/&amp;/g, "&")
            .replace(/&lt;/g, "<")
            .replace(/&gt;/g, ">"))
          .join(" ");
        const slideNumber = Number(slideFile.match(/slide(\d+)\.xml$/i)?.[1]);
        source.segments.push({
          sourceId: `${id}-slide-${slideNumber}`,
          location: `Slide ${slideNumber}`,
          text: text.trim(),
        });
      }
      source.limitations.push("Slide images and diagrams are not analyzed.");
    } else if (/\.rtf$/i.test(lowerName) || /^(text|application)\/rtf$/.test(mime)) {
      const rtf = request.file.buffer.toString("utf8");
      source.segments.push({
        sourceId: `${id}-document`,
        location: "Document",
        text: rtf
          .replace(/\\'[0-9a-f]{2}/gi, " ")
          .replace(/\\par[d]?/gi, "\n")
          .replace(/\\tab/gi, " ")
          .replace(/\\[a-z]+-?\d* ?/gi, "")
          .replace(/[{}]/g, "")
          .replace(/\s+/g, " ")
          .trim(),
      });
      source.limitations.push("RTF formatting and layout are not retained.");
    } else if (/\.(txt|md|csv|tsv|json|xml|html?|ya?ml|log|tex|srt|vtt)$/i.test(lowerName) ||
      /^text\//.test(mime)) {
      source.segments.push({
        sourceId: `${id}-document`,
        location: "Document",
        text: request.file.buffer.toString("utf8").trim(),
      });
    } else if (/^image\//.test(request.file.mimetype || "") ||
      /\.(png|jpe?g|gif|webp|bmp)$/i.test(lowerName)) {
      source.limitations.push(
        "Image and diagram content was not analyzed; add a text description or an accessible text source.",
      );
    } else {
      source.limitations.push("This file type is not supported for text extraction.");
    }

    response.json({ source });
  } catch (error) {
    console.error("Material extraction failed:", error);
    response.status(422).json({
      error: error.message || "The material could not be extracted.",
    });
  }
});

export default router;
