import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Sparkles } from "lucide-react-native";
import { font, scaled } from "../theme";

export default function LoadingState({
  theme,
  label = "Loading your workspace",
  progress,
  progressNote = "",
}) {
  const [estimatedProgress, setEstimatedProgress] = useState(0);
  const hasReportedProgress = Number.isFinite(progress);
  const currentProgress = Math.max(
    0,
    Math.min(100, hasReportedProgress ? progress : estimatedProgress),
  );
  const currentProgressNote =
    progressNote || (hasReportedProgress ? "Progress" : "Estimated progress");

  const orbit = [
    useRef(new Animated.Value(0)).current,
    useRef(new Animated.Value(0)).current,
    useRef(new Animated.Value(0)).current,
  ];
  const spark = useRef(new Animated.Value(0)).current;
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (hasReportedProgress) return undefined;
    const interval = setInterval(() => {
      setEstimatedProgress((current) => Math.min(90, current + 1));
    }, 2000);
    return () => clearInterval(interval);
  }, [hasReportedProgress]);

  useEffect(() => {
    const orbitLoops = orbit.map((value, index) =>
      Animated.sequence([
        Animated.delay(index * 150),
        Animated.loop(
          Animated.sequence([
            Animated.timing(value, {
              toValue: 1,
              duration: 750,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: true,
            }),
            Animated.timing(value, {
              toValue: 0,
              duration: 750,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: true,
            }),
          ]),
        ),
      ]),
    );
    const sparkLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(spark, {
          toValue: 1,
          duration: 600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(spark, {
          toValue: 0,
          duration: 600,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 0.55,
          duration: 700,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 1,
          duration: 700,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    orbitLoops.forEach((loop) => loop.start());
    sparkLoop.start();
    pulseLoop.start();
    return () => {
      orbitLoops.forEach((loop) => loop.stop());
      sparkLoop.stop();
      pulseLoop.stop();
    };
  }, []);

  const ringColors = ["#7C3AED", "#00D4FF", "#A78BFA"];
  const baseAngles = [0, 45, 90];

  return (
    <View style={styles.root} accessibilityLiveRegion="polite">
      <View style={styles.loader}>
        {orbit.map((value, index) => (
          <Animated.View
            key={index}
            style={[
              styles.ring,
              {
                borderColor: ringColors[index],
                opacity: value.interpolate({ inputRange: [0, 1], outputRange: [1, 0.35] }),
                transform: [
                  {
                    rotate: value.interpolate({
                      inputRange: [0, 1],
                      outputRange: [`${baseAngles[index]}deg`, "180deg"],
                    }),
                  },
                  {
                    scale: value.interpolate({ inputRange: [0, 1], outputRange: [1, 0.72] }),
                  },
                ],
              },
            ]}
          />
        ))}
        <Animated.View
          style={{
            opacity: spark.interpolate({ inputRange: [0, 1], outputRange: [1, 0.6] }),
            transform: [
              { scale: spark.interpolate({ inputRange: [0, 1], outputRange: [1, 0.72] }) },
              { rotate: spark.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "18deg"] }) },
            ],
          }}
        >
          <Sparkles size={24} color="#7C3AED" />
        </Animated.View>
      </View>

      <Animated.Text
        style={[
          styles.label,
          {
            color: theme.dark ? "#A78BFA" : "#929BB5",
            fontSize: scaled(theme, 13),
            opacity: pulse,
          },
        ]}
      >
        {label}
      </Animated.Text>

      <View style={styles.progressWrap}>
        <View
          style={[
            styles.track,
            {
              backgroundColor: theme.dark ? "#20294B" : "#EEF0F7",
              borderColor: theme.dark ? "#343B63" : "#E1E4EE",
            },
          ]}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: currentProgress }}
        >
          <View style={[styles.fillWrap, { width: `${currentProgress}%` }]}>
            <LinearGradient
              colors={["#7C3AED", "#00D4FF"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.fill}
            />
          </View>
        </View>
        <View style={styles.caption}>
          <Text
            style={[
              styles.captionText,
              {
                color: theme.dark ? "#C5CAE0" : "#858DA5",
                fontSize: scaled(theme, 11),
              },
            ]}
          >
            {currentProgressNote}
          </Text>
          <Text
            style={[
              styles.captionPercent,
              {
                color: theme.dark ? "#C4B5FD" : "#6F3BE8",
                fontSize: scaled(theme, 12),
              },
            ]}
          >
            {currentProgress}%
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    minHeight: 280,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 24,
    paddingHorizontal: 12,
    gap: 18,
  },
  loader: {
    width: 72,
    height: 72,
    alignItems: "center",
    justifyContent: "center",
  },
  ring: {
    position: "absolute",
    width: 72,
    height: 72,
    borderWidth: 2,
    borderRadius: 18,
  },
  label: {
    fontFamily: font.bold,
    textAlign: "center",
  },
  progressWrap: {
    width: "100%",
    maxWidth: 340,
    gap: 8,
  },
  track: {
    height: 9,
    borderWidth: 1,
    borderRadius: 999,
    overflow: "hidden",
  },
  fillWrap: {
    height: "100%",
    borderRadius: 999,
    overflow: "hidden",
  },
  fill: {
    width: "100%",
    height: "100%",
  },
  caption: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  captionText: {
    fontFamily: font.regular,
  },
  captionPercent: {
    fontFamily: font.bold,
  },
});
