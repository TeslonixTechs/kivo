import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ArrowRight, GraduationCap, Sparkles } from "lucide-react-native";
import Logo from "../components/Logo";
import { Screen, PrimaryButton, TextField, Eyebrow, Heading, Body } from "../components/UI";
import { font, scaled } from "../theme";

const levels = ["Beginner", "Intermediate", "Advanced", "Expert"];

export default function Onboarding({ theme, onComplete }) {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  const [profile, setProfile] = useState({
    name: "",
    goal: "",
    level: "Intermediate",
  });

  const next = () => {
    if (step === 0 && profile.name.trim()) setStep(1);
    else if (step === 1 && profile.goal.trim()) setStep(2);
  };

  return (
    <Screen
      theme={theme}
      scroll
      safeBottom
      style={[
        styles.container,
        { paddingTop: insets.top + 18 },
      ]}
    >
      <View style={[styles.brand, { top: insets.top + 18 }]}>
        <Logo color={theme.text} />
      </View>

      <View
        style={[
          styles.panel,
          theme.shadow,
          {
            backgroundColor: theme.surface,
            borderColor: theme.dark ? "#343B63" : "rgba(146,155,181,0.18)",
          },
        ]}
      >
        <View style={styles.progress}>
          {[0, 1, 2].map((item) => (
            <View
              key={item}
              style={[
                styles.progressBar,
                {
                  backgroundColor: item <= step ? "#7C3AED" : (theme.dark ? "#343B63" : "#E6E8F2"),
                },
              ]}
            />
          ))}
        </View>

        <LinearGradient
          colors={["#7C3AED", "#00D4FF"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.iconBadge}
        >
          {step === 0 ? (
            <Sparkles size={24} color="#FFFFFF" />
          ) : (
            <GraduationCap size={26} color="#FFFFFF" />
          )}
        </LinearGradient>

        {step === 0 && (
          <>
            <Eyebrow theme={theme} style={styles.center}>WELCOME TO KIVO</Eyebrow>
            <Heading theme={theme} size={30} style={styles.title}>What should we call you?</Heading>
            <Body theme={theme} style={styles.subtitle}>Make your learning space feel like yours.</Body>
            <TextField
              theme={theme}
              value={profile.name}
              autoFocus
              onChangeText={(name) => setProfile({ ...profile, name })}
              placeholder="Your name"
              style={styles.field}
            />
            <PrimaryButton
              theme={theme}
              title="Continue"
              disabled={!profile.name.trim()}
              onPress={next}
              rightIcon={<ArrowRight size={18} color="#FFFFFF" />}
              style={styles.wide}
            />
          </>
        )}

        {step === 1 && (
          <>
            <Eyebrow theme={theme} style={styles.center}>LEARNING GOAL</Eyebrow>
            <Heading theme={theme} size={30} style={styles.title}>What are you studying?</Heading>
            <Body theme={theme} style={styles.subtitle}>Tell Kivo your main goal so your kits stay focused.</Body>
            <TextField
              theme={theme}
              value={profile.goal}
              autoFocus
              onChangeText={(goal) => setProfile({ ...profile, goal })}
              placeholder="e.g. Medical school entrance exam"
              style={styles.field}
            />
            <PrimaryButton
              theme={theme}
              title="Continue"
              disabled={!profile.goal.trim()}
              onPress={next}
              rightIcon={<ArrowRight size={18} color="#FFFFFF" />}
              style={styles.wide}
            />
          </>
        )}

        {step === 2 && (
          <>
            <Eyebrow theme={theme} style={styles.center}>YOUR LEVEL</Eyebrow>
            <Heading theme={theme} size={30} style={styles.title}>Choose your challenge</Heading>
            <Body theme={theme} style={styles.subtitle}>We’ll adapt explanations and questions to this level.</Body>
            <View style={styles.levels}>
              {levels.map((level) => {
                const selected = profile.level === level;
                return (
                  <Pressable
                    key={level}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setProfile({ ...profile, level })}
                    style={[
                      styles.levelButton,
                      {
                        borderColor: selected ? (theme.dark ? "#8B5CF6" : "#7C3AED") : (theme.dark ? "#343B63" : "#E0E3EE"),
                        backgroundColor: selected
                          ? (theme.dark ? "rgba(124,58,237,0.2)" : "rgba(124,58,237,0.07)")
                          : (theme.dark ? "#20294B" : "#FFFFFF"),
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.levelText,
                        {
                          color: selected
                            ? (theme.dark ? "#FFFFFF" : "#7C3AED")
                            : (theme.dark ? "#E3E7F7" : "#0B0F24"),
                          fontFamily: selected ? font.extrabold : font.regular,
                          fontSize: scaled(theme, 14),
                        },
                      ]}
                    >
                      {level}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <PrimaryButton
              theme={theme}
              title="Enter Kivo"
              onPress={() => onComplete(profile)}
              rightIcon={<ArrowRight size={18} color="#FFFFFF" />}
              style={styles.wide}
            />
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  brand: {
    position: "absolute",
    left: 16,
  },
  panel: {
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
    marginTop: 52,
    borderWidth: 1,
    borderRadius: 22,
    paddingHorizontal: 20,
    paddingVertical: 32,
    alignItems: "center",
  },
  progress: {
    flexDirection: "row",
    gap: 7,
    justifyContent: "center",
    marginBottom: 26,
  },
  progressBar: {
    width: 28,
    height: 4,
    borderRadius: 5,
  },
  iconBadge: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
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
    letterSpacing: -0.6,
  },
  subtitle: {
    textAlign: "center",
    marginBottom: 24,
  },
  field: {
    width: "100%",
    marginBottom: 0,
  },
  levels: {
    width: "100%",
    gap: 10,
  },
  levelButton: {
    width: "100%",
    minHeight: 48,
    borderWidth: 1,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  levelText: {
    textAlign: "center",
  },
  wide: {
    width: "100%",
    marginTop: 18,
  },
});
