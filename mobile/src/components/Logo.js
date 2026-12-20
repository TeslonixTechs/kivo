import React from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { font } from "../theme";

export default function Logo({ compact = false, color = "#0B0F24", size = 38 }) {
  return (
    <View style={styles.lockup} accessibilityLabel="Kivo">
      <Image
        source={require("../../assets/kivo-logo.png")}
        style={{ width: size, height: size }}
        resizeMode="contain"
      />
      {!compact && <Text style={[styles.text, { color }]}>Kivo</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  lockup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  text: {
    fontFamily: font.extrabold,
    fontSize: 21,
    letterSpacing: -0.4,
  },
});
