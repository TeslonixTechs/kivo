import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import * as Clipboard from "expo-clipboard";
import * as DocumentPicker from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import * as Network from "expo-network";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import * as Speech from "expo-speech";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CircleHelp,
  Download,
  FileText,
  FolderOpen,
  RotateCcw,
  Sparkles,
  Trash2,
  UploadCloud,
  Volume2,
  VolumeX,
} from "lucide-react-native";
import {
  AppShell,
  Card,
  Screen,
  Eyebrow,
  Heading,
  Body,
  PrimaryButton,
  SecondaryButton,
  LoadingState,
} from "../components/UI";
import NumberStepper from "../components/NumberStepper";
import StudyNotes from "../components/StudyNotes";
import { apiUrl } from "../lib/api";
import { extractMaterial, pickMaterials } from "../lib/materials";
import { font, scaled } from "../theme";

const makeId = () => `${Date.now()}-${Math.random().toString(36).slice(2)}`;

const noteModes = {
  comprehensive: "Comprehensive notes",
  understanding: "Understanding notes",
  examination: "Examination notes",
};

const noteModeOptions = [
  ["comprehensive", "Comprehensive notes"],
  ["understanding", "Help me understand"],
  ["examination", "Examination preparation"],
  ["all", "Generate all three styles"],
];

const sourceRoles = [
  ["lecture", "Lecturer material"],
  ["textbook", "Textbook / reference"],
  ["student-notes", "My notes"],
  ["exam", "Past exam / exam guide"],
  ["other", "Other source"],
];

const requestQuestions = async ({
  kit,
  guide,
  type = "MCQ",
  difficulty = "Intermediate",
  count = 10,
}) => {
  const source = [
    guide?.introduction,
    guide?.overview,
    ...(guide?.learningObjectives || []),
    ...(guide?.sections || []).map(
      (section) =>
        `${section.heading}: ${section.content}${
          section.sourceRefs?.length
            ? `\nSource references: ${section.sourceRefs
                .map((reference) => `${reference.sourceId} ${reference.location || ""}`)
                .join(", ")}`
            : ""
        }`,
    ),
    ...(guide?.classificationTables || []).flatMap((table) => [
      table.title,
      ...(table.rows || []).map((row) => row.join(" | ")),
    ]),
    ...(guide?.references || []).map(
      (reference) =>
        `Source ${reference.sourceId}: ${reference.name}, ${reference.role}, ${(reference.locations || []).join(", ")}`,
    ),
  ]
    .filter(Boolean)
    .join("\n\n");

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
    }),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || "Question generation failed.");
  return payload;
};

const getGuideTerms = (guide) => {
  const terms = [
    ...(guide?.terms || []),
    ...(guide?.sections || []).flatMap((section) => section.keyTerms || []),
  ]
    .map((item) => ({
      term: String(item.term || item.word || "").trim(),
      meaning: String(item.meaning || "").trim(),
    }))
    .filter((item) => item.term && item.meaning);
  return terms.filter(
    (item, index, list) =>
      list.findIndex((entry) => entry.term.toLocaleLowerCase() === item.term.toLocaleLowerCase()) === index,
  );
};

const getQuestionSourceLabels = (question, sources = []) => {
  const sourceNames = new Map(sources.map((source) => [source.id, source.name]));
  return (question.sourceRefs || [])
    .map((reference) => {
      const sourceId = typeof reference === "string" ? reference : reference.sourceId;
      const location = typeof reference === "string" ? "" : reference.location;
      return [sourceNames.get(sourceId) || sourceId, location].filter(Boolean).join(" · ");
    })
    .filter(Boolean);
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
  const prompts = new Set(merged.map((q) => String(q.prompt || "").trim().toLocaleLowerCase()));
  for (const question of newQuestions) {
    const prompt = String(question.prompt || "").trim().toLocaleLowerCase();
    if (!prompt || prompts.has(prompt)) continue;
    prompts.add(prompt);
    merged.push(question);
  }
  return merged.slice(-50);
};

