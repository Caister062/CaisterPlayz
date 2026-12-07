import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
import Svg, { Circle, Defs, Line, Path, RadialGradient, Stop } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Beacon, FortniteMapData, FortnitePoi } from '../types';
import { COLORS, SIGNAL_META } from '../theme/tokens';

interface Props {
  mapData: FortniteMapData | null;
  loading: boolean;
  error: string | null;
  beacons: Beacon[];
  selectedPoint: { mapX: number; mapY: number; sectorId: string; sectorLabel: string } | null;
  onSelectPoint: (pt: { mapX: number; mapY: number; sectorId: string; sectorLabel: string }) => void;
  onSelectBeacon: (beacon: Beacon) => void;
  onRetry: () => void;
}

function findNearestPoi(pois: FortnitePoi[], mapX: number, mapY: number): FortnitePoi | null {
  if (!pois.length) return null;
  let best = pois[0];
  let bestDist = Infinity;
  for (const poi of pois) {
    const d = Math.hypot(poi.mapX - mapX, poi.mapY - mapY);
    if (d < bestDist) {
      bestDist = d;
      best = poi;
    }
  }
  return best;
}

const ZOOM_LEVELS = [1, 1.35, 1.75];

export function FortniteAtlasMap({
  mapData,
  loading,
  error,
  beacons,
  selectedPoint,
  onSelectPoint,
  onSelectBeacon,
  onRetry,
}: Props) {
  const [viewport, setViewport] = useState({ w: 600, h: 640 });
  const [showPoiLabels, setShowPoiLabels] = useState(true);
  const [showPoiBlips, setShowPoiBlips] = useState(true);
  const [showSweep, setShowSweep] = useState(true);
  const [zoomIdx, setZoomIdx] = useState(0);

  const sweepAnim = useRef(new Animated.Value(0)).current;
  const counterRingAnim = useRef(new Animated.Value(0)).current;
  const scanlineAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const sweepLoop = Animated.loop(
      Animated.timing(sweepAnim, {
        toValue: 1,
        duration: 6500,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    const counterLoop = Animated.loop(
      Animated.timing(counterRingAnim, {
        toValue: 1,
        duration: 28000,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    const scanLoop = Animated.loop(
      Animated.timing(scanlineAnim, {
        toValue: 1,
        duration: 4200,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
      })
    );
    const pulseLoop = Animated.loop(
      Animated.timing(pulseAnim, {
        toValue: 1,
        duration: 1600,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      })
    );
    sweepLoop.start();
    counterLoop.start();
    scanLoop.start();
    pulseLoop.start();
    return () => {
      sweepLoop.stop();
      counterLoop.stop();
      scanLoop.stop();
      pulseLoop.stop();
    };
  }, [sweepAnim, counterRingAnim, scanlineAnim, pulseAnim]);

  const sweepRotate = sweepAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });
  const counterRotate = counterRingAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['360deg', '0deg'],
  });
  const pulseScale = pulseAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0.65, 2.5],
  });
  const pulseOpacity = pulseAnim.interpolate({
    inputRange: [0, 0.35, 1],
    outputRange: [0.9, 0.4, 0],
  });

  const zoom = ZOOM_LEVELS[zoomIdx];
  const baseMapSize = Math.min(viewport.w - 24, viewport.h - 28, 760);
  const mapSize = Math.max(280, baseMapSize * zoom);

  const scanY = scanlineAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, mapSize],
  });

  const imageUri = useMemo(() => {
    if (!mapData) return '';
    return showPoiLabels ? mapData.images.pois : mapData.images.blank;
  }, [mapData, showPoiLabels]);

  const handleViewportLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && height > 0) setViewport({ w: width, h: height });
  };

  const handleMapPress = (e: GestureResponderEvent) => {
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
    const targetEl = e.currentTarget as unknown as {
      getBoundingClientRect?: () => { left: number; top: number };
    };
    if (
      (!Number.isFinite(lx) || !Number.isFinite(ly)) &&
      typeof ne.clientX === 'number' &&
      typeof targetEl?.getBoundingClientRect === 'function'
    ) {
      const rect = targetEl.getBoundingClientRect();
      lx = ne.clientX - rect.left;
      ly = (ne.clientY ?? 0) - rect.top;
    }
    const safeX = Number.isFinite(lx) ? lx : mapSize / 2;
    const safeY = Number.isFinite(ly) ? ly : mapSize / 2;
    const mapX = Math.max(0.05, Math.min(0.95, safeX / mapSize));
    const mapY = Math.max(0.05, Math.min(0.95, safeY / mapSize));
    const nearest = findNearestPoi(mapData?.pois || [], mapX, mapY);
    onSelectPoint({
      mapX,
      mapY,
      sectorId: nearest?.id || 'custom_drop',
      sectorLabel: nearest
        ? nearest.name.toUpperCase()
        : `SECTOR ${(mapX * 100).toFixed(0)}-${(mapY * 100).toFixed(0)}`,
    });
  };

  return (
    <View style={styles.fullBleed} onLayout={handleViewportLayout}>
      {/* Full-bleed blurred atmospheric mirror of the LIVE Fortnite Island */}
      {!!imageUri && (
        <Image
          source={{ uri: imageUri }}
          style={[StyleSheet.absoluteFill, { opacity: 0.22 }]}
          blurRadius={26}
          resizeMode="cover"
        />
      )}
      <LinearGradient
        colors={['rgba(2, 6, 14, 0.82)', 'rgba(4, 14, 28, 0.65)', 'rgba(2, 4, 8, 0.94)']}
        style={StyleSheet.absoluteFill}
      />

      {loading && !mapData ? (
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={COLORS.fortnite} />
          <Text style={styles.stateTitle}>Loading live Fortnite map...</Text>
        </View>
      ) : error && !mapData ? (
        <View style={styles.centerState}>
          <Ionicons name="cloud-offline" size={38} color={COLORS.danger} />
          <Text style={styles.errorText}>{error}</Text>
          <Pressable style={styles.retryBtn} onPress={onRetry}>
            <Text style={styles.retryText}>TRY AGAIN</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.stageCenter}>
          {/* Main Island Map Frame */}
          <View style={[styles.mapFrame, { width: mapSize, height: mapSize }]}>
            <Pressable onPress={handleMapPress} style={StyleSheet.absoluteFill}>
              {!!imageUri && (
                <Image
                  source={{ uri: imageUri }}
                  style={styles.mapImage}
                  resizeMode="cover"
                />
              )}

              {/* Counter-Rotating Outer Tactical Storm Ring */}
              <Animated.View
                pointerEvents="none"
                style={[StyleSheet.absoluteFill, { transform: [{ rotate: counterRotate }] }]}
              >
                <Svg width={mapSize} height={mapSize}>
                  <Circle
                    cx={mapSize / 2}
                    cy={mapSize / 2}
                    r={mapSize * 0.45}
                    stroke="rgba(217, 255, 0, 0.55)"
                    strokeWidth={1.6}
                    strokeDasharray="14 8 3 8"
                    fill="none"
                  />
                  <Circle
                    cx={mapSize / 2}
                    cy={mapSize / 2}
                    r={mapSize * 0.29}
                    stroke="rgba(0, 178, 255, 0.45)"
                    strokeWidth={1.2}
                    strokeDasharray="6 6"
                    fill="none"
                  />
                </Svg>
              </Animated.View>

              {/* Battle-Bus Flight Trajectory + Crosshair Axes */}
              <Svg
                width={mapSize}
                height={mapSize}
                style={StyleSheet.absoluteFill}
                pointerEvents="none"
              >
                <Line
                  x1={mapSize * 0.08}
                  y1={mapSize * 0.86}
                  x2={mapSize * 0.92}
                  y2={mapSize * 0.14}
                  stroke="#00B2FF"
                  strokeOpacity={0.7}
                  strokeWidth={2}
                  strokeDasharray="8 6"
                />
                <Circle cx={mapSize * 0.08} cy={mapSize * 0.86} r={5} fill="#00B2FF" />
                <Circle cx={mapSize * 0.92} cy={mapSize * 0.14} r={5} fill="#D9FF00" />
                <Line
                  x1={mapSize / 2}
                  y1={0}
                  x2={mapSize / 2}
                  y2={mapSize}
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth={1}
                />
                <Line
                  x1={0}
                  y1={mapSize / 2}
                  x2={mapSize}
                  y2={mapSize / 2}
                  stroke="rgba(255,255,255,0.12)"
                  strokeWidth={1}
                />
              </Svg>

              {/* Animated 360° Live Radar Sweep Cone */}
              {showSweep && (
                <Animated.View
                  pointerEvents="none"
                  style={[StyleSheet.absoluteFill, { transform: [{ rotate: sweepRotate }] }]}
                >
                  <Svg width={mapSize} height={mapSize}>
                    <Defs>
                      <RadialGradient id="sweepGrad" cx="50%" cy="50%" r="50%">
                        <Stop offset="0%" stopColor="#D9FF00" stopOpacity="0.34" />
                        <Stop offset="100%" stopColor="#00B2FF" stopOpacity="0.02" />
                      </RadialGradient>
                    </Defs>
                    <Path
                      d={`M ${mapSize / 2} ${mapSize / 2} L ${mapSize / 2} 0 A ${mapSize / 2} ${
                        mapSize / 2
                      } 0 0 1 ${mapSize * 0.85} ${mapSize * 0.15} Z`}
                      fill="url(#sweepGrad)"
                    />
                    <Line
                      x1={mapSize / 2}
                      y1={mapSize / 2}
                      x2={mapSize / 2}
                      y2={0}
                      stroke="#D9FF00"
                      strokeOpacity={0.85}
                      strokeWidth={2}
                    />
                  </Svg>
                </Animated.View>
              )}

              {/* Animated Vertical Laser Scanline */}
              {showSweep && (
                <Animated.View
                  pointerEvents="none"
                  style={[
                    styles.laserLine,
                    { transform: [{ translateY: scanY }] },
                  ]}
                />
              )}

              {/* Live Clickable Real POI Radar Blips (all 42 real POIs) */}
              {showPoiBlips &&
                (mapData?.pois || []).map((poi) => (
                  <Pressable
                    key={poi.id}
                    onPress={(ev) => {
                      ev.stopPropagation();
                      onSelectPoint({
                        mapX: poi.mapX,
                        mapY: poi.mapY,
                        sectorId: poi.id,
                        sectorLabel: poi.name.toUpperCase(),
                      });
                    }}
                    style={[
                      styles.poiBlip,
                      {
                        left: poi.mapX * mapSize - 5,
                        top: poi.mapY * mapSize - 5,
                      },
                    ]}
                  />
                ))}

              {/* Selected Drop Target Lock Crosshair */}
              {selectedPoint && (
                <View
                  pointerEvents="none"
                  style={[
                    styles.reticleBox,
                    {
                      left: selectedPoint.mapX * mapSize - 34,
                      top: selectedPoint.mapY * mapSize - 34,
                    },
                  ]}
                >
                  <Animated.View
                    style={[
                      styles.reticlePulse,
                      {
                        transform: [{ scale: pulseScale }],
                        opacity: pulseOpacity,
                      },
                    ]}
                  />
                  <View style={styles.reticleRing} />
                  <View style={styles.reticleCore} />
                  <View style={styles.reticleTag}>
                    <Text style={styles.reticleTagText} numberOfLines={1}>
                      {selectedPoint.sectorLabel}
                    </Text>
                  </View>
                </View>
              )}

              {/* Real User-Deployed Beacons */}
              {beacons.map((b) => {
                const meta = SIGNAL_META[b.signalType] || SIGNAL_META.squad_call;
                const left = b.mapX * mapSize - 22;
                const top = b.mapY * mapSize - 22;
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
                    <View style={[styles.beaconDiamond, { borderColor: meta.color }]}>
                      {b.fortnite?.cosmeticImage ? (
                        <Image
                          source={{ uri: b.fortnite.cosmeticImage }}
                          style={styles.beaconImg}
                        />
                      ) : (
                        <Ionicons
                          name={meta.icon as keyof typeof Ionicons.glyphMap}
                          size={16}
                          color={meta.color}
                        />
                      )}
                    </View>
                    <View style={[styles.beaconTag, { backgroundColor: meta.color }]}>
                      <Text style={styles.beaconTagText}>
                        {b.squadMembers.length}/{b.squadMax}
                      </Text>
                    </View>
                  </Pressable>
                );
              })}
            </Pressable>

            {/* Chamfered Corner Brackets */}
            <View pointerEvents="none" style={[styles.corner, styles.cTL]} />
            <View pointerEvents="none" style={[styles.corner, styles.cTR]} />
            <View pointerEvents="none" style={[styles.corner, styles.cBL]} />
            <View pointerEvents="none" style={[styles.corner, styles.cBR]} />

            {/* Floating Tactical Controls Inside Map Frame */}
            <View style={styles.mapControls}>
              <Pressable
                onPress={() => setZoomIdx((i) => Math.min(ZOOM_LEVELS.length - 1, i + 1))}
                style={styles.ctrlBtn}
              >
                <Ionicons name="add" size={16} color={COLORS.fortnite} />
              </Pressable>
              <Pressable
                onPress={() => setZoomIdx((i) => Math.max(0, i - 1))}
                style={styles.ctrlBtn}
              >
                <Ionicons name="remove" size={16} color="#FFF" />
              </Pressable>
              <Pressable
                onPress={() => setShowPoiLabels((v) => !v)}
                style={[styles.ctrlBtn, showPoiLabels && styles.ctrlBtnActive]}
              >
                <Text style={[styles.ctrlText, showPoiLabels && styles.ctrlTextActive]}>
                  MAP
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setShowPoiBlips((v) => !v)}
                style={[styles.ctrlBtn, showPoiBlips && styles.ctrlBtnActive]}
              >
                <Text style={[styles.ctrlText, showPoiBlips && styles.ctrlTextActive]}>
                  POI
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setShowSweep((v) => !v)}
                style={[styles.ctrlBtn, showSweep && styles.ctrlBtnActive]}
              >
                <Ionicons
                  name="radio-outline"
                  size={15}
                  color={showSweep ? '#030407' : COLORS.textMuted}
                />
              </Pressable>
            </View>
          </View>
        </View>
      )}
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
    padding: 8,
  },
  compass: {
    position: 'absolute',
    color: 'rgba(217, 255, 0, 0.55)',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 2,
    zIndex: 4,
  },
  compassN: { top: 4 },
  compassS: { bottom: 4 },
  mapFrame: {
    position: 'relative',
    borderRadius: 6,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(217, 255, 0, 0.65)',
    backgroundColor: '#040C18',
    shadowColor: '#00B2FF',
    shadowOpacity: 0.45,
    shadowRadius: 34,
    elevation: 18,
  },
  mapImage: {
    width: '100%',
    height: '100%',
  },
  laserLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: 'rgba(0, 178, 255, 0.55)',
    shadowColor: '#00B2FF',
    shadowOpacity: 0.9,
    shadowRadius: 8,
  },
  poiBlip: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: 'rgba(217, 255, 0, 0.45)',
    borderWidth: 1.5,
    borderColor: '#D9FF00',
  },
  corner: {
    position: 'absolute',
    width: 22,
    height: 22,
    borderColor: COLORS.fortnite,
  },
  cTL: { top: 6, left: 6, borderTopWidth: 3, borderLeftWidth: 3 },
  cTR: { top: 6, right: 6, borderTopWidth: 3, borderRightWidth: 3 },
  cBL: { bottom: 6, left: 6, borderBottomWidth: 3, borderLeftWidth: 3 },
  cBR: { bottom: 6, right: 6, borderBottomWidth: 3, borderRightWidth: 3 },
  mapControls: {
    position: 'absolute',
    left: 10,
    top: 38,
    gap: 6,
  },
  ctrlBtn: {
    width: 34,
    height: 32,
    backgroundColor: 'rgba(3, 5, 10, 0.86)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctrlBtnActive: {
    backgroundColor: COLORS.fortnite,
    borderColor: COLORS.fortnite,
  },
  ctrlText: {
    color: COLORS.textMuted,
    fontSize: 9,
    fontWeight: '900',
  },
  ctrlTextActive: {
    color: '#030407',
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    padding: 24,
  },
  stateTitle: {
    color: COLORS.fortnite,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1.8,
  },
  stateSub: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 13,
    textAlign: 'center',
  },
  retryBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    backgroundColor: COLORS.fortnite,
    transform: [{ skewX: '-10deg' }],
  },
  retryText: {
    color: '#030407',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1,
  },
  reticleBox: {
    position: 'absolute',
    width: 68,
    height: 68,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reticlePulse: {
    position: 'absolute',
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: COLORS.fortnite,
  },
  reticleRing: {
    width: 34,
    height: 34,
    borderRadius: 4,
    borderWidth: 2.5,
    borderColor: COLORS.fortnite,
    backgroundColor: 'rgba(217, 255, 0, 0.18)',
    transform: [{ rotate: '45deg' }],
  },
  reticleCore: {
    position: 'absolute',
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.fortnite,
  },
  reticleTag: {
    position: 'absolute',
    top: -18,
    backgroundColor: '#030407',
    borderWidth: 1.5,
    borderColor: COLORS.fortnite,
    paddingHorizontal: 8,
    paddingVertical: 2,
    transform: [{ skewX: '-10deg' }],
  },
  reticleTagText: {
    color: COLORS.fortnite,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  beaconWrap: {
    position: 'absolute',
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  beaconRipple: {
    position: 'absolute',
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 2,
  },
  beaconDiamond: {
    width: 34,
    height: 34,
    borderRadius: 6,
    borderWidth: 2,
    backgroundColor: 'rgba(3, 4, 7, 0.94)',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  beaconImg: {
    width: 30,
    height: 30,
    borderRadius: 4,
  },
  beaconTag: {
    position: 'absolute',
    bottom: -6,
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 2,
    transform: [{ skewX: '-8deg' }],
  },
  beaconTagText: {
    color: '#030407',
    fontSize: 9,
    fontWeight: '900',
  },
});
