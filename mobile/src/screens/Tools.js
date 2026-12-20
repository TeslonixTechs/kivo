import React, { useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import {
  AlarmClock,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Search,
  Target,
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
} from "../components/UI";
import NumberStepper from "../components/NumberStepper";
import { font, scaled } from "../theme";

const startOfDay = (value) => {
  const date = new Date(value);
  date.setHours(0, 0, 0, 0);
  return date;
};

const getWeakTopics = (kit) => {
  const topics = (kit.studyActivity || []).reduce((result, record) => {
    if (!record.correct) {
      const key = record.topic || "General review";
      result.set(key, (result.get(key) || 0) + 1);
    }
    return result;
  }, new Map());
  return [...topics.entries()].sort((a, b) => b[1] - a[1]);
};

const getGuideTermNames = (guide) => {
  const terms = [
    ...(guide?.terms || []),
    ...(guide?.sections || []).flatMap((section) => section.keyTerms || []),
  ]
    .map((item) => String(item.term || item.word || "").trim())
    .filter(Boolean);
  return terms.filter(
    (term, index) =>
      terms.findIndex((value) => value.toLocaleLowerCase() === term.toLocaleLowerCase()) === index,
  );
};

export default function Tools({
  theme,
  kits,
  activities,
  onUpdateKit,
  onAddActivity,
  onOpenKit,
  onNavigate,
}) {
  const [tab, setTab] = useState("planner");
  const tabs = [
    ["planner", CalendarDays, "Planner"],
    ["progress", Target, "Progress"],
    ["focus", Clock3, "Focus"],
    ["search", Search, "Search"],
  ];

  return (
    <AppShell theme={theme} page="tools" onNavigate={onNavigate}>
      <Screen theme={theme} hasNav>
        <Eyebrow theme={theme}>STUDY TOOLS</Eyebrow>
        <Heading theme={theme} size={31} style={styles.pageTitle}>Make learning stick.</Heading>

        <View style={[styles.tabs, { borderBottomColor: theme.divider }]}>
          {tabs.map(([id, Icon, label]) => {
            const active = tab === id;
            const color = active ? (theme.dark ? "#C4B5FD" : "#6F3BE8") : "#858DA5";
            return (
              <Pressable
                key={id}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => setTab(id)}
                style={[
                  styles.tabBtn,
                  { borderBottomColor: active ? "#7C3AED" : "transparent" },
                ]}
              >
                <Icon size={17} color={color} />
                <Text
                  style={[
                    styles.tabLabel,
                    { color, fontSize: scaled(theme, 10) },
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {tab === "planner" && (
          <Planner theme={theme} kits={kits} onUpdateKit={onUpdateKit} onOpenKit={onOpenKit} />
        )}
        {tab === "progress" && (
          <Progress theme={theme} kits={kits} activities={activities} />
        )}
        {tab === "focus" && <FocusTimer theme={theme} onAddActivity={onAddActivity} />}
        {tab === "search" && <SearchGuides theme={theme} kits={kits} onOpenKit={onOpenKit} />}
      </Screen>
    </AppShell>
  );
}

function Planner({ theme, kits, onUpdateKit, onOpenKit }) {
  const [selectedId, setSelectedId] = useState(kits[0]?.id || "");
  const kit = kits.find((item) => item.id === selectedId) || kits[0];

  if (!kits.length) {
    return (
      <View style={styles.empty}>
        <CalendarDays size={28} color="#858DA5" />
        <Heading theme={theme} size={22}>No study kits yet</Heading>
        <Text style={[styles.note, { color: "#858DA5", fontSize: scaled(theme, 13), textAlign: "center" }]}>
          Create a study kit to plan your exam preparation.
        </Text>
      </View>
    );
  }

  const today = startOfDay(new Date());
  const examDate = kit.examDate && /^\d{4}-\d{2}-\d{2}$/.test(kit.examDate)
    ? startOfDay(`${kit.examDate}T00:00:00`)
    : null;
  const examPassed = Boolean(examDate && examDate < today);
  const daysUntil = examDate ? Math.max(0, Math.ceil((examDate - today) / 86400000)) : 0;
  const sections = (kit.guide?.sections || []).filter((section) => section.heading || section.content);
  const weakTopics = getWeakTopics(kit).slice(0, 4);
  const dueCount = getGuideTermNames(kit.guide).filter((term) => {
    const dueAt = kit.flashcardProgress?.[term.toLocaleLowerCase()]?.dueAt;
    return !dueAt || new Date(dueAt) <= new Date();
  }).length;
  const tasks = [
    ...sections.map((section) => `Review: ${section.heading || "Study guide section"}`),
    ...weakTopics.map(([topic]) => `Revisit: ${topic}`),
    ...(dueCount ? [`Review ${dueCount} due flashcard${dueCount === 1 ? "" : "s"}`] : []),
  ];
  const plan = tasks.map((task, index) => {
    const offset = daysUntil > 0 ? Math.floor((index * (daysUntil + 1)) / Math.max(tasks.length, 1)) : 0;
    const date = new Date(today);
    date.setDate(today.getDate() + offset);
    return { task, date };
  });

  return (
    <View style={styles.toolContent}>
      <View>
        <Eyebrow theme={theme}>PLAN YOUR PREP</Eyebrow>
        <Heading theme={theme} size={28} style={styles.toolTitle}>Study planner</Heading>
        <Text style={[styles.toolSub, { color: theme.dark ? "#C5CAE0" : "#7F879E", fontSize: scaled(theme, 14) }]}>
          Set an exam date to pace your guide sections, due cards, and topics to revisit.
        </Text>
      </View>

      <View>
        <Text style={[styles.selectLabel, { color: theme.dark ? "#C5CAE0" : "#59627D", fontSize: scaled(theme, 12) }]}>
          Study kit
        </Text>
        <View style={styles.kitChips}>
          {kits.map((item) => {
            const active = item.id === kit.id;
            return (
              <Pressable
                key={item.id}
                onPress={() => setSelectedId(item.id)}
                style={[
                  styles.kitChip,
                  {
                    backgroundColor: active ? theme.surfaceSoft : theme.inputBg,
                    borderColor: active ? "#7C3AED" : theme.inputBorder,
                  },
                ]}
              >
                <Text
                  style={{
                    color: active ? theme.primaryText : theme.heading,
                    fontFamily: active ? font.bold : font.regular,
                    fontSize: scaled(theme, 12),
                  }}
                >
                  {item.title}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Card theme={theme} style={styles.toolCard}>
        <View style={styles.dateRow}>
          <CalendarDays size={20} color="#7C3AED" />
          <Text style={[styles.dateLabel, { color: theme.dark ? "#E7E9F2" : "#353D59", fontSize: scaled(theme, 13) }]}>
            Exam date
          </Text>
          <TextInput
            value={kit.examDate || ""}
            onChangeText={(nextDate) => onUpdateKit({ ...kit, examDate: nextDate })}
            placeholder="YYYY-MM-DD"
            placeholderTextColor={theme.placeholder}
            style={[
              styles.dateInput,
              {
                color: theme.heading,
                backgroundColor: theme.inputBg,
                borderColor: theme.inputBorder,
                fontSize: scaled(theme, 13),
              },
            ]}
          />
        </View>
        <Text style={[styles.dateStatus, { color: "#858DA5", fontSize: scaled(theme, 12) }]}>
          {examPassed
            ? "This exam date has passed"
            : examDate
              ? `${daysUntil} day${daysUntil === 1 ? "" : "s"} to go`
              : "Choose a date to build your plan"}
        </Text>
      </Card>

      {!kit.guide ? (
        <Text style={[styles.note, { color: "#858DA5", fontSize: scaled(theme, 12) }]}>
          Generate a study guide to plan your sections and key concepts.
        </Text>
      ) : !examDate ? (
        <Text style={[styles.note, { color: "#858DA5", fontSize: scaled(theme, 12) }]}>
          Choose your exam date to see a day-by-day study plan.
        </Text>
      ) : examPassed ? (
        <Text style={[styles.note, { color: "#858DA5", fontSize: scaled(theme, 12) }]}>
          Choose a future exam date to build a new plan.
        </Text>
      ) : tasks.length ? (
        <Card theme={theme} style={styles.toolCard}>
          <View style={styles.cardHeading}>
            <Text style={[styles.cardTitle, { color: theme.heading, fontSize: scaled(theme, 16) }]}>
              Your plan
            </Text>
            <Text style={[styles.cardMeta, { fontSize: scaled(theme, 12) }]}>
              {tasks.length} study tasks
            </Text>
          </View>
          {plan.map(({ task, date }, index) => (
            <View
              key={`${task}-${index}`}
              style={[
                styles.planRow,
                index < plan.length - 1 && {
                  borderBottomWidth: 1,
                  borderBottomColor: theme.dark ? "#343B63" : "#EFF0F5",
                },
              ]}
            >
              <Text style={[styles.planDate, { fontSize: scaled(theme, 12) }]}>
                {date.toLocaleDateString(undefined, { month: "short", day: "numeric" })}
              </Text>
              <Text
                style={[
                  styles.planTask,
                  { color: theme.dark ? "#E7E9F2" : "#333B55", fontSize: scaled(theme, 13) },
                ]}
              >
                {task}
              </Text>
            </View>
          ))}
        </Card>
      ) : (
        <Text style={[styles.note, { color: "#858DA5", fontSize: scaled(theme, 12) }]}>
          Your study guide has no sections yet, and no flashcards are due.
        </Text>
      )}

      <SecondaryButton
        theme={theme}
        title={`Open ${kit.title}`}
        onPress={() => onOpenKit(kit)}
        leftIcon={<BookOpen size={17} color={theme.dark ? "#E3E7F7" : "#0B0F24"} />}
      />
    </View>
  );
}

function Progress({ theme, kits, activities }) {
  const answers = kits.flatMap((kit) =>
    (kit.studyActivity || []).map((record) => ({ ...record, kitTitle: kit.title })),
  );
  const correct = answers.filter((record) => record.correct).length;
  const accuracy = answers.length ? Math.round((correct / answers.length) * 100) : null;
  const sessions = activities.filter((item) => item.type === "focus-session");
  const seconds = sessions.reduce((sum, item) => sum + (Number(item.durationSeconds) || 0), 0);

  const days = Array.from({ length: 7 }, (_, index) => {
    const date = startOfDay(new Date());
    date.setDate(date.getDate() - (6 - index));
    const minutes = sessions
      .filter((session) => startOfDay(session.createdAt).getTime() === date.getTime())
      .reduce((sum, session) => sum + (Number(session.durationSeconds) || 0) / 60, 0);
    return { date, minutes };
  });
  const best = Math.max(...days.map((day) => day.minutes), 1);

  const topicStats = answers.reduce((map, record) => {
    const topic = record.topic || "General review";
    const value = map.get(topic) || { missed: 0, attempts: 0 };
    value.attempts += 1;
    if (!record.correct) value.missed += 1;
    map.set(topic, value);
    return map;
  }, new Map());
  const weakTopics = [...topicStats.entries()]
    .filter(([, value]) => value.missed)
    .sort((a, b) => b[1].missed - a[1].missed)
    .slice(0, 5);

  const stats = [
    [CheckCircle2, "Smart Study answers", answers.length],
    [Target, "Answer accuracy", accuracy === null ? "—" : `${accuracy}%`],
    [Clock3, "Focused study time", `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`],
    [AlarmClock, "Focus sessions", sessions.length],
  ];

  return (
    <View style={styles.toolContent}>
      <View>
        <Eyebrow theme={theme}>YOUR LEARNING</Eyebrow>
        <Heading theme={theme} size={28} style={styles.toolTitle}>Progress</Heading>
        <Text style={[styles.toolSub, { color: theme.dark ? "#C5CAE0" : "#7F879E", fontSize: scaled(theme, 14) }]}>
          Based only on saved practice answers and completed focus sessions.
        </Text>
      </View>

      <View style={styles.statsGrid}>
        {stats.map(([Icon, label, value]) => (
          <Card key={label} theme={theme} style={styles.statCard}>
            <Icon size={20} color="#7C3AED" />
            <Text style={[styles.statLabel, { color: "#858DA5", fontSize: scaled(theme, 11) }]}>
              {label}
            </Text>
            <Text style={[styles.statValue, { color: theme.heading, fontSize: scaled(theme, 20) }]}>
              {value}
            </Text>
          </Card>
        ))}
      </View>

      <Card theme={theme} style={styles.toolCard}>
        <View style={styles.cardHeading}>
          <Text style={[styles.cardTitle, { color: theme.heading, fontSize: scaled(theme, 16) }]}>
            Focus time · last 7 days
          </Text>
          <Text style={[styles.cardMeta, { fontSize: scaled(theme, 12) }]}>Minutes</Text>
        </View>
        <View style={styles.chart}>
          {days.map((day) => {
            const pct = Math.max(day.minutes ? 8 : 0, (day.minutes / best) * 100);
            return (
              <View key={day.date.toISOString()} style={styles.chartCol}>
                <View
                  style={[
                    styles.barTrack,
                    { backgroundColor: theme.dark ? "#262D4D" : "#F2EFFB" },
                  ]}
                >
                  {pct > 0 ? (
                    <LinearGradient
                      colors={["#9B72F3", "#6F3BE8"]}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 0, y: 1 }}
                      style={[styles.barFill, { height: `${pct}%` }]}
                    />
                  ) : null}
                </View>
                <Text style={[styles.chartDay, { fontSize: scaled(theme, 10) }]}>
                  {day.date.toLocaleDateString(undefined, { weekday: "short" })}
                </Text>
                <Text style={[styles.chartDay, { fontSize: scaled(theme, 10) }]}>
                  {Math.round(day.minutes)}m
                </Text>
              </View>
            );
          })}
        </View>
      </Card>

      <Card theme={theme} style={styles.toolCard}>
        <View style={styles.cardHeading}>
          <Text style={[styles.cardTitle, { color: theme.heading, fontSize: scaled(theme, 16) }]}>
            Topics to revisit
          </Text>
          <Text style={[styles.cardMeta, { fontSize: scaled(theme, 12) }]}>From incorrect answers</Text>
        </View>
        {weakTopics.length ? (
          weakTopics.map(([topic, value], index) => (
            <View
              key={topic}
              style={[
                styles.planRow,
                index < weakTopics.length - 1 && {
                  borderBottomWidth: 1,
                  borderBottomColor: theme.dark ? "#343B63" : "#EFF0F5",
                },
              ]}
            >
              <Text style={[styles.planDate, { fontSize: scaled(theme, 12) }]}>
                {value.missed} missed
              </Text>
              <Text
                style={[
                  styles.planTask,
                  { color: theme.dark ? "#E7E9F2" : "#333B55", fontSize: scaled(theme, 13) },
                ]}
              >
                {topic} · {value.attempts} attempt{value.attempts === 1 ? "" : "s"}
              </Text>
            </View>
          ))
        ) : (
          <Text style={[styles.note, { color: "#858DA5", fontSize: scaled(theme, 12) }]}>
            Answer Smart Study questions to see topics that may need more practice.
          </Text>
        )}
      </Card>
    </View>
  );
}

const guideParts = (kit) => {
  const guide = kit.guide || {};
  return [
    ["Study kit", kit.title],
    ["Guide title", guide.title],
    ["Overview", guide.overview],
    ...(guide.sections || []).flatMap((section) => [
      [section.heading || "Study guide section", `${section.heading || ""} ${section.content || ""}`],
      ...(section.points || []).map((point) => ["Key point", point]),
    ]),
  ].filter(([, text]) => typeof text === "string" && text.trim());
};

function SearchGuides({ theme, kits, onOpenKit }) {
  const [query, setQuery] = useState("");
  const matches = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    if (!normalized) return [];
    return kits
      .flatMap((kit) =>
        guideParts(kit).flatMap(([label, text]) => {
          const position = text.toLocaleLowerCase().indexOf(normalized);
          if (position < 0) return [];
          const start = Math.max(0, position - 65);
          const end = Math.min(text.length, position + normalized.length + 95);
          return [
            {
              kit,
              label,
              snippet: `${start ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}`,
            },
          ];
        }),
      )
      .slice(0, 40);
  }, [kits, query]);

  return (
    <View style={styles.toolContent}>
      <View>
        <Eyebrow theme={theme}>SEARCH YOUR LIBRARY</Eyebrow>
        <Heading theme={theme} size={28} style={styles.toolTitle}>Find in study guides</Heading>
        <Text style={[styles.toolSub, { color: theme.dark ? "#C5CAE0" : "#7F879E", fontSize: scaled(theme, 14) }]}>
          Search overview text, sections, key terms, and quick revision notes.
        </Text>
      </View>

      <View
        style={[
          styles.searchBox,
          {
            backgroundColor: theme.surface,
            borderColor: theme.dark ? "#343B63" : "#E1E4EE",
          },
        ]}
      >
        <Search size={19} color="#858DA5" />
        <TextInput
          autoFocus
          value={query}
          onChangeText={setQuery}
          placeholder="Search a concept or term…"
          placeholderTextColor="#858DA5"
          style={[
            styles.searchInput,
            { color: theme.heading, fontSize: scaled(theme, 14) },
          ]}
        />
      </View>

      {!query.trim() ? (
        <Text style={[styles.note, { color: "#858DA5", fontSize: scaled(theme, 12) }]}>
          Enter a word or phrase to search all saved study guides.
        </Text>
      ) : matches.length ? (
        <View style={{ gap: 10 }}>
          {matches.map((result, index) => (
            <Pressable
              key={`${result.kit.id}-${result.label}-${index}`}
              onPress={() => onOpenKit(result.kit)}
            >
              <Card theme={theme} style={styles.toolCard}>
                <Text style={[styles.resultTitle, { color: theme.heading, fontSize: scaled(theme, 14) }]}>
                  {result.kit.title}
                </Text>
                <Text style={[styles.resultLabel, { fontSize: scaled(theme, 11) }]}>
                  {result.label}
                </Text>
                <Text
                  style={[
                    styles.resultSnippet,
                    { color: theme.dark ? "#E7E9F2" : "#707992", fontSize: scaled(theme, 13) },
                  ]}
                >
                  {result.snippet}
                </Text>
              </Card>
            </Pressable>
          ))}
        </View>
      ) : (
        <Text style={[styles.note, { color: "#858DA5", fontSize: scaled(theme, 12) }]}>
          No matching text found in your saved guides.
        </Text>
      )}
    </View>
  );
}

function FocusTimer({ theme, onAddActivity }) {
  const [minutes, setMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [startedAt, setStartedAt] = useState(null);
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    AsyncStorage.getItem("kivo:focus-timer")
      .then((value) => {
        if (!value) return;
        const saved = JSON.parse(value);
        if (
          Number.isInteger(saved.minutes) &&
          saved.minutes >= 1 &&
          saved.minutes <= 180 &&
          Number.isFinite(saved.secondsLeft) &&
          saved.secondsLeft >= 0 &&
          saved.secondsLeft <= saved.minutes * 60
        ) {
          setMinutes(saved.minutes);
          setSecondsLeft(saved.secondsLeft);
          setStartedAt(saved.startedAt);
          setRunning(Boolean(saved.running));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    AsyncStorage.setItem(
      "kivo:focus-timer",
      JSON.stringify({ minutes, secondsLeft, startedAt, running }),
    );
  }, [minutes, secondsLeft, startedAt, running]);

  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => setSecondsLeft((value) => Math.max(0, value - 1)), 1000);
    return () => clearInterval(id);
  }, [running]);

  const finish = async (completed) => {
    setRunning(false);
    const durationSeconds = completed ? minutes * 60 : Math.max(0, minutes * 60 - secondsLeft);
    if (durationSeconds > 0) {
      try {
        await onAddActivity({
          type: "focus-session",
          durationSeconds,
          startedAt: new Date(startedAt || Date.now()).toISOString(),
        });
      } catch {
        setSaveError("Your completed focus session could not be saved.");
      }
    }
    setSecondsLeft(minutes * 60);
    setStartedAt(null);
    await AsyncStorage.removeItem("kivo:focus-timer");
  };

  useEffect(() => {
    if (running && secondsLeft === 0) finish(true);
  }, [running, secondsLeft]);

  const toggle = () => {
    if (running) {
      setRunning(false);
      return;
    }
    if (secondsLeft <= 0) setSecondsLeft(minutes * 60);
    setStartedAt((value) => value || Date.now());
    setRunning(true);
    setSaveError("");
  };

  const setDuration = (nextMinutes) => {
    if (running) return;
    setMinutes(nextMinutes);
    setSecondsLeft(nextMinutes * 60);
    setStartedAt(null);
  };

  const formatted = `${String(Math.floor(secondsLeft / 60)).padStart(2, "0")}:${String(
    secondsLeft % 60,
  ).padStart(2, "0")}`;

  return (
    <View style={styles.toolContent}>
      <View>
        <Eyebrow theme={theme}>FOCUS MODE</Eyebrow>
        <Heading theme={theme} size={28} style={styles.toolTitle}>Focus session</Heading>
        <Text style={[styles.toolSub, { color: theme.dark ? "#C5CAE0" : "#7F879E", fontSize: scaled(theme, 14) }]}>
          Take a short, distraction-free session. Completed time is added to your progress.
        </Text>
      </View>

      <Card theme={theme} style={styles.timerCard}>
        <Clock3 size={28} color="#7C3AED" />
        {running || secondsLeft !== minutes * 60 ? (
          <Text
            style={[
              styles.timerDisplay,
              { color: theme.heading, fontSize: scaled(theme, 62) },
            ]}
          >
            {formatted}
          </Text>
        ) : (
          <NumberStepper
            theme={theme}
            value={minutes}
            onChange={setDuration}
            min={1}
            max={180}
            label="Focus duration in minutes"
            unit="minutes"
            disabled={running}
            large
          />
        )}
        <View style={styles.timerActions}>
          <PrimaryButton
            theme={theme}
            title={running ? "Pause session" : "Start focusing"}
            onPress={toggle}
          />
          {(running || secondsLeft !== minutes * 60) && (
            <SecondaryButton
              theme={theme}
              title="Finish early"
              onPress={() => finish(false)}
            />
          )}
        </View>
        {saveError ? (
          <Text style={[styles.errorText, { fontSize: scaled(theme, 12) }]}>{saveError}</Text>
        ) : null}
        <Text style={[styles.note, { color: "#858DA5", fontSize: scaled(theme, 12), textAlign: "center" }]}>
          Completed sessions only count toward your study-time totals.
        </Text>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  pageTitle: {
    marginTop: 4,
    marginBottom: 18,
  },
  tabs: {
    flexDirection: "row",
    borderBottomWidth: 1,
    marginBottom: 22,
  },
  tabBtn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 4,
    borderBottomWidth: 3,
  },
  tabLabel: {
    fontFamily: font.bold,
  },
  toolContent: {
    gap: 16,
  },
  toolTitle: {
    marginTop: 4,
    marginBottom: 6,
  },
  toolSub: {
    fontFamily: font.regular,
    lineHeight: 21,
  },
  empty: {
    minHeight: 260,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  note: {
    fontFamily: font.regular,
    lineHeight: 19,
  },
  selectLabel: {
    fontFamily: font.extrabold,
    marginBottom: 8,
  },
  kitChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  kitChip: {
    minHeight: 38,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  toolCard: {
    borderRadius: 16,
    padding: 16,
  },
  dateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  dateLabel: {
    fontFamily: font.extrabold,
  },
  dateInput: {
    flex: 1,
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontFamily: font.regular,
  },
  dateStatus: {
    fontFamily: font.regular,
    marginTop: 10,
  },
  cardHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    marginBottom: 12,
  },
  cardTitle: {
    fontFamily: font.bold,
  },
  cardMeta: {
    fontFamily: font.regular,
    color: "#858DA5",
  },
  planRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingVertical: 12,
  },
  planDate: {
    fontFamily: font.extrabold,
    color: "#7C3AED",
    minWidth: 74,
  },
  planTask: {
    fontFamily: font.regular,
    flex: 1,
    lineHeight: 19,
  },
  statsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  statCard: {
    flexBasis: "48.5%",
    flexGrow: 1,
    borderRadius: 16,
    padding: 14,
    gap: 8,
  },
  statLabel: {
    fontFamily: font.regular,
  },
  statValue: {
    fontFamily: font.extrabold,
  },
  chart: {
    height: 164,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 8,
  },
  chartCol: {
    flex: 1,
    height: "100%",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 5,
  },
  barTrack: {
    width: "100%",
    maxWidth: 30,
    height: 105,
    borderRadius: 8,
    overflow: "hidden",
    justifyContent: "flex-end",
  },
  barFill: {
    width: "100%",
    borderRadius: 8,
  },
  chartDay: {
    fontFamily: font.regular,
    color: "#858DA5",
  },
  searchBox: {
    minHeight: 52,
    borderWidth: 1,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 15,
  },
  searchInput: {
    flex: 1,
    fontFamily: font.regular,
    paddingVertical: 10,
  },
  resultTitle: {
    fontFamily: font.bold,
  },
  resultLabel: {
    fontFamily: font.bold,
    color: "#7C3AED",
    marginTop: 4,
  },
  resultSnippet: {
    fontFamily: font.regular,
    lineHeight: 20,
    marginTop: 8,
  },
  timerCard: {
    alignItems: "center",
    gap: 18,
    paddingVertical: 30,
    paddingHorizontal: 20,
    borderRadius: 16,
  },
  timerDisplay: {
    fontFamily: font.extrabold,
    letterSpacing: -3,
    fontVariant: ["tabular-nums"],
  },
  timerActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 9,
  },
  errorText: {
    fontFamily: font.medium,
    color: "#D95B72",
    textAlign: "center",
  },
});