const guideText = (guide) =>
  [
    guide.title,
    guide.introduction,
    guide.overview,
    ...(guide.learningObjectives || []).map((objective) => `Learning objective: ${objective}`),
    ...(guide.sections || []).flatMap((section) => [
      section.heading,
      section.content,
      ...(section.points || []),
      ...(section.keyTerms || []).map((term) => `${term.term}: ${term.meaning}`),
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
  ]
    .filter(Boolean)
    .join("\n\n");

const escapeHtml = (value) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export default function StudyKit({ theme, kit, onNavigate, onUpdate }) {
  const [tab, setTab] = useState("guide");
  const [editingAcademic, setEditingAcademic] = useState(false);
  const [activeMode, setActiveMode] = useState(
    kit.noteMode === "all" ? "comprehensive" : kit.noteMode || "comprehensive",
  );
  const [generating, setGenerating] = useState(false);
  const [guideProgress, setGuideProgress] = useState(0);
  const [guideStage, setGuideStage] = useState("reading");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pastedText, setPastedText] = useState("");
  const [editor, setEditor] = useState(null);
  const progressTimer = useRef(null);
  const scrollRef = useRef(null);
  const notesOffsetY = useRef(0);
  const tabPanelOffsetY = useRef(0);
  const guideWrapOffsetY = useRef(0);
  const sectionOffsets = useRef({});

  const tabs = [
    ["guide", BookOpen, "Study guide"],
    ["materials", FolderOpen, "Materials"],
    ["flashcards", RotateCcw, "Flashcards"],
    ["smart", Sparkles, "Smart study"],
    ["test", CircleHelp, "Test"],
  ];
  const hasMaterials = (kit.materials || []).length > 0;
  const academicPath = [
    kit.academic?.institution,
    kit.academic?.academicSession,
    kit.academic?.level,
    kit.academic?.semester,
    [kit.academic?.courseCode, kit.academic?.course].filter(Boolean).join(" · "),
  ].filter(Boolean);
  const availableModes = Object.keys(kit.guideVariants || {}).filter((mode) => noteModes[mode]);
  const displayedGuide = kit.guideVariants?.[activeMode] || (!kit.guideVariants ? kit.guide : null);
  const activityScore = Math.min(100, (kit.progress || 0) + (kit.guide ? 25 : 0) + (hasMaterials ? 15 : 0));

  useEffect(() => {
    const check = async () => {
      try {
        const state = await Network.getNetworkStateAsync();
        if (state.isConnected === false || state.isInternetReachable === false) {
          setIsOnline(false);
          return;
        }
        const response = await fetch(apiUrl("/api/health"), { method: "GET" });
        setIsOnline(response.ok);
      } catch {
        setIsOnline(false);
      }
    };
    check();
    return () => {
      Speech.stop();
      clearInterval(progressTimer.current);
    };
  }, []);

  const addFiles = async () => {
    try {
      const files = await pickMaterials();
      if (!files.length) return;
      await onUpdate({
        ...kit,
        materials: [...(kit.materials || []), ...files],
        guide: null,
        guideVariants: {},
        sourceDocuments: [],
      });
    } catch (err) {
      Alert.alert("Material import failed", err.message);
    }
  };

  const addPastedText = async () => {
    if (!pastedText.trim()) return;
    const material = {
      id: makeId(),
      name: `Pasted notes ${new Date().toLocaleDateString()}.txt`,
      size: pastedText.length,
      type: "text/plain",
      text: pastedText.trim(),
      role: "lecture",
      createdAt: new Date().toISOString(),
    };
    await onUpdate({
      ...kit,
      materials: [...(kit.materials || []), material],
      guide: null,
      guideVariants: {},
      sourceDocuments: [],
    });
    setPastedText("");
    setPasteOpen(false);
  };

  const generate = async () => {
    setGenerating(true);
    setGuideProgress(0);
    setGuideStage("reading");
    setError("");
    try {
      const materials = kit.materials || [];
      let done = 0;
      const sourceDocuments = await Promise.all(
        materials.map(async (material) => {
          try {
            if (material.text) {
              return {
                id: material.id,
                name: material.name,
                role: material.role || "lecture",
                segments: [
                  {
                    sourceId: `${material.id}-document`,
                    location: "Document",
                    text: material.text,
                  },
                ],
                limitations: [],
              };
            }
            return await extractMaterial(material);
          } finally {
            done += 1;
            setGuideProgress(materials.length ? Math.round((done / materials.length) * 20) : 0);
          }
        }),
      );
      const sourceText = sourceDocuments
        .flatMap((document) => document.segments.map((segment) => segment.text))
        .filter(Boolean)
        .join("\n\n");
      if (!sourceText.trim()) {
        const limitations = sourceDocuments.flatMap((doc) => doc.limitations || []);
        throw new Error(limitations[0] || "No readable text was found in the uploaded materials.");
      }

      setGuideProgress(20);
      setGuideStage("generating");
      clearInterval(progressTimer.current);
      progressTimer.current = setInterval(() => {
        setGuideProgress((value) => Math.min(90, value + 1));
      }, 2000);

      const selected = kit.noteMode || "comprehensive";
      const modes = selected === "all" ? Object.keys(noteModes) : [selected];
      setActiveMode(selected === "all" ? "comprehensive" : selected);
      const variants = { ...(kit.guideVariants || {}) };
      for (let index = 0; index < modes.length; index += 1) {
        const mode = modes[index];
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
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.error || "Study guide generation failed.");
        variants[mode] = payload.guide;
        setGuideProgress(20 + Math.round(((index + 1) / modes.length) * 70));
      }
      clearInterval(progressTimer.current);
      setGuideStage("saving");
      setGuideProgress(96);
      await onUpdate({
        ...kit,
        progress: 25,
        guide: variants[selected === "all" ? "comprehensive" : selected],
        guideVariants: variants,
        sourceDocuments: sourceDocuments.map(({ id, name, role, segments, limitations }) => ({
          id,
          name,
          role,
          segments: segments.map(({ sourceId, location }) => ({ sourceId, location })),
          limitations,
        })),
      });
      setGuideProgress(100);
    } catch (err) {
      setError(err.message || "We couldn't generate your study notes. Please try again.");
    } finally {
      clearInterval(progressTimer.current);
      progressTimer.current = null;
      setGenerating(false);
    }
  };

  const copyNotes = async () => {
    if (!displayedGuide) return;
    await Clipboard.setStringAsync(guideText(displayedGuide));
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const readAloud = () => {
    if (!displayedGuide) return;
    if (speaking) {
      Speech.stop();
      setSpeaking(false);
      return;
    }
    const content = [
      displayedGuide.title,
      displayedGuide.overview,
      ...(displayedGuide.sections || []).flatMap((section) => [
        section.heading,
        section.content,
        ...(section.points || []),
      ]),
    ]
      .filter(Boolean)
      .join(". ");
    Speech.speak(content, {
      onDone: () => setSpeaking(false),
      onError: () => setSpeaking(false),
    });
    setSpeaking(true);
  };

  const downloadGuide = async () => {
    if (!displayedGuide) return;
    const sectionsHtml = (displayedGuide.sections || [])
      .map(
        (section) =>
          `<h2>${escapeHtml(section.heading)}</h2><p>${escapeHtml(section.content)}</p>${
            section.points?.length
              ? `<ul>${section.points.map((p) => `<li>${escapeHtml(p)}</li>`).join("")}</ul>`
              : ""
          }`,
      )
      .join("");
    const html = `<!doctype html><html><head><meta charset="utf-8" /><style>body{font-family:Georgia,serif;color:#231d41;padding:36px;line-height:1.6}h1{font-size:26px;margin-bottom:6px}h2{font-size:18px;margin-top:22px}p,li{font-family:Helvetica,sans-serif;font-size:12px;color:#374151}.meta{color:#7c3aed;font-family:Helvetica,sans-serif;font-size:11px;font-weight:bold;text-transform:uppercase}</style></head><body><h1>${escapeHtml(
      displayedGuide.title || kit.title,
    )}</h1><div class="meta">${escapeHtml(
      `${displayedGuide.difficulty || kit.difficulty} study guide`,
    )}</div>${displayedGuide.introduction ? `<p><strong>${escapeHtml(displayedGuide.introduction)}</strong></p>` : ""}${
      displayedGuide.overview ? `<p>${escapeHtml(displayedGuide.overview)}</p>` : ""
    }${sectionsHtml}</body></html>`;
    const file = await Print.printToFileAsync({ html });
    await Sharing.shareAsync(file.uri, { UTI: ".pdf", mimeType: "application/pdf" });
  };

  const saveGuide = async (draft) => {
    await onUpdate({
      ...kit,
      guide: draft,
      guideVariants: { ...(kit.guideVariants || {}), [activeMode]: draft },
    });
    setEditor(null);
  };

  const removeMaterial = (material) =>
    Alert.alert("Delete material", `Delete "${material.name}" from this study kit?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () =>
          onUpdate({
            ...kit,
            materials: kit.materials.filter((item) => item.id !== material.id),
            guide: null,
            guideVariants: {},
            sourceDocuments: [],
          }),
      },
    ]);

  const setRole = (material, role) =>
    onUpdate({
      ...kit,
      materials: kit.materials.map((item) => (item.id === material.id ? { ...item, role } : item)),
      guide: null,
      guideVariants: {},
      sourceDocuments: [],
    });

  return (
    <AppShell theme={theme} page="kits" onNavigate={onNavigate}>
      <Screen theme={theme} hasNav scrollRef={scrollRef}>
        <Pressable
          accessibilityRole="button"
          onPress={() => onNavigate("dashboard")}
          style={styles.backLink}
        >
          <ArrowLeft size={16} color={theme.eyebrow} />
          <Text style={[styles.backText, { color: theme.eyebrow, fontSize: scaled(theme, 13) }]}>
            All kits
          </Text>
        </Pressable>

        <View style={styles.kitHeading}>
          <Eyebrow theme={theme}>{kit.difficulty} study topic</Eyebrow>
          <Heading theme={theme} size={32} style={styles.kitTitle}>{kit.title}</Heading>
          {academicPath.length > 0 ? (
            <Text style={[styles.breadcrumb, { color: theme.eyebrow, fontSize: scaled(theme, 12) }]}>
              {academicPath.join(" · ")}
            </Text>
          ) : null}
          <Pressable
            accessibilityRole="button"
            onPress={() => setEditingAcademic((value) => !value)}
            style={styles.academicToggle}
          >
            <Text style={[styles.academicToggleText, { color: theme.primaryText, fontSize: scaled(theme, 12) }]}>
              {editingAcademic ? "Close course details" : "Edit academic organization"}
            </Text>
          </Pressable>

          <View style={styles.progressWrap}>
            <Text style={[styles.progressLabel, { color: theme.eyebrow, fontSize: scaled(theme, 10) }]}>
              {activityScore}% study progress
            </Text>
            <View style={[styles.progressTrack, { backgroundColor: theme.progressTrack }]}>
              <View style={[styles.progressFill, { width: `${activityScore}%` }]} />
            </View>
          </View>
        </View>

        {editingAcademic ? (
          <AcademicDetailsEditor
            theme={theme}
            academic={kit.academic || {}}
            onCancel={() => setEditingAcademic(false)}
            onSave={async (academic) => {
              await onUpdate({ ...kit, academic });
              setEditingAcademic(false);
            }}
          />
        ) : null}

        <View style={[styles.studyTabs, { borderBottomColor: theme.border }]}>
          {tabs.map(([id, Icon, label]) => {
            const active = tab === id;
            const color = active
              ? (theme.dark ? "#FFFFFF" : "#0B0F24")
              : "#929BB5";
            return (
              <Pressable
                key={id}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => setTab(id)}
                style={[
                  styles.studyTab,
                  {
                    borderBottomColor: active
                      ? (theme.dark ? "#00D4FF" : "#7C3AED")
                      : "transparent",
                  },
                ]}
              >
                <Icon size={18} color={color} />
                <Text
                  numberOfLines={2}
                  style={[
                    styles.studyTabLabel,
                    {
                      color,
                      fontFamily: active ? font.extrabold : font.regular,
                      fontSize: scaled(theme, 9),
                    },
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {tab === "materials" && (
          <View style={styles.tabPanel}>
            <View style={styles.sectionTitleRow}>
              <View>
                <Eyebrow theme={theme}>SOURCE LIBRARY</Eyebrow>
                <Heading theme={theme} size={25} style={{ marginTop: 3, marginBottom: 0 }}>
                  Materials
                </Heading>
              </View>
              <Text style={[styles.fileCount, { color: theme.eyebrow, fontSize: scaled(theme, 12) }]}>
                {kit.materials?.length || 0} files
              </Text>
            </View>

            <View style={styles.uploadActions}>
              <Pressable
                accessibilityRole="button"
                onPress={addFiles}
                style={({ pressed }) => [
                  styles.uploadZone,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.dark ? "#343B63" : "#C9CEDD",
                    opacity: pressed ? 0.88 : 1,
                  },
                ]}
              >
                <UploadCloud size={26} color="#7C3AED" />
                <Text style={[styles.uploadTitle, { color: theme.text, fontSize: scaled(theme, 14) }]}>
                  Upload study materials
                </Text>
                <Text style={[styles.uploadHint, { color: theme.muted, fontSize: scaled(theme, 11) }]}>
                  PDF, Word, PowerPoint, text, Markdown, CSV, RTF, and images
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => setPasteOpen((open) => !open)}
                style={({ pressed }) => [
                  styles.pasteSource,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    opacity: pressed ? 0.88 : 1,
                  },
                ]}
              >
                <FileText size={22} color="#7C3AED" />
                <Text style={[styles.pasteTitle, { color: theme.text, fontSize: scaled(theme, 13) }]}>
                  Paste text
                </Text>
                <Text style={[styles.uploadHint, { color: theme.eyebrow, fontSize: scaled(theme, 10) }]}>
                  Add copied notes directly
                </Text>
              </Pressable>
            </View>

            {pasteOpen ? (
              <Card theme={theme} style={styles.pastePanel}>
                <Text style={[styles.label, { color: theme.text, fontSize: scaled(theme, 12) }]}>
                  Paste class notes or copied text
                </Text>
                <TextInput
                  autoFocus
                  value={pastedText}
                  onChangeText={setPastedText}
                  multiline
                  placeholder="Paste your study notes here..."
                  placeholderTextColor={theme.placeholder}
                  style={[
                    styles.pasteInput,
                    {
                      color: theme.text,
                      backgroundColor: theme.inputBg,
                      borderColor: theme.border,
                      fontSize: scaled(theme, 14),
                    },
                  ]}
                />
                <View style={styles.pasteActions}>
                  <SecondaryButton
                    theme={theme}
                    title="Cancel"
                    onPress={() => setPasteOpen(false)}
                    style={{ flex: 1 }}
                  />
                  <PrimaryButton
                    theme={theme}
                    title="Add notes"
                    disabled={!pastedText.trim()}
                    onPress={addPastedText}
                    style={{ flex: 1 }}
                  />
                </View>
              </Card>
            ) : null}

            <View style={[styles.materialList, { borderTopColor: theme.divider }]}>
              {(kit.materials || []).map((material) => (
                <View
                  key={material.id}
                  style={[styles.materialRow, { borderBottomColor: theme.divider }]}
                >
                  <View style={styles.fileIcon}>
                    <FileText size={19} color="#7C3AED" />
                  </View>
                  <View style={{ flex: 1, gap: 4 }}>
                    <Text style={[styles.materialName, { color: theme.text, fontSize: scaled(theme, 14) }]}>
                      {material.name}
                    </Text>
                    <Text style={[styles.materialSize, { color: theme.eyebrow, fontSize: scaled(theme, 11) }]}>
                      {Math.max(1, Math.round((material.size || 0) / 1024))} KB
                    </Text>
                    <Text style={[styles.roleHeading, { color: theme.eyebrow, fontSize: scaled(theme, 10) }]}>
                      Source type
                    </Text>
                    <View style={styles.roleChips}>
                      {sourceRoles.map(([roleId, roleLabel]) => {
                        const selected = (material.role || "lecture") === roleId;
                        return (
                          <Pressable
                            key={roleId}
                            onPress={() => setRole(material, roleId)}
                            style={[
                              styles.roleChip,
                              {
                                backgroundColor: selected ? theme.surfaceSoft : theme.inputBg,
                                borderColor: selected ? "#7C3AED" : theme.border,
                              },
                            ]}
                          >
                            <Text
                              style={{
                                color: selected ? theme.primaryText : theme.text,
                                fontFamily: selected ? font.bold : font.regular,
                                fontSize: scaled(theme, 10),
                              }}
                            >
                              {roleLabel}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Delete ${material.name}`}
                    onPress={() => removeMaterial(material)}
                    style={[styles.deleteBtn, { backgroundColor: theme.errorSoftBg }]}
                  >
                    <Trash2 size={17} color={theme.errorText} />
                  </Pressable>
                </View>
              ))}
            </View>

            <Text style={[styles.limitationNote, { color: theme.eyebrow, fontSize: scaled(theme, 11) }]}>
              Text from selectable PDF pages and PowerPoint slides is cited by page or slide. Scanned pages, image-only content, and diagrams are not interpreted yet; add a text description when they matter.
            </Text>
          </View>
        )}

        {tab === "guide" && (
          <View
            style={styles.tabPanel}
            onLayout={(event) => {
              tabPanelOffsetY.current = event.nativeEvent.layout.y;
            }}
          >
            <View style={styles.modeToolbar}>
              <Text style={[styles.modeToolbarLabel, { color: theme.dark ? "#C5CAE0" : "#505B73", fontSize: scaled(theme, 11) }]}>
                Note style
              </Text>
              <View style={styles.modeChips}>
                {noteModeOptions.map(([id, label]) => {
                  const selected = (kit.noteMode || "comprehensive") === id;
                  return (
                    <Pressable
                      key={id}
                      onPress={() => {
                        setActiveMode(id === "all" ? "comprehensive" : id);
                        onUpdate({ ...kit, noteMode: id });
                      }}
                      style={[
                        styles.variantChip,
                        {
                          backgroundColor: selected ? theme.surfaceSoft : theme.surface,
                          borderColor: selected ? (theme.dark ? "#8B5CF6" : "#7C3AED") : theme.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: selected
                            ? (theme.dark ? "#FFFFFF" : "#7C3AED")
                            : (theme.dark ? "#E3E7F7" : "#505B73"),
                          fontFamily: font.bold,
                          fontSize: scaled(theme, 10),
                        }}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {availableModes.length > 1 ? (
                <View style={styles.modeChips}>
                  {availableModes.map((mode) => {
                    const selected = activeMode === mode;
                    return (
                      <Pressable
                        key={mode}
                        onPress={() => setActiveMode(mode)}
                        style={[
                          styles.variantChip,
                          {
                            backgroundColor: selected ? theme.surfaceSoft : theme.surface,
                            borderColor: selected ? (theme.dark ? "#8B5CF6" : "#7C3AED") : theme.border,
                          },
                        ]}
                      >
                        <Text
                          style={{
                            color: selected
                              ? (theme.dark ? "#FFFFFF" : "#7C3AED")
                              : (theme.dark ? "#E3E7F7" : "#505B73"),
                            fontFamily: font.bold,
                            fontSize: scaled(theme, 10),
                          }}
                        >
                          {noteModes[mode]}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
            </View>

            {!hasMaterials ? (
              <Card theme={theme} style={styles.emptyCard}>
                <View style={styles.iconSquare}>
                  <FolderOpen size={28} color="#7C3AED" />
                </View>
                <Heading theme={theme} size={26} style={styles.center}>
                  Upload materials first
                </Heading>
                <PrimaryButton
                  theme={theme}
                  title="Go to Materials"
                  onPress={() => setTab("materials")}
                />
              </Card>
            ) : generating ? (
              <LoadingState
                theme={theme}
                label={
                  guideStage === "reading"
                    ? "Reading your materials..."
                    : guideStage === "saving"
                      ? "Saving your study guide..."
                      : "Generating your study guide..."
                }
                progress={guideProgress}
                progressNote={
                  guideStage === "generating"
                    ? "Estimated progress"
                    : guideStage === "reading"
                      ? "Reading materials"
                      : "Almost done"
                }
              />
            ) : displayedGuide ? (
              <View
                onLayout={(event) => {
                  guideWrapOffsetY.current = event.nativeEvent.layout.y;
                }}
              >
                <View style={styles.guideActions}>
                  <SecondaryButton
                    theme={theme}
                    title="Edit guide"
                    onPress={() => setEditor(JSON.parse(JSON.stringify(displayedGuide)))}
                    style={styles.smallAction}
                    textStyle={{ fontSize: scaled(theme, 11) }}
                  />
                  <SecondaryButton
                    theme={theme}
                    title={speaking ? "Stop reading" : "Read aloud"}
                    onPress={readAloud}
                    leftIcon={
                      speaking ? (
                        <VolumeX size={15} color={theme.dark ? "#E3E7F7" : "#0B0F24"} />
                      ) : (
                        <Volume2 size={15} color={theme.dark ? "#E3E7F7" : "#0B0F24"} />
                      )
                    }
                    style={styles.smallAction}
                    textStyle={{ fontSize: scaled(theme, 11) }}
                  />
                  <SecondaryButton
                    theme={theme}
                    title="Regenerate"
                    disabled={generating || !isOnline}
                    onPress={generate}
                    style={styles.smallAction}
                    textStyle={{ fontSize: scaled(theme, 11) }}
                  />
                  <PrimaryButton
                    theme={theme}
                    title={copied ? "Copied!" : "Copy notes"}
                    onPress={copyNotes}
                    style={styles.smallAction}
                    textStyle={{ fontSize: scaled(theme, 11) }}
                  />
                  <SecondaryButton
                    theme={theme}
                    title="Download PDF"
                    onPress={downloadGuide}
                    leftIcon={<Download size={15} color={theme.dark ? "#E3E7F7" : "#0B0F24"} />}
                    style={styles.smallAction}
                    textStyle={{ fontSize: scaled(theme, 11) }}
                  />
                </View>

                {!isOnline ? (
                  <Text style={[styles.offlineNote, { fontSize: scaled(theme, 12) }]}>
                    Your saved guide and flashcards are available offline. Generation needs internet.
                  </Text>
                ) : null}

                <StudyNotes
                  theme={theme}
                  guide={displayedGuide}
                  academic={kit.academic}
                  sources={kit.sourceDocuments || []}
                  onLayout={(event) => {
                    notesOffsetY.current = event.nativeEvent.layout.y;
                  }}
                  onSectionLayout={(sectionIndex, y) => {
                    sectionOffsets.current[sectionIndex] = y;
                  }}
                  onJumpToSection={(sectionIndex) => {
                    const y = sectionOffsets.current[sectionIndex];
                    if (typeof y === "number" && scrollRef.current) {
                      scrollRef.current.scrollTo({
                        y: Math.max(
                          0,
                          tabPanelOffsetY.current +
                            guideWrapOffsetY.current +
                            notesOffsetY.current +
                            y -
                            16,
                        ),
                        animated: true,
                      });
                    }
                  }}
                />
              </View>
            ) : (
              <Card theme={theme} style={styles.emptyCard}>
                <View style={styles.iconSquare}>
                  <Sparkles size={28} color="#7C3AED" />
                </View>
                {error ? (
                  <Text style={[styles.guideError, { fontSize: scaled(theme, 13) }]}>{error}</Text>
                ) : null}
                <Text style={[styles.emptyCopy, { color: theme.muted, fontSize: scaled(theme, 14) }]}>
                  {kit.guide
                    ? `Generate ${noteModes[activeMode]?.toLowerCase() || "study notes"} from your uploaded materials`
                    : "Generate a study guide from your uploaded materials"}
                </Text>
                <PrimaryButton
                  theme={theme}
                  title={
                    !isOnline
                      ? "Connect to generate"
                      : error
                        ? "Retry"
                        : kit.guide
                          ? `Generate ${noteModes[activeMode] || "notes"}`
                          : "Generate study guide"
                  }
                  disabled={generating || !isOnline}
                  onPress={generate}
                />
                {!isOnline ? (
                  <Text style={[styles.offlineNote, { fontSize: scaled(theme, 12) }]}>
                    Guide generation needs an internet connection.
                  </Text>
                ) : null}
              </Card>
            )}

            {editor ? (
              <Modal visible animationType="slide" onRequestClose={() => setEditor(null)}>
                <GuideEditorModal
                  theme={theme}
                  draft={editor}
                  onChange={setEditor}
                  onCancel={() => setEditor(null)}
                  onSave={() => saveGuide(editor)}
                />
              </Modal>
            ) : null}
          </View>
        )}

        {tab === "flashcards" && (
          <Flashcards theme={theme} kit={kit} onUpdate={onUpdate} />
        )}
        {tab === "smart" && (
          <SmartPractice theme={theme} kit={kit} onUpdate={onUpdate} isOnline={isOnline} />
        )}
        {tab === "test" && (
          <TestView theme={theme} kit={kit} onUpdate={onUpdate} isOnline={isOnline} />
        )}
      </Screen>
    </AppShell>
  );
}

function AcademicDetailsEditor({ theme, academic, onCancel, onSave }) {
  const [draft, setDraft] = useState({
    institution: academic.institution || "",
    academicSession: academic.academicSession || "",
    level: academic.level || "",
    semester: academic.semester || "",
    courseCode: academic.courseCode || "",
    course: academic.course || "",
  });
  const [saving, setSaving] = useState(false);
  const fields = [
    ["institution", "University / institution"],
    ["academicSession", "Academic session"],
    ["level", "Level"],
    ["semester", "Semester"],
    ["courseCode", "Course code"],
    ["course", "Course / subject area"],
  ];

  const save = async () => {
    setSaving(true);
    try {
      await onSave(
        Object.fromEntries(Object.entries(draft).map(([key, value]) => [key, value.trim()])),
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card theme={theme} style={{ marginTop: 14, gap: 10 }}>
      {fields.map(([name, label]) => (
        <View key={name}>
          <Text style={[styles.label, { color: theme.text, fontSize: scaled(theme, 12) }]}>
            {label}
          </Text>
          <TextInput
            value={draft[name]}
            onChangeText={(value) => setDraft((current) => ({ ...current, [name]: value }))}
            style={[
              styles.editorInput,
              {
                color: theme.text,
                backgroundColor: theme.inputBg,
                borderColor: theme.border,
                fontSize: scaled(theme, 14),
              },
            ]}
          />
        </View>
      ))}
      <View style={{ flexDirection: "row", gap: 10, marginTop: 6 }}>
        <SecondaryButton theme={theme} title="Cancel" onPress={onCancel} disabled={saving} style={{ flex: 1 }} />
        <PrimaryButton theme={theme} title={saving ? "Saving..." : "Save course details"} onPress={save} disabled={saving} style={{ flex: 1 }} />
      </View>
    </Card>
  );
}

function GuideEditorModal({ theme, draft, onChange, onCancel, onSave }) {
  const updateSection = (sectionIndex, updates) => {
    onChange({
      ...draft,
      sections: draft.sections.map((section, index) =>
        index === sectionIndex ? { ...section, ...updates } : section,
      ),
    });
  };
  const addSection = () =>
    onChange({
      ...draft,
      sections: [...(draft.sections || []), { heading: "New section", content: "", points: [] }],
    });
  const removeSection = (sectionIndex) =>
    onChange({
      ...draft,
      sections: draft.sections.filter((_, index) => index !== sectionIndex),
    });

  return (
    <Screen theme={theme} safeBottom>
      <Heading theme={theme} size={28}>Edit guide</Heading>
      <Card theme={theme} style={{ gap: 14 }}>
        <View>
          <Text style={[styles.label, { color: theme.body, fontSize: scaled(theme, 12) }]}>Guide title</Text>
          <TextInput
            value={draft.title || ""}
            onChangeText={(title) => onChange({ ...draft, title })}
            style={[styles.editorInput, { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.border }]}
          />
        </View>
        <View>
          <Text style={[styles.label, { color: theme.body, fontSize: scaled(theme, 12) }]}>Introduction</Text>
          <TextInput
            value={draft.introduction || ""}
            multiline
            onChangeText={(introduction) => onChange({ ...draft, introduction })}
            style={[styles.editorArea, { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.border }]}
          />
        </View>
        <View>
          <Text style={[styles.label, { color: theme.body, fontSize: scaled(theme, 12) }]}>Summary</Text>
          <TextInput
            value={draft.overview || ""}
            multiline
            onChangeText={(overview) => onChange({ ...draft, overview })}
            style={[styles.editorArea, { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.border }]}
          />
        </View>
        <View>
          <Text style={[styles.label, { color: theme.body, fontSize: scaled(theme, 12) }]}>
            Learning objectives <Text style={styles.hint}>One objective per line</Text>
          </Text>
          <TextInput
            value={(draft.learningObjectives || []).join("\n")}
            multiline
            onChangeText={(text) =>
              onChange({ ...draft, learningObjectives: text.split("\n").filter((item) => item.trim()) })
            }
            style={[styles.editorArea, { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.border }]}
          />
        </View>

        {(draft.sections || []).map((section, sectionIndex) => (
          <View key={sectionIndex} style={[styles.editorSection, { borderColor: theme.border }]}>
            <View style={{ flexDirection: "row", gap: 8, alignItems: "flex-end" }}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.label, { color: theme.body, fontSize: scaled(theme, 12) }]}>Section heading</Text>
                <TextInput
                  value={section.heading || ""}
                  onChangeText={(heading) => updateSection(sectionIndex, { heading })}
                  style={[styles.editorInput, { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.border }]}
                />
              </View>
              <Pressable
                onPress={() => removeSection(sectionIndex)}
                style={[styles.deleteBtn, { backgroundColor: theme.errorSoftBg, marginBottom: 4 }]}
              >
                <Trash2 size={16} color={theme.errorText} />
              </Pressable>
            </View>
            <View>
              <Text style={[styles.label, { color: theme.body, fontSize: scaled(theme, 12) }]}>Explanation</Text>
              <TextInput
                value={section.content || ""}
                multiline
                onChangeText={(content) => updateSection(sectionIndex, { content })}
                style={[styles.editorArea, { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.border }]}
              />
            </View>
            <View>
              <Text style={[styles.label, { color: theme.body, fontSize: scaled(theme, 12) }]}>
                Key points <Text style={styles.hint}>One point per line</Text>
              </Text>
              <TextInput
                value={(section.points || []).join("\n")}
                multiline
                onChangeText={(text) =>
                  updateSection(sectionIndex, { points: text.split("\n").filter((point) => point.trim()) })
                }
                style={[styles.editorArea, { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.border }]}
              />
            </View>
          </View>
        ))}

        <View>
          <Text style={[styles.label, { color: theme.body, fontSize: scaled(theme, 12) }]}>
            Revision summary <Text style={styles.hint}>One revision point per line</Text>
          </Text>
          <TextInput
            value={(draft.revisionSummary || []).join("\n")}
            multiline
            onChangeText={(text) =>
              onChange({ ...draft, revisionSummary: text.split("\n").filter((item) => item.trim()) })
            }
            style={[styles.editorArea, { color: theme.text, backgroundColor: theme.inputBg, borderColor: theme.border }]}
          />
        </View>

        <SecondaryButton theme={theme} title="Add section" onPress={addSection} />
        <View style={{ flexDirection: "row", gap: 10 }}>
          <SecondaryButton theme={theme} title="Cancel editing" onPress={onCancel} style={{ flex: 1 }} />
          <PrimaryButton theme={theme} title="Save changes" onPress={onSave} style={{ flex: 1 }} />
        </View>
      </Card>
    </Screen>
  );
}

function Flashcards({ theme, kit, onUpdate }) {
  const terms = getGuideTerms(kit.guide);
  const progress = kit.flashcardProgress || {};
  const [revealed, setRevealed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [studyAll, setStudyAll] = useState(false);
  const [reviewed, setReviewed] = useState([]);
  const [transferMessage, setTransferMessage] = useState("");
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
  const queue = studyAll
    ? terms.filter(({ term }) => !reviewed.includes(term.toLocaleLowerCase()))
    : dueCards;
  const card = queue[0];

  const exportDeck = async () => {
    const savedProgress = Object.fromEntries(
      terms
        .map(({ term }) => [term.toLocaleLowerCase(), progress[term.toLocaleLowerCase()]])
        .filter(([, value]) => value),
    );
    const data = JSON.stringify(
      { format: "kivo-flashcards", version: 1, title: kit.title, terms, progress: savedProgress },
      null,
      2,
    );
    const file = new File(
      Paths.cache,
      `${kit.title.replace(/[^a-z0-9]+/gi, "-") || "study-kit"}-flashcards.json`,
    );
    file.create({ overwrite: true });
    await file.write(data);
    await Sharing.shareAsync(file.uri, { mimeType: "application/json" });
    setTransferMessage("Flashcards exported.");
  };

  const importDeck = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "application/json",
        copyToCacheDirectory: Platform.OS !== "android",
      });
      if (result.canceled) return;
      const data = JSON.parse(await new File(result.assets[0].uri).text());
      if (
        data.format !== "kivo-flashcards" ||
        data.version !== 1 ||
        !Array.isArray(data.terms) ||
        data.terms.length > 500
      ) {
        throw new Error("This flashcard file is invalid or uses an unsupported format.");
      }
      const imported = data.terms.map((item) => ({
        term: String(item?.term || "").trim(),
        meaning: String(item?.meaning || "").trim(),
      }));
      if (
        imported.some(
          (item) => !item.term || !item.meaning || item.term.length > 300 || item.meaning.length > 3000,
        )
      ) {
        throw new Error("Every card needs a term and definition within the supported size.");
      }
      const mergedTerms = [...(kit.guide.terms || [])];
      imported.forEach((item) => {
        const index = mergedTerms.findIndex(
          (entry) => String(entry.term || entry.word || "").toLowerCase() === item.term.toLowerCase(),
        );
        if (index >= 0) mergedTerms[index] = { ...mergedTerms[index], ...item };
        else mergedTerms.push(item);
      });
      const mergedGuide = { ...kit.guide, terms: mergedTerms };
      if (getGuideTerms(mergedGuide).length > 1000) {
        throw new Error("This deck would exceed the 1,000-card limit.");
      }
      const mergedProgress = { ...progress };
      Object.entries(data.progress || {}).forEach(([key, record]) => {
        const current = mergedProgress[key];
        if (
          !current?.lastReviewedAt ||
          new Date(record.lastReviewedAt || 0) >= new Date(current.lastReviewedAt)
        ) {
          mergedProgress[key] = record;
        }
      });
      await onUpdate({ ...kit, guide: mergedGuide, flashcardProgress: mergedProgress });
      setTransferMessage(`Imported ${imported.length} card${imported.length === 1 ? "" : "s"}.`);
    } catch (err) {
      setTransferMessage(err.message || "The flashcard file could not be imported.");
    }
  };

  const rate = async (known) => {
    if (!card || saving) return;
    setSaving(true);
    setSaveError("");
    const key = card.term.toLocaleLowerCase();
    const previous = progress[key] || { repetitions: 0, intervalDays: 0 };
    const repetitions = known ? previous.repetitions + 1 : 0;
    const intervalDays = known
      ? previous.repetitions === 0
        ? 1
        : previous.repetitions === 1
          ? 3
          : Math.max(1, Math.round(previous.intervalDays * 2.5))
      : 0;
    const dueAt = new Date(now + (known ? intervalDays * 86400000 : 600000));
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
            lastRating: known ? "known" : "review",
          },
        },
      });
      if (studyAll) setReviewed([...reviewed, key]);
      setRevealed(false);
    } catch {
      setSaveError("Your review could not be saved. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  const transferControls = (
    <View style={styles.transferRow}>
      <SecondaryButton
        theme={theme}
        title="Export JSON"
        disabled={!terms.length}
        onPress={exportDeck}
        leftIcon={<Download size={15} color={theme.dark ? "#E3E7F7" : "#0B0F24"} />}
        style={styles.smallAction}
        textStyle={{ fontSize: scaled(theme, 12) }}
      />
      <SecondaryButton
        theme={theme}
        title="Import JSON"
        onPress={importDeck}
        leftIcon={<UploadCloud size={15} color={theme.dark ? "#E3E7F7" : "#0B0F24"} />}
        style={styles.smallAction}
        textStyle={{ fontSize: scaled(theme, 12) }}
      />
      {transferMessage ? (
        <Text style={[styles.transferMsg, { color: theme.muted, fontSize: scaled(theme, 12) }]}>
          {transferMessage}
        </Text>
      ) : null}
    </View>
  );

  if (!kit.guide) {
    return (
      <View style={styles.tabPanel}>
        <Card theme={theme} style={styles.emptyCard}>
          <View style={styles.iconSquare}>
            <Sparkles size={28} color="#7C3AED" />
          </View>
          <Eyebrow theme={theme}>FLASHCARDS</Eyebrow>
          <Heading theme={theme} size={24} style={styles.center}>
            Generate your study guide first
          </Heading>
          <Body theme={theme} style={styles.center}>
            Flashcards are created from key terms found in the study material.
          </Body>
        </Card>
      </View>
    );
  }
  if (!terms.length) {
    return (
      <View style={styles.tabPanel}>
        <Card theme={theme} style={styles.emptyCard}>
          <View style={styles.iconSquare}>
            <BookOpen size={28} color="#7C3AED" />
          </View>
          <Eyebrow theme={theme}>FLASHCARDS</Eyebrow>
          <Heading theme={theme} size={24} style={styles.center}>
            No flashcard terms found
          </Heading>
          <Body theme={theme} style={styles.center}>
            Import a flashcard deck to add cards to this kit.
          </Body>
        </Card>
        <View style={{ marginTop: 14 }}>{transferControls}</View>
      </View>
    );
  }
  if (!card) {
    return (
      <View style={styles.tabPanel}>
        {transferControls}
        <View style={styles.fcSummary}>
          <Text style={[styles.fcSummaryStrong, { fontSize: scaled(theme, 12) }]}>
            {knownCount} / {terms.length} known
          </Text>
          <Text style={[styles.fcSummaryText, { fontSize: scaled(theme, 12) }]}>
            {reviewedCount} reviewed · {dueCards.length} due
          </Text>
        </View>
        <Card theme={theme} style={styles.fcEmpty}>
          <Check size={24} color="#00A884" />
          <Heading theme={theme} size={24}>{studyAll ? "Deck complete!" : "Great work!"}</Heading>
          <Text style={[styles.fcEmptyCopy, { fontSize: scaled(theme, 13) }]}>
            {studyAll ? "You reviewed every card in this deck." : "There are no cards due right now."}
          </Text>
          {!studyAll && nextDue ? (
            <Text style={[styles.fcEmptyCopy, { fontSize: scaled(theme, 12) }]}>
              Next review: {new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(nextDue))}
            </Text>
          ) : null}
          <PrimaryButton
            theme={theme}
            title={studyAll ? "Review all cards again" : "Review cards now"}
            onPress={() => {
              setStudyAll(true);
              setReviewed([]);
              setRevealed(false);
            }}
            style={{ marginTop: 14 }}
          />
        </Card>
      </View>
    );
  }

  const cardProgress = progress[card.term.toLocaleLowerCase()] || {};
  return (
    <View style={styles.tabPanel}>
      <View style={styles.fcSummary}>
        <Text style={[styles.fcSummaryStrong, { fontSize: scaled(theme, 12) }]}>
          {dueCards.length} due
        </Text>
        <Text style={[styles.fcSummaryText, { fontSize: scaled(theme, 12) }]}>
          {knownCount} / {terms.length} known · {reviewedCount} reviewed
        </Text>
      </View>
      {!studyAll ? (
        <Pressable
          onPress={() => {
            setStudyAll(true);
            setReviewed([]);
            setRevealed(false);
          }}
        >
          <Text style={[styles.reviewAllLink, { fontSize: scaled(theme, 12) }]}>
            Review all cards now
          </Text>
        </Pressable>
      ) : (
        <Text style={[styles.reviewMode, { fontSize: scaled(theme, 12) }]}>
          Reviewing all cards · {reviewed.length + 1} of {terms.length}
        </Text>
      )}

      <Pressable
        accessibilityRole="button"
        onPress={() => setRevealed((value) => !value)}
        style={[
          styles.flashcard,
          theme.shadow,
          {
            backgroundColor: revealed ? theme.surfaceRevealed : theme.surface,
            borderColor: revealed
              ? (theme.dark ? "#7C3AED" : "#C4B5FD")
              : theme.border,
          },
        ]}
      >
        <Eyebrow theme={theme}>{revealed ? "DEFINITION" : "TERM"}</Eyebrow>
        <Text style={[styles.flashcardText, { color: theme.text, fontSize: scaled(theme, 23) }]}>
          {revealed ? card.meaning : card.term}
        </Text>
        <Text style={[styles.flashcardHint, { fontSize: scaled(theme, 12) }]}>
          {revealed ? "Tap to show the term" : "Tap to reveal the definition"}
        </Text>
      </Pressable>

      <Text style={[styles.reviewCount, { fontSize: scaled(theme, 11) }]}>
        {cardProgress.repetitions
          ? `Known through ${cardProgress.repetitions} review${cardProgress.repetitions === 1 ? "" : "s"}`
          : "New card"}
      </Text>

      {revealed ? (
        <View style={styles.fcActions}>
          <SecondaryButton
            theme={theme}
            title="Review it"
            disabled={saving}
            onPress={() => rate(false)}
            leftIcon={<RotateCcw size={16} color={theme.dark ? "#E3E7F7" : "#0B0F24"} />}
            style={{ flex: 1 }}
          />
          <PrimaryButton
            theme={theme}
            title="Know it"
            disabled={saving}
            onPress={() => rate(true)}
            leftIcon={<Check size={16} color="#FFFFFF" />}
            style={{ flex: 1 }}
          />
        </View>
      ) : null}
      {saveError ? (
        <Text style={[styles.guideError, { textAlign: "center", fontSize: scaled(theme, 12) }]}>
          {saveError}
        </Text>
      ) : null}
    </View>
  );
}

function StudyActivitySummary({ theme, activity }) {
  const sessions = Object.values(
    activity.reduce((groups, record) => {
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
    }, {}),
  ).sort((a, b) => new Date(b.latestAt) - new Date(a.latestAt));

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

  return (
    <Card theme={theme} style={styles.activityCard}>
      <View style={styles.activityHeading}>
        <View>
          <Eyebrow theme={theme}>YOUR PROGRESS</Eyebrow>
          <Heading theme={theme} size={20} style={{ marginVertical: 2 }}>Study activity</Heading>
        </View>
        {overallAccuracy !== null ? (
          <Text style={[styles.activityAccuracy, { fontSize: scaled(theme, 12) }]}>
            {overallAccuracy}% overall accuracy
          </Text>
        ) : null}
      </View>

      {!activity.length ? (
        <Text style={[styles.activityEmpty, { fontSize: scaled(theme, 12) }]}>
          Answer Smart Study questions to build your progress history.
        </Text>
      ) : (
        <View style={{ gap: 14, marginTop: 12 }}>
          <View>
            <Text style={[styles.activitySubTitle, { color: theme.text, fontSize: scaled(theme, 12) }]}>
              Topics to revisit
            </Text>
            {topicsToReview.length ? (
              topicsToReview.map(([topic, stats]) => (
                <View key={topic} style={[styles.activityRow, { borderTopColor: theme.divider }]}>
                  <Text style={[styles.activityRowText, { color: theme.text, fontSize: scaled(theme, 12) }]}>
                    {topic}
                  </Text>
                  <Text style={[styles.activityMissed, { fontSize: scaled(theme, 11) }]}>
                    {stats.incorrect} missed
                  </Text>
                </View>
              ))
            ) : (
              <Text style={[styles.activityEmpty, { fontSize: scaled(theme, 12) }]}>
                No missed topics yet. Keep it up!
              </Text>
            )}
          </View>
          <View>
            <Text style={[styles.activitySubTitle, { color: theme.text, fontSize: scaled(theme, 12) }]}>
              Recent sessions
            </Text>
            {sessions.slice(0, 5).map((session) => {
              const correct = session.records.filter((record) => record.correct).length;
              const score = Math.round((correct / session.records.length) * 100);
              return (
                <View key={session.id} style={[styles.activityRow, { borderTopColor: theme.divider }]}>
                  <Text style={[styles.activityEmpty, { fontSize: scaled(theme, 11) }]}>
                    {new Intl.DateTimeFormat(undefined, { dateStyle: "medium" }).format(
                      new Date(session.latestAt),
                    )}{" "}
                    · {session.records.length} questions
                  </Text>
                  <Text style={[styles.activityAccuracy, { fontSize: scaled(theme, 12) }]}>
                    {score}%
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      )}
    </Card>
  );
}

function SmartPractice({ theme, kit, onUpdate, isOnline }) {
  const activity = kit.studyActivity || [];
  const savedQuestions = (kit.smartStudyQuestionReserve || []).filter(
    (q) => q && typeof q.prompt === "string" && Array.isArray(q.options) && Number.isInteger(q.answer),
  );
  const [questions, setQuestions] = useState([]);
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState(null);
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState(() => makeId());
  const [error, setError] = useState("");
  const [usingSaved, setUsingSaved] = useState(false);
  const popScale = useRef(new Animated.Value(1)).current;

  const sessionActivity = activity.filter((item) => item.sessionId === sessionId);
  const correctCount = sessionActivity.filter((item) => item.correct).length;
  const accuracy = sessionActivity.length
    ? Math.round((correctCount / sessionActivity.length) * 100)
    : 100;

  const startSaved = () => {
    setQuestions(shuffleQuestions(savedQuestions).slice(0, 20));
    setIndex(0);
    setAnswer(null);
    setSessionId(makeId());
    setUsingSaved(true);
    setError("Practicing with shuffled questions saved in this study kit.");
  };

  const load = async () => {
    setLoading(true);
    setError("");
    setUsingSaved(false);
    if (!isOnline) {
      if (savedQuestions.length) startSaved();
      else setError("Connect to generate questions. No saved questions are available yet.");
      setLoading(false);
      return;
    }
    try {
      const result = await requestQuestions({
        kit,
        guide: kit.guide,
        type: "MCQ",
        difficulty: kit.difficulty,
        count: 20,
      });
      if (!Array.isArray(result.questions) || !result.questions.length) {
        throw new Error("No study questions were generated. Please try again.");
      }
      setQuestions(result.questions);
      setIndex(0);
      setAnswer(null);
      setSessionId(makeId());
      const reserve = mergeQuestionReserve(kit.smartStudyQuestionReserve || [], result.questions);
      await onUpdate({ ...kit, smartStudyQuestionReserve: reserve });
    } catch (err) {
      if (savedQuestions.length) startSaved();
      else setError(err.message || "Question generation failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  if (!kit.guide) {
    return (
      <View style={styles.tabPanel}>
        <Card theme={theme} style={styles.emptyCard}>
          <View style={styles.iconSquare}>
            <Sparkles size={28} color="#7C3AED" />
          </View>
          <Eyebrow theme={theme}>SMART STUDY</Eyebrow>
          <Heading theme={theme} size={24} style={styles.center}>
            Generate your study guide first
          </Heading>
          <Body theme={theme} style={styles.center}>
            Smart Study creates questions from the summary that is generated from your uploaded notes.
          </Body>
        </Card>
        <StudyActivitySummary theme={theme} activity={activity} />
      </View>
    );
  }

  if (loading) {
    return <LoadingState theme={theme} label="Generating smart study questions" />;
  }

  if (!questions.length) {
    return (
      <View style={styles.tabPanel}>
        <StudyActivitySummary theme={theme} activity={activity} />
        <Card theme={theme} style={[styles.emptyCard, { marginTop: 14 }]}>
          <Sparkles size={26} color="#7C3AED" />
          <Heading theme={theme} size={24} style={styles.center}>
            Practice from your study guide
          </Heading>
          <Body theme={theme} style={styles.center}>
            Questions are generated from the key concepts in your uploaded notes.
          </Body>
          <Text style={[styles.savedCount, { color: theme.primaryText, fontSize: scaled(theme, 12) }]}>
            {savedQuestions.length} of 50 questions saved for offline practice
          </Text>
          {error ? (
            <View
              style={[
                styles.errorBanner,
                { backgroundColor: theme.errorBg, borderColor: theme.errorBorder },
              ]}
            >
              <Text style={{ color: theme.errorText, fontSize: scaled(theme, 12) }}>{error}</Text>
            </View>
          ) : null}
          {isOnline ? (
            <PrimaryButton
              theme={theme}
              title={error ? "Try generating again" : "Generate new questions"}
              onPress={load}
              style={{ marginTop: 8 }}
            />
          ) : null}
          {savedQuestions.length > 0 ? (
            isOnline ? (
              <SecondaryButton
                theme={theme}
                title={`Practice saved questions (${savedQuestions.length})`}
                onPress={startSaved}
                style={{ marginTop: 8 }}
              />
            ) : (
              <PrimaryButton
                theme={theme}
                title={`Practice saved questions (${savedQuestions.length})`}
                onPress={startSaved}
                style={{ marginTop: 8 }}
              />
            )
          ) : null}
          {!isOnline && !savedQuestions.length ? (
            <Text style={[styles.offlineNote, { fontSize: scaled(theme, 12) }]}>
              Your saved guide and flashcards are available offline. Smart Study questions need internet.
            </Text>
          ) : null}
        </Card>
      </View>
    );
  }

  const question = questions[index % questions.length];
  const sourceLabels = getQuestionSourceLabels(question, kit.sourceDocuments);

  const choose = async (selected) => {
    if (answer !== null) return;
    setAnswer(selected);
    if (selected === question.answer) {
      popScale.setValue(1);
      Animated.sequence([
        Animated.timing(popScale, { toValue: 1.03, duration: 120, useNativeDriver: true }),
        Animated.timing(popScale, { toValue: 1, duration: 180, useNativeDriver: true }),
      ]).start();
    }
    await onUpdate({
      ...kit,
      studyActivity: [
        ...activity,
        {
          id: makeId(),
          sessionId,
          question: question.prompt,
          topic: question.topic || "General review",
          correct: selected === question.answer,
          answeredAt: new Date().toISOString(),
        },
      ].slice(-500),
    });
  };

  const next = () => {
    setIndex((current) => current + 1);
    setAnswer(null);
  };

  return (
    <View style={styles.tabPanel}>
      <View style={styles.accuracyRow}>
        <Text style={[styles.fcSummaryText, { fontSize: scaled(theme, 12) }]}>Session accuracy</Text>
        <Text style={[styles.fcSummaryStrong, { fontSize: scaled(theme, 12) }]}>{accuracy}%</Text>
      </View>
      {error ? (
        <View
          style={[
            styles.errorBanner,
            { backgroundColor: theme.errorBg, borderColor: theme.errorBorder, marginTop: 8 },
          ]}
        >
          <Text style={{ color: theme.errorText, fontSize: scaled(theme, 12) }}>{error}</Text>
        </View>
      ) : null}
      <Card theme={theme} style={{ marginTop: 12, gap: 10 }}>
        <Eyebrow theme={theme}>
          QUESTION {index + 1}
          {usingSaved ? ` · SAVED RESERVE (${savedQuestions.length}/50)` : ""}
        </Eyebrow>
        <Heading theme={theme} size={23} style={{ marginVertical: 2 }}>{question.prompt}</Heading>
        {sourceLabels.length > 0 ? (
          <Text style={[styles.sourceRefText, { color: theme.eyebrow, fontSize: scaled(theme, 11) }]}>
            Source: {sourceLabels.join("; ")}
          </Text>
        ) : null}

        {answer !== null ? (
          <View
            style={[
              styles.feedbackBox,
              {
                borderColor: answer === question.answer ? "#00A884" : "#D95B72",
                backgroundColor: answer === question.answer ? theme.successBg : theme.errorBg,
              },
            ]}
          >
            <Text
              style={[
                styles.feedbackText,
                {
                  color: answer === question.answer ? theme.successText : theme.errorText,
                  fontSize: scaled(theme, 12),
                },
              ]}
            >
              <Text style={{ fontFamily: font.bold }}>
                {answer === question.answer ? "Exactly right! " : "Not quite. "}
              </Text>
              {question.explanation}
            </Text>
          </View>
        ) : null}

        <View style={{ gap: 9 }}>
          {question.options.map((option, optionIndex) => {
            const isCorrect = answer !== null && optionIndex === question.answer;
            const isWrong = answer === optionIndex && optionIndex !== question.answer;
            const isPop = answer === optionIndex && optionIndex === question.answer;
            const inner = (
              <Pressable
                onPress={() => choose(optionIndex)}
                style={[
                  styles.optionBtn,
                  {
                    borderColor: isCorrect
                      ? "#00A884"
                      : isWrong
                        ? "#D95B72"
                        : theme.border,
                    backgroundColor: isCorrect
                      ? theme.successBg
                      : isWrong
                        ? theme.errorBg
                        : theme.dark
                          ? "#20294B"
                          : "#FFFFFF",
                  },
                ]}
              >
                <View style={[styles.optionBadge, { backgroundColor: theme.surfaceMuted }]}>
                  <Text
                    style={[
                      styles.optionBadgeText,
                      { color: theme.dark ? "#E3E7F7" : theme.text },
                    ]}
                  >
                    {String.fromCharCode(65 + optionIndex)}
                  </Text>
                </View>
                <Text
                  style={[
                    styles.optionText,
                    {
                      color: isCorrect
                        ? theme.successText
                        : isWrong
                          ? theme.errorText
                          : theme.dark
                            ? "#E3E7F7"
                            : theme.text,
                      fontSize: scaled(theme, 13),
                    },
                  ]}
                >
                  {option}
                </Text>
              </Pressable>
            );
            return isPop ? (
              <Animated.View key={option} style={{ transform: [{ scale: popScale }] }}>
                {inner}
              </Animated.View>
            ) : (
              <View key={option}>{inner}</View>
            );
          })}
        </View>

        <View style={styles.practiceActions}>
          <Pressable onPress={next} style={styles.skipBtn}>
            <Text style={[styles.skipText, { fontSize: scaled(theme, 12) }]}>Skip question</Text>
          </Pressable>
          <PrimaryButton
            theme={theme}
            title="Next question"
            disabled={answer === null}
            onPress={next}
            rightIcon={<ArrowRight size={16} color="#FFFFFF" />}
          />
        </View>
      </Card>
      <StudyActivitySummary theme={theme} activity={activity} />
    </View>
  );
}

function TestView({ theme, kit, onUpdate, isOnline }) {
  const [config, setConfig] = useState({
    type: "MCQ",
    difficulty: "Intermediate",
    questions: 10,
    timer: 20,
  });
  const [questions, setQuestions] = useState([]);
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(false);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [savingResult, setSavingResult] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [reviewAttempt, setReviewAttempt] = useState(null);
  const history = kit.testHistory || [];

  const begin = async () => {
    if (!isOnline) return;
    setLoading(true);
    try {
      const result = await requestQuestions({
        kit,
        guide: kit.guide,
        type: config.type,
        difficulty: config.difficulty,
        count: config.questions,
      });
      if (!Array.isArray(result.questions) || !result.questions.length) {
        throw new Error("No test questions were generated.");
      }
      setQuestions(result.questions);
      setAnswers(Array(result.questions.length).fill(null));
      setIndex(0);
      setSelected(null);
      setReviewAttempt(null);
      setSaveError("");
    } catch (err) {
      Alert.alert("Test generation failed", err.message || "AI generation failed");
    } finally {
      setLoading(false);
    }
  };

  const next = (value = selected) => {
    setAnswers((current) => current.map((item, i) => (i === index ? value : item)));
    setSelected(null);
    setIndex((current) => current + 1);
  };

  const submitTest = async () => {
    const finalAnswers = answers.map((answer, i) => (i === index ? selected : answer));
    const score =
      config.type === "MCQ"
        ? questions.reduce((sum, q, i) => sum + (finalAnswers[i] === q.answer ? 1 : 0), 0)
        : null;
    const attempt = {
      id: makeId(),
      type: config.type,
      questions,
      answers: finalAnswers,
      score,
      completedAt: new Date().toISOString(),
    };
    setSavingResult(true);
    setSaveError("");
    try {
      await onUpdate({ ...kit, testHistory: [attempt, ...history].slice(0, 20) });
      setAnswers(finalAnswers);
      setQuestions([]);
      setConfirmSubmit(false);
      setReviewAttempt(attempt);
    } catch {
      setSaveError("Your test result could not be saved. Please try submitting again.");
    } finally {
      setSavingResult(false);
    }
  };

  if (!kit.guide) {
    return (
      <View style={styles.tabPanel}>
        <Card theme={theme} style={styles.emptyCard}>
          <View style={styles.iconSquare}>
            <Sparkles size={28} color="#7C3AED" />
          </View>
          <Eyebrow theme={theme}>TEST</Eyebrow>
          <Heading theme={theme} size={24} style={styles.center}>
            Generate your study guide first
          </Heading>
          <Body theme={theme} style={styles.center}>
            Tests are created from the summary of your uploaded class notes.
          </Body>
        </Card>
      </View>
    );
  }

  if (reviewAttempt) {
    return (
      <TestReview
        theme={theme}
        attempt={reviewAttempt}
        sources={kit.sourceDocuments || []}
        onBack={() => setReviewAttempt(null)}
        onCreateAnother={() => setReviewAttempt(null)}
      />
    );
  }

  if (loading) {
    return <LoadingState theme={theme} label="Generating your test" />;
  }

  if (questions.length) {
    const question = questions[index];
    const sourceLabels = getQuestionSourceLabels(question, kit.sourceDocuments);
    return (
      <View style={styles.tabPanel}>
        <View style={styles.testHeader}>
          <Heading theme={theme} size={22} style={{ flex: 1, marginVertical: 0 }}>
            {kit.title} · {config.type} test
          </Heading>
          <Text style={[styles.fcSummaryText, { fontSize: scaled(theme, 13) }]}>
            {index + 1} of {questions.length}
          </Text>
        </View>
        <View style={[styles.progressTrack, { backgroundColor: theme.progressTrack, marginVertical: 14 }]}>
          <View
            style={[
              styles.progressFill,
              { width: `${((index + 1) / questions.length) * 100}%` },
            ]}
          />
        </View>

        <Card theme={theme} style={{ gap: 10 }}>
          <Eyebrow theme={theme}>QUESTION {index + 1} OF {questions.length}</Eyebrow>
          <Heading theme={theme} size={22} style={{ marginVertical: 2 }}>{question.prompt}</Heading>
          {sourceLabels.length > 0 ? (
            <Text style={[styles.sourceRefText, { color: theme.eyebrow, fontSize: scaled(theme, 11) }]}>
              Source: {sourceLabels.join("; ")}
            </Text>
          ) : null}

          {config.type === "MCQ" ? (
            <View style={{ gap: 9, marginTop: 6 }}>
              {question.options.map((option, optionIndex) => {
                const isSelected = selected === optionIndex;
                return (
                  <Pressable
                    key={option}
                    onPress={() => setSelected(optionIndex)}
                    style={[
                      styles.optionBtn,
                      {
                        borderColor: isSelected ? (theme.dark ? "#8B5CF6" : "#7C3AED") : theme.border,
                        backgroundColor: isSelected
                          ? (theme.dark ? "rgba(124,58,237,0.2)" : "#F4F1FF")
                          : theme.dark
                            ? "#20294B"
                            : "#FFFFFF",
                      },
                    ]}
                  >
                    <View style={[styles.optionBadge, { backgroundColor: theme.surfaceMuted }]}>
                      <Text
                        style={[
                          styles.optionBadgeText,
                          { color: theme.dark ? "#E3E7F7" : theme.text },
                        ]}
                      >
                        {String.fromCharCode(65 + optionIndex)}
                      </Text>
                    </View>
                    <Text
                      style={[
                        styles.optionText,
                        { color: theme.dark ? "#E3E7F7" : theme.text, fontSize: scaled(theme, 13) },
                      ]}
                    >
                      {option}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          ) : (
            <TextInput
              value={typeof selected === "string" ? selected : ""}
              onChangeText={setSelected}
              multiline
              placeholder="Write your answer..."
              placeholderTextColor={theme.placeholder}
              style={[
                styles.pasteInput,
                {
                  color: theme.text,
                  backgroundColor: theme.inputBg,
                  borderColor: theme.border,
                  fontSize: scaled(theme, 14),
                },
              ]}
            />
          )}

          <View style={styles.practiceActions}>
            {index + 1 < questions.length ? (
              <>
                <Pressable onPress={() => next(null)} style={styles.skipBtn}>
                  <Text style={[styles.skipText, { fontSize: scaled(theme, 12) }]}>Skip question</Text>
                </Pressable>
                <PrimaryButton
                  theme={theme}
                  title="Next question"
                  disabled={selected === null || selected === ""}
                  onPress={() => next()}
                  rightIcon={<ArrowRight size={16} color="#FFFFFF" />}
                />
              </>
            ) : (
              <PrimaryButton
                theme={theme}
                title="Submit test"
                onPress={() => {
                  setAnswers((current) => current.map((a, i) => (i === index ? selected : a)));
                  setConfirmSubmit(true);
                }}
                style={{ flex: 1 }}
              />
            )}
          </View>
        </Card>

        <Modal
          visible={confirmSubmit}
          transparent
          animationType="fade"
          onRequestClose={() => setConfirmSubmit(false)}
        >
          <View style={styles.confirmBackdrop}>
            <View
              style={[
                styles.confirmDialog,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                },
              ]}
            >
              <Eyebrow theme={theme}>READY TO FINISH?</Eyebrow>
              <Heading theme={theme} size={25} style={{ marginVertical: 6 }}>
                Submit your test?
              </Heading>
              <Text style={[styles.confirmCopy, { color: theme.eyebrow, fontSize: scaled(theme, 13) }]}>
                You answered {answers.filter((a) => a !== null && a !== "").length} of {questions.length} questions. You can’t change your answers after submitting.
              </Text>
              {saveError ? (
                <Text style={[styles.guideError, { fontSize: scaled(theme, 12) }]}>{saveError}</Text>
              ) : null}
              <View style={styles.confirmActions}>
                <SecondaryButton
                  theme={theme}
                  title="Keep working"
                  disabled={savingResult}
                  onPress={() => {
                    setConfirmSubmit(false);
                    setSaveError("");
                  }}
                />
                <PrimaryButton
                  theme={theme}
                  title={savingResult ? "Saving..." : "Confirm submission"}
                  disabled={savingResult}
                  onPress={submitTest}
                />
              </View>
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  return (
    <View style={styles.tabPanel}>
      <Eyebrow theme={theme}>ASSESS YOUR PROGRESS</Eyebrow>
      <Heading theme={theme} size={28} style={{ marginTop: 4, marginBottom: 14 }}>
        Create a test
      </Heading>

      <View style={styles.testTypes}>
        {["MCQ", "Theory"].map((type) => {
          const selectedType = config.type === type;
          return (
            <Pressable
              key={type}
              onPress={() => setConfig({ ...config, type })}
              style={[
                styles.typeBtn,
                {
                  borderColor: selectedType ? (theme.dark ? "#8B5CF6" : "#7C3AED") : theme.border,
                  backgroundColor: selectedType
                    ? (theme.dark ? "rgba(124,58,237,0.2)" : "#F3EFFF")
                    : theme.dark
                      ? "#20294B"
                      : "#FFFFFF",
                },
              ]}
            >
              <Text
                style={{
                  color: selectedType
                    ? (theme.dark ? "#FFFFFF" : "#7C3AED")
                    : (theme.dark ? "#E3E7F7" : "#0B0F24"),
                  fontFamily: selectedType ? font.extrabold : font.regular,
                  fontSize: scaled(theme, 14),
                }}
              >
                {type}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.testConfig}>
        <Text style={[styles.label, { color: theme.text, fontSize: scaled(theme, 11) }]}>
          Difficulty
        </Text>
        <View style={styles.diffChips}>
          {["Beginner", "Intermediate", "Advanced", "Expert"].map((level) => {
            const active = config.difficulty === level;
            return (
              <Pressable
                key={level}
                onPress={() => setConfig({ ...config, difficulty: level })}
                style={[
                  styles.roleChip,
                  {
                    borderColor: active ? "#7C3AED" : theme.border,
                    backgroundColor: active ? theme.surfaceSoft : theme.inputBg,
                  },
                ]}
              >
                <Text
                  style={{
                    color: active ? theme.primaryText : theme.text,
                    fontFamily: active ? font.bold : font.regular,
                    fontSize: scaled(theme, 12),
                  }}
                >
                  {level}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={{ marginTop: 14 }}>
          <Text style={[styles.label, { color: theme.text, fontSize: scaled(theme, 11) }]}>
            Number of questions
          </Text>
          <NumberStepper
            theme={theme}
            value={config.questions}
            onChange={(q) => setConfig({ ...config, questions: q })}
            min={1}
            max={50}
            label="Number of questions"
          />
        </View>

        <View style={{ marginTop: 14 }}>
          <Text style={[styles.label, { color: theme.text, fontSize: scaled(theme, 11) }]}>
            Test time
          </Text>
          <NumberStepper
            theme={theme}
            value={config.timer}
            onChange={(t) => setConfig({ ...config, timer: t })}
            min={1}
            max={180}
            label="Test time in minutes"
            unit="minutes"
          />
        </View>
      </View>

      <PrimaryButton
        theme={theme}
        title={isOnline ? "Start test" : "Connect to generate test"}
        disabled={!isOnline}
        onPress={begin}
        style={{ marginTop: 22 }}
      />
      {!isOnline ? (
        <Text style={[styles.offlineNote, { fontSize: scaled(theme, 12) }]}>
          Test generation needs an internet connection.
        </Text>
      ) : null}

      {history.length > 0 ? (
        <View style={styles.historyWrap}>
          <Heading theme={theme} size={22} style={{ marginBottom: 10 }}>
            Test history
          </Heading>
          <View style={{ borderTopWidth: 1, borderTopColor: theme.divider }}>
            {history.map((attempt) => (
              <View
                key={attempt.id}
                style={[styles.historyRow, { borderBottomColor: theme.divider }]}
              >
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={[styles.fcSummaryText, { fontSize: scaled(theme, 12) }]}>
                    {new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(
                      new Date(attempt.completedAt),
                    )}{" "}
                    · {attempt.questions.length} questions
                  </Text>
                  <Text style={[styles.fcSummaryStrong, { fontSize: scaled(theme, 12) }]}>
                    {attempt.score === null
                      ? "Review answers"
                      : `${attempt.score}/${attempt.questions.length} correct`}
                  </Text>
                </View>
                <SecondaryButton
                  theme={theme}
                  title="Review"
                  onPress={() => setReviewAttempt(attempt)}
                  style={{ minHeight: 38, paddingHorizontal: 12 }}
                  textStyle={{ fontSize: scaled(theme, 11) }}
                />
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

function TestReview({ theme, attempt, sources = [], onBack, onCreateAnother }) {
  const questions = attempt.questions || [];
  const answers = attempt.answers || [];
  const percentage =
    attempt.score === null ? null : Math.round((attempt.score / questions.length) * 100);

  return (
    <View style={styles.tabPanel}>
      <Card theme={theme} style={styles.resultHero}>
        <Eyebrow theme={theme}>TEST RESULTS</Eyebrow>
        <Heading theme={theme} size={34} style={{ marginVertical: 6 }}>
          {attempt.score === null ? "Test complete" : `${percentage}%`}
        </Heading>
        <Text style={[styles.fcSummaryText, { fontSize: scaled(theme, 13), textAlign: "center" }]}>
          {attempt.score === null
            ? "Review your written answers below."
            : `${attempt.score} of ${questions.length} answers correct.`}
        </Text>
        <View style={styles.resultActions}>
          <SecondaryButton theme={theme} title="Back to tests" onPress={onBack} />
          <PrimaryButton theme={theme} title="Create another test" onPress={onCreateAnother} />
        </View>
      </Card>

      <Heading theme={theme} size={24} style={{ marginTop: 24, marginBottom: 10 }}>
        Answer review
      </Heading>

      <View style={{ gap: 12 }}>
        {questions.map((question, index) => {
          const answer = answers[index];
          const correct = attempt.type === "MCQ" && answer === question.answer;
          const selectedOption = typeof answer === "number" ? question.options?.[answer] : null;
          const correctOption = question.options?.[question.answer];
          const sourceLabels = getQuestionSourceLabels(question, sources);
          return (
            <Card key={`${attempt.id}-${index}`} theme={theme} style={{ gap: 10 }}>
              <Eyebrow theme={theme}>QUESTION {index + 1}</Eyebrow>
              <Heading theme={theme} size={19} style={{ marginVertical: 0 }}>
                {question.prompt}
              </Heading>
              {sourceLabels.length > 0 ? (
                <Text style={[styles.sourceRefText, { color: theme.eyebrow, fontSize: scaled(theme, 11) }]}>
                  Source: {sourceLabels.join("; ")}
                </Text>
              ) : null}

              {attempt.type === "MCQ" ? (
                <View style={{ gap: 8 }}>
                  {(question.options || []).map((option, optionIndex) => {
                    const isCorrect = optionIndex === question.answer;
                    const isSelectedWrong = optionIndex === answer && !isCorrect;
                    return (
                      <View
                        key={`${optionIndex}-${option}`}
                        style={[
                          styles.reviewRow,
                          {
                            borderColor: isCorrect
                              ? "#00A884"
                              : isSelectedWrong
                                ? "#D95B72"
                                : theme.border,
                            backgroundColor: isCorrect
                              ? theme.successBg
                              : isSelectedWrong
                                ? theme.errorBg
                                : theme.surface,
                          },
                        ]}
                      >
                        <View style={[styles.optionBadge, { backgroundColor: theme.surfaceMuted }]}>
                          <Text
                            style={[
                              styles.optionBadgeText,
                              { color: theme.dark ? "#E3E7F7" : theme.text },
                            ]}
                          >
                            {String.fromCharCode(65 + optionIndex)}
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.optionText,
                            {
                              color: isCorrect
                                ? theme.successText
                                : isSelectedWrong
                                  ? theme.errorText
                                  : theme.dark
                                    ? "#E3E7F7"
                                    : theme.text,
                              fontSize: scaled(theme, 13),
                            },
                          ]}
                        >
                          {option}
                        </Text>
                        {isCorrect ? (
                          <Text style={[styles.reviewTag, { color: theme.successText }]}>
                            Correct answer
                          </Text>
                        ) : null}
                        {isSelectedWrong ? (
                          <Text style={[styles.reviewTag, { color: theme.errorText }]}>
                            Your answer
                          </Text>
                        ) : null}
                      </View>
                    );
                  })}
                  <Text
                    style={{
                      fontFamily: font.regular,
                      fontSize: scaled(theme, 12),
                      color:
                        answer === null || answer === undefined
                          ? "#929BB5"
                          : correct
                            ? theme.successText
                            : theme.errorText,
                    }}
                  >
                    {answer === null || answer === undefined
                      ? "Not answered"
                      : correct
                        ? "Your answer was correct."
                        : `Your answer: ${selectedOption || "Not answered"}.`}
                  </Text>
                </View>
              ) : (
                <View style={[styles.theoryBox, { backgroundColor: theme.surfaceAlt }]}>
                  <Text style={[styles.theoryText, { color: theme.dark ? "#E3E7F7" : "#505B73", fontSize: scaled(theme, 13) }]}>
                    <Text style={{ fontFamily: font.bold }}>Your answer: </Text>
                    {typeof answer === "string" && answer.trim() ? answer : "Not answered"}
                  </Text>
                  <Text style={[styles.theoryText, { color: theme.dark ? "#E3E7F7" : "#505B73", fontSize: scaled(theme, 13), marginTop: 8 }]}>
                    <Text style={{ fontFamily: font.bold }}>Suggested answer: </Text>
                    {question.modelAnswer || question.explanation || "No suggested answer provided."}
                  </Text>
                </View>
              )}

              {question.explanation ? (
                <Text style={[styles.fcSummaryText, { fontSize: scaled(theme, 12), lineHeight: 19 }]}>
                  {question.explanation}
                </Text>
              ) : null}
              {attempt.type === "MCQ" && !correct && correctOption ? (
                <Text style={[styles.reviewTag, { color: theme.successText, fontSize: scaled(theme, 12) }]}>
                  Correct answer: {correctOption}
                </Text>
              ) : null}
            </Card>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  backLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    paddingVertical: 6,
    marginBottom: 6,
  },
  backText: {
    fontFamily: font.semibold,
  },
  kitHeading: {
    marginBottom: 14,
  },
  kitTitle: {
    marginVertical: 4,
  },
  breadcrumb: {
    fontFamily: font.regular,
    marginTop: 4,
  },
  academicToggle: {
    alignSelf: "flex-start",
    paddingVertical: 6,
  },
  academicToggleText: {
    fontFamily: font.bold,
  },
  progressWrap: {
    marginTop: 10,
  },
  progressLabel: {
    fontFamily: font.regular,
  },
  progressTrack: {
    height: 5,
    borderRadius: 8,
    overflow: "hidden",
    marginTop: 6,
  },
  progressFill: {
    height: "100%",
    borderRadius: 8,
    backgroundColor: "#00D4FF",
  },
  studyTabs: {
    flexDirection: "row",
    borderBottomWidth: 1,
    marginTop: 10,
  },
  studyTab: {
    flex: 1,
    minHeight: 64,
    paddingHorizontal: 2,
    paddingVertical: 6,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    borderBottomWidth: 2,
  },
  studyTabLabel: {
    textAlign: "center",
    lineHeight: 11,
  },
  tabPanel: {
    paddingTop: 22,
  },
  sectionTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  fileCount: {
    fontFamily: font.regular,
  },
  uploadActions: {
    gap: 12,
  },
  uploadZone: {
    minHeight: 168,
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: 18,
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  uploadTitle: {
    fontFamily: font.bold,
  },
  uploadHint: {
    fontFamily: font.regular,
    textAlign: "center",
  },
  pasteSource: {
    minHeight: 96,
    borderWidth: 1,
    borderRadius: 18,
    padding: 16,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  pasteTitle: {
    fontFamily: font.bold,
  },
  pastePanel: {
    marginTop: 12,
    gap: 10,
  },
  pasteInput: {
    minHeight: 150,
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    textAlignVertical: "top",
    fontFamily: font.regular,
  },
  pasteActions: {
    flexDirection: "row",
    gap: 8,
  },
  materialList: {
    borderTopWidth: 1,
    marginTop: 16,
  },
  materialRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  fileIcon: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#EEE8FF",
    alignItems: "center",
    justifyContent: "center",
  },
  materialName: {
    fontFamily: font.bold,
  },
  materialSize: {
    fontFamily: font.regular,
  },
  roleHeading: {
    fontFamily: font.semibold,
    marginTop: 6,
  },
  roleChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 4,
  },
  roleChip: {
    minHeight: 32,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  deleteBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  limitationNote: {
    fontFamily: font.regular,
    lineHeight: 18,
    marginTop: 14,
  },
  modeToolbar: {
    gap: 8,
    marginBottom: 14,
  },
  modeToolbarLabel: {
    fontFamily: font.extrabold,
  },
  modeChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  variantChip: {
    minHeight: 36,
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyCard: {
    minHeight: 280,
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  iconSquare: {
    width: 70,
    height: 70,
    borderRadius: 22,
    backgroundColor: "#EEE8FF",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  center: {
    textAlign: "center",
  },
  emptyCopy: {
    fontFamily: font.regular,
    textAlign: "center",
    lineHeight: 22,
    maxWidth: 320,
    marginBottom: 6,
  },
  guideActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  smallAction: {
    minHeight: 40,
    paddingHorizontal: 12,
  },
  guideError: {
    fontFamily: font.medium,
    color: "#D95B72",
  },
  offlineNote: {
    fontFamily: font.regular,
    color: "#929BB5",
    textAlign: "center",
    marginVertical: 8,
  },
  label: {
    fontFamily: font.bold,
    marginBottom: 6,
  },
  hint: {
    fontFamily: font.regular,
    color: "#929BB5",
  },
  editorInput: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontFamily: font.regular,
  },
  editorArea: {
    minHeight: 96,
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    textAlignVertical: "top",
    fontFamily: font.regular,
  },
  editorSection: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
    gap: 12,
  },
  transferRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
  },
  transferMsg: {
    width: "100%",
    fontFamily: font.regular,
  },
  fcSummary: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  fcSummaryStrong: {
    fontFamily: font.bold,
    color: "#7C3AED",
  },
  fcSummaryText: {
    fontFamily: font.regular,
    color: "#929BB5",
  },
  reviewAllLink: {
    fontFamily: font.bold,
    color: "#7C3AED",
    textDecorationLine: "underline",
    marginTop: 10,
  },
  reviewMode: {
    fontFamily: font.bold,
    color: "#7C3AED",
    marginTop: 10,
  },
  flashcard: {
    minHeight: 250,
    borderWidth: 1,
    borderRadius: 20,
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 28,
    alignItems: "center",
    justifyContent: "center",
    gap: 18,
  },
  flashcardText: {
    fontFamily: font.editorial,
    fontWeight: "700",
    textAlign: "center",
    lineHeight: 34,
  },
  flashcardHint: {
    fontFamily: font.regular,
    color: "#929BB5",
  },
  reviewCount: {
    fontFamily: font.regular,
    color: "#929BB5",
    textAlign: "center",
    marginTop: 10,
  },
  fcActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 14,
  },
  fcEmpty: {
    minHeight: 250,
    marginTop: 16,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  fcEmptyCopy: {
    fontFamily: font.regular,
    color: "#929BB5",
    textAlign: "center",
  },
  activityCard: {
    marginTop: 18,
    borderRadius: 16,
  },
  activityHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  activityAccuracy: {
    fontFamily: font.bold,
    color: "#7C3AED",
  },
  activityEmpty: {
    fontFamily: font.regular,
    color: "#929BB5",
    marginTop: 6,
  },
  activitySubTitle: {
    fontFamily: font.bold,
    marginBottom: 4,
  },
  activityRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    paddingVertical: 9,
    borderTopWidth: 1,
  },
  activityRowText: {
    fontFamily: font.regular,
    flex: 1,
  },
  activityMissed: {
    fontFamily: font.bold,
    color: "#D95B72",
  },
  savedCount: {
    fontFamily: font.bold,
  },
  errorBanner: {
    width: "100%",
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
  },
  accuracyRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sourceRefText: {
    fontFamily: font.regular,
  },
  feedbackBox: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 13,
  },
  feedbackText: {
    fontFamily: font.regular,
    lineHeight: 19,
  },
  optionBtn: {
    minHeight: 56,
    borderWidth: 1,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  optionBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  optionBadgeText: {
    fontFamily: font.bold,
    fontSize: 11,
  },
  optionText: {
    fontFamily: font.regular,
    flex: 1,
    lineHeight: 19,
  },
  practiceActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
    marginTop: 10,
  },
  skipBtn: {
    minHeight: 42,
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  skipText: {
    fontFamily: font.bold,
    color: "#929BB5",
  },
  testHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  testTypes: {
    flexDirection: "row",
    gap: 10,
  },
  typeBtn: {
    flex: 1,
    height: 60,
    borderWidth: 1,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  testConfig: {
    marginTop: 18,
  },
  diffChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  historyWrap: {
    marginTop: 28,
  },
  historyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  resultHero: {
    alignItems: "center",
    paddingVertical: 32,
  },
  resultActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 10,
    marginTop: 18,
  },
  reviewRow: {
    minHeight: 52,
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  reviewTag: {
    fontFamily: font.bold,
    fontSize: 11,
  },
  theoryBox: {
    borderRadius: 11,
    padding: 14,
  },
  theoryText: {
    fontFamily: font.regular,
    lineHeight: 20,
  },
  confirmBackdrop: {
    flex: 1,
    backgroundColor: "rgba(11,15,36,0.58)",
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  confirmDialog: {
    width: "100%",
    maxWidth: 420,
    borderWidth: 1,
    borderRadius: 20,
    padding: 24,
  },
  confirmCopy: {
    fontFamily: font.regular,
    lineHeight: 20,
    marginBottom: 18,
  },
  confirmActions: {
    flexDirection: "column-reverse",
    gap: 9,
  },
});
