import { useEffect, useRef, useState } from "react";
import { ArrowLeft, BookOpen, Check, CircleHelp, Download, FileText, FolderOpen, RotateCcw, Sparkles, Trash2, UploadCloud, Volume2, VolumeX } from "lucide-react";
import * as pdfjs from "pdfjs-dist";
import pdfWorker from "pdfjs-dist/build/pdf.worker.min.mjs?url";
import mammoth from "mammoth/mammoth.browser";
import JSZip from "jszip";
import AppShell from "../components/AppShell";
import LoadingState from "../components/LoadingState";
import NumberStepper from "../components/NumberStepper";
import StudyNotes from "../components/StudyNotes";
import { apiUrl } from "../lib/api";

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker;

const extractMaterial = async (material) => {
  const source = {
    id: material.id,
    name: material.name,
    role: material.role || "lecture",
    segments: [],
    limitations: [],
  };
  if (!material.blob) {
    source.limitations.push("Original file is unavailable in this browser.");
    return source;
  }
  const name = material.name.toLowerCase();
  if (/\.pdf$/i.test(name)) {
    const pdf = await pdfjs.getDocument({ data: await material.blob.arrayBuffer() }).promise;
    if (pdf.numPages > 500) throw new Error(`${material.name} exceeds the 500-page extraction limit.`);
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      source.segments.push({
        sourceId: `${material.id}-page-${pageNumber}`,
        location: `Page ${pageNumber}`,
        text: content.items.map((item) => item.str || "").join(" ").trim(),
      });
    }
    if (source.segments.every((segment) => !segment.text)) {
      source.limitations.push("No selectable text was found; scanned pages and diagrams were not analyzed.");
    }
    return source;
  }
  if (/\.docx$/i.test(name)) {
    const result = await mammoth.extractRawText({ arrayBuffer: await material.blob.arrayBuffer() });
    source.segments.push({ sourceId: `${material.id}-document`, location: "Document", text: result.value.trim() });
    source.limitations.push("Document text is extracted without reliable page references.");
    return source;
  }
  if (/\.pptx$/i.test(name)) {
    const zip = await JSZip.loadAsync(await material.blob.arrayBuffer());
    const slideFiles = Object.keys(zip.files).filter((path) => /^ppt\/slides\/slide\d+\.xml$/i.test(path)).sort((a, b) => Number(a.match(/(\d+)/)?.[1]) - Number(b.match(/(\d+)/)?.[1]));
    for (const slideFile of slideFiles) {
      const xml = await zip.file(slideFile).async("text");
      const text = [...xml.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)].map((match) => match[1].replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">")).join(" ");
      const slideNumber = Number(slideFile.match(/slide(\d+)\.xml$/i)?.[1]);
      source.segments.push({
        sourceId: `${material.id}-slide-${slideNumber}`,
        location: `Slide ${slideNumber}`,
        text: text.trim(),
      });
    }
    source.limitations.push("Slide images and diagrams are not analyzed.");
    return source;
  }
  if (/\.txt$|\.md$|\.csv$|\.json$|\.xml$/i.test(name)) {
    source.segments.push({ sourceId: `${material.id}-document`, location: "Document", text: (await material.blob.text()).trim() });
    return source;
  }
  if (/\.rtf$/i.test(name)) {
    const rtf = await material.blob.text();
    const text = rtf
      .replace(/\\'[0-9a-f]{2}/gi, " ")
      .replace(/\\par[d]?/gi, "\n")
      .replace(/\\tab/gi, " ")
      .replace(/\\[a-z]+-?\d* ?/gi, "")
      .replace(/[{}]/g, "")
      .replace(/\s+/g, " ")
      .trim();
    source.segments.push({ sourceId: `${material.id}-document`, location: "Document", text });
    source.limitations.push("RTF formatting and layout are not retained.");
    return source;
  }
  if (/^image\//.test(material.type || "") || /\.(png|jpe?g|gif|webp|bmp)$/i.test(name)) {
    source.limitations.push("Image and diagram content was not analyzed; add a text description or an accessible text source.");
    return source;
  }
  source.limitations.push("This file type is not supported for text extraction.");
  return source;
};

const requestQuestions = async ({ kit, guide, type = "MCQ", difficulty = "Intermediate", count = 10 }) => {
  const source = [
    guide?.introduction,
    guide?.overview,
    ...(guide?.learningObjectives || []),
    ...(guide?.sections || []).map((section) => (
      `${section.heading}: ${section.content}${section.sourceRefs?.length
        ? `\nSource references: ${section.sourceRefs.map((reference) => `${reference.sourceId} ${reference.location || ""}`).join(", ")}`
        : ""}`
    )),
    ...(guide?.classificationTables || []).flatMap((table) => [
      table.title,
      ...(table.rows || []).map((row) => row.join(" | ")),
    ]),
    ...(guide?.references || []).map((reference) => (
      `Source ${reference.sourceId}: ${reference.name}, ${reference.role}, ${(reference.locations || []).join(", ")}`
    )),
  ].filter(Boolean).join("\n\n");
  const response = await fetch(apiUrl("/api/questions"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      title: kit.title,
      difficulty,
      type,
      count,
      source,
      sourceSections: (guide?.sections || []).map(({ heading, content, sourceRefs }) => ({
        heading,
        content,
        sourceRefs: sourceRefs || [],
      })),
      sourceDocuments: kit.sourceDocuments || [],
    })
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error || "Question generation failed.");
  }
  return response.json();
};

const shuffleQuestions = (questions) => {
  const shuffled = [...questions];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
};

const mergeQuestionReserve = (savedQuestions, newQuestions) => {
  const merged = [...savedQuestions];
  const prompts = new Set(merged.map((question) => String(question.prompt || "").trim().toLocaleLowerCase()));
  for (const question of newQuestions) {
    const prompt = String(question.prompt || "").trim().toLocaleLowerCase();
    if (!prompt || prompts.has(prompt)) continue;
    prompts.add(prompt);
    merged.push(question);
  }
  return merged.slice(-50);
};

const getGuideTerms = (guide) => {
  const terms = [...(guide?.terms || []), ...(guide?.sections || []).flatMap((section) => section.keyTerms || [])]
    .map((item) => ({
      term: String(item.term || item.word || "").trim(),
      meaning: String(item.meaning || "").trim(),
    }))
    .filter((item) => item.term && item.meaning);
  return terms.filter((item, index, list) => (
    list.findIndex((entry) => entry.term.toLocaleLowerCase() === item.term.toLocaleLowerCase()) === index
  ));
};

const getQuestionSourceLabels = (question, sources = []) => {
  const sourceNames = new Map(
    sources.map((source) => [source.id, source.name]),
  );
  return (question.sourceRefs || []).map((reference) => {
    const sourceId = typeof reference === "string" ? reference : reference.sourceId;
    const location = typeof reference === "string" ? "" : reference.location;
    return [sourceNames.get(sourceId) || sourceId, location].filter(Boolean).join(" · ");
  }).filter(Boolean);
};

const noteModes = {
  comprehensive: "Comprehensive notes",
  understanding: "Understanding notes",
  examination: "Examination notes",
};
const allNoteModes = Object.keys(noteModes);

