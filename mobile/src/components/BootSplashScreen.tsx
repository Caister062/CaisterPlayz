import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { COLORS } from '../theme/tokens';

interface Props {
  ready: boolean;
}

export function BootSplashScreen({ ready }: Props) {
  const [visible, setVisible] = useState(true);
  const [stepIdx, setStepIdx] = useState(0);

  const fadeAnim = useRef(new Animated.Value(1)).current;
  const spinAnim = useRef(new Animated.Value(0)).current;
  const barAnim = useRef(new Animated.Value(0.12)).current;
  const scaleAnim = useRef(new Animated.Value(0.92)).current;

  const STEPS = [
    'CONNECTING TO LIVE FORTNITE MAP...',
    'LOADING TODAY’S ITEM SHOP & ROBLOX...',
    'READY TO DROP',
  ];

  useEffect(() => {
    const spin = Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 2600,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    spin.start();

    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 6,
      tension: 60,
      useNativeDriver: true,
    }).start();

    const t1 = setTimeout(() => {
      setStepIdx(1);
      Animated.timing(barAnim, {
        toValue: 0.68,
        duration: 550,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start();
    }, 450);

    return () => {
      spin.stop();
      clearTimeout(t1);
    };
  }, [spinAnim, scaleAnim, barAnim]);

  useEffect(() => {
    if (!ready) return;
    const t2 = setTimeout(() => {
      setStepIdx(2);
      Animated.timing(barAnim, {
        toValue: 1,
        duration: 380,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }).start(() => {
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 360,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }).start(() => setVisible(false));
      });
    }, 950);
    return () => clearTimeout(t2);
  }, [ready, barAnim, fadeAnim]);

  if (!visible) return null;

  const rotate = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const barWidth = barAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['10%', '100%'],
  });

  return (
    <Animated.View style={[styles.overlay, { opacity: fadeAnim }]} pointerEvents="auto">
      {/* Corner Brackets */}
      <View style={[styles.corner, styles.cTL]} />
      <View style={[styles.corner, styles.cTR]} />
      <View style={[styles.corner, styles.cBL]} />
      <View style={[styles.corner, styles.cBR]} />

      <Animated.View style={[styles.center, { transform: [{ scale: scaleAnim }] }]}>
        {/* Rotating Tactical Ring + Skewed CP Emblem */}
        <View style={styles.ringWrap}>
          <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ rotate }] }]}>
            <Svg width={132} height={132}>
              <Circle
                cx={66}
                cy={66}
                r={58}
                stroke={COLORS.fortnite}
                strokeWidth={2.5}
                strokeDasharray="34 14 10 14"
                fill="none"
              />
              <Circle
                cx={66}
                cy={66}
                r={46}
                stroke="rgba(255, 30, 86, 0.55)"
                strokeWidth={1.5}
                strokeDasharray="16 12"
                fill="none"
              />
            </Svg>
          </Animated.View>

          <View style={styles.emblem}>
            <Text style={styles.emblemText}>CP</Text>
          </View>
        </View>

        <Text style={styles.brand}>CAISTERPLAYZ</Text>
        <Text style={styles.tagline}>FORTNITE & ROBLOX SOCIAL</Text>

        {/* Skewed Neon-Lime Progress Bar */}
        <View style={styles.barTrack}>
          <Animated.View style={[styles.barFill, { width: barWidth }]} />
        </View>

        <Text style={styles.stepText}>{STEPS[stepIdx]}</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#05070A',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 9999,
  },
  corner: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderColor: COLORS.fortnite,
  },
  cTL: { top: 24, left: 24, borderTopWidth: 3, borderLeftWidth: 3 },
  cTR: { top: 24, right: 24, borderTopWidth: 3, borderRightWidth: 3 },
  cBL: { bottom: 24, left: 24, borderBottomWidth: 3, borderLeftWidth: 3 },
  cBR: { bottom: 24, right: 24, borderBottomWidth: 3, borderRightWidth: 3 },
  center: {
    alignItems: 'center',
    width: '100%',
    maxWidth: 340,
    paddingHorizontal: 24,
  },
  ringWrap: {
    width: 132,
    height: 132,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 22,
  },
  emblem: {
    width: 66,
    height: 60,
    backgroundColor: COLORS.fortnite,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ skewX: '-12deg' }],
  },
  emblemText: {
    color: '#05070A',
    fontSize: 28,
    fontWeight: '900',
    fontStyle: 'italic',
    transform: [{ skewX: '12deg' }],
  },
  brand: {
    color: '#FFFFFF',
    fontSize: 32,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 2.4,
  },
  tagline: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 2.2,
    marginTop: 4,
    marginBottom: 26,
  },
  barTrack: {
    width: '100%',
    height: 7,
    backgroundColor: '#131A24',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    overflow: 'hidden',
    transform: [{ skewX: '-14deg' }],
  },
  barFill: {
    height: '100%',
    backgroundColor: COLORS.fortnite,
  },
  stepText: {
    color: COLORS.fortnite,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.4,
    marginTop: 12,
  },
});
