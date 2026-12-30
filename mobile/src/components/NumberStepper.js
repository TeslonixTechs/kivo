import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { ArrowDown, ArrowUp } from "lucide-react-native";
import { font, scaled } from "../theme";

export default function NumberStepper({
  theme,
  value,
  onChange,
  min,
  max,
  label,
  unit,
  disabled = false,
  large = false,
}) {
  const [draft, setDraft] = useState(String(value));

  useEffect(() => {
    setDraft(String(value));
  }, [value]);

  const commitDraft = () => {
    if (!draft.trim()) {
      setDraft(String(value));
      return;
    }
    const parsed = Number(draft);
    if (!Number.isInteger(parsed)) {
      setDraft(String(value));
      return;
    }
    const nextValue = Math.min(max, Math.max(min, parsed));
    setDraft(String(nextValue));
    onChange(nextValue);
  };

  const adjustValue = (change) => {
    const nextValue = Math.min(max, Math.max(min, value + change));
    setDraft(String(nextValue));
    onChange(nextValue);
  };

  const buttonStyle = (isDisabled, pressed) => [
    styles.button,
    large ? styles.largeButton : styles.smallButton,
    {
      backgroundColor: pressed
        ? (theme.dark ? "#29234F" : "#F4F0FF")
        : (theme.dark ? "#20294B" : "#FFFFFF"),
      borderColor: pressed
        ? (theme.dark ? "#8B5CF6" : "#7C3AED")
        : (theme.dark ? "#343B63" : "#E3E5EE"),
      opacity: isDisabled ? 0.5 : 1,
    },
  ];
  const iconColor = theme.dark ? "#C4B5FD" : "#6F3BE8";

  return (
    <View style={[styles.row, large && styles.largeRow]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Decrease ${label}`}
        disabled={disabled || value <= min}
        onPress={() => adjustValue(-1)}
        style={({ pressed }) => buttonStyle(disabled || value <= min, pressed)}
      >
        <ArrowDown size={18} color={iconColor} />
      </Pressable>
      <View style={styles.valueWrap}>
        <TextInput
          keyboardType="number-pad"
          value={draft}
          editable={!disabled}
          accessibilityLabel={label}
          onChangeText={(nextDraft) => {
            setDraft(nextDraft);
            const parsed = Number(nextDraft);
            if (Number.isInteger(parsed) && parsed >= min && parsed <= max) {
              onChange(parsed);
            }
          }}
          onBlur={commitDraft}
          style={[
            large ? styles.largeInput : styles.smallInput,
            large
              ? { color: theme.heading }
              : {
                  color: theme.heading,
                  backgroundColor: theme.inputBg,
                  borderColor: theme.dark ? "#343B63" : "#E3E5EE",
                },
            { fontSize: scaled(theme, large ? 64 : 15) },
          ]}
        />
        {unit ? (
          <Text
            style={[
              styles.unit,
              large && styles.largeUnit,
              {
                color: theme.dark ? "#C5CAE0" : "#858DA5",
                fontSize: scaled(theme, 11),
              },
            ]}
          >
            {large ? unit.toUpperCase() : unit}
          </Text>
        ) : null}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Increase ${label}`}
        disabled={disabled || value >= max}
        onPress={() => adjustValue(1)}
        style={({ pressed }) => buttonStyle(disabled || value >= max, pressed)}
      >
        <ArrowUp size={18} color={iconColor} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  largeRow: {
    gap: 16,
  },
  button: {
    borderWidth: 1,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  smallButton: {
    width: 38,
    height: 42,
  },
  largeButton: {
    width: 48,
    height: 48,
  },
  valueWrap: {
    alignItems: "center",
    justifyContent: "center",
    paddingTop: 5,
  },
  smallInput: {
    minWidth: 58,
    height: 48,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 6,
    textAlign: "center",
    fontFamily: font.semibold,
    fontVariant: ["tabular-nums"],
  },
  largeInput: {
    minWidth: 112,
    height: 78,
    textAlign: "center",
    fontFamily: font.extrabold,
    letterSpacing: -3,
    fontVariant: ["tabular-nums"],
    backgroundColor: "transparent",
  },
  unit: {
    marginTop: 4,
    fontFamily: font.bold,
  },
  largeUnit: {
    marginTop: -1,
    letterSpacing: 1.1,
  },
});
