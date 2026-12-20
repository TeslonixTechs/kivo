import React, { useState } from "react";
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  BookOpen,
  FolderOpen,
  LayoutDashboard,
  Settings,
  Wrench,
} from "lucide-react-native";
import LoadingState from "./LoadingState";
import { font, radius, scaled } from "../theme";

export { LoadingState };

export const Screen = ({
  theme,
  children,
  scroll = true,
  style,
  safeBottom = true,
  hasNav = false,
  scrollRef,
}) => {
  const insets = useSafeAreaInsets();
  const bottomPad = hasNav
    ? 92 + insets.bottom
    : (safeBottom ? insets.bottom : 0) + 28;
  const content = (
    <View
      style={[
        styles.screen,
        {
          paddingTop: insets.top + 22,
          paddingBottom: bottomPad,
        },
        style,
      ]}
    >
      {children}
    </View>
  );

  const body = scroll ? (
    <ScrollView
      ref={scrollRef}
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {content}
    </ScrollView>
  ) : content;

  if (theme.dark) {
    return (
      <LinearGradient
        colors={["#0B0F24", "#171D38"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={{ flex: 1 }}
      >
        <StatusBar style="light" />
        {body}
      </LinearGradient>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <StatusBar style="dark" />
      {body}
    </View>
  );
};

export const Card = ({ theme, children, style }) => (
  <View
    style={[
      styles.card,
      theme.shadow,
      {
        backgroundColor: theme.surface,
        borderColor: theme.cardBorder,
      },
      style,
    ]}
  >
    {children}
  </View>
);

export const Eyebrow = ({ theme, children, style }) => (
  <Text
    style={[
      styles.eyebrow,
      { color: theme.eyebrow, fontSize: scaled(theme, 10) },
      style,
    ]}
  >
    {children}
  </Text>
);

export const Heading = ({ theme, children, size = 30, style }) => (
  <Text
    style={[
      styles.heading,
      { color: theme.heading, fontSize: scaled(theme, size) },
      style,
    ]}
  >
    {children}
  </Text>
);

export const Body = ({ theme, children, style }) => (
  <Text
    style={[
      styles.body,
      {
        color: theme.muted,
        fontSize: scaled(theme, 14),
        lineHeight: scaled(theme, 22),
      },
      style,
    ]}
  >
    {children}
  </Text>
);

export const PrimaryButton = ({
  theme,
  title,
  onPress,
  disabled,
  style,
  textColor = "#FFFFFF",
  leftIcon,
  rightIcon,
  textStyle,
}) => (
  <Pressable
    accessibilityRole="button"
    disabled={disabled}
    onPress={onPress}
    style={({ pressed }) => [
      styles.button,
      styles.primaryShadow,
      {
        backgroundColor: theme.primary,
        opacity: disabled ? (theme.dark ? 0.72 : 0.45) : pressed ? 0.88 : 1,
      },
      style,
    ]}
  >
    {leftIcon}
    <Text
      style={[
        styles.buttonText,
        {
          color: disabled && theme.dark ? "#F3EDFF" : textColor,
          fontSize: scaled(theme, 13),
        },
        textStyle,
      ]}
    >
      {title}
    </Text>
    {rightIcon}
  </Pressable>
);

export const SecondaryButton = ({
  theme,
  title,
  onPress,
  disabled,
  style,
  leftIcon,
  rightIcon,
  textStyle,
}) => (
  <Pressable
    accessibilityRole="button"
    disabled={disabled}
    onPress={onPress}
    style={({ pressed }) => [
      styles.secondary,
      {
        borderColor: pressed ? "#8B5CF6" : theme.border,
        backgroundColor: theme.dark ? "#20294B" : "#FFFFFF",
        opacity: disabled ? 0.5 : pressed ? 0.88 : 1,
      },
      style,
    ]}
  >
    {leftIcon}
    <Text
      style={[
        styles.secondaryText,
        {
          color: theme.dark ? "#E3E7F7" : "#0B0F24",
          fontSize: scaled(theme, 13),
        },
        textStyle,
      ]}
    >
      {title}
    </Text>
    {rightIcon}
  </Pressable>
);

export const TextField = ({
  theme,
  label,
  value,
  onChangeText,
  placeholder,
  multiline,
  autoFocus,
  style,
  inputStyle,
}) => {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[styles.field, style]}>
      {label ? (
        <Text
          style={[
            styles.label,
            { color: theme.text, fontSize: scaled(theme, 12) },
          ]}
        >
          {label}
        </Text>
      ) : null}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.placeholder}
        multiline={multiline}
        autoFocus={autoFocus}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        selectionColor="#7C3AED"
        style={[
          styles.input,
          {
            color: theme.text,
            backgroundColor: theme.inputBg,
            borderColor: focused ? "#7C3AED" : theme.inputBorder,
            fontSize: scaled(theme, 14),
            minHeight: multiline ? 120 : 52,
            textAlignVertical: multiline ? "top" : "center",
          },
          inputStyle,
        ]}
      />
    </View>
  );
};

