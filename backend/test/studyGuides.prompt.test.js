import test from "node:test";
import assert from "node:assert/strict";

import { buildStudyGuidePrompt } from "../src/services/prompts/studyGuides.js";

const sources = [
  {
    name: "ANA 231 lecture.pdf",
    role: "lecture",
    segments: [
      {
        sourceId: "lecture-page-4",
        location: "Page 4",
        text: "The brachial plexus is organized into roots, trunks, divisions, cords, and branches.",
      },
    ],
    limitations: ["Scanned diagrams were not analyzed."],
  },
  {
    name: "Anatomy textbook.pdf",
    role: "textbook",
    segments: [
      {
        sourceId: "textbook-page-92",
        location: "Page 92",
        text: "The textbook explains additional relationships of the brachial plexus.",
      },
    ],
    limitations: [],
  },
];

test("comprehensive prompt includes academic hierarchy, citations, and reconciliation rules", () => {
  const prompt = buildStudyGuidePrompt({
    title: "Brachial Plexus",
    difficulty: "Advanced",
    mode: "comprehensive",
    academic: {
      institution: "University",
      academicSession: "2025/2026",
      courseCode: "ANA 231",
      course: "Human Anatomy",
    },
    sourceDocuments: sources,
    sourceText: "",
  });

  assert.match(prompt, /Comprehensive notes/);
  assert.match(prompt, /ANA 231 · Human Anatomy/);
  assert.match(prompt, /lecture-page-4 \| lecture \| ANA 231 lecture\.pdf \| Page 4/);
  assert.match(prompt, /textbook-page-92 \| textbook/);
  assert.match(prompt, /report disagreements explicitly/);
  assert.match(prompt, /Scanned diagrams were not analyzed/);
  assert.match(prompt, /"clinicalCorrelations"/);
  assert.match(prompt, /"sourceRefs"/);
});

test("examination mode does not infer high-yield claims without exam evidence", () => {
  const prompt = buildStudyGuidePrompt({
    title: "Revision",
    difficulty: "Beginner",
    mode: "examination",
    sourceText: "Lecture emphasizes the five organizational parts.",
  });

  assert.match(prompt, /Examination preparation/);
  assert.match(prompt, /never imply knowledge of exam frequency without exam evidence/);
});
