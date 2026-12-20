import React, { useState } from "react";
import { Alert, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { LinearGradient } from "expo-linear-gradient";
import { Check, Download, Moon, RotateCcw, Sun, Upload } from "lucide-react-native";
import { AppShell, Card, Screen, Eyebrow, Heading, Body, PrimaryButton, SecondaryButton } from "../components/UI";
import { font, scaled } from "../theme";
import { createBackup, pickBackup, readBackup } from "../lib/backup";

export default function Settings({
  theme,
  profile,
  kits,
  activities,
  onThemeChange,
  textScale,
  onTextScaleChange,
  highContrast,
  onHighContrastChange,
  onRestoreBackup,
  onReset,
  onNavigate,
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const exportBackup = async () => {
    setBusy(true);
    setMessage("");
    try {
      const base64 = await createBackup(profile, kits, activities);
      const file = new File(
        Paths.cache,
        `kivo-backup-${new Date().toISOString().slice(0, 10)}.zip`,
      );
      file.create({ overwrite: true });
      await file.write(base64, { encoding: "base64" });
      await Sharing.shareAsync(file.uri, {
        UTI: "public.zip-archive",
        mimeType: "application/zip",
      });
      setMessage("Your Kivo backup is ready to share.");
    } catch (error) {
      setMessage(error.message || "The backup could not be created.");
    } finally {
      setBusy(false);
    }
  };

  const importBackup = async () => {
    setBusy(true);
    setMessage("");
    try {
      const asset = await pickBackup();
      if (!asset) return;
      const backup = await readBackup(asset);
      const profileNotice = backup.profile ? " Your current learning profile will be replaced." : "";
      Alert.alert(
        "Restore backup",
        `Restore ${backup.kits.length} study kit${backup.kits.length === 1 ? "" : "s"} and ${backup.activities.length} activity record${backup.activities.length === 1 ? "" : "s"}? Existing kits will be kept and duplicates will be added as separate copies.${profileNotice}`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Restore",
            onPress: async () => {
              await onRestoreBackup(backup);
              setMessage(`Restored ${backup.kits.length} study kit${backup.kits.length === 1 ? "" : "s"}.`);
            },
          },
        ],
      );
    } catch (error) {
      setMessage(error.message || "The selected file could not be restored.");
    } finally {
      setBusy(false);
    }
  };

  const reset = () =>
    Alert.alert(
      "Reset Kivo",
      "Reset Kivo? This removes study kits and materials stored on this device.",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Reset", style: "destructive", onPress: onReset },
      ],
    );

  return (
    <AppShell theme={theme} page="settings" onNavigate={onNavigate}>
      <Screen theme={theme} hasNav>
        <Eyebrow theme={theme}>PERSONALIZE KIVO</Eyebrow>
        <Heading theme={theme} size={32} style={styles.pageTitle}>Settings</Heading>

        <Card theme={theme} style={styles.card}>
          <Heading theme={theme} size={20} style={styles.sectionTitle}>Appearance</Heading>
          <Text style={[styles.sectionDesc, { color: theme.eyebrow, fontSize: scaled(theme, 12) }]}>
            Choose how Kivo looks on this device.
          </Text>
          <View style={styles.themeOptions}>
            {[
              ["light", Sun, "Light", "Cloud White theme"],
              ["dark", Moon, "Dark", "Midnight Navy theme"],
            ].map(([value, Icon, label, subtitle]) => {
              const selected = theme.dark === (value === "dark");
              return (
                <Pressable
                  key={value}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  onPress={() => onThemeChange(value)}
                  style={[
                    styles.themeOption,
                    {
                      borderColor: selected ? "#7C3AED" : theme.border,
                      backgroundColor: selected ? theme.surfaceSoft : theme.surface,
                    },
                  ]}
                >
                  <Icon size={22} color="#7C3AED" />
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.optionTitle, { color: theme.text, fontSize: scaled(theme, 14) }]}>
                      {label}
                    </Text>
                    <Text style={[styles.optionSub, { color: theme.eyebrow, fontSize: scaled(theme, 11) }]}>
                      {subtitle}
                    </Text>
                  </View>
                  {selected ? <Check size={20} color="#7C3AED" /> : null}
                </Pressable>
              );
            })}
          </View>
        </Card>

        <Card theme={theme} style={styles.card}>
          <Heading theme={theme} size={20} style={styles.sectionTitle}>Accessibility</Heading>
          <Text style={[styles.sectionDesc, { color: theme.eyebrow, fontSize: scaled(theme, 12) }]}>
            Adjust reading comfort and contrast throughout Kivo.
          </Text>
          <View style={styles.accessRow}>
            <Text style={[styles.accessLabel, { color: theme.dark ? "#E3E7F7" : "#353D59", fontSize: scaled(theme, 13) }]}>
              Text size
            </Text>
            <View style={styles.scaleChips}>
              {[
                ["normal", "Default"],
                ["large", "Large"],
                ["larger", "Extra large"],
              ].map(([value, label]) => {
                const selected = textScale === value;
                return (
                  <Pressable
                    key={value}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => onTextScaleChange(value)}
                    style={[
                      styles.scaleChip,
                      {
                        borderColor: selected ? "#7C3AED" : theme.inputBorder,
                        backgroundColor: selected ? theme.surfaceSoft : theme.inputBg,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: selected ? theme.primaryText : theme.text,
                        fontFamily: selected ? font.bold : font.regular,
                        fontSize: scaled(theme, 11),
                      }}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.toggleRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.accessLabel, { color: theme.dark ? "#E3E7F7" : "#353D59", fontSize: scaled(theme, 13) }]}>
                High contrast
              </Text>
              <Text style={[styles.optionSub, { color: theme.eyebrow, fontSize: scaled(theme, 11) }]}>
                Strengthen text and control contrast.
              </Text>
            </View>
            <Switch
              value={highContrast}
              onValueChange={onHighContrastChange}
              trackColor={{ false: theme.border, true: "#7C3AED" }}
              thumbColor="#FFFFFF"
            />
          </View>

          <Text style={[styles.accessNote, { color: theme.eyebrow, fontSize: scaled(theme, 12) }]}>
            Use your device’s screen reader to read controls and study content; interactive controls include accessible names.
          </Text>
        </Card>

        <Card theme={theme} style={styles.card}>
          <Heading theme={theme} size={20} style={styles.sectionTitle}>Backup and restore</Heading>
          <Text style={[styles.sectionDesc, { color: theme.eyebrow, fontSize: scaled(theme, 12) }]}>
            Export your profile, study kits, guides, review progress, and uploaded files.
          </Text>
          <View style={styles.backupActions}>
            <PrimaryButton
              theme={theme}
              title={busy ? "Working…" : "Download backup"}
              disabled={busy}
              onPress={exportBackup}
              leftIcon={<Download size={17} color="#FFFFFF" />}
            />
            <SecondaryButton
              theme={theme}
              title="Restore backup"
              disabled={busy}
              onPress={importBackup}
              leftIcon={<Upload size={17} color={theme.dark ? "#E3E7F7" : "#0B0F24"} />}
            />
          </View>
          {message ? (
            <Text style={[styles.message, { color: theme.dark ? "#C5CAE0" : "#626C86", fontSize: scaled(theme, 13) }]}>
              {message}
            </Text>
          ) : null}
        </Card>

        <Card theme={theme} style={styles.card}>
          <Heading theme={theme} size={20} style={styles.sectionTitle}>Learning profile</Heading>
          <Text style={[styles.sectionDesc, { color: theme.eyebrow, fontSize: scaled(theme, 12) }]}>
            These details personalize your study space.
          </Text>
          <View style={[styles.profileSummary, { borderTopColor: theme.divider }]}>
            <LinearGradient
              colors={["#7C3AED", "#00D4FF"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.avatar}
            >
              <Text style={styles.avatarText}>
                {profile.name?.[0]?.toUpperCase() || "K"}
              </Text>
            </LinearGradient>
            <View style={{ flex: 1 }}>
              <Text style={[styles.profileName, { color: theme.text, fontSize: scaled(theme, 14) }]}>
                {profile.name}
              </Text>
              <Text style={[styles.profileGoal, { color: theme.eyebrow, fontSize: scaled(theme, 11) }]}>
                {profile.goal}
              </Text>
              <View
                style={[
                  styles.levelPill,
                  { backgroundColor: theme.dark ? "rgba(124,58,237,0.2)" : "#F0EDFF" },
                ]}
              >
                <Text style={[styles.levelPillText, { color: theme.primaryText, fontSize: scaled(theme, 10) }]}>
                  {profile.level}
                </Text>
              </View>
            </View>
          </View>
        </Card>

        <Card theme={theme} style={styles.card}>
          <Heading theme={theme} size={20} style={styles.sectionTitle}>Reset local data</Heading>
          <Text style={[styles.sectionDesc, { color: theme.eyebrow, fontSize: scaled(theme, 12) }]}>
            Delete study kits, materials, and profile information from this device.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={reset}
            style={({ pressed }) => [
              styles.dangerBtn,
              {
                backgroundColor: theme.errorBg,
                borderColor: theme.errorBorder,
                opacity: pressed ? 0.85 : 1,
              },
            ]}
          >
            <RotateCcw size={17} color={theme.errorText} />
            <Text style={[styles.dangerText, { color: theme.errorText, fontSize: scaled(theme, 13) }]}>
              Reset Kivo
            </Text>
          </Pressable>
        </Card>
      </Screen>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  pageTitle: {
    marginTop: 6,
    marginBottom: 20,
  },
  card: {
    borderRadius: 18,
    padding: 18,
    marginBottom: 14,
  },
  sectionTitle: {
    marginVertical: 0,
  },
  sectionDesc: {
    fontFamily: font.regular,
    marginTop: 4,
    lineHeight: 18,
  },
  themeOptions: {
    gap: 10,
    marginTop: 16,
  },
  themeOption: {
    minHeight: 80,
    borderWidth: 1,
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: 14,
  },
  optionTitle: {
    fontFamily: font.bold,
  },
  optionSub: {
    fontFamily: font.regular,
    marginTop: 3,
  },
  accessRow: {
    marginTop: 18,
    gap: 10,
  },
  accessLabel: {
    fontFamily: font.bold,
  },
  scaleChips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  scaleChip: {
    minHeight: 40,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  toggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 14,
    marginTop: 18,
  },
  accessNote: {
    fontFamily: font.regular,
    marginTop: 16,
    lineHeight: 18,
  },
  backupActions: {
    marginTop: 16,
    gap: 10,
  },
  message: {
    fontFamily: font.regular,
    marginTop: 12,
  },
  profileSummary: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginTop: 18,
    paddingTop: 18,
    borderTopWidth: 1,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    fontFamily: font.extrabold,
    color: "#FFFFFF",
    fontSize: 18,
  },
  profileName: {
    fontFamily: font.bold,
  },
  profileGoal: {
    fontFamily: font.regular,
    marginTop: 3,
  },
  levelPill: {
    alignSelf: "flex-start",
    borderRadius: 20,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginTop: 8,
  },
  levelPillText: {
    fontFamily: font.semibold,
  },
  dangerBtn: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 11,
    marginTop: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  dangerText: {
    fontFamily: font.bold,
  },
});