export default function StudyKit({ kit, onNavigate, onUpdate }) {
  const [tab, setTab] = useState("guide");
  const [editingAcademic, setEditingAcademic] = useState(false);
  const [activeGuideMode, setActiveGuideMode] = useState(
    kit.noteMode === "all" ? "comprehensive" : kit.noteMode || "comprehensive",
  );
  const [generating, setGenerating] = useState(false);
  const [guideProgress, setGuideProgress] = useState(0);
  const [guideProgressStage, setGuideProgressStage] = useState("reading");
  const [guideError, setGuideError] = useState("");
  const [copied, setCopied] = useState(false);
  const [editingGuide, setEditingGuide] = useState(false);
  const [guideDraft, setGuideDraft] = useState(null);
  const [guideSaveError, setGuideSaveError] = useState("");
  const [readingAloud, setReadingAloud] = useState(false);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const input = useRef(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pastedText, setPastedText] = useState("");
  const generationProgressTimer = useRef(null);
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);
  useEffect(() => () => window.speechSynthesis?.cancel(), []);
  useEffect(() => () => window.clearInterval(generationProgressTimer.current), []);
  const addFiles = (files) => {
    const materials = [...files].map((file) => ({ id: crypto.randomUUID(), name: file.name, size: file.size, type: file.type, blob: file, role: "lecture", createdAt: new Date().toISOString() }));
    onUpdate({ ...kit, materials: [...(kit.materials || []), ...materials], guide: null, guideVariants: {}, sourceDocuments: [] });
  };
  const generate = async () => {
    setGenerating(true);
    setGuideProgress(0);
    setGuideProgressStage("reading");
    setGuideError("");
    try {
      const materials = kit.materials || [];
      let completedMaterials = 0;
      const sourceDocuments = await Promise.all(materials.map(async (material) => {
        try {
          return await extractMaterial(material);
        } finally {
          completedMaterials += 1;
          setGuideProgress(materials.length ? Math.round((completedMaterials / materials.length) * 20) : 0);
        }
      }));
      const sourceText = sourceDocuments.flatMap((document) => document.segments.map((segment) => segment.text)).filter(Boolean).join("\n\n");
      if (!sourceText.trim()) {
        const limitations = sourceDocuments.flatMap((document) => document.limitations);
        throw new Error(limitations[0] || "No readable text was found in the uploaded materials.");
      }
      setGuideProgress(20);
      setGuideProgressStage("generating");
      window.clearInterval(generationProgressTimer.current);
      generationProgressTimer.current = window.setInterval(() => {
        setGuideProgress((progress) => Math.min(90, progress + 1));
      }, 2000);
      const selectedMode = kit.noteMode || "comprehensive";
      const modesToGenerate = selectedMode === "all" ? allNoteModes : [selectedMode];
      setActiveGuideMode(selectedMode === "all" ? "comprehensive" : selectedMode);
      const guideVariants = { ...(kit.guideVariants || {}) };
      for (let index = 0; index < modesToGenerate.length; index += 1) {
        const mode = modesToGenerate[index];
        const response = await fetch(apiUrl("/api/study-guide"), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: kit.title,
            difficulty: kit.difficulty,
            academic: kit.academic || {},
            mode,
            sourceText,
            sourceDocuments,
            materials: materials.map(({ id, name, role }) => ({ id, name, role })),
          }),
        });
        if (!response.ok) {
          const error = await response.json().catch(() => ({}));
          throw new Error(error.error || "Study guide generation failed.");
        }
        const result = await response.json();
        guideVariants[mode] = result.guide;
        setGuideProgress(20 + Math.round(((index + 1) / modesToGenerate.length) * 70));
      }
      window.clearInterval(generationProgressTimer.current);
      setGuideProgressStage("saving");
      setGuideProgress(96);
      await onUpdate({
        ...kit,
        progress: 25,
        guide: guideVariants[selectedMode === "all" ? "comprehensive" : selectedMode],
        guideVariants,
        sourceDocuments: sourceDocuments.map(({ id, name, role, segments, limitations }) => ({
          id,
          name,
          role,
          segments: segments.map(({ sourceId, location }) => ({ sourceId, location })),
          limitations,
        })),
      });
      setGuideProgress(100);
    } catch (error) {
      console.error("Study guide generation failed:", error);
      setGuideError(error.message || "We couldn't generate your study notes. Please try again.");
    } finally {
      window.clearInterval(generationProgressTimer.current);
      generationProgressTimer.current = null;
      setGenerating(false);
    }
  };
  const removeMaterial = async (material) => {
    if (!window.confirm(`Delete "${material.name}" from this study kit?`)) return;
    await onUpdate({
      ...kit,
      guide: null,
      guideVariants: {},
      sourceDocuments: [],
      materials: kit.materials.filter((item) => item.id !== material.id),
    });
  };
  const setMaterialRole = async (material, role) => {
    const materials = (kit.materials || []).map((item) => (
      item.id === material.id ? { ...item, role } : item
    ));
    await onUpdate({ ...kit, materials, guide: null, guideVariants: {}, sourceDocuments: [] });
  };
  const addPastedText = async () => {
    if (!pastedText.trim()) return;
    const blob = new Blob([pastedText.trim()], { type: "text/plain" });
    const material = { id: crypto.randomUUID(), name: `Pasted notes ${new Date().toLocaleDateString()}.txt`, size: blob.size, type: "text/plain", blob, role: "lecture", createdAt: new Date().toISOString() };
    await onUpdate({
      ...kit,
      guide: null,
      guideVariants: {},
      sourceDocuments: [],
      materials: [...(kit.materials || []), material],
    });
    setPastedText("");
    setPasteOpen(false);
  };
  const copyNotes = async () => {
    const guide = displayedGuide || kit.guide;
    const notes = [
      guide.title,
      guide.introduction,
      guide.overview,
      ...(guide.learningObjectives || []).map((objective) => `Learning objective: ${objective}`),
      ...(guide.sections || []).flatMap((section) => [
        section.heading,
        section.content,
        ...(section.points || []),
        ...(section.keyTerms || []).flatMap((term) => [`${term.term}: ${term.meaning}`]),
      ]),
      ...(guide.classificationTables || []).flatMap((table) => [
        table.title,
        ...(table.rows || []).map((row) => row.join(" | ")),
      ]),
      ...(guide.clinicalCorrelations || []).flatMap((item) => [item.title, item.explanation]),
      ...(guide.mustUnderstand || []).flatMap((item) => [`Must understand: ${item.concept}`, item.reason]),
      ...(guide.examinationFocus?.items || []).flatMap((item) => [`Examination focus: ${item.concept}`, item.reason]),
      ...(guide.revisionSummary || []),
      ...(guide.references || []).map((reference) => `${reference.name} (${reference.role})`),
    ].filter(Boolean).join("\n\n");
    await navigator.clipboard.writeText(notes);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };
  const toggleReadAloud = () => {
    if (!window.speechSynthesis) return;
    if (readingAloud) {
      window.speechSynthesis.cancel();
      setReadingAloud(false);
      return;
    }
    const guide = displayedGuide || kit.guide;
    const content = [
      guide.title,
      guide.overview,
      ...(guide.sections || []).flatMap((section) => [
        section.heading, section.content, ...(section.points || []),
      ]),
    ].filter(Boolean).join(". ");
    const utterance = new SpeechSynthesisUtterance(content);
    utterance.onend = () => setReadingAloud(false);
    utterance.onerror = () => setReadingAloud(false);
    setReadingAloud(true);
    window.speechSynthesis.speak(utterance);
  };
  const startGuideEdit = () => {
    setGuideDraft(structuredClone(kit.guide));
    setGuideSaveError("");
    setEditingGuide(true);
  };
  const saveGuideEdit = async () => {
    try {
      await onUpdate({
        ...kit,
        guide: guideDraft,
        guideVariants: { ...(kit.guideVariants || {}), [activeGuideMode]: guideDraft },
      });
      setEditingGuide(false);
      setGuideDraft(null);
      setGuideSaveError("");
    } catch (error) {
      console.error("Study guide edits could not be saved:", error);
      setGuideSaveError("Your edits could not be saved. Please try again.");
    }
  };
  const downloadGuide = async () => {
    const guide = displayedGuide || kit.guide;
    const { jsPDF } = await import("jspdf");
    const pdf = new jsPDF({ format: "a4", unit: "pt" });
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 52;
    const contentWidth = pageWidth - margin * 2;
    let y = margin;
    const plainText = (value) => String(value ?? "").replace(/\*\*(.+?)\*\*/g, "$1");
    const sourceLocations = new Map(
      (kit.sourceDocuments || []).flatMap((source) => (source.segments || []).map((segment) => [
        segment.sourceId,
        `${source.name} · ${segment.location || "Document"}`,
      ])),
    );
    const sourceLocationsByMaterial = new Map(
      (kit.sourceDocuments || []).map((source) => [
        source.id,
        [...new Set((source.segments || []).map((segment) => segment.location).filter(Boolean))]
          .map((location) => `${source.name} · ${location}`)
          .join(", "),
      ]),
    );
    const sourceLocationsBySegment = new Map(
      (kit.sourceDocuments || []).flatMap((source) => (source.segments || []).map((segment) => [
        segment.sourceId,
        segment.location || "Document",
      ])),
    );
    const writeCitations = (references) => {
      if (!references?.length) return;
      const labels = references.map((reference) => (
        sourceLocations.get(reference.sourceId)
        || [reference.sourceId, reference.location].filter(Boolean).join(" · ")
      ));
      writeText(`Sources: ${[...new Set(labels)].join("; ")}`, { size: 9, color: [124, 58, 237], gap: 5 });
    };
    const writeList = (heading, values) => {
      if (!values?.length) return;
      writeText(heading, { size: 17, bold: true, color: [35, 29, 65], gap: 7 });
      values.forEach((value) => writeText(`- ${typeof value === "string" ? value : value.concept || value.title || value.term || ""}${typeof value === "object" && value.reason ? `: ${value.reason}` : ""}`, { size: 11, indent: 10, gap: 4 }));
      y += 8;
    };
    const ensureSpace = (height) => {
      if (y + height > pageHeight - margin) {
        pdf.addPage();
        y = margin;
      }
    };
    const writeText = (value, { size = 11, bold = false, color = [55, 65, 81], indent = 0, gap = 8 } = {}) => {
      const text = plainText(value);
      if (!text) return;
      pdf.setFont("helvetica", bold ? "bold" : "normal");
      pdf.setFontSize(size);
      pdf.setTextColor(...color);
      const lines = pdf.splitTextToSize(text, contentWidth - indent);
      const lineHeight = size * 1.45;
      for (const line of lines) {
        ensureSpace(lineHeight);
        pdf.text(line, margin + indent, y);
        y += lineHeight;
      }
      y += gap;
    };
    writeText(guide.title || kit.title, { size: 25, bold: true, color: [35, 29, 65], gap: 8 });
    const courseLine = [kit.academic?.courseCode, kit.academic?.course, kit.academic?.level].filter(Boolean).join(" · ");
    if (courseLine) writeText(courseLine, { size: 10, bold: true, color: [124, 58, 237], gap: 8 });
    writeText(`${guide.difficulty || kit.difficulty} study guide`, { size: 10, bold: true, color: [124, 58, 237], gap: 18 });
    if (guide.introduction) writeText(guide.introduction, { size: 13, bold: true, gap: 12 });
    if (guide.overview) writeText(guide.overview, { size: 12, color: [80, 91, 115], gap: 18 });
    writeList("Learning objectives", guide.learningObjectives);
    writeList("Must understand", guide.mustUnderstand);
    writeList("Examination focus", guide.examinationFocus?.items);
    for (const section of guide.sections || []) {
      writeText(section.heading, { size: 17, bold: true, color: [35, 29, 65], gap: 7 });
      if (section.content) writeText(section.content, { size: 11 });
      for (const point of section.points || []) {
        writeText(`- ${point}`, { size: 11, indent: 10, gap: 4 });
      }
      for (const term of section.keyTerms || []) {
        writeText(`${term.term}: ${term.meaning}`, { size: 10, indent: 10, gap: 4 });
      }
      writeCitations(section.sourceRefs);
      y += 10;
    }
    for (const table of guide.classificationTables || []) {
      writeText(table.title, { size: 15, bold: true, color: [35, 29, 65] });
      if (table.columns?.length) writeText(table.columns.join(" | "), { size: 10, bold: true });
      (table.rows || []).forEach((row) => writeText(row.join(" | "), { size: 10 }));
      writeCitations(table.sourceRefs);
    }
    for (const item of guide.clinicalCorrelations || []) {
      writeText(item.title, { size: 15, bold: true, color: [35, 29, 65] });
      writeText(item.explanation, { size: 11 });
      writeCitations(item.sourceRefs);
    }
    writeList("Revision summary", guide.revisionSummary);
    if (guide.reconciliation?.disagreements?.length) {
      writeText("Source disagreements", { size: 17, bold: true });
      guide.reconciliation.disagreements.forEach((item) => {
        writeText(`${item.issue}: Lecture: ${item.lectureClaim} Reference: ${item.referenceClaim}`, { size: 11 });
        writeCitations(item.sourceRefs);
      });
    }
    if (guide.extractionLimitations?.length || guide.limitations?.length) {
      writeList("Source limitations", [...(guide.extractionLimitations || []), ...(guide.limitations || [])]);
    }
    if (guide.references?.length) {
      writeText("References", { size: 17, bold: true });
      guide.references.forEach((reference) => {
        const sourcePages = reference.locations?.length
          ? reference.locations.join(", ")
          : sourceLocationsByMaterial.get(reference.sourceId)
            || sourceLocationsBySegment.get(reference.sourceId);
        writeText(`${reference.name || reference.sourceId}${reference.role ? ` · ${reference.role}` : ""}${sourcePages ? ` · ${sourcePages}` : ""}`, { size: 10 });
      });
    }
    const pageCount = pdf.internal.getNumberOfPages();
    for (let page = 1; page <= pageCount; page += 1) {
      pdf.setPage(page);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(9);
      pdf.setTextColor(140, 145, 160);
      pdf.text(`${page} / ${pageCount}`, pageWidth - margin, pageHeight - 24, { align: "right" });
    }
    const filename = String(guide.title || kit.title || "study-guide")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "study-guide";
    pdf.save(`${filename}.pdf`);
  };

  const tabs = [["guide", BookOpen, "Study guide"], ["materials", FolderOpen, "Materials"], ["flashcards", RotateCcw, "Flashcards"], ["smart", Sparkles, "Smart study"], ["test", CircleHelp, "Test"]];
  const hasMaterials = (kit.materials || []).length > 0;
  const academicPath = [
    kit.academic?.institution,
    kit.academic?.academicSession,
    kit.academic?.level,
    kit.academic?.semester,
    [kit.academic?.courseCode, kit.academic?.course].filter(Boolean).join(" · "),
  ].filter(Boolean);
  const availableGuideModes = Object.keys(kit.guideVariants || {}).filter((mode) => noteModes[mode]);
  const displayedGuide = kit.guideVariants?.[activeGuideMode] || (!kit.guideVariants ? kit.guide : null);
  const activityScore = Math.min(100, (kit.progress || 0) + (kit.guide ? 25 : 0) + (hasMaterials ? 15 : 0));
  return <AppShell page="kits" onNavigate={onNavigate}><div className="study-page"><button className="back-link kit-back" onClick={() => onNavigate("dashboard")}><ArrowLeft size={16} /> All kits</button><header className="kit-heading"><div><p className="eyebrow">{kit.difficulty} study topic</p><h1>{kit.title}</h1>{academicPath.length > 0 && <p className="academic-breadcrumb">{academicPath.join(" · ")}</p>}<button className="academic-edit-toggle" onClick={() => setEditingAcademic((value) => !value)}>{editingAcademic ? "Close course details" : "Edit academic organization"}</button></div><div className="kit-progress" aria-label={`${activityScore}% activity, performance, and consistency score`}><span>{activityScore}% study progress</span><div><i style={{ width: `${activityScore}%` }} /></div></div></header>
    {editingAcademic && <AcademicDetailsEditor academic={kit.academic || {}} onCancel={() => setEditingAcademic(false)} onSave={async (academic) => { await onUpdate({ ...kit, academic }); setEditingAcademic(false); }} />}
    <nav className="study-tabs">{tabs.map(([id, Icon, label]) => <button key={id} className={tab === id ? "active" : ""} onClick={() => setTab(id)}><Icon size={18} /><span>{label}</span></button>)}</nav>
    {tab === "materials" && <section className="tab-panel"><div className="section-title"><div><p className="eyebrow">SOURCE LIBRARY</p><h2>Materials</h2></div><span>{kit.materials?.length || 0} files</span></div><div className="upload-actions"><button className="upload-zone" onClick={() => input.current.click()} onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); addFiles(event.dataTransfer.files); }}><input ref={input} type="file" multiple accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md,.csv,.rtf,.png,.jpg,.jpeg,.webp,.gif,.bmp" onChange={(event) => addFiles(event.target.files)} /><UploadCloud /><strong>Upload study materials</strong><span>PDF, Word, PowerPoint, text, Markdown, CSV, RTF, and images</span></button><button className="paste-source" onClick={() => setPasteOpen(true)}><FileText /><strong>Paste text</strong><span>Add copied notes directly</span></button></div>{pasteOpen && <div className="paste-panel"><label><span>Paste class notes or copied text</span><textarea autoFocus value={pastedText} onChange={(event) => setPastedText(event.target.value)} placeholder="Paste your study notes here..." /></label><div><button className="secondary-button" onClick={() => setPasteOpen(false)}>Cancel</button><button className="primary-button" disabled={!pastedText.trim()} onClick={addPastedText}>Add notes</button></div></div>}<div className="material-list">{kit.materials?.map((file) => <div key={file.id}><div className="file-icon"><FileText size={19} /></div><span className="material-details"><strong>{file.name}</strong><small>{Math.max(1, Math.round(file.size / 1024))} KB</small><label>Source type<select value={file.role || "lecture"} onChange={(event) => setMaterialRole(file, event.target.value)}><option value="lecture">Lecturer material</option><option value="textbook">Textbook / reference</option><option value="student-notes">My notes</option><option value="exam">Past exam / exam guide</option><option value="other">Other source</option></select></label></span><button className="delete-material" aria-label={`Delete ${file.name}`} onClick={() => removeMaterial(file)}><Trash2 size={17} /></button></div>)}</div><p className="source-limitations-note">Text from selectable PDF pages and PowerPoint slides is cited by page or slide. Scanned pages, image-only content, and diagrams are not interpreted yet; add a text description when they matter.</p></section>}
    {tab === "guide" && (
      <section className="tab-panel guide-panel">
        <div className="note-mode-toolbar">
          <label>
            Note style
            <select
              value={kit.noteMode || "comprehensive"}
              onChange={(event) => {
                const noteMode = event.target.value;
                setActiveGuideMode(noteMode === "all" ? "comprehensive" : noteMode);
                void onUpdate({ ...kit, noteMode });
              }}
            >
              <option value="comprehensive">Comprehensive notes</option>
              <option value="understanding">Help me understand</option>
              <option value="examination">Examination preparation</option>
              <option value="all">Generate all three styles</option>
            </select>
          </label>
          {availableGuideModes.length > 1 && (
            <div className="note-variant-switch" aria-label="Generated note styles">
              {availableGuideModes.map((mode) => (
                <button
                  type="button"
                  key={mode}
                  className={activeGuideMode === mode ? "selected" : ""}
                  onClick={() => setActiveGuideMode(mode)}
                >
                  {noteModes[mode]}
                </button>
              ))}
            </div>
          )}
        </div>
        {!hasMaterials ? (
          <div className="generate-state guide-empty-card">
            <div><FolderOpen /></div>
            <h2>Upload materials first</h2>
            <button className="primary-button" onClick={() => setTab("materials")}>Go to Materials</button>
          </div>
        ) : generating ? (
          <LoadingState
            label={guideProgressStage === "reading" ? "Reading your materials..." : guideProgressStage === "saving" ? "Saving your study guide..." : "Generating your study guide..."}
            progress={guideProgress}
            progressNote={guideProgressStage === "generating" ? "Estimated progress" : guideProgressStage === "reading" ? "Reading materials" : "Almost done"}
          />
        ) : displayedGuide ? (
          <div>
            <div className="guide-actions">
              {editingGuide ? (
                <>
                  <button className="secondary-button" onClick={() => { setEditingGuide(false); setGuideDraft(null); setGuideSaveError(""); }}>Cancel editing</button>
                  <button className="primary-button" onClick={saveGuideEdit}>Save changes</button>
                </>
              ) : (
                <>
                  <button className="secondary-button" onClick={startGuideEdit}>Edit guide</button>
                  <button className="secondary-button" onClick={toggleReadAloud} disabled={!window.speechSynthesis}>{readingAloud ? <VolumeX size={16} /> : <Volume2 size={16} />}{readingAloud ? "Stop reading" : "Read aloud"}</button>
                  <button className="secondary-button" disabled={generating || !isOnline} onClick={generate}>Regenerate</button>
                  <button className="primary-button" onClick={copyNotes}>{copied ? "Copied!" : "Copy notes"}</button>
                  <button className="secondary-button guide-download" onClick={downloadGuide}><Download size={16} /> Download PDF</button>
                </>
              )}
            </div>
            {guideSaveError && <p className="guide-error" role="alert">{guideSaveError}</p>}
            {!isOnline && !editingGuide && <p className="offline-feature-note">Your saved guide and flashcards are available offline. Generation needs internet.</p>}
            {editingGuide
              ? <GuideEditor guide={guideDraft} onChange={setGuideDraft} />
              : <StudyNotes guide={displayedGuide} academic={kit.academic} sources={kit.sourceDocuments || []} />}
          </div>
        ) : (
          <div className="generate-state guide-empty-card">
            <div><Sparkles /></div>
            {guideError && <p className="guide-error" role="alert">{guideError}</p>}
            <p>{kit.guide ? `Generate ${noteModes[activeGuideMode]?.toLowerCase() || "study notes"} from your uploaded materials` : "Generate a study guide from your uploaded materials"}</p>
            <button className="primary-button" disabled={generating || !isOnline} onClick={generate}>
              {!isOnline ? "Connect to generate" : guideError ? "Retry" : kit.guide ? `Generate ${noteModes[activeGuideMode] || "notes"}` : "Generate study guide"}
            </button>
            {!isOnline && <p className="offline-feature-note">Guide generation needs an internet connection.</p>}
          </div>
        )}
      </section>
    )}
    {tab === "flashcards" && <Flashcards kit={kit} onUpdate={onUpdate} />}
    {tab === "smart" && <SmartPractice kit={kit} onUpdate={onUpdate} isOnline={isOnline} />}
    {tab === "test" && <TestView kit={kit} onUpdate={onUpdate} isOnline={isOnline} />}
  </div></AppShell>;
}

