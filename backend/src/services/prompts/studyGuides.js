import materialAdherenceInstructions from "./materialAdherence.js";

const modes = {
  comprehensive: "Create academically complete, detailed notes. Preserve definitions, mechanisms, classifications, relationships, exceptions, and source-supported applications.",
  understanding: "Teach step by step in accessible language. Define technical terms, explain prerequisites, and use an analogy only when it is accurate and clearly identified as an analogy; do not remove academic substance.",
  examination: "Create focused revision notes and practice-oriented exam guidance. Mark a point high-yield only when it is explicitly emphasized in lecture material, appears in supplied past-exam material, or is foundational to concepts in the supplied sources. State the evidence basis; never imply knowledge of exam frequency without exam evidence.",
};
const modeLabels = {
  comprehensive: "Comprehensive notes",
  understanding: "Understanding notes",
  examination: "Examination preparation notes",
};

const sourceBundle = ({ sourceDocuments = [], sourceText = "" }) => {
  const segments = sourceDocuments.flatMap((document) => (
    (document.segments || [])
      .filter((segment) => segment.text?.trim())
      .map((segment) => ({
        sourceId: segment.sourceId,
        name: document.name,
        role: document.role || "other",
        location: segment.location || "Document",
        text: segment.text.trim(),
      }))
  ));
  if (!segments.length && sourceText.trim()) {
    segments.push({
      sourceId: "S1",
      name: "Uploaded material",
      role: "lecture",
      location: "Document",
      text: sourceText.trim(),
    });
  }
  const includedSegments = [];
  const sourceBlocks = [];
  let remaining = 120000;
  for (const segment of segments) {
    const header = `[SOURCE ${segment.sourceId} | ${segment.role} | ${segment.name} | ${segment.location}]\n`;
    const availableText = Math.max(0, remaining - header.length - 2);
    if (!availableText) break;
    const included = { ...segment, text: segment.text.slice(0, availableText) };
    includedSegments.push(included);
    sourceBlocks.push(`${header}${included.text}`);
    remaining -= header.length + included.text.length + 2;
    if (included.text.length < segment.text.length) break;
  }
  return {
    segments: includedSegments,
    sourceTextForPrompt: sourceBlocks.join("\n\n"),
  };
};

const metadataText = (academic = {}) => [
  academic.institution && `Institution: ${academic.institution}`,
  academic.academicSession && `Academic session: ${academic.academicSession}`,
  academic.level && `Student level: ${academic.level}`,
  academic.semester && `Semester: ${academic.semester}`,
  [academic.courseCode, academic.course].filter(Boolean).join(" · ")
    && `Course: ${[academic.courseCode, academic.course].filter(Boolean).join(" · ")}`,
].filter(Boolean).join("\n");

const guideSchema = `{
  "title":"specific topic title",
  "introduction":"what the topic is and why it matters, using cited sources",
  "overview":"concise orientation to the supplied material",
  "learningObjectives":["observable objective supported by the material"],
  "sections":[{
    "heading":"specific subtopic",
    "content":"detailed explanation",
    "points":["important point"],
    "keyTerms":[{"term":"source term","meaning":"definition supported by the source"}],
    "sourceRefs":[{"sourceId":"exact source ID","location":"exact page, slide, or document location"}]
  }],
  "classificationTables":[{"title":"classification","columns":["Feature","Description"],"rows":[["Name","Source-based description"]],"sourceRefs":[{"sourceId":"exact source ID","location":"location"}]}],
  "clinicalCorrelations":[{"title":"source-supported clinical correlation","explanation":"explanation","sourceRefs":[{"sourceId":"exact source ID","location":"location"}]}],
  "mustUnderstand":[{"concept":"foundational idea","reason":"why it is foundational","sourceRefs":[{"sourceId":"exact source ID","location":"location"}]}],
  "examinationFocus":{"items":[{"concept":"supported focus","basis":"lecture-emphasis, past-exam, or foundational","reason":"evidence for the label","sourceRefs":[{"sourceId":"exact source ID","location":"location"}]}],"commonTraps":[{"trap":"misconception or trap explicitly supported by supplied sources","correction":"correction","sourceRefs":[{"sourceId":"exact source ID","location":"location"}]}]},
  "markers":[{"type":"critical, high-yield, clinical, or extra","concept":"concept","basis":"lecture-emphasis, past-exam, foundational, or supplementary-source","reason":"why marker applies","sourceRefs":[{"sourceId":"exact source ID","location":"location"}]}],
  "revisionSummary":["short revision statement"],
  "reconciliation":{"lectureScope":["concept covered in lecture source"],"supplementaryDetails":["additional detail in textbook/reference sources"],"disagreements":[{"issue":"precise difference","lectureClaim":"what lecture source says","referenceClaim":"what other source says","sourceRefs":[{"sourceId":"exact source ID","location":"location"}]}]},
  "references":[{"sourceId":"exact source ID","name":"source name","role":"source type","locations":["page, slide, or document"]}],
  "limitations":["missing, unreadable, or unprocessed source content"]
}`;

export const buildStudyGuidePrompt = ({
  title,
  difficulty,
  source,
  sourceDocuments,
  sourceText,
  academic = {},
  mode = "comprehensive",
}) => {
  const bundle = sourceBundle({ sourceDocuments, sourceText: sourceText || source || "" });
  const selectedMode = modes[mode] || modes.comprehensive;
  const selectedModeLabel = modeLabels[mode] || modeLabels.comprehensive;
  const academicContext = metadataText(academic);
  const unsupportedSources = (sourceDocuments || []).flatMap((document) => (
    (document.limitations || []).map((limitation) => `${document.name}: ${limitation}`)
  ));

  return `You are a careful university lecturer and academic note-maker. Create ${selectedModeLabel}.
${selectedMode}
for "${title}" at ${difficulty} level.
${academicContext}

MATERIAL AND SOURCE RULES:
${materialAdherenceInstructions}
- Uploaded lecture material defines the intended scope. Textbook/reference sources may add clearly labeled depth, but must not silently expand or replace lecture scope.
- Reconcile sources: report disagreements explicitly with the competing source claims and citations. Never silently choose one.
- Cite factual sections and tables using exact sourceId and location values from the supplied source blocks. Do not invent citations or page numbers.
- Report source extraction limitations. Image-only diagrams, scanned pages, and unprocessed content have not been read; do not infer their contents.
- Create clinical correlations only when the material supports them. Do not add medical advice.
- A high-yield marker needs explicit lecture emphasis or supplied past-exam evidence. Otherwise label a concept foundational, not high-yield.
- "Extra" means a detail found in a textbook/reference source but not the lecturer's source.
- Do not force empty concepts into the note. Use empty arrays for unsupported sections.

Return only valid JSON with this shape:
${guideSchema}

The learning objectives should be measurable and derived from the source. Detailed sections should teach the material in logical order. Include classification tables only when the source provides a meaningful classification. Include must-understand concepts and examination focus only with an explicit reason and citations. In reconciliation, keep lecture scope separate from supplementary details. References must list only sources actually used.

Extraction limitations:
${unsupportedSources.length ? unsupportedSources.join("\n") : "No known extraction limitations."}

Uploaded source blocks:
${bundle.sourceTextForPrompt}`;
};

export const buildAnalyzePrompt = (options) => buildStudyGuidePrompt({
  ...options,
  mode: options.mode || "comprehensive",
});
