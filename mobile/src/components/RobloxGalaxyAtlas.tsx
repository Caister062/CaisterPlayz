import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  GestureResponderEvent,
  Image,
  LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  Line,
  Path,
  Polygon,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Beacon } from '../types';
import {
  COLORS,
  findNearestRobloxSector,
  formatCompactNumber,
  ROBLOX_SECTORS,
  SIGNAL_META,
} from '../theme/tokens';

interface Props {
  beacons: Beacon[];
  selectedPoint: { mapX: number; mapY: number; sectorId: string; sectorLabel: string } | null;
  onSelectPoint: (pt: { mapX: number; mapY: number; sectorId: string; sectorLabel: string }) => void;
  onSelectBeacon: (beacon: Beacon) => void;
}

const CONSTELLATION_EDGES: [number, number][] = [
  [0, 2],
  [1, 2],
  [3, 2],
  [4, 2],
  [5, 2],
  [0, 1],
  [3, 5],
  [4, 5],
  [0, 3],
  [1, 4],
];

export function RobloxGalaxyAtlas({
  beacons,
  selectedPoint,
  onSelectPoint,
  onSelectBeacon,
}: Props) {
  const [viewport, setViewport] = useState({ w: 420, h: 640 });
  const sweepAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const s = Animated.loop(
      Animated.timing(sweepAnim, {
        toValue: 1,
        duration: 9000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    const p = Animated.loop(
      Animated.timing(pulseAnim, {
        toValue: 1,
        duration: 1900,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      })
    );
    s.start();
    p.start();
    return () => {
      s.stop();
      p.stop();
    };
  }, [sweepAnim, pulseAnim]);

  const sweepRotate = sweepAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });
  const pulseScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.75, 2.2],
  });
  const pulseOpacity = pulseAnim.interpolate({
    inputRange: [0, 0.35, 1],
    outputRange: [0.85, 0.4, 0],
  });

  const stageSize = Math.max(300, Math.min(viewport.w - 12, viewport.h - 12, 1060));

  const stars = useMemo(() => {
    const arr: { x: number; y: number; r: number; o: number; color: string }[] = [];
    for (let i = 0; i < 64; i++) {
      const a = (i * 137.508 * Math.PI) / 180;
      const dist = 0.06 + ((i * 31) % 90) / 100;
      arr.push({
        x: 0.5 + Math.cos(a) * dist * 0.49,
        y: 0.5 + Math.sin(a) * dist * 0.49,
        r: (i % 3) * 0.7 + 0.8,
        o: 0.25 + ((i * 17) % 60) / 100,
        color: i % 5 === 0 ? '#FF1E56' : i % 7 === 0 ? '#00E5FF' : '#FFFFFF',
      });
    }
    return arr;
  }, []);

  const handleViewportLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) setViewport({ w: width, h: height });
  };

  const handleGalaxyPress = (e: GestureResponderEvent) => {
    const ne = e.nativeEvent as GestureResponderEvent['nativeEvent'] & {
      offsetX?: number;
      offsetY?: number;
      clientX?: number;
      clientY?: number;
    };
    let lx = typeof ne.locationX === 'number' && Number.isFinite(ne.locationX) ? ne.locationX : NaN;
    let ly = typeof ne.locationY === 'number' && Number.isFinite(ne.locationY) ? ne.locationY : NaN;
    if (!Number.isFinite(lx) && typeof ne.offsetX === 'number') lx = ne.offsetX;
    if (!Number.isFinite(ly) && typeof ne.offsetY === 'number') ly = ne.offsetY;
    const targetEl = e.currentTarget as unknown as { getBoundingClientRect?: () => { left: number; top: number } };
    if ((!Number.isFinite(lx) || !Number.isFinite(ly)) && typeof ne.clientX === 'number' && typeof targetEl?.getBoundingClientRect === 'function') {
      const rect = targetEl.getBoundingClientRect();
      lx = ne.clientX - rect.left;
      ly = (ne.clientY ?? 0) - rect.top;
    }
    const safeX = Number.isFinite(lx) ? lx : stageSize / 2;
    const safeY = Number.isFinite(ly) ? ly : stageSize / 2;
    const mapX = Math.max(0.06, Math.min(0.94, safeX / stageSize));
    const mapY = Math.max(0.06, Math.min(0.94, safeY / stageSize));
    const sector = findNearestRobloxSector(mapX, mapY);
    onSelectPoint({
      mapX,
      mapY,
      sectorId: sector.id,
      sectorLabel: sector.label,
    });
  };

  return (
    <View style={styles.fullBleed} onLayout={handleViewportLayout}>
      {/* Deep Hyper-Arcade Overdrive Nebula Background */}
      <LinearGradient
        colors={['#120218', '#09020F', '#030107']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      {/* 3D Perspective Synth-Grid Floor Backdrop */}
      <Svg
        width={viewport.w}
        height={viewport.h}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      >
        <Defs>
          <RadialGradient id="rbxNebula" cx="50%" cy="48%" r="55%">
            <Stop offset="0%" stopColor="#FF1E56" stopOpacity="0.24" />
            <Stop offset="50%" stopColor="#B829FF" stopOpacity="0.12" />
            <Stop offset="100%" stopColor="#030107" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Circle
          cx={viewport.w / 2}
          cy={viewport.h / 2}
          r={Math.max(viewport.w, viewport.h) * 0.56}
          fill="url(#rbxNebula)"
        />
        {/* Perspective horizon rays */}
        {[-0.6, -0.35, -0.15, 0, 0.15, 0.35, 0.6].map((offset, idx) => (
          <Line
            key={idx}
            x1={viewport.w / 2 + viewport.w * offset * 0.35}
            y1={viewport.h * 0.45}
            x2={viewport.w / 2 + viewport.w * offset * 1.4}
            y2={viewport.h}
            stroke="rgba(255, 30, 86, 0.12)"
            strokeWidth={1}
          />
        ))}
        {[0.56, 0.64, 0.74, 0.86, 0.96].map((y, idx) => (
          <Line
            key={`h-${idx}`}
            x1={0}
            y1={viewport.h * y}
            x2={viewport.w}
            y2={viewport.h * y}
            stroke="rgba(184, 41, 255, 0.13)"
            strokeWidth={1}
          />
        ))}
      </Svg>

      {/* Center Interactive Orbital Star-Map */}
      <View style={styles.stageCenter}>
        <View style={[styles.galaxyFrame, { width: stageSize, height: stageSize }]}>
          <Pressable onPress={handleGalaxyPress} style={StyleSheet.absoluteFill}>
            <Svg width={stageSize} height={stageSize} style={StyleSheet.absoluteFill} pointerEvents="none">
              <Defs>
                <RadialGradient id="innerWarp" cx="50%" cy="49%" r="52%">
                  <Stop offset="0%" stopColor="#4A044E" stopOpacity="0.65" />
                  <Stop offset="55%" stopColor="#190524" stopOpacity="0.88" />
                  <Stop offset="100%" stopColor="#05020A" stopOpacity="0.96" />
                </RadialGradient>
              </Defs>

              <Polygon
                points={`0,0 ${stageSize},0 ${stageSize},${stageSize} 0,${stageSize}`}
                fill="url(#innerWarp)"
              />

              {/* Concentric Orbital Rings */}
              {[0.17, 0.31, 0.44].map((r, i) => (
                <Circle
                  key={i}
                  cx={stageSize * 0.5}
                  cy={stageSize * 0.49}
                  r={stageSize * r}
                  stroke={i === 1 ? 'rgba(255, 30, 86, 0.36)' : 'rgba(184, 41, 255, 0.24)'}
                  strokeWidth={i === 1 ? 1.5 : 1}
                  strokeDasharray={i === 2 ? '8 6' : undefined}
                  fill="none"
                />
              ))}

              {/* Stars */}
              {stars.map((s, idx) => (
                <Circle
                  key={idx}
                  cx={s.x * stageSize}
                  cy={s.y * stageSize}
                  r={s.r}
                  fill={s.color}
                  opacity={s.o}
                />
              ))}

              {/* Glowing Warp Lanes */}
              {CONSTELLATION_EDGES.map(([a, b], idx) => {
                const sa = ROBLOX_SECTORS[a];
                const sb = ROBLOX_SECTORS[b];
                return (
                  <Line
                    key={idx}
                    x1={sa.x * stageSize}
                    y1={sa.y * stageSize}
                    x2={sb.x * stageSize}
                    y2={sb.y * stageSize}
                    stroke="rgba(255, 30, 86, 0.32)"
                    strokeWidth={1.3}
                  />
                );
              })}
            </Svg>

            {/* Continuous 360° Orbital Plasma Scanner */}
            <Animated.View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, { transform: [{ rotate: sweepRotate }] }]}
            >
              <Svg width={stageSize} height={stageSize}>
                <Defs>
                  <RadialGradient id="rbxSweep" cx="50%" cy="50%" r="50%">
                    <Stop offset="0%" stopColor="#FF1E56" stopOpacity="0.34" />
                    <Stop offset="100%" stopColor="#B829FF" stopOpacity="0.02" />
                  </RadialGradient>
                </Defs>
                <Path
                  d={`M ${stageSize / 2} ${stageSize / 2} L ${stageSize / 2} 0 A ${
                    stageSize / 2
                  } ${stageSize / 2} 0 0 1 ${stageSize * 0.85} ${stageSize * 0.15} Z`}
                  fill="url(#rbxSweep)"
                />
                <Line
                  x1={stageSize / 2}
                  y1={stageSize / 2}
                  x2={stageSize / 2}
                  y2={0}
                  stroke="#FF1E56"
                  strokeOpacity={0.85}
                  strokeWidth={1.8}
                />
              </Svg>
            </Animated.View>

            {/* 6 Interactive Angled Sector Warp Gates */}
            {ROBLOX_SECTORS.map((sec) => {
              const count = beacons.filter((b) => b.sectorId === sec.id).length;
              return (
                <Pressable
                  key={sec.id}
                  onPress={(ev) => {
                    ev.stopPropagation();
                    onSelectPoint({
                      mapX: sec.x,
                      mapY: sec.y,
                      sectorId: sec.id,
                      sectorLabel: sec.label,
                    });
                  }}
                  style={[
                    styles.sectorGate,
                    {
                      left: sec.x * stageSize - 52,
                      top: sec.y * stageSize - 26,
                    },
                  ]}
                >
                  <View style={[styles.gateHex, { borderColor: sec.color }]}>
                    <View style={[styles.gateCore, { backgroundColor: sec.color }]} />
                  </View>
                  <View style={[styles.gateLabelBox, { borderLeftColor: sec.color }]}>
                    <Text style={styles.gateCode}>{sec.code}</Text>
                    <Text style={styles.gateLabel} numberOfLines={1}>
                      {sec.label}
                    </Text>
                    {count > 0 && (
                      <Text style={[styles.gateLive, { color: sec.color }]}>
                        {count} LIVE
                      </Text>
                    )}
                  </View>
                </Pressable>
              );
            })}

            {/* Selected Target Lock */}
            {selectedPoint && (
              <View
                pointerEvents="none"
                style={[
                  styles.reticleBox,
                  {
                    left: selectedPoint.mapX * stageSize - 32,
                    top: selectedPoint.mapY * stageSize - 32,
                  },
                ]}
              >
                <Animated.View
                  style={[
                    styles.reticlePulse,
                    { transform: [{ scale: pulseScale }], opacity: pulseOpacity },
                  ]}
                />
                <View style={styles.reticleDiamond} />
                <View style={styles.reticleCore} />
              </View>
            )}

            {/* Real User-Deployed Roblox Beacons */}
            {beacons.map((b) => {
              const meta = SIGNAL_META[b.signalType] || SIGNAL_META.blox_showcase;
              const left = b.mapX * stageSize - 24;
              const top = b.mapY * stageSize - 24;
              return (
                <Pressable
                  key={b.id}
                  onPress={(ev) => {
                    ev.stopPropagation();
                    onSelectBeacon(b);
                  }}
                  style={[styles.beaconWrap, { left, top }]}
                >
                  <Animated.View
                    pointerEvents="none"
                    style={[
                      styles.beaconRipple,
                      {
                        borderColor: meta.color,
                        transform: [{ scale: pulseScale }],
                        opacity: pulseOpacity,
                      },
                    ]}
                  />
                  <View style={[styles.beaconPod, { borderColor: meta.color }]}>
                    {b.roblox?.gameIcon ? (
                      <Image source={{ uri: b.roblox.gameIcon }} style={styles.gameIcon} />
                    ) : (
                      <Ionicons name="cube" size={18} color={meta.color} />
                    )}
                  </View>
                  <View style={[styles.beaconTag, { backgroundColor: meta.color }]}>
                    <Text style={styles.beaconTagText}>
                      {b.roblox?.playing
                        ? formatCompactNumber(b.roblox.playing)
                        : `${b.squadMembers.length}/${b.squadMax}`}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </Pressable>

          {/* Tactical Corner Brackets */}
          <View pointerEvents="none" style={[styles.corner, styles.cTL]} />
          <View pointerEvents="none" style={[styles.corner, styles.cTR]} />
          <View pointerEvents="none" style={[styles.corner, styles.cBL]} />
          <View pointerEvents="none" style={[styles.corner, styles.cBR]} />
        </View>
      </View>

      {/* Right Telemetry Strip */}
      <View pointerEvents="none" style={styles.rightTelemetry}>
        <Text style={styles.teleLine}>ROBLOX MAP</Text>
        <Text style={styles.teleNum}>6 ZONES</Text>
        <Text style={[styles.teleLine, { color: COLORS.roblox }]}>
          {beacons.length} POSTS
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fullBleed: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  stageCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 52,
    paddingBottom: 92,
  },
  galaxyFrame: {
    position: 'relative',
    borderRadius: 10,
    overflow: 'hidden',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 30, 86, 0.5)',
    backgroundColor: '#05020A',
    shadowColor: '#FF1E56',
    shadowOpacity: 0.4,
    shadowRadius: 30,
    elevation: 16,
  },
  corner: {
    position: 'absolute',
    width: 18,
    height: 18,
    borderColor: COLORS.roblox,
  },
  cTL: { top: 6, left: 6, borderTopWidth: 3, borderLeftWidth: 3 },
  cTR: { top: 6, right: 6, borderTopWidth: 3, borderRightWidth: 3 },
  cBL: { bottom: 6, left: 6, borderBottomWidth: 3, borderLeftWidth: 3 },
  cBR: { bottom: 6, right: 6, borderBottomWidth: 3, borderRightWidth: 3 },
  sectorGate: {
    position: 'absolute',
    width: 104,
    alignItems: 'center',
    gap: 4,
  },
  gateHex: {
    width: 24,
    height: 24,
    borderRadius: 4,
    borderWidth: 2,
    backgroundColor: 'rgba(8, 2, 16, 0.92)',
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ rotate: '45deg' }],
  },
  gateCore: {
    width: 8,
    height: 8,
    borderRadius: 2,
  },
  gateLabelBox: {
    backgroundColor: 'rgba(5, 2, 10, 0.86)',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderLeftWidth: 2,
    alignItems: 'center',
  },
  gateCode: {
    color: COLORS.textDim,
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1.1,
  },
  gateLabel: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  gateLive: {
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  reticleBox: {
    position: 'absolute',
    width: 64,
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reticlePulse: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: COLORS.roblox,
  },
  reticleDiamond: {
    width: 34,
    height: 34,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: COLORS.roblox,
    backgroundColor: 'rgba(255, 30, 86, 0.16)',
    transform: [{ rotate: '45deg' }],
  },
  reticleCore: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.roblox,
  },
  beaconWrap: {
    position: 'absolute',
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  beaconRipple: {
    position: 'absolute',
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 2,
  },
  beaconPod: {
    width: 38,
    height: 38,
    borderRadius: 8,
    borderWidth: 2,
    backgroundColor: '#0A0212',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  gameIcon: {
    width: 34,
    height: 34,
    borderRadius: 6,
  },
  beaconTag: {
    position: 'absolute',
    bottom: -6,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 3,
    transform: [{ skewX: '-8deg' }],
  },
  beaconTagText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },
  rightTelemetry: {
    position: 'absolute',
    right: 12,
    top: '38%',
    alignItems: 'flex-end',
    gap: 3,
    backgroundColor: 'rgba(5, 2, 10, 0.78)',
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRightWidth: 2,
    borderColor: COLORS.roblox,
  },
  teleLine: {
    color: COLORS.textMuted,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  teleNum: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
});