function GuideEditor({ guide, onChange }) {
  const updateSection = (sectionIndex, updates) => {
    onChange({
      ...guide,
      sections: guide.sections.map((section, index) => index === sectionIndex
        ? { ...section, ...updates }
        : section),
    });
  };
  const addSection = () => onChange({
    ...guide,
    sections: [...(guide.sections || []), { heading: "New section", content: "", points: [] }],
  });
  const removeSection = (sectionIndex) => onChange({
    ...guide,
    sections: guide.sections.filter((_, index) => index !== sectionIndex),
  });

  return (
    <div className="guide-editor">
      <label>
        Guide title
        <input value={guide.title || ""} onChange={(event) => onChange({ ...guide, title: event.target.value })} />
      </label>
      <label>
        Introduction
        <textarea value={guide.introduction || ""} onChange={(event) => onChange({ ...guide, introduction: event.target.value })} />
      </label>
      <label>
        Summary
        <textarea value={guide.overview || ""} onChange={(event) => onChange({ ...guide, overview: event.target.value })} />
      </label>
      <label>
        Learning objectives <span className="guide-editor-hint">One objective per line</span>
        <textarea value={(guide.learningObjectives || []).join("\n")} onChange={(event) => onChange({ ...guide, learningObjectives: event.target.value.split("\n").filter((item) => item.trim()) })} />
      </label>
      {(guide.sections || []).map((section, sectionIndex) => (
        <section className="guide-editor-section" key={sectionIndex}>
          <div className="guide-editor-heading">
            <label>
              Section heading
              <input value={section.heading || ""} onChange={(event) => updateSection(sectionIndex, { heading: event.target.value })} />
            </label>
            <button type="button" className="delete-material" aria-label={`Remove section ${section.heading || sectionIndex + 1}`} onClick={() => removeSection(sectionIndex)}><Trash2 size={16} /></button>
          </div>
          <label>
            Explanation
            <textarea value={section.content || ""} onChange={(event) => updateSection(sectionIndex, { content: event.target.value })} />
          </label>
          <label>
            Key points <span className="guide-editor-hint">One point per line</span>
            <textarea value={(section.points || []).join("\n")} onChange={(event) => updateSection(sectionIndex, { points: event.target.value.split("\n").filter((point) => point.trim()) })} />
          </label>
        </section>
      ))}
      <label>
        Revision summary <span className="guide-editor-hint">One revision point per line</span>
        <textarea value={(guide.revisionSummary || []).join("\n")} onChange={(event) => onChange({ ...guide, revisionSummary: event.target.value.split("\n").filter((item) => item.trim()) })} />
      </label>
      <button type="button" className="secondary-button" onClick={addSection}>Add section</button>
    </div>
  );
}

