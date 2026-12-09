import { useState } from "react";
import { ArrowLeft, ArrowRight, Sparkles } from "lucide-react";
import AppShell from "../components/AppShell";

const noteModes = [
  {
    id: "comprehensive",
    title: "Comprehensive notes",
    description: "Detailed, organized explanations that preserve the material's depth.",
  },
  {
    id: "understanding",
    title: "Help me understand",
    description: "Step-by-step teaching with clear definitions and supported examples.",
  },
  {
    id: "examination",
    title: "Examination preparation",
    description: "Revision and exam focus, with evidence for why something is high-yield.",
  },
  {
    id: "all",
    title: "Generate all three",
    description: "Create separate comprehensive, understanding, and examination notes.",
  },
];

export default function CreateKit({ onNavigate, onCreated }) {
  const [title, setTitle] = useState("");
  const [difficulty, setDifficulty] = useState("Intermediate");
  const [noteMode, setNoteMode] = useState("comprehensive");
  const [academic, setAcademic] = useState({
    institution: "",
    academicSession: "",
    level: "",
    semester: "",
    courseCode: "",
    course: "",
  });

  const updateAcademic = (field) => (event) => {
    setAcademic((current) => ({ ...current, [field]: event.target.value }));
  };

  const create = () => {
    if (!title.trim()) return;
    onCreated({
      id: crypto.randomUUID(),
      title: title.trim(),
      difficulty,
      noteMode,
      academic: Object.fromEntries(
        Object.entries(academic).map(([key, value]) => [key, value.trim()]),
      ),
      materials: [],
      guide: null,
      progress: 0,
      createdAt: new Date().toISOString(),
    });
  };

  return (
    <AppShell page="kits" onNavigate={onNavigate}>
      <div className="create-page">
        <button className="back-link" onClick={() => onNavigate("dashboard")}>
          <ArrowLeft size={16} /> Back
        </button>
        <div className="create-card academic-create-card">
          <div className="create-icon"><Sparkles /></div>
          <p className="eyebrow">NEW STUDY TOPIC</p>
          <h1>Build your learning space</h1>
          <p>Organize this topic in your academic library and choose how Kivo should teach it.</p>

          <label>
            Topic name
            <input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Brachial Plexus" />
          </label>

          <fieldset className="academic-fields">
            <legend>Academic organization <span>Optional</span></legend>
            <label>
              University / institution
              <input value={academic.institution} onChange={updateAcademic("institution")} placeholder="e.g. University of Lagos" />
            </label>
            <div className="academic-field-grid">
              <label>
                Academic session
                <input value={academic.academicSession} onChange={updateAcademic("academicSession")} placeholder="e.g. 2025/2026" />
              </label>
              <label>
                Level
                <input value={academic.level} onChange={updateAcademic("level")} placeholder="e.g. 200 Level" />
              </label>
              <label>
                Semester
                <input value={academic.semester} onChange={updateAcademic("semester")} placeholder="e.g. First semester" />
              </label>
              <label>
                Course code
                <input value={academic.courseCode} onChange={updateAcademic("courseCode")} placeholder="e.g. ANA 231" />
              </label>
            </div>
            <label>
              Course
              <input value={academic.course} onChange={updateAcademic("course")} placeholder="e.g. Human Anatomy · Upper Limb" />
            </label>
          </fieldset>

          <label>Academic level</label>
          <div className="difficulty-grid">
            {["Beginner", "Intermediate", "Advanced", "Expert"].map((level) => (
              <button
                type="button"
                key={level}
                className={difficulty === level ? "selected" : ""}
                aria-pressed={difficulty === level}
                onClick={() => setDifficulty(level)}
              >
                {level}
              </button>
            ))}
          </div>

          <fieldset className="note-mode-options">
            <legend>How should Kivo help you learn?</legend>
            {noteModes.map((mode) => (
              <label className={`note-mode-option${noteMode === mode.id ? " selected" : ""}`} key={mode.id}>
                <input
                  type="radio"
                  name="note-mode"
                  value={mode.id}
                  checked={noteMode === mode.id}
                  onChange={() => setNoteMode(mode.id)}
                />
                <span><strong>{mode.title}</strong><small>{mode.description}</small></span>
              </label>
            ))}
          </fieldset>

          <button className="primary-button wide" disabled={!title.trim()} onClick={create}>
            Create study topic <ArrowRight size={18} />
          </button>
        </div>
      </div>
    </AppShell>
  );
}
