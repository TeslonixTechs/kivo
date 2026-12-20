import React, { useMemo, useState } from "react";
import { Alert, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import {
  ArrowRight,
  ChevronRight,
  Clock3,
  FolderOpen,
  Plus,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react-native";
import { AppShell, Card, Screen, Eyebrow, Heading, Body, PrimaryButton } from "../components/UI";
import { pickBackup, readBackup } from "../lib/backup";
import { font, scaled } from "../theme";

const kitBadgePalettes = [
  { bg: "#EEE8FF", fg: "#7C3AED" },
  { bg: "#DFF8FF", fg: "#008DA9" },
  { bg: "#FFF0DE", fg: "#B56A1D" },
];

export default function Dashboard({
  theme,
  profile,
  kits,
  activities,
  onNavigate,
  onCreate,
  onOpenKit,
  onDeleteKit,
  onImportKits,
}) {
  const [query, setQuery] = useState("");
  const [importing, setImporting] = useState(false);
  const [message, setMessage] = useState("");

  const focusSessions = activities.filter((item) => item.type === "focus-session");
  const focusedMinutes = Math.round(
    focusSessions.reduce((sum, item) => sum + (Number(item.durationSeconds) || 0), 0) / 60,
  );
  const answers = kits.reduce((sum, kit) => sum + (kit.studyActivity || []).length, 0);
  const todayLabel = new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(new Date());

  const matching = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase();
    return kits.filter((kit) => {
      if (!normalized) return true;
      return [
        kit.title,
        kit.academic?.institution,
        kit.academic?.academicSession,
        kit.academic?.level,
        kit.academic?.semester,
        kit.academic?.courseCode,
        kit.academic?.course,
      ].some((value) => String(value || "").toLocaleLowerCase().includes(normalized));
    });
  }, [kits, query]);

  const libraryGroups = useMemo(() => {
    const groups = new Map();
    matching.forEach((kit) => {
      const academic = kit.academic || {};
      const course = [academic.courseCode, academic.course].filter(Boolean).join(" · ");
      const group = [
        academic.institution,
        academic.academicSession,
        academic.level,
        academic.semester,
        course,
      ].filter(Boolean).join(" / ") || "Topics to organize";
      if (!groups.has(group)) groups.set(group, []);
      groups.get(group).push(kit);
    });
    return [...groups.entries()];
  }, [matching]);

  const importKit = async () => {
    setImporting(true);
    setMessage("");
    try {
      const asset = await pickBackup();
      if (!asset) return;
      const backup = await readBackup(asset);
      if (!backup.kits.length) {
        throw new Error("This backup does not contain any study kits.");
      }
      Alert.alert(
        "Import study kits",
        `Import ${backup.kits.length} study kit${backup.kits.length === 1 ? "" : "s"} with their guides, progress, and uploaded materials? Your profile and existing kits will not be changed.`,
        [
          { text: "Cancel", style: "cancel" },
          { text: "Import", onPress: () => onImportKits(backup.kits) },
        ],
      );
    } catch (error) {
      setMessage(error.message || "The study kit could not be imported.");
    } finally {
      setImporting(false);
    }
  };

  return (
    <AppShell theme={theme} page="dashboard" onNavigate={onNavigate}>
      <Screen theme={theme} hasNav>
        <View style={styles.header}>
          <Eyebrow theme={theme}>{todayLabel}</Eyebrow>
          <Heading theme={theme} size={31} style={styles.greeting}>
            Welcome back, {profile.name?.split(" ")[0] || "learner"}
          </Heading>
          <Body theme={theme} style={styles.headerSub}>Your learning momentum is building.</Body>
        </View>

        <LinearGradient
          colors={["#3B0764", "#7C3AED", "#00D4FF"]}
          locations={[0, 0.55, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.hero}
        >
          <View style={styles.heroArt} pointerEvents="none">
            <View style={styles.heroSquare} />
            <Sparkles size={36} color="#00D4FF" style={styles.heroSpark} />
          </View>
          <Eyebrow theme={theme} style={styles.heroEyebrow}>CONTINUE LEARNING</Eyebrow>
          <Heading theme={theme} size={28} style={styles.heroTitle}>
            Make your next study session count.
          </Heading>
          <Text style={[styles.heroCopy, { fontSize: scaled(theme, 14) }]}>
            Turn your materials into focused guides, practice, and tests.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={onCreate}
            style={({ pressed }) => [styles.heroButton, pressed && { opacity: 0.9 }]}
          >
            <Text style={[styles.heroButtonText, { fontSize: scaled(theme, 13) }]}>
              Create study kit
            </Text>
            <ArrowRight size={17} color="#3B0764" />
          </Pressable>
        </LinearGradient>

        <View style={styles.sectionHeader}>
          <View>
            <Eyebrow theme={theme}>YOUR LIBRARY</Eyebrow>
            <Heading theme={theme} size={25} style={styles.sectionTitle}>Study kits</Heading>
          </View>
          <View style={styles.kitActions}>
            <Pressable
              accessibilityRole="button"
              onPress={importKit}
              disabled={importing}
              style={({ pressed }) => [
                styles.actionBtn,
                {
                  borderColor: theme.dark ? "#343B63" : "#E4E6EF",
                  backgroundColor: theme.surface,
                  opacity: importing ? 0.65 : pressed ? 0.85 : 1,
                },
              ]}
            >
              <Upload size={15} color={theme.dark ? "#E7E9F2" : "#5D6680"} />
              <Text
                style={[
                  styles.actionBtnText,
                  { color: theme.dark ? "#E7E9F2" : "#5D6680", fontSize: scaled(theme, 11) },
                ]}
              >
                {importing ? "Importing…" : "Import kit"}
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={onCreate}
              style={({ pressed }) => [
                styles.actionBtn,
                {
                  borderColor: theme.dark ? "#343B63" : "#E4E6EF",
                  backgroundColor: theme.surface,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Plus size={16} color={theme.dark ? "#E7E9F2" : "#5D6680"} />
              <Text
                style={[
                  styles.actionBtnText,
                  { color: theme.dark ? "#E7E9F2" : "#5D6680", fontSize: scaled(theme, 11) },
                ]}
              >
                New kit
              </Text>
            </Pressable>
          </View>
        </View>

        <Text style={[styles.importHint, { color: theme.eyebrow, fontSize: scaled(theme, 12) }]}>
          Import a Kivo backup ZIP to restore study kits, guides, progress, and source files.
        </Text>
        {message ? (
          <Text style={[styles.importError, { fontSize: scaled(theme, 12) }]}>{message}</Text>
        ) : null}

        {kits.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              {
                backgroundColor: theme.dark ? "#171D38" : "transparent",
                borderColor: theme.dark ? "#343B63" : "#CED2E3",
              },
            ]}
          >
            <FolderOpen size={26} color="#7C3AED" />
            <Heading theme={theme} size={22} style={styles.emptyTitle}>Start your first kit</Heading>
            <Text style={[styles.emptySub, { color: theme.eyebrow, fontSize: scaled(theme, 12) }]}>
              Add a topic to your academic library.
            </Text>
            <PrimaryButton
              theme={theme}
              title="Create study topic"
              onPress={onCreate}
              style={styles.emptyButton}
            />
          </View>
        ) : (
          <>
            <View style={styles.searchWrap}>
              <Text style={[styles.searchLabel, { color: theme.text, fontSize: scaled(theme, 11) }]}>
                Search your academic library
              </Text>
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="Search course, session, or topic"
                placeholderTextColor={theme.placeholder}
                style={[
                  styles.searchInput,
                  {
                    borderColor: theme.border,
                    backgroundColor: theme.inputBg,
                    color: theme.text,
                    fontSize: scaled(theme, 14),
                  },
                ]}
              />
            </View>

            {matching.length ? (
              libraryGroups.map(([group, groupKits]) => (
                <View key={group} style={styles.group}>
                  <Text style={[styles.groupTitle, { color: theme.primaryText, fontSize: scaled(theme, 11) }]}>
                    {group}
                  </Text>
                  <View style={styles.kitList}>
                    {groupKits.map((kit, index) => {
                      const palette = kitBadgePalettes[index % 3];
                      return (
                        <View
                          key={kit.id}
                          style={[
                            styles.kitRow,
                            theme.shadow,
                            {
                              backgroundColor: theme.surface,
                              borderColor: theme.dark ? "rgba(167,139,250,0.14)" : "transparent",
                              borderWidth: theme.dark ? 1 : 0,
                            },
                          ]}
                        >
                          <Pressable
                            accessibilityRole="button"
                            onPress={() => onOpenKit(kit)}
                            style={styles.kitRowMain}
                          >
                            <View style={[styles.kitIcon, { backgroundColor: palette.bg }]}>
                              <FolderOpen size={20} color={palette.fg} />
                            </View>
                            <View style={{ flex: 1 }}>
                              <Text
                                numberOfLines={1}
                                style={[
                                  styles.kitTitle,
                                  { color: theme.text, fontSize: scaled(theme, 14) },
                                ]}
                              >
                                {kit.title}
                              </Text>
                              <Text
                                style={[
                                  styles.kitMeta,
                                  { color: theme.eyebrow, fontSize: scaled(theme, 11) },
                                ]}
                              >
                                {kit.academic?.courseCode || kit.difficulty} · {(kit.materials || []).length} materials
                              </Text>
                            </View>
                            <ChevronRight size={18} color={theme.eyebrow} />
                          </Pressable>
                          <Pressable
                            accessibilityRole="button"
                            accessibilityLabel={`Delete ${kit.title}`}
                            onPress={() =>
                              Alert.alert(
                                "Delete kit",
                                `Delete "${kit.title}" and all of its materials?`,
                                [
                                  { text: "Cancel", style: "cancel" },
                                  { text: "Delete", style: "destructive", onPress: () => onDeleteKit(kit.id) },
                                ],
                              )
                            }
                            style={[styles.deleteBtn, { backgroundColor: theme.errorSoftBg }]}
                          >
                            <Trash2 size={17} color={theme.errorText} />
                          </Pressable>
                        </View>
                      );
                    })}
                  </View>
                </View>
              ))
            ) : (
              <Text style={[styles.noMatch, { color: theme.eyebrow, fontSize: scaled(theme, 13) }]}>
                No topics match this search.
              </Text>
            )}
          </>
        )}

        <Card theme={theme} style={styles.insights}>
          <View style={styles.insightsHeader}>
            <Heading theme={theme} size={22} style={styles.insightsTitle}>Your progress</Heading>
            <Pressable
              accessibilityRole="button"
              onPress={() => onNavigate("tools")}
              style={styles.toolsLink}
            >
              <Text style={[styles.toolsLinkText, { fontSize: scaled(theme, 12) }]}>Study tools</Text>
              <ArrowRight size={15} color="#7C3AED" />
            </Pressable>
          </View>
          <View style={styles.focusCard}>
            <View style={styles.focusCol}>
              <Clock3 size={19} color="#00D4FF" />
              <Text style={[styles.focusValue, { fontSize: scaled(theme, 21) }]}>
                {Math.floor(focusedMinutes / 60)}h {focusedMinutes % 60}m
              </Text>
              <Text style={[styles.focusLabel, { fontSize: scaled(theme, 9) }]}>Focus time</Text>
            </View>
            <View style={styles.focusCol}>
              <Text style={[styles.focusValue, { fontSize: scaled(theme, 21) }]}>{answers}</Text>
              <Text style={[styles.focusLabel, { fontSize: scaled(theme, 9) }]}>Answers practiced</Text>
            </View>
          </View>
          <View style={[styles.miniActivity, { backgroundColor: theme.surfaceAlt }]}>
            <Sparkles size={18} color={theme.dark ? "#C4B5FD" : "#7C3AED"} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.miniTitle, { color: theme.dark ? "#E3E7F7" : "#0B0F24", fontSize: scaled(theme, 11) }]}>
                {focusSessions.length || answers ? "Keep your momentum" : "Ready for your first session"}
              </Text>
              <Text style={[styles.miniSub, { color: theme.muted, fontSize: scaled(theme, 11) }]}>
                {focusSessions.length || answers
                  ? `${focusSessions.length} completed focus session${focusSessions.length === 1 ? "" : "s"}`
                  : "Plan, practice, and track your progress."}
              </Text>
            </View>
          </View>
        </Card>
      </Screen>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  header: {
    marginTop: 4,
  },
  greeting: {
    marginTop: 5,
    marginBottom: 4,
  },
  headerSub: {
    marginBottom: 0,
  },
  hero: {
    marginTop: 24,
    minHeight: 235,
    borderRadius: 24,
    paddingHorizontal: 24,
    paddingVertical: 28,
    overflow: "hidden",
    justifyContent: "center",
  },
  heroArt: {
    position: "absolute",
    right: -18,
    top: 40,
    width: 150,
    height: 150,
    opacity: 0.35,
  },
  heroSquare: {
    position: "absolute",
    top: 15,
    right: 15,
    bottom: 15,
    left: 15,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.45)",
    borderRadius: 30,
    transform: [{ rotate: "24deg" }],
  },
  heroSpark: {
    position: "absolute",
    right: 18,
    top: -4,
  },
  heroEyebrow: {
    color: "#D1C0FF",
  },
  heroTitle: {
    color: "#FFFFFF",
    maxWidth: 280,
    marginVertical: 8,
  },
  heroCopy: {
    fontFamily: font.regular,
    color: "rgba(255,255,255,0.72)",
    maxWidth: 290,
    lineHeight: 20,
  },
  heroButton: {
    alignSelf: "flex-start",
    height: 43,
    paddingHorizontal: 16,
    marginTop: 18,
    borderRadius: 11,
    backgroundColor: "#FFFFFF",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  heroButtonText: {
    fontFamily: font.extrabold,
    color: "#3B0764",
  },
  sectionHeader: {
    marginTop: 26,
    gap: 12,
  },
  sectionTitle: {
    marginTop: 3,
    marginBottom: 0,
  },
  kitActions: {
    flexDirection: "row",
    gap: 8,
  },
  actionBtn: {
    flex: 1,
    minHeight: 40,
    borderWidth: 1,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingHorizontal: 10,
  },
  actionBtnText: {
    fontFamily: font.bold,
  },
  importHint: {
    fontFamily: font.regular,
    marginTop: 10,
    marginBottom: 12,
    lineHeight: 18,
  },
  importError: {
    fontFamily: font.medium,
    color: "#B45309",
    marginBottom: 10,
  },
  emptyCard: {
    minHeight: 220,
    borderWidth: 1,
    borderStyle: "dashed",
    borderRadius: 18,
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyTitle: {
    marginTop: 12,
    marginBottom: 3,
  },
  emptySub: {
    fontFamily: font.regular,
    marginBottom: 14,
  },
  emptyButton: {
    paddingHorizontal: 20,
  },
  searchWrap: {
    marginBottom: 14,
    gap: 7,
  },
  searchLabel: {
    fontFamily: font.extrabold,
  },
  searchInput: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 13,
    fontFamily: font.regular,
  },
  group: {
    marginBottom: 18,
  },
  groupTitle: {
    fontFamily: font.extrabold,
    marginBottom: 9,
    lineHeight: 17,
  },
  kitList: {
    gap: 10,
  },
  kitRow: {
    minHeight: 78,
    borderRadius: 16,
    padding: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  kitRowMain: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 6,
  },
  kitIcon: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  kitTitle: {
    fontFamily: font.bold,
  },
  kitMeta: {
    fontFamily: font.regular,
    marginTop: 4,
  },
  deleteBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  noMatch: {
    fontFamily: font.regular,
    paddingVertical: 12,
  },
  insights: {
    marginTop: 14,
    borderRadius: 18,
    padding: 18,
  },
  insightsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  insightsTitle: {
    marginVertical: 0,
  },
  toolsLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  toolsLinkText: {
    fontFamily: font.extrabold,
    color: "#7C3AED",
  },
  focusCard: {
    minHeight: 92,
    backgroundColor: "#171D38",
    borderRadius: 14,
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
  },
  focusCol: {
    flex: 1,
    alignItems: "center",
    gap: 2,
  },
  focusValue: {
    fontFamily: font.bold,
    color: "#FFFFFF",
    marginTop: 2,
  },
  focusLabel: {
    fontFamily: font.regular,
    color: "#929BB5",
  },
  miniActivity: {
    marginTop: 13,
    borderRadius: 12,
    padding: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  miniTitle: {
    fontFamily: font.bold,
  },
  miniSub: {
    fontFamily: font.regular,
    marginTop: 3,
  },
});
