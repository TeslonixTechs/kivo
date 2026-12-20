import React, { useCallback, useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  useFonts,
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  Inter_800ExtraBold,
  Inter_900Black,
} from "@expo-google-fonts/inter";
import { db } from "./src/lib/db";
import { themeFor } from "./src/theme";
import { Screen, LoadingState } from "./src/components/UI";
import Splash from "./src/components/Splash";
import Onboarding from "./src/screens/Onboarding";
import Dashboard from "./src/screens/Dashboard";
import CreateKit from "./src/screens/CreateKit";
import StudyKit from "./src/screens/StudyKit";
import Tools from "./src/screens/Tools";
import Settings from "./src/screens/Settings";

function KivoApp() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    Inter_800ExtraBold,
    Inter_900Black,
  });
  const [booting, setBooting] = useState(true);
  const [loading, setLoading] = useState(true);
  const [themeName, setThemeName] = useState("light");
  const [textScale, setTextScale] = useState("normal");
  const [highContrast, setHighContrast] = useState(false);
  const [profile, setProfile] = useState(null);
  const [kits, setKits] = useState([]);
  const [activities, setActivities] = useState([]);
  const [screen, setScreen] = useState("dashboard");
  const [selected, setSelected] = useState(null);
  const theme = themeFor(themeName, highContrast, textScale);
  const finishSplash = useCallback(() => setBooting(false), []);

  useEffect(() => {
    Promise.all([
      db.profile.get(),
      db.kits.all(),
      db.activity.all(),
      AsyncStorage.getItem("kivo:theme"),
      AsyncStorage.getItem("kivo:text-scale"),
      AsyncStorage.getItem("kivo:high-contrast"),
    ]).then(([savedProfile, savedKits, savedActivities, savedTheme, savedScale, savedContrast]) => {
      setProfile(savedProfile || null);
      setKits(savedKits || []);
      setActivities(savedActivities || []);
      setThemeName(savedTheme || "light");
      setTextScale(savedScale || "normal");
      setHighContrast(savedContrast === "true");
      setLoading(false);
    }).catch((error) => {
      console.error("Kivo local data could not be loaded:", error);
      setLoading(false);
    });
  }, []);

  useEffect(() => {
    AsyncStorage.setItem("kivo:theme", themeName);
    AsyncStorage.setItem("kivo:text-scale", textScale);
    AsyncStorage.setItem("kivo:high-contrast", String(highContrast));
  }, [themeName, textScale, highContrast]);

  const completeOnboarding = async (details) => {
    db.profile.save(details);
    setProfile(details);
  };
  const createKit = async (kit) => {
    db.kits.save(kit);
    db.activity.add({ action: "Created study kit", detail: kit.title });
    setKits((current) => [kit, ...current]);
    setSelected(kit);
    setScreen("kit");
  };
  const updateKit = async (kit) => {
    db.kits.save(kit);
    setKits((current) => current.map((item) => item.id === kit.id ? kit : item));
    setSelected(kit);
  };
  const addActivity = async (item) => {
    const saved = db.activity.add(item);
    setActivities((current) => [...current, saved]);
  };
  const deleteKit = async (id) => {
    db.kits.remove(id);
    setKits((current) => current.filter((item) => item.id !== id));
    setSelected(null);
    setScreen("dashboard");
  };
  const importStudyKits = async (importedKits) => {
    const existingIds = new Set(kits.map((kit) => kit.id));
    const restored = importedKits.map((kit) => {
      const item = existingIds.has(kit.id)
        ? { ...kit, id: `${Date.now()}-${Math.random().toString(36).slice(2)}` }
        : kit;
      existingIds.add(item.id);
      db.kits.save(item);
      return item;
    });
    setKits((current) => [...restored, ...current]);
    setSelected(restored[0]);
    setScreen("kit");
  };
  const restoreBackup = async ({ profile: importedProfile, kits: importedKits, activities: importedActivities = [] }) => {
    if (importedProfile) {
      db.profile.save(importedProfile);
      setProfile(importedProfile);
    }

    await importStudyKits(importedKits);
    const existingIds = new Set(activities.map((item) => item.id));
    importedActivities.forEach((item) => {
      if (existingIds.has(item.id)) return;
      existingIds.add(item.id);
      const saved = db.activity.add(item);
      setActivities((current) => [...current, saved]);
    });
  };
  const reset = () => {
    db.reset();
    setProfile(null);
    setKits([]);
    setActivities([]);
    setScreen("dashboard");
  };

  if (booting || (!fontsLoaded && !fontError)) return <Splash onComplete={finishSplash} />;
  if (loading) {
    return (
      <Screen theme={theme} scroll={false} safeBottom>
        <LoadingState theme={theme} />
      </Screen>
    );
  }
  if (!profile) return <Onboarding theme={theme} onComplete={completeOnboarding} />;
  if (screen === "kit" && selected) {
    return <StudyKit theme={theme} kit={selected} onNavigate={setScreen} onUpdate={updateKit} />;
  }
  if (screen === "create") {
    return <CreateKit theme={theme} onNavigate={setScreen} onCreated={createKit} />;
  }
  if (screen === "tools") {
    return (
      <Tools
        theme={theme}
        kits={kits}
        activities={activities}
        onUpdateKit={updateKit}
        onAddActivity={addActivity}
        onOpenKit={(kit) => { setSelected(kit); setScreen("kit"); }}
        onNavigate={setScreen}
      />
    );
  }
  if (screen === "settings") {
    return (
      <Settings
        theme={theme}
        profile={profile}
        kits={kits}
        activities={activities}
        onThemeChange={setThemeName}
        textScale={textScale}
        onTextScaleChange={setTextScale}
        highContrast={highContrast}
        onHighContrastChange={setHighContrast}
        onRestoreBackup={restoreBackup}
        onReset={reset}
        onNavigate={setScreen}
      />
    );
  }
  return (
    <Dashboard
      theme={theme}
      profile={profile}
      kits={kits}
      activities={activities}
      onNavigate={setScreen}
      onCreate={() => setScreen("create")}
      onDeleteKit={deleteKit}
      onOpenKit={(kit) => { setSelected(kit); setScreen("kit"); }}
      onImportKits={importStudyKits}
    />
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <KivoApp />
    </SafeAreaProvider>
  );
}
