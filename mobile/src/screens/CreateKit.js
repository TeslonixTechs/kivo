import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { ArrowLeft, ArrowRight, Sparkles } from "lucide-react-native";
import { AppShell, Screen, Eyebrow, Heading, Body, TextField, PrimaryButton } from "../components/UI";
import { font, scaled } from "../theme";

const noteModes = [
  ["comprehensive", "Comprehensive notes", "Detailed, organized explanations that preserve the material's depth."],
  ["understanding", "Help me understand", "Step-by-step teaching with clear definitions and supported examples."],
  ["examination", "Examination preparation", "Revision and exam focus, with evidence for why something is high-yield."],
  ["all", "Generate all three", "Create separate comprehensive, understanding, and examination notes."],
];

export default function CreateKit({ theme, onNavigate, onCreated }) {
  const [title, setTitle] = useState("");
  const [difficulty, setDifficulty] = useState("Intermediate");
  const [noteMode, setNoteMode] = useState("comprehensive");
  const [academic, setAcademic] = useState({
    courseCode: "",
    course: "",
  });

  const update = (field, value) => setAcademic({ ...academic, [field]: value });

  const create = () => {
    if (!title.trim()) return;
    onCreated({
      id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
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
    <AppShell theme={theme} page="kits" onNavigate={onNavigate}>
      <Screen theme={theme} hasNav>
        <Pressable
          accessibilityRole="button"
          onPress={() => onNavigate("dashboard")}
          style={styles.backLink}
        >
          <ArrowLeft size={16} color={theme.eyebrow} />
          <Text style={[styles.backText, { color: theme.eyebrow, fontSize: scaled(theme, 13) }]}>
            Back
          </Text>
        </Pressable>

        <View
          style={[
            styles.card,
            theme.shadow,
            {
              backgroundColor: theme.surface,
              borderColor: theme.dark ? "#343B63" : "transparent",
              borderWidth: theme.dark ? 1 : 0,
            },
          ]}
        >
          <LinearGradient
            colors={["#7C3AED", "#00D4FF"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.iconBadge}
          >
            <Sparkles size={24} color="#FFFFFF" />
          </LinearGradient>
          <Eyebrow theme={theme} style={styles.center}>NEW STUDY TOPIC</Eyebrow>
          <Heading theme={theme} size={30} style={styles.title}>Build your learning space</Heading>
          <Body theme={theme} style={styles.subtitle}>
            Organize this topic in your academic library and choose how Kivo should teach it.
          </Body>

          <TextField
            theme={theme}
            label="Topic name"
            value={title}
            autoFocus
            onChangeText={setTitle}
            placeholder="e.g. Brachial Plexus"
          />

          <View style={[styles.fieldset, { borderColor: theme.border }]}>
            <Text style={[styles.legend, { color: theme.dark ? "#E3E7F7" : theme.text, fontSize: scaled(theme, 13) }]}>
              Academic organization{" "}
              <Text style={[styles.legendOpt, { color: theme.placeholder, fontSize: scaled(theme, 10) }]}>
                Optional
              </Text>
            </Text>
            <TextField
              theme={theme}
              label="Course code"
              value={academic.courseCode}
              onChangeText={(value) => update("courseCode", value)}
              placeholder="e.g. ANA 231"
            />
            <TextField
              theme={theme}
              label="Course"
              value={academic.course}
              onChangeText={(value) => update("course", value)}
              placeholder="e.g. Human Anatomy · Upper Limb"
              style={{ marginBottom: 0 }}
            />
          </View>

          <Text style={[styles.sectionLabel, { color: theme.text, fontSize: scaled(theme, 12) }]}>
            Academic level
          </Text>
          <View style={styles.difficultyGrid}>
            {["Beginner", "Intermediate", "Advanced", "Expert"].map((level) => {
              const selected = difficulty === level;
              return (
                <Pressable
                  key={level}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => setDifficulty(level)}
                  style={[
                    styles.levelBtn,
                    {
                      borderColor: selected ? (theme.dark ? "#8B5CF6" : "#7C3AED") : (theme.dark ? "#343B63" : "#E0E3EE"),
                      backgroundColor: selected
                        ? (theme.dark ? "rgba(124,58,237,0.2)" : "rgba(124,58,237,0.07)")
                        : (theme.dark ? "#20294B" : "#FFFFFF"),
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: selected
                        ? (theme.dark ? "#FFFFFF" : "#7C3AED")
                        : (theme.dark ? "#E3E7F7" : "#0B0F24"),
                      fontFamily: selected ? font.extrabold : font.regular,
                      fontSize: scaled(theme, 14),
                    }}
                  >
                    {level}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={[styles.fieldset, { borderColor: theme.border, marginTop: 22 }]}>
            <Text style={[styles.legend, { color: theme.dark ? "#E3E7F7" : theme.text, fontSize: scaled(theme, 13) }]}>
              How should Kivo help you learn?
            </Text>
            {noteModes.map(([id, label, description]) => {
              const selected = noteMode === id;
              return (
                <Pressable
                  key={id}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => setNoteMode(id)}
                  style={[
                    styles.modeOption,
                    {
                      borderColor: selected ? (theme.dark ? "#8B5CF6" : "#7C3AED") : theme.border,
                      backgroundColor: selected
                        ? (theme.dark ? "#262050" : "#F7F4FF")
                        : theme.surface,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.radioOuter,
                      { borderColor: selected ? "#7C3AED" : theme.eyebrow },
                    ]}
                  >
                    {selected ? <View style={styles.radioInner} /> : null}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.modeTitle, { color: theme.text, fontSize: scaled(theme, 13) }]}>
                      {label}
                    </Text>
                    <Text style={[styles.modeDesc, { color: theme.muted, fontSize: scaled(theme, 11) }]}>
                      {description}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>

          <PrimaryButton
            theme={theme}
            title="Create study topic"
            disabled={!title.trim()}
            onPress={create}
            rightIcon={<ArrowRight size={18} color="#FFFFFF" />}
            style={styles.submit}
          />
        </View>
      </Screen>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  backLink: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 14,
    alignSelf: "flex-start",
    paddingVertical: 6,
  },
  backText: {
    fontFamily: font.semibold,
  },
  card: {
    borderRadius: 24,
    paddingHorizontal: 18,
    paddingVertical: 28,
  },
  iconBadge: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: 18,
    shadowColor: "#7C3AED",
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
    elevation: 6,
  },
  center: {
    textAlign: "center",
  },
  title: {
    textAlign: "center",
    marginVertical: 8,
  },
  subtitle: {
    textAlign: "center",
    marginBottom: 22,
  },
  fieldset: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginVertical: 10,
  },
  legend: {
    fontFamily: font.extrabold,
    marginBottom: 12,
  },
  legendOpt: {
    fontFamily: font.medium,
  },
  sectionLabel: {
    fontFamily: font.extrabold,
    marginTop: 12,
    marginBottom: 8,
  },
  difficultyGrid: {
    gap: 10,
  },
  levelBtn: {
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  modeOption: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    borderWidth: 1,
    borderRadius: 12,
    padding: 13,
    marginBottom: 9,
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 2,
  },
  radioInner: {
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: "#7C3AED",
  },
  modeTitle: {
    fontFamily: font.bold,
  },
  modeDesc: {
    fontFamily: font.regular,
    lineHeight: 17,
    marginTop: 4,
  },
  submit: {
    width: "100%",
    marginTop: 10,
  },
});