function AcademicDetailsEditor({ academic, onCancel, onSave }) {
  const [draft, setDraft] = useState({
    institution: academic.institution || "",
    academicSession: academic.academicSession || "",
    level: academic.level || "",
    semester: academic.semester || "",
    courseCode: academic.courseCode || "",
    course: academic.course || "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const fields = [
    ["institution", "University / institution"],
    ["academicSession", "Academic session"],
    ["level", "Level"],
    ["semester", "Semester"],
    ["courseCode", "Course code"],
    ["course", "Course / subject area"],
  ];
  const save = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      await onSave(Object.fromEntries(
        Object.entries(draft).map(([key, value]) => [key, value.trim()]),
      ));
    } catch (saveError) {
      console.error("Academic organization could not be saved:", saveError);
      setError("Course details could not be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  };
  return (
    <form className="academic-details-editor" onSubmit={save}>
      <div className="academic-field-grid">
        {fields.map(([name, label]) => (
          <label key={name}>
            {label}
            <input value={draft[name]} onChange={(event) => setDraft((current) => ({ ...current, [name]: event.target.value }))} />
          </label>
        ))}
      </div>
      {error && <p className="guide-error" role="alert">{error}</p>}
      <div><button type="button" className="secondary-button" onClick={onCancel} disabled={saving}>Cancel</button><button type="submit" className="primary-button" disabled={saving}>{saving ? "Saving..." : "Save course details"}</button></div>
    </form>
  );
}

function Flashcards({ kit, onUpdate }) {
  const [revealed, setRevealed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [transferMessage, setTransferMessage] = useState("");
  const importInput = useRef(null);
  const [studyAll, setStudyAll] = useState(false);
  const [reviewedNow, setReviewedNow] = useState([]);
  const terms = getGuideTerms(kit.guide);
  const progress = kit.flashcardProgress || {};
  const now = Date.now();
  const dueCards = terms.filter(({ term }) => {
    const dueAt = progress[term.toLocaleLowerCase()]?.dueAt;
    return !dueAt || new Date(dueAt).getTime() <= now;
  });
  const nextDue = terms
    .map(({ term }) => progress[term.toLocaleLowerCase()]?.dueAt)
    .filter((dueAt) => dueAt && new Date(dueAt).getTime() > now)
    .sort((a, b) => new Date(a) - new Date(b))[0];
  const knownCount = terms.filter(({ term }) => (progress[term.toLocaleLowerCase()]?.repetitions || 0) > 0).length;
  const reviewedCount = terms.filter(({ term }) => progress[term.toLocaleLowerCase()]?.lastReviewedAt).length;
  const cardQueue = studyAll
    ? terms.filter(({ term }) => !reviewedNow.includes(term.toLocaleLowerCase()))
    : dueCards;
  const card = cardQueue[0];
  const formatDueDate = (date) => new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(date));
  const exportDeck = () => {
    const savedProgress = Object.fromEntries(terms
      .map(({ term }) => [term.toLocaleLowerCase(), progress[term.toLocaleLowerCase()]])
      .filter(([, value]) => value));
    const data = JSON.stringify({ format: "kivo-flashcards", version: 1, title: kit.title, terms, progress: savedProgress }, null, 2);
    const url = URL.createObjectURL(new Blob([data], { type: "application/json" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${kit.title.toLowerCase().replace(/[^a-z0-9]+/g, "-") || "study-kit"}-flashcards.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setTransferMessage("Flashcards exported.");
  };
  const importDeck = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setTransferMessage("");
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error("Choose a flashcard JSON file smaller than 2 MB.");
      const data = JSON.parse(await file.text());
      if (data.format !== "kivo-flashcards" || data.version !== 1 || !Array.isArray(data.terms) || data.terms.length > 500) {
        throw new Error("This flashcard file is invalid or uses an unsupported format.");
      }
      const imported = data.terms.map((item) => ({
        term: String(item?.term || "").trim(),
        meaning: String(item?.meaning || "").trim(),
      }));
      if (imported.some((item) => !item.term || !item.meaning || item.term.length > 300 || item.meaning.length > 3000)) {
        throw new Error("Every card needs a term (up to 300 characters) and definition (up to 3,000 characters).");
      }
      const importedProgress = data.progress === undefined ? {} : data.progress;
      if (!importedProgress || typeof importedProgress !== "object" || Array.isArray(importedProgress)) {
        throw new Error("The review progress in this deck is invalid.");
      }
      const importedKeys = new Set(imported.map((item) => item.term.toLocaleLowerCase()));
      for (const [key, record] of Object.entries(importedProgress)) {
        const validDate = (value) => value === undefined || (typeof value === "string" && Number.isFinite(new Date(value).getTime()));
        if (!importedKeys.has(key) || !record || typeof record !== "object"
          || !Number.isInteger(record.repetitions) || record.repetitions < 0
          || !Number.isFinite(record.intervalDays) || record.intervalDays < 0
          || !validDate(record.dueAt) || !validDate(record.lastReviewedAt)
          || (record.lastRating !== undefined && !["known", "review"].includes(record.lastRating))) {
          throw new Error("A flashcard review record is invalid.");
        }
      }
      const mergedSections = (kit.guide.sections || []).map((section) => ({ ...section, keyTerms: [...(section.keyTerms || [])] }));
      const mergedTerms = [...(kit.guide.terms || [])];
      imported.forEach((item) => {
        const key = item.term.toLocaleLowerCase();
        const globalIndex = mergedTerms.findIndex((entry) => String(entry.term || entry.word || "").toLocaleLowerCase() === key);
        if (globalIndex >= 0) {
          mergedTerms[globalIndex] = { ...mergedTerms[globalIndex], term: item.term, meaning: item.meaning };
          return;
        }
        const sectionIndex = mergedSections.findIndex((section) => section.keyTerms.some((entry) => String(entry.term || entry.word || "").toLocaleLowerCase() === key));
        if (sectionIndex >= 0) {
          const section = mergedSections[sectionIndex];
          const termIndex = section.keyTerms.findIndex((entry) => String(entry.term || entry.word || "").toLocaleLowerCase() === key);
          section.keyTerms[termIndex] = { ...section.keyTerms[termIndex], term: item.term, meaning: item.meaning };
          return;
        }
        mergedTerms.push(item);
      });
      const mergedGuide = { ...kit.guide, sections: mergedSections, terms: mergedTerms };
      if (getGuideTerms(mergedGuide).length > 1000) throw new Error("This deck would exceed the 1,000-card limit.");
      const mergedProgress = { ...progress };
      Object.entries(importedProgress).forEach(([key, record]) => {
        const current = mergedProgress[key];
        if (!current?.lastReviewedAt || new Date(record.lastReviewedAt || 0) >= new Date(current.lastReviewedAt)) {
          mergedProgress[key] = record;
        }
      });
      await onUpdate({ ...kit, guide: mergedGuide, flashcardProgress: mergedProgress });
      setTransferMessage(`Imported ${imported.length} card${imported.length === 1 ? "" : "s"}. Existing terms were updated when names matched.`);
    } catch (error) {
      console.error("Flashcard import failed:", error);
      setTransferMessage(error.message || "The flashcard file could not be imported.");
    }
  };
  const transferControls = (
    <div className="flashcard-transfer">
      <button type="button" className="secondary-button" onClick={exportDeck} disabled={!terms.length}><Download size={16} /> Export JSON</button>
      <button type="button" className="secondary-button" onClick={() => importInput.current?.click()}><UploadCloud size={16} /> Import JSON</button>
      <input ref={importInput} type="file" accept="application/json,.json" hidden onChange={importDeck} />
      {transferMessage && <span role="status">{transferMessage}</span>}
    </div>
  );

  const rateCard = async (knewIt) => {
    if (!card || saving) return;
    setSaving(true);
    setSaveError("");
    const key = card.term.toLocaleLowerCase();
    const previous = progress[key] || { repetitions: 0, intervalDays: 0 };
    const repetitions = knewIt ? previous.repetitions + 1 : 0;
    const intervalDays = knewIt
      ? previous.repetitions === 0
        ? 1
        : previous.repetitions === 1
          ? 3
          : Math.max(1, Math.round(previous.intervalDays * 2.5))
      : 0;
    const dueAt = knewIt
      ? new Date(now + intervalDays * 24 * 60 * 60 * 1000)
      : new Date(now + 10 * 60 * 1000);
    try {
      await onUpdate({
        ...kit,
        flashcardProgress: {
          ...progress,
          [key]: {
            repetitions,
            intervalDays,
            dueAt: dueAt.toISOString(),
            lastReviewedAt: new Date(now).toISOString(),
            lastRating: knewIt ? "known" : "review",
          },
        },
      });
      if (studyAll) setReviewedNow((current) => [...current, key]);
      setRevealed(false);
    } catch (error) {
      console.error("Flashcard progress could not be saved:", error);
      setSaveError("Your review could not be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (!kit.guide) {
    return <section className="tab-panel generate-state"><div><Sparkles /></div><p className="eyebrow">FLASHCARDS</p><h2>Generate your study guide first</h2><p>Flashcards are created from key terms found in the study material.</p></section>;
  }
  if (!terms.length) {
    return <section className="tab-panel flashcards-panel"><div className="generate-state"><div><BookOpen /></div><p className="eyebrow">FLASHCARDS</p><h2>No flashcard terms found</h2><p>Import a flashcard deck to add cards to this kit.</p></div>{transferControls}</section>;
  }
  if (!card) {
    return (
      <section className="tab-panel flashcards-panel">
        {transferControls}
        <div className="flashcards-summary">
          <strong>{knownCount} / {terms.length} known</strong>
          <span>{reviewedCount} reviewed · {dueCards.length} due</span>
        </div>
        <div className="flashcard-empty">
          <Check size={24} />
          <h2>{studyAll ? "Deck complete!" : "Great work!"}</h2>
          <p>{studyAll ? "You reviewed every card in this deck." : "There are no cards due right now."}</p>
          {!studyAll && nextDue && <span>Next review: {formatDueDate(nextDue)}</span>}
          <button type="button" className="primary-button" onClick={() => {
            setStudyAll(true);
            setReviewedNow([]);
            setRevealed(false);
          }}>{studyAll ? "Review all cards again" : "Review cards now"}</button>
        </div>
      </section>
    );
  }
  const cardProgress = progress[card.term.toLocaleLowerCase()] || {};
  return (
    <section className="tab-panel flashcards-panel">
      <div className="flashcards-summary">
        <strong>{dueCards.length} due</strong>
        <span>{knownCount} / {terms.length} known · {reviewedCount} reviewed</span>
      </div>
      {!studyAll && <button type="button" className="flashcards-review-all" onClick={() => {
        setStudyAll(true);
        setReviewedNow([]);
        setRevealed(false);
      }}>Review all cards now</button>}
      {studyAll && <p className="flashcards-mode">Reviewing all cards · {reviewedNow.length + 1} of {terms.length}</p>}
      <button
        type="button"
        className={`flashcard${revealed ? " is-revealed" : ""}`}
        onClick={() => setRevealed((value) => !value)}
        aria-label={revealed ? `Definition: ${card.meaning}. Click to show term.` : `Show definition for ${card.term}`}
      >
        <span className="eyebrow">{revealed ? "DEFINITION" : "TERM"}</span>
        <strong>{revealed ? card.meaning : card.term}</strong>
        <span className="flashcard-hint">{revealed ? "Tap to show the term" : "Tap to reveal the definition"}</span>
      </button>
      <p className="flashcard-review-count">
        {cardProgress.repetitions ? `Known through ${cardProgress.repetitions} review${cardProgress.repetitions === 1 ? "" : "s"}` : "New card"}
      </p>
      {revealed && (
        <div className="flashcard-actions">
          <button type="button" className="secondary-button" disabled={saving} onClick={() => rateCard(false)}>
            <RotateCcw size={16} /> Review it
          </button>
          <button type="button" className="primary-button" disabled={saving} onClick={() => rateCard(true)}>
            <Check size={16} /> Know it
          </button>
        </div>
      )}
      {saveError && <p className="flashcard-error" role="alert">{saveError}</p>}
    </section>
  );
}

function SmartPractice({ kit, onUpdate, isOnline }) {
  const [questionIndex, setQuestionIndex] = useState(0);
  const [answer, setAnswer] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState(() => crypto.randomUUID());
  const [activityError, setActivityError] = useState("");
  const [questionError, setQuestionError] = useState("");
  const [usingSavedQuestions, setUsingSavedQuestions] = useState(false);
  const activity = kit.studyActivity || [];
  const savedQuestions = (kit.smartStudyQuestionReserve || []).filter((question) => (
    question && typeof question.prompt === "string" && Array.isArray(question.options) && Number.isInteger(question.answer)
  ));
  const sessionActivity = activity.filter((item) => item.sessionId === sessionId);
  const correctCount = sessionActivity.filter((item) => item.correct).length;
  const answeredCount = sessionActivity.length;
  const accuracy = answeredCount ? Math.round((correctCount / answeredCount) * 100) : 100;
  const startSavedSession = () => {
    const shuffledQuestions = shuffleQuestions(savedQuestions).slice(0, 20);
    setQuestions(shuffledQuestions);
    setQuestionIndex(0);
    setAnswer(null);
    setSessionId(crypto.randomUUID());
    setUsingSavedQuestions(true);
    setQuestionError("Practicing with shuffled questions saved in this study kit.");
  };
  const loadQuestions = async () => {
    setLoading(true);
    setActivityError("");
    setQuestionError("");
    setUsingSavedQuestions(false);
    const startSession = (questionSet, saved = false) => {
      setQuestions(questionSet);
      setQuestionIndex(0);
      setAnswer(null);
      setSessionId(crypto.randomUUID());
      setUsingSavedQuestions(saved);
    };
    if (!isOnline) {
      if (savedQuestions.length) {
        startSavedSession();
      } else {
        setQuestionError("Connect to generate questions. No saved questions are available yet.");
      }
      setLoading(false);
      return;
    }
    try {
      const result = await requestQuestions({ kit, guide: kit.guide, type: "MCQ", difficulty: kit.difficulty, count: 20 });
      const generatedQuestions = result.questions;
      if (!Array.isArray(generatedQuestions) || !generatedQuestions.length) throw new Error("No study questions were generated. Please try again.");
      startSession(generatedQuestions);
      const questionReserve = mergeQuestionReserve(kit.smartStudyQuestionReserve || [], generatedQuestions);
      if (questionReserve.length !== savedQuestions.length || questionReserve.some((question, index) => question !== savedQuestions[index])) {
        try {
          await onUpdate({ ...kit, smartStudyQuestionReserve: questionReserve });
        } catch (error) {
          console.error("Smart study questions could not be saved:", error);
          setQuestionError("Your new questions are ready, but the reserve could not be saved. Check your device storage and try again.");
        }
      }
    } catch (error) {
      if (savedQuestions.length) {
        console.warn("Smart study generation failed; using the saved question reserve instead:", error);
        startSavedSession();
      } else {
        console.error("Smart study generation failed:", error);
        setQuestionError(error.message || "Question generation failed. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  };
  if (!kit.guide) return <section className="tab-panel generate-state"><div><Sparkles /></div><p className="eyebrow">SMART STUDY</p><h2>Generate your study guide first</h2><p>Smart Study creates questions from the summary that is generated from your uploaded notes.</p><StudyActivitySummary activity={activity} /></section>;
  if (!questions.length) return <section className="tab-panel practice">
    <StudyActivitySummary activity={activity} />
    {loading ? <LoadingState label="Generating smart study questions" /> : <div className="practice-card practice-launch"><Sparkles /><h2>Practice from your study guide</h2><p>Questions are generated from the key concepts in your uploaded notes.</p><p className="saved-question-count">{savedQuestions.length} of 50 questions saved for offline practice</p>{questionError && <p className="question-generation-error" role="alert">{questionError}</p>}{isOnline && <button className="primary-button" onClick={loadQuestions}>{questionError ? "Try generating again" : "Generate new questions"}</button>}{savedQuestions.length > 0 && <button className={isOnline ? "secondary-button saved-practice-button" : "primary-button"} onClick={startSavedSession}>Practice saved questions ({savedQuestions.length})</button>}{!isOnline && !savedQuestions.length && <p className="offline-feature-note">Your saved guide and flashcards are available offline. Smart Study questions need internet.</p>}</div>}
  </section>;
  const question = questions[questionIndex % questions.length];
  const chooseAnswer = async (index) => {
    if (answer !== null) return;
    setAnswer(index);
    setActivityError("");
    const record = {
      id: crypto.randomUUID(),
      sessionId,
      question: question.prompt,
      topic: question.topic || "General review",
      correct: index === question.answer,
      answeredAt: new Date().toISOString(),
    };
    try {
      await onUpdate({
        ...kit,
        studyActivity: [...activity, record].slice(-500),
      });
    } catch (error) {
      console.error("Study activity could not be saved:", error);
      setActivityError("This answer could not be saved to your study history.");
    }
  };
  const nextQuestion = () => {
    setQuestionIndex((index) => index + 1);
    setAnswer(null);
  };
  return (
    <section className="tab-panel practice">
      <div className="accuracy"><span>Session accuracy</span><strong>{accuracy}%</strong></div>
      {activityError && <p className="flashcard-error" role="alert">{activityError}</p>}
      {questionError && <p className="question-generation-error" role="status">{questionError}</p>}
      <div className="practice-card">
        <span className="eyebrow">QUESTION {questionIndex + 1} {usingSavedQuestions ? `· SAVED RESERVE (${savedQuestions.length}/50)` : ""}</span>
        <h2>{question.prompt}</h2>
        {getQuestionSourceLabels(question, kit.sourceDocuments).length > 0 && (
          <p className="question-source-reference">Source: {getQuestionSourceLabels(question, kit.sourceDocuments).join("; ")}</p>
        )}
        {answer !== null && (
          <div
            className={`answer-feedback ${answer === question.answer ? "correct" : "wrong"}`}
            role="status"
            aria-live="polite"
          >
            <strong>{answer === question.answer ? "Exactly right!" : "Not quite."}</strong>{" "}
            {question.explanation}
          </div>
        )}
        <div>
          {question.options.map((option, index) => (
            <button
              key={option}
              className={[
                answer !== null && index === question.answer ? "correct" : "",
                answer === index && index !== question.answer ? "wrong" : "",
                answer === index && index === question.answer ? "selected-correct" : "",
              ].filter(Boolean).join(" ")}
              onClick={() => chooseAnswer(index)}
            >
              <i>{String.fromCharCode(65 + index)}</i>{option}
            </button>
          ))}
        </div>
        <div className="practice-actions">
          <button className="skip-button" onClick={nextQuestion}>Skip question</button>
          <button className="primary-button" disabled={answer === null} onClick={nextQuestion}>Next question <span aria-hidden="true">→</span></button>
        </div>
      </div>
      <StudyActivitySummary activity={activity} />
    </section>
  );
}

function StudyActivitySummary({ activity }) {
  const sessions = Object.values(activity.reduce((groups, record) => {
    if (!record.sessionId) return groups;
    const group = groups[record.sessionId] || {
      id: record.sessionId,
      records: [],
      latestAt: record.answeredAt,
    };
    group.records.push(record);
    if (new Date(record.answeredAt) > new Date(group.latestAt)) group.latestAt = record.answeredAt;
    groups[record.sessionId] = group;
    return groups;
  }, {})).sort((a, b) => new Date(b.latestAt) - new Date(a.latestAt));
  const topicStats = activity.reduce((topics, record) => {
    const topic = record.topic || "General review";
    const item = topics[topic] || { attempts: 0, incorrect: 0 };
    item.attempts += 1;
    if (!record.correct) item.incorrect += 1;
    topics[topic] = item;
    return topics;
  }, {});
  const topicsToReview = Object.entries(topicStats)
    .filter(([, stats]) => stats.incorrect > 0)
    .sort((a, b) => b[1].incorrect - a[1].incorrect || b[1].attempts - a[1].attempts)
    .slice(0, 4);
  const totalCorrect = activity.filter((record) => record.correct).length;
  const overallAccuracy = activity.length ? Math.round((totalCorrect / activity.length) * 100) : null;
  const dateLabel = (value) => new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(new Date(value));

  return (
    <section className="study-activity">
      <div className="study-activity-heading">
        <div><p className="eyebrow">YOUR PROGRESS</p><h3>Study activity</h3></div>
        {overallAccuracy !== null && <span>{overallAccuracy}% overall accuracy</span>}
      </div>
      {!activity.length ? (
        <p className="study-activity-empty">Answer Smart Study questions to build your progress history.</p>
      ) : (
        <div className="study-activity-grid">
          <div>
            <h4>Topics to revisit</h4>
            {topicsToReview.length
              ? <ul className="weak-topics">{topicsToReview.map(([topic, stats]) => <li key={topic}><span>{topic}</span><strong>{stats.incorrect} missed</strong></li>)}</ul>
              : <p className="study-activity-empty">No missed topics yet. Keep it up!</p>}
          </div>
          <div>
            <h4>Recent sessions</h4>
            <ul className="study-session-list">
              {sessions.slice(0, 5).map((session) => {
                const correct = session.records.filter((record) => record.correct).length;
                const score = Math.round((correct / session.records.length) * 100);
                return <li key={session.id}><span>{dateLabel(session.latestAt)} · {session.records.length} questions</span><strong>{score}%</strong></li>;
              })}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}

function TestView({ kit, onUpdate, isOnline }) {
  const [started, setStarted] = useState(false);
  const [questionIndex, setQuestionIndex] = useState(0);
  const [selected, setSelected] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [config, setConfig] = useState({ type: "MCQ", difficulty: "Intermediate", questions: 10, timer: 20 });
  const [testQuestions, setTestQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [savingResult, setSavingResult] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [reviewAttempt, setReviewAttempt] = useState(null);
  const options = testQuestions[questionIndex]?.options || [];
  const history = kit.testHistory || [];
  const beginTest = async () => {
    if (!isOnline) return;
    setLoading(true);
    try {
      const result = await requestQuestions({ kit, guide: kit.guide, type: config.type, difficulty: config.difficulty, count: Number(config.questions) });
      if (!Array.isArray(result.questions) || !result.questions.length) throw new Error("No test questions were generated.");
      setTestQuestions(result.questions);
      setStarted(true);
      setQuestionIndex(0);
      setSelected(null);
      setAnswers(Array(result.questions.length).fill(null));
      setReviewAttempt(null);
      setSaveError("");
    } catch (error) {
      console.error("Practice test generation failed:", error);
      window.alert(error.message || "AI generation failed");
    } finally {
      setLoading(false);
    }
  };
  const next = (answer = selected) => {
    setAnswers((current) => current.map((item, index) => index === questionIndex ? answer : item));
    setSelected(null);
    setQuestionIndex((index) => index + 1);
  };
  const submitTest = async () => {
    const finalAnswers = answers.map((answer, index) => index === questionIndex ? selected : answer);
    const score = config.type === "MCQ"
      ? testQuestions.reduce((correct, question, index) => correct + (finalAnswers[index] === question.answer ? 1 : 0), 0)
      : null;
    const attempt = {
      id: crypto.randomUUID(),
      type: config.type,
      questions: testQuestions,
      answers: finalAnswers,
      score,
      completedAt: new Date().toISOString(),
    };
    setSavingResult(true);
    setSaveError("");
    try {
      await onUpdate({ ...kit, testHistory: [attempt, ...history].slice(0, 20) });
      setAnswers(finalAnswers);
      setStarted(false);
      setConfirmSubmit(false);
      setReviewAttempt(attempt);
    } catch (error) {
      console.error("Test result could not be saved:", error);
      setSaveError("Your test result could not be saved. Please try submitting again.");
    } finally {
      setSavingResult(false);
    }
  };
  if (!kit.guide) return <section className="tab-panel generate-state"><div><Sparkles /></div><p className="eyebrow">TEST</p><h2>Generate your study guide first</h2><p>Tests are created from the summary of your uploaded class notes.</p></section>;
  if (reviewAttempt) return <section className="tab-panel test-started">
    <TestReview attempt={reviewAttempt} sources={kit.sourceDocuments || []} onBack={() => setReviewAttempt(null)} onCreateAnother={() => setReviewAttempt(null)} />
  </section>;
  if (started && questionIndex >= testQuestions.length) return null;
  return started ? <section className="tab-panel test-started">
    <div className="test-run-header"><h2>{kit.title} · {config.type} test</h2><span>{questionIndex + 1} of {testQuestions.length}</span></div>
    <div className="test-progress"><i style={{ width: `${((questionIndex + 1) / testQuestions.length) * 100}%` }} /></div>
    <div className="test-question">
      <span>QUESTION {questionIndex + 1} OF {testQuestions.length}</span>
      <h3>{testQuestions[questionIndex]?.prompt}</h3>
      {getQuestionSourceLabels(testQuestions[questionIndex] || {}, kit.sourceDocuments).length > 0 && (
        <p className="question-source-reference">Source: {getQuestionSourceLabels(testQuestions[questionIndex], kit.sourceDocuments).join("; ")}</p>
      )}
      {config.type === "MCQ" ? <div className="test-answer-options">{options.map((answer, index) => {
        return <button type="button" key={answer} className={selected === index ? "selected" : ""} aria-pressed={selected === index} onClick={() => setSelected(index)}><i>{String.fromCharCode(65 + index)}</i>{answer}</button>;
      })}</div> : <textarea placeholder="Write your answer..." value={typeof selected === "string" ? selected : ""} onChange={(event) => setSelected(event.target.value)} />}
      <div className="test-actions">
        {questionIndex + 1 < testQuestions.length
          ? <><button className="skip-button" onClick={() => next(null)}>Skip question</button><button className="primary-button" disabled={selected === null || selected === ""} onClick={() => next()}>Next question <span aria-hidden="true">→</span></button></>
          : <button className="primary-button" onClick={() => { setAnswers((current) => current.map((answer, index) => index === questionIndex ? selected : answer)); setConfirmSubmit(true); }}>Submit test</button>}
      </div>
    </div>
    {confirmSubmit && <div className="test-confirm-backdrop"><div className="test-confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="test-confirm-title"><p className="eyebrow">READY TO FINISH?</p><h2 id="test-confirm-title">Submit your test?</h2><p>You answered {answers.filter((answer) => answer !== null && answer !== "").length} of {testQuestions.length} questions. You can’t change your answers after submitting.</p>{saveError && <p className="test-save-error" role="alert">{saveError}</p>}<div><button className="secondary-button" disabled={savingResult} onClick={() => { setConfirmSubmit(false); setSaveError(""); }}>Keep working</button><button className="primary-button" disabled={savingResult} onClick={submitTest}>{savingResult ? "Saving..." : "Confirm submission"}</button></div></div></div>}
  </section> : loading ? <LoadingState label="Generating your test" /> : <section className="tab-panel test-create">
    <p className="eyebrow">ASSESS YOUR PROGRESS</p><h2>Create a test</h2>
    <div className="test-types">{["MCQ", "Theory"].map((type) => <button key={type} className={config.type === type ? "selected" : ""} onClick={() => setConfig({ ...config, type })}>{type}</button>)}</div>
    <div className="test-config"><label>Difficulty<select value={config.difficulty} onChange={(event) => setConfig({ ...config, difficulty: event.target.value })}><option>Beginner</option><option>Intermediate</option><option>Advanced</option><option>Expert</option></select></label><label>Number of questions<NumberStepper value={config.questions} onChange={(questions) => setConfig({ ...config, questions })} min={1} max={50} label="Number of questions" /></label><label>Test time<NumberStepper value={config.timer} onChange={(timer) => setConfig({ ...config, timer })} min={1} max={180} label="Test time in minutes" unit="minutes" /></label></div>
    <button className="primary-button wide" disabled={!isOnline} onClick={beginTest}>{isOnline ? "Start test" : "Connect to generate test"}</button>{!isOnline && <p className="offline-feature-note">Test generation needs an internet connection.</p>}
    {history.length > 0 && <TestHistory history={history} onSelect={setReviewAttempt} />}
  </section>;
}

function TestHistory({ history, onSelect }) {
  return <section className="test-history">
    <h3>Test history</h3>
    <ul>{history.map((attempt) => <li key={attempt.id}><span>{new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(attempt.completedAt))} · {attempt.questions.length} questions</span><strong>{attempt.score === null ? "Review answers" : `${attempt.score}/${attempt.questions.length} correct`}</strong><button className="secondary-button" onClick={() => onSelect(attempt)}>Review</button></li>)}</ul>
  </section>;
}

function TestReview({ attempt, sources = [], onBack, onCreateAnother }) {
  const questions = attempt.questions || [];
  const answers = attempt.answers || [];
  const percentage = attempt.score === null ? null : Math.round((attempt.score / questions.length) * 100);
  return <>
    <div className="test-result">
      <p className="eyebrow">TEST RESULTS</p>
      <h2>{attempt.score === null ? "Test complete" : `${percentage}%`}</h2>
      <p>{attempt.score === null ? "Review your written answers below." : `${attempt.score} of ${questions.length} answers correct.`}</p>
      <div className="test-result-actions"><button className="secondary-button" onClick={onBack}>Back to tests</button><button className="primary-button" onClick={onCreateAnother}>Create another test</button></div>
    </div>
    <section className="test-review-list" aria-label="Answer review">
      <h2>Answer review</h2>
      {questions.map((question, index) => {
        const answer = answers[index];
        const correct = attempt.type === "MCQ" && answer === question.answer;
        const selectedOption = typeof answer === "number" ? question.options?.[answer] : null;
        const correctOption = question.options?.[question.answer];
        return <article className="test-review-question" key={`${attempt.id}-${index}`}>
          <span className="eyebrow">QUESTION {index + 1}</span>
          <h3>{question.prompt}</h3>
          {getQuestionSourceLabels(question, sources).length > 0 && (
            <p className="question-source-reference">Source: {getQuestionSourceLabels(question, sources).join("; ")}</p>
          )}
          {attempt.type === "MCQ" ? <div className="test-review-answers">
            {question.options?.map((option, optionIndex) => {
              const isCorrect = optionIndex === question.answer;
              const isSelectedWrong = optionIndex === answer && !isCorrect;
              const className = isCorrect ? "correct" : isSelectedWrong ? "wrong" : "";
              return <div key={`${optionIndex}-${option}`} className={className}><i>{String.fromCharCode(65 + optionIndex)}</i><span>{option}</span>{isCorrect && <strong>Correct answer</strong>}{isSelectedWrong && <strong>Your answer</strong>}</div>;
            })}
            {answer === null || answer === undefined ? <p className="test-answer-status unanswered">Not answered</p> : <p className={`test-answer-status ${correct ? "correct" : "wrong"}`}>{correct ? "Your answer was correct." : `Your answer: ${selectedOption || "Not answered"}.`}</p>}
          </div> : <div className="test-theory-review"><p><strong>Your answer:</strong> {typeof answer === "string" && answer.trim() ? answer : "Not answered"}</p><p><strong>Suggested answer:</strong> {question.modelAnswer || question.explanation || "No suggested answer provided."}</p></div>}
          {question.explanation && <p className="test-review-explanation">{question.explanation}</p>}
          {attempt.type === "MCQ" && !correct && correctOption && <p className="test-correct-answer">Correct answer: {correctOption}</p>}
        </article>;
      })}
    </section>
  </>;
}