export const EmptyState = ({ theme, icon, title, body, action }) => (
  <Card theme={theme} style={styles.empty}>
    {icon || <FolderOpen size={28} color="#7C3AED" />}
    <Heading theme={theme} size={22} style={styles.emptyHeading}>{title}</Heading>
    <Body theme={theme} style={styles.emptyBody}>{body}</Body>
    {action}
  </Card>
);

export const AppShell = ({ theme, page, onNavigate, children }) => {
  const insets = useSafeAreaInsets();
  const items = [
    ["dashboard", LayoutDashboard, "Home"],
    ["kits", BookOpen, "Study kits"],
    ["tools", Wrench, "Tools"],
    ["settings", Settings, "Settings"],
  ];
  return (
    <View style={{ flex: 1, backgroundColor: theme.background }}>
      <View style={{ flex: 1 }}>{children}</View>
      <View
        style={[
          styles.floatingNav,
          {
            backgroundColor: "#0B0F24",
            bottom: Math.max(10, insets.bottom),
          },
        ]}
      >
        {items.map(([id, Icon, label]) => {
          const active = page === id;
          const color = active ? "#00D4FF" : "#929BB5";
          return (
            <Pressable
              key={id}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => onNavigate(id)}
              style={styles.navItem}
            >
              <Icon size={20} color={color} />
              <Text
                numberOfLines={1}
                style={[
                  styles.navText,
                  { color, fontSize: scaled(theme, 9) },
                ]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  screen: {
    flexGrow: 1,
    paddingHorizontal: 18,
  },
  scroll: {
    flexGrow: 1,
  },
  card: {
    borderWidth: 1,
    borderRadius: radius.lg,
    padding: 20,
  },
  eyebrow: {
    fontFamily: font.extrabold,
    letterSpacing: 1.6,
    textTransform: "uppercase",
  },
  heading: {
    fontFamily: font.editorial,
    fontWeight: "700",
    letterSpacing: -0.5,
    marginVertical: 6,
  },
  body: {
    fontFamily: font.regular,
  },
  button: {
    minHeight: 46,
    borderRadius: radius.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 18,
  },
  primaryShadow: {
    shadowColor: "#7C3AED",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.22,
    shadowRadius: 18,
    elevation: 4,
  },
  buttonText: {
    fontFamily: font.bold,
  },
  secondary: {
    minHeight: 46,
    borderWidth: 1,
    borderRadius: radius.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 16,
  },
  secondaryText: {
    fontFamily: font.bold,
  },
  field: {
    marginBottom: 14,
  },
  label: {
    fontFamily: font.extrabold,
    marginBottom: 7,
  },
  input: {
    fontFamily: font.regular,
    borderWidth: 1,
    borderRadius: 13,
    paddingHorizontal: 15,
    paddingVertical: 12,
  },
  empty: {
    alignItems: "center",
    gap: 6,
    marginTop: 14,
    borderStyle: "dashed",
  },
  emptyHeading: {
    textAlign: "center",
    marginBottom: 0,
  },
  emptyBody: {
    textAlign: "center",
    marginBottom: 8,
  },
  floatingNav: {
    position: "absolute",
    left: 12,
    right: 12,
    height: 62,
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "stretch",
    shadowColor: "#0B0F24",
    shadowOffset: { width: 0, height: 15 },
    shadowOpacity: 0.28,
    shadowRadius: 28,
    elevation: 14,
  },
  navItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    paddingHorizontal: 2,
  },
  navText: {
    fontFamily: font.semibold,
    lineHeight: 11,
  },
});
