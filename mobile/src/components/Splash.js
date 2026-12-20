import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { LinearGradient } from "expo-linear-gradient";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const useShape = (initialX, initialY) => {
  const shape = useRef(null);
  if (!shape.current) {
    shape.current = {
      x: new Animated.Value(initialX),
      y: new Animated.Value(initialY),
      opacity: new Animated.Value(0),
      rotation: new Animated.Value(0),
    };
  }
  return shape.current;
};

const animateShape = (shape, {
  duration,
  delay = 0,
  opacityDuration,
  rotationTo = 0,
}) => {
  const movement = Animated.parallel([
    Animated.timing(shape.x, {
      toValue: 0,
      duration,
      delay,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: true,
    }),
    Animated.timing(shape.y, {
      toValue: 0,
      duration,
      delay,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: true,
    }),
    Animated.timing(shape.opacity, {
      toValue: 1,
      duration: opacityDuration,
      delay,
      easing: Easing.linear,
      useNativeDriver: true,
    }),
    Animated.timing(shape.rotation, {
      toValue: rotationTo,
      duration,
      delay,
      easing: Easing.inOut(Easing.ease),
      useNativeDriver: true,
    }),
  ]);
  return movement;
};

export default function Splash({ onComplete }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const availableHeight = height - insets.top - insets.bottom;
  const centerY = insets.top + availableHeight / 2;
  const spreadX = Math.min(Math.max(width * 0.36, 128), Math.max(128, width / 2 - 34));
  const spreadYTop = Math.min(Math.max(availableHeight * 0.23, 155), Math.max(155, availableHeight / 2 - 44));
  const spreadYBottom = Math.min(Math.max(availableHeight * 0.24, 165), Math.max(165, availableHeight / 2 - 44));
  const [phase, setPhase] = useState("motion");
  const shapeOne = useShape(-width * 0.7, -availableHeight * 0.35);
  const shapeTwo = useShape(width * 0.7, -availableHeight * 0.45);
  const shapeThree = useShape(width * 0.6, availableHeight * 0.5);
  const shapeFour = useShape(-width * 0.55, availableHeight * 0.45);
  const burstScale = useRef(new Animated.Value(1)).current;
  const burstOpacity = useRef(new Animated.Value(0)).current;
  const brandOpacity = useRef(new Animated.Value(0)).current;
  const brandScale = useRef(new Animated.Value(0.78)).current;
  const dotValues = useRef([
    { translateY: new Animated.Value(0), scale: new Animated.Value(0.72), opacity: new Animated.Value(0.45) },
    { translateY: new Animated.Value(0), scale: new Animated.Value(0.72), opacity: new Animated.Value(0.45) },
    { translateY: new Animated.Value(0), scale: new Animated.Value(0.72), opacity: new Animated.Value(0.45) },
  ]).current;

  useEffect(() => {
    const burst = setTimeout(() => setPhase("burst"), 1500);
    const reveal = setTimeout(() => setPhase("reveal"), 2200);
    const finish = setTimeout(onComplete, 5000);
    return () => [burst, reveal, finish].forEach(clearTimeout);
  }, [onComplete]);

  useEffect(() => {
    const animations = [
      animateShape(shapeOne, {
        duration: 1500,
        opacityDuration: 975,
        rotationTo: 360,
      }),
      animateShape(shapeTwo, {
        duration: 1500,
        delay: 80,
        opacityDuration: 1500,
      }),
      animateShape(shapeThree, {
        duration: 1500,
        delay: 160,
        opacityDuration: 1500,
        rotationTo: 270,
      }),
      animateShape(shapeFour, {
        duration: 1500,
        delay: 240,
        opacityDuration: 1500,
      }),
    ];
    animations.forEach((animation) => animation.start());
    return () => animations.forEach((animation) => animation.stop());
  }, [shapeOne, shapeTwo, shapeThree, shapeFour]);

  useEffect(() => {
    if (phase !== "burst") return;
    burstOpacity.setValue(1);
    burstScale.setValue(1);
    const animation = Animated.parallel([
      Animated.timing(burstOpacity, {
        toValue: 0,
        duration: 700,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(burstScale, {
        toValue: 18,
        duration: 700,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(shapeOne.x, {
        toValue: -spreadX,
        duration: 650,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(shapeOne.y, {
        toValue: -spreadYTop,
        duration: 650,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(shapeTwo.x, {
        toValue: spreadX,
        duration: 650,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(shapeTwo.y, {
        toValue: -spreadYTop + 10,
        duration: 650,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(shapeThree.x, {
        toValue: spreadX,
        duration: 650,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(shapeThree.y, {
        toValue: spreadYBottom,
        duration: 650,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(shapeFour.x, {
        toValue: -spreadX,
        duration: 650,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(shapeFour.y, {
        toValue: spreadYBottom - 8,
        duration: 650,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [phase, burstOpacity, burstScale, shapeOne, shapeTwo, shapeThree, shapeFour, spreadX, spreadYTop, spreadYBottom]);

  useEffect(() => {
    if (phase !== "reveal") return;
    Animated.parallel([
      Animated.timing(brandOpacity, {
        toValue: 1,
        duration: 650,
        easing: Easing.bezier(0.2, 0.8, 0.2, 1),
        useNativeDriver: true,
      }),
      Animated.timing(brandScale, {
        toValue: 1,
        duration: 650,
        easing: Easing.bezier(0.2, 0.8, 0.2, 1),
        useNativeDriver: true,
      }),
    ]).start();
  }, [phase, brandOpacity, brandScale]);

  useEffect(() => {
    const loops = dotValues.map((dot, index) => {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.parallel([
            Animated.timing(dot.translateY, {
              toValue: -7,
              duration: 500,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: true,
            }),
            Animated.timing(dot.scale, {
              toValue: 1,
              duration: 500,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: true,
            }),
            Animated.timing(dot.opacity, {
              toValue: 1,
              duration: 500,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: true,
            }),
          ]),
          Animated.parallel([
            Animated.timing(dot.translateY, {
              toValue: 0,
              duration: 500,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: true,
            }),
            Animated.timing(dot.scale, {
              toValue: 0.72,
              duration: 500,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: true,
            }),
            Animated.timing(dot.opacity, {
              toValue: 0.45,
              duration: 500,
              easing: Easing.inOut(Easing.ease),
              useNativeDriver: true,
            }),
          ]),
        ]),
      );
      return Animated.sequence([Animated.delay(index * 120), pulse]);
    });
    loops.forEach((loop) => loop.start());
    return () => loops.forEach((loop) => loop.stop());
  }, [dotValues]);

  const shapeStyle = (shape, size, style) => ({
    position: "absolute",
    left: width / 2 - size / 2,
    top: centerY - size / 2,
    width: size,
    height: size,
    opacity: shape.opacity,
    transform: [
      { translateX: shape.x },
      { translateY: shape.y },
      {
        rotate: shape.rotation.interpolate({
          inputRange: [0, 360],
          outputRange: ["0deg", "360deg"],
        }),
      },
    ],
    ...style,
  });

  return (
    <>
      <StatusBar style="light" />
      <LinearGradient
        colors={["#0B0F24", "#171D38"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.splash,
          {
            paddingTop: insets.top,
            paddingBottom: insets.bottom,
          },
        ]}
      >
      <Animated.View style={shapeStyle(shapeOne, 30, styles.shapeOne)} />
      <Animated.View style={shapeStyle(shapeTwo, 30, styles.shapeTwo)} />
      <Animated.View style={shapeStyle(shapeThree, 30, styles.shapeThree)} />
      <Animated.View style={shapeStyle(shapeFour, 16, styles.shapeFour)} />
      <Animated.View
        style={[
          styles.burst,
          {
            opacity: burstOpacity,
            transform: [{ scale: burstScale }],
          },
        ]}
      />
      <Animated.View
        style={[
          styles.brand,
          {
            opacity: brandOpacity,
            transform: [{ scale: brandScale }],
          },
        ]}
      >
        <Image
          source={require("../../assets/kivo-logo.png")}
          style={styles.logo}
          resizeMode="contain"
          accessibilityLabel="Kivo"
        />
        <Text style={styles.title}>Kivo</Text>
        <Text style={styles.tagline}>Learn deeply. Remember longer.</Text>
        <View style={styles.loading} accessibilityLabel="Loading Kivo">
          {dotValues.map((dot, index) => (
            <Animated.View
              key={index}
              style={[
                styles.dot,
                index === 1 && styles.dotViolet,
                index === 2 && styles.dotSoftViolet,
                {
                  opacity: dot.opacity,
                  transform: [
                    { translateY: dot.translateY },
                    { scale: dot.scale },
                  ],
                },
              ]}
            />
          ))}
        </View>
      </Animated.View>
      </LinearGradient>
    </>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  shapeOne: {
    borderWidth: 2,
    borderColor: "#00D4FF",
    borderRadius: 8,
  },
  shapeTwo: {
    borderWidth: 2,
    borderColor: "#00D4FF",
    borderRadius: 15,
  },
  shapeThree: {
    backgroundColor: "#7C3AED",
    borderWidth: 2,
    borderColor: "#00D4FF",
    borderRadius: 8,
  },
  shapeFour: {
    borderWidth: 2,
    borderColor: "#A78BFA",
    borderRadius: 8,
  },
  burst: {
    position: "absolute",
    width: 20,
    height: 20,
    borderWidth: 2,
    borderColor: "#00D4FF",
    borderRadius: 10,
  },
  brand: {
    alignItems: "center",
    zIndex: 2,
    paddingHorizontal: 24,
  },
  logo: {
    width: 86,
    height: 86,
    shadowColor: "#7C3AED",
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.45,
    shadowRadius: 35,
  },
  title: {
    color: "#FFFFFF",
    fontFamily: "Inter_700Bold",
    fontSize: 48,
    lineHeight: 50,
    letterSpacing: -1.92,
    marginTop: 12,
    marginBottom: 8,
  },
  tagline: {
    color: "#A78BFA",
    fontFamily: "Inter_400Regular",
    fontSize: 12,
    letterSpacing: 0.96,
  },
  loading: {
    height: 18,
    marginTop: 24,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#00D4FF",
    shadowColor: "#00D4FF",
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.75,
    shadowRadius: 8,
  },
  dotViolet: {
    backgroundColor: "#7C3AED",
    shadowColor: "#7C3AED",
  },
  dotSoftViolet: {
    backgroundColor: "#A78BFA",
    shadowColor: "#A78BFA",
  },
});
