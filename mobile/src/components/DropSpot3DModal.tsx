import React, { useMemo, useRef, useState } from 'react';
import {
  GestureResponderEvent,
  Image,
  LayoutChangeEvent,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { DraftPreload, FortniteMapData, FortnitePoi } from '../types';
import { COLORS } from '../theme/tokens';
import { containsProfanity } from '../utils/moderation';

interface Props {
  visible: boolean;
  mapData: FortniteMapData | null;
  defaultEpicName?: string;
  onClose: () => void;
  onConfirmDrop: (preload: DraftPreload) => void;
}

function findNearestPoi(pois: FortnitePoi[], mapX: number, mapY: number): FortnitePoi | null {
  if (!pois.length) return null;
  let best = pois[0];
  let bestDist = Infinity;
  for (const p of pois) {
    const d = Math.hypot(p.mapX - mapX, p.mapY - mapY);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  return best;
}

export function DropSpot3DModal({
  visible,
  mapData,
  defaultEpicName = '',
  onClose,
  onConfirmDrop,
}: Props) {
  const [mapSize, setMapSize] = useState(320);
  const [epicInput, setEpicInput] = useState(defaultEpicName);
  const [epicError, setEpicError] = useState<string | null>(null);
  const [picked, setPicked] = useState<{
    mapX: number;
    mapY: number;
    poiName: string;
    poiId: string;
  } | null>(null);
  const [yaw, setYaw] = useState(0);
  const [tilt, setTilt] = useState(54);
  const [rangeZoom, setRangeZoom] = useState(3.4); // ~350m Fortnite render range
  const [capturedPhoto, setCapturedPhoto] = useState<string | null>(null);
  const [capturing, setCapturing] = useState(false);

  const dragStartRef = useRef({ yaw: 0, tilt: 54 });
  const yawRef = useRef(0);
  const tiltRef = useRef(54);
  yawRef.current = yaw;
  tiltRef.current = tilt;

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          dragStartRef.current = { yaw: yawRef.current, tilt: tiltRef.current };
        },
        onPanResponderMove: (_evt, gestureState) => {
          const nextYaw = (dragStartRef.current.yaw + gestureState.dx * 0.75) % 360;
          const nextTilt = Math.max(15, Math.min(72, dragStartRef.current.tilt - gestureState.dy * 0.25));
          setYaw(nextYaw);
          setTilt(nextTilt);
        },
      }),
    []
  );

  const normalizedDeg = ((Math.round(yaw) % 360) + 360) % 360;
  const compassDir = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(normalizedDeg / 45) % 8];

  const mapUri = useMemo(
    () => mapData?.images?.pois || mapData?.images?.blank || '',
    [mapData]
  );

  const handleMapLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w > 0) setMapSize(w);
  };

  const handlePickSpot = (e: GestureResponderEvent) => {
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
    const el = e.currentTarget as unknown as {
      getBoundingClientRect?: () => { left: number; top: number };
    };
    if (
      (!Number.isFinite(lx) || !Number.isFinite(ly)) &&
      typeof ne.clientX === 'number' &&
      typeof el?.getBoundingClientRect === 'function'
    ) {
      const r = el.getBoundingClientRect();
      lx = ne.clientX - r.left;
      ly = (ne.clientY ?? 0) - r.top;
    }
    const safeX = Number.isFinite(lx) ? lx : mapSize / 2;
    const safeY = Number.isFinite(ly) ? ly : mapSize / 2;
    const mapX = Math.max(0.06, Math.min(0.94, safeX / mapSize));
    const mapY = Math.max(0.06, Math.min(0.94, safeY / mapSize));
    const nearest = findNearestPoi(mapData?.pois || [], mapX, mapY);
    setPicked({
      mapX,
      mapY,
      poiId: nearest?.id || 'custom_drop',
      poiName: nearest?.name || `Spot ${(mapX * 100).toFixed(0)}, ${(mapY * 100).toFixed(0)}`,
    });
    setCapturedPhoto(null);
    setYaw(0);
  };

  const cursorPadStart = useRef({ mapX: 0.5, mapY: 0.5 });
  const pickedRef = useRef(picked);
  pickedRef.current = picked;

  const cursorPadResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: () => {
          if (pickedRef.current) {
            cursorPadStart.current = {
              mapX: pickedRef.current.mapX,
              mapY: pickedRef.current.mapY,
            };
          }
        },
        onPanResponderMove: (_evt, g) => {
          const base = cursorPadStart.current;
          const nextX = Math.max(0.03, Math.min(0.97, base.mapX + g.dx * 0.00035));
          const nextY = Math.max(0.03, Math.min(0.97, base.mapY + g.dy * 0.00035));
          const nearest = findNearestPoi(mapData?.pois || [], nextX, nextY);
          setPicked((prev) =>
            prev
              ? {
                  mapX: nextX,
                  mapY: nextY,
                  poiId: nearest?.id || prev.poiId,
                  poiName: nearest?.name || prev.poiName,
                }
              : prev
          );
          setCapturedPhoto(null);
        },
      }),
    [mapData]
  );

  // Capture an in-memory render-range photo without touching any user files!
  const handleTakePhoto = async () => {
    if (!picked || !mapUri) return;
    setCapturing(true);
    try {
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const dataUrl = await new Promise<string>((resolve) => {
          const img = new window.Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            const outW = 720;
            const outH = 440;
            const canvas = document.createElement('canvas');
            canvas.width = outW;
            canvas.height = outH;
            const ctx = canvas.getContext('2d');
            if (!ctx) return resolve(mapUri);

            ctx.fillStyle = '#05070A';
            ctx.fillRect(0, 0, outW, outH);

            // Draw the exact same centered spot, zoom, and rotation as the 3D viewport
            ctx.save();
            ctx.translate(outW / 2, outH / 2);
            ctx.rotate((yaw * Math.PI) / 180);
            const drawSize = outW * rangeZoom;
            ctx.drawImage(
              img,
              -picked.mapX * drawSize,
              -picked.mapY * drawSize,
              drawSize,
              drawSize
            );
            ctx.restore();

            // Subtle dark gradient at bottom for POI readability
            const grad = ctx.createLinearGradient(0, outH * 0.55, 0, outH);
            grad.addColorStop(0, 'rgba(5,7,10,0)');
            grad.addColorStop(1, 'rgba(5,7,10,0.88)');
            ctx.fillStyle = grad;
            ctx.fillRect(0, 0, outW, outH);

            // Orange & Blue landing marker in center
            ctx.strokeStyle = '#38BDF8';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(outW / 2, outH / 2, 26, 0, Math.PI * 2);
            ctx.stroke();

            ctx.fillStyle = '#FF7A00';
            ctx.beginPath();
            ctx.arc(outW / 2, outH / 2, 9, 0, Math.PI * 2);
            ctx.fill();

            // Stamp POI label
            ctx.fillStyle = '#FF7A00';
            ctx.fillRect(20, outH - 64, 14, 42);
            ctx.fillStyle = '#FFFFFF';
            ctx.font = 'bold 26px Arial';
            ctx.fillText(`DROP: ${picked.poiName.toUpperCase()}`, 44, outH - 36);
            ctx.fillStyle = '#38BDF8';
            ctx.font = 'bold 14px Arial';
            ctx.fillText('3D RENDER RANGE SNAPSHOT · CAISTERPLAYZ', 44, outH - 18);

            resolve(canvas.toDataURL('image/jpeg', 0.85));
          };
          img.onerror = () => resolve(mapUri);
          img.src = mapUri;
        });
        setCapturedPhoto(dataUrl);
      } else {
        setCapturedPhoto(mapUri);
      }
    } finally {
      setCapturing(false);
    }
  };

  const handleUseSpot = () => {
    if (!picked) return;
    const cleanedEpic = epicInput.trim();
    if (cleanedEpic.length < 3 || cleanedEpic.length > 32) {
      setEpicError('Enter your actual Fortnite display name (3-32 characters) to post.');
      return;
    }
    if (containsProfanity(cleanedEpic)) {
      setEpicError('Swearing is not allowed in your Fortnite display name.');
      return;
    }
    setEpicError(null);
    onConfirmDrop({
      realm: 'fortnite',
      signalType: 'squad_call',
      mapX: picked.mapX,
      mapY: picked.mapY,
      sectorId: picked.poiId,
      sectorLabel: picked.poiName,
      mediaUrl: capturedPhoto || undefined,
      epicName: cleanedEpic,
    });
    onClose();
  };

  const renderRangeMeters = Math.round(1200 / rangeZoom);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View>
              <Text style={styles.eyebrow}>3D EXAMPLE · RENDER RANGE VIEW</Text>
              <Text style={styles.title}>
                {picked ? `Dropping at ${picked.poiName}` : 'Tap Any Spot on the Map'}
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color="#FFF" />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
            {!picked ? (
              <>
                <Text style={styles.hint}>
                  Click the exact building or POI on the map to open the 3D render-range view.
                </Text>
                <View style={styles.mapBox} onLayout={handleMapLayout}>
                  <Pressable onPress={handlePickSpot} style={{ width: mapSize, height: mapSize }}>
                    {!!mapUri && (
                      <Image source={{ uri: mapUri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                    )}
                  </Pressable>
                </View>
              </>
            ) : (
              <>
                {/* LIVE 3D 360° DRAG-TO-LOOK RENDER-RANGE VIEWPORT */}
                <View style={styles.viewport3D} {...panResponder.panHandlers}>
                  {Platform.OS === 'web' ? (
                    <View
                      style={
                        {
                          width: '100%',
                          height: '100%',
                          perspective: '850px',
                          overflow: 'hidden',
                          alignItems: 'center',
                          justifyContent: 'center',
                          cursor: 'grab',
                          userSelect: 'none',
                        } as any
                      }
                    >
                      <img
                        src={mapUri}
                        alt={picked.poiName}
                        draggable={false}
                        style={{
                          width: '560px',
                          height: '560px',
                          flexShrink: 0,
                          objectFit: 'fill',
                          transformOrigin: 'center center',
                          transform: `rotateX(${tilt}deg) rotateZ(${yaw}deg) scale(${rangeZoom}) translate(${(0.5 - picked.mapX) * 100}%, ${(0.5 - picked.mapY) * 100}%)`,
                          pointerEvents: 'none',
                        }}
                      />
                    </View>
                  ) : (
                    <Image
                      source={{ uri: mapUri }}
                      style={[
                        StyleSheet.absoluteFill,
                        { transform: [{ scale: rangeZoom }, { rotate: `${yaw}deg` }] },
                      ]}
                      resizeMode="cover"
                    />
                  )}

                  {/* 3D Drop Beacon Pillar in center */}
                  <View pointerEvents="none" style={styles.beaconPillarWrap}>
                    <View style={styles.beaconBeam} />
                    <View style={styles.beaconRing} />
                    <View style={styles.beaconDot} />
                  </View>

                  <View pointerEvents="none" style={styles.hudTop}>
                    <View style={styles.hudPill}>
                      <Text style={styles.hudPillText}>
                        360° · {String(normalizedDeg).padStart(3, '0')}° {compassDir} · {renderRangeMeters}m
                      </Text>
                    </View>
                    <View style={[styles.hudPill, { borderColor: '#FF7A00' }]}>
                      <Text style={[styles.hudPillText, { color: '#FF7A00' }]}>
                        {picked.poiName.toUpperCase()}
                      </Text>
                    </View>
                  </View>

                  <View pointerEvents="none" style={styles.dragHintBar}>
                    <Text style={styles.dragHintText}>DRAG TO LOOK AROUND 360° & TILT</Text>
                  </View>
                </View>

                {/* Precision Cursor Trackpad — drag smoothly inch by inch */}
                <View style={styles.cursorPad} {...cursorPadResponder.panHandlers}>
                  <Ionicons name="locate" size={18} color="#FF7A00" />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.nudgeLabel}>
                      PRECISION CURSOR PAD · DRAG TO MOVE SPOT INCH BY INCH
                    </Text>
                    <Text style={styles.cursorCoords}>
                      X: {(picked.mapX * 100).toFixed(2)} · Y: {(picked.mapY * 100).toFixed(2)}
                    </Text>
                  </View>
                  <Ionicons name="move" size={18} color="#38BDF8" />
                </View>

                {/* 3D Camera Controls */}
                <View style={styles.controlsRow}>
                  <Pressable onPress={() => setYaw((y) => y - 25)} style={styles.ctrlBtn}>
                    <Ionicons name="refresh-outline" size={16} color="#38BDF8" />
                    <Text style={styles.ctrlText}>ROTATE L</Text>
                  </Pressable>
                  <Pressable onPress={() => setYaw((y) => y + 25)} style={styles.ctrlBtn}>
                    <Ionicons name="reload-outline" size={16} color="#38BDF8" />
                    <Text style={styles.ctrlText}>ROTATE R</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setTilt((t) => (t === 52 ? 24 : 52))}
                    style={styles.ctrlBtn}
                  >
                    <Text style={styles.ctrlText}>{tilt === 52 ? '3D TILT' : 'TOP VIEW'}</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => setRangeZoom((z) => (z >= 4.5 ? 2.6 : z + 0.9))}
                    style={styles.ctrlBtn}
                  >
                    <Text style={styles.ctrlText}>ZOOM {rangeZoom.toFixed(1)}x</Text>
                  </Pressable>
                </View>

                {/* Take In-Memory Photo (No files saved!) */}
                <View style={styles.actionRow}>
                  <Pressable
                    onPress={() => {
                      setPicked(null);
                      setCapturedPhoto(null);
                    }}
                    style={styles.backBtn}
                  >
                    <Text style={styles.backBtnText}>PICK NEW SPOT</Text>
                  </Pressable>

                  <Pressable
                    onPress={handleTakePhoto}
                    disabled={capturing}
                    style={styles.photoBtn}
                  >
                    <Ionicons name="camera" size={16} color="#05070A" />
                    <Text style={styles.photoBtnText}>
                      {capturedPhoto ? 'RETAKE PHOTO' : 'TAKE PHOTO'}
                    </Text>
                  </Pressable>
                </View>

                {/* Captured In-Memory Snapshot Preview */}
                {capturedPhoto && (
                  <View style={styles.previewCard}>
                    <Text style={styles.previewLbl}>
                      CAPTURED DROP PHOTO (IN-MEMORY · NO FILES SAVED)
                    </Text>
                    <Image
                      source={{ uri: capturedPhoto }}
                      style={styles.previewImg}
                      resizeMode="contain"
                    />
                    <Text style={styles.epicLabel}>YOUR FORTNITE DISPLAY NAME (REQUIRED)</Text>
                    <TextInput
                      style={styles.epicInput}
                      value={epicInput}
                      onChangeText={(t) => {
                        setEpicInput(t);
                        setEpicError(null);
                      }}
                      placeholder="Type your exact Fortnite display name..."
                      placeholderTextColor={COLORS.textDim}
                      autoCapitalize="none"
                      autoCorrect={false}
                      maxLength={32}
                    />
                    {epicError && <Text style={styles.epicErrText}>{epicError}</Text>}
                    <Pressable onPress={handleUseSpot} style={styles.confirmBtn}>
                      <Ionicons name="checkmark-circle" size={18} color="#05070A" />
                      <Text style={styles.confirmBtnText}>
                        POST THIS LANDING SPOT ({picked.poiName.toUpperCase()})
                      </Text>
                    </Pressable>
                  </View>
                )}
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 14, 0.88)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 14,
  },
  sheet: {
    width: '100%',
    maxWidth: 640,
    maxHeight: '92%',
    backgroundColor: COLORS.surface,
    borderWidth: 2.5,
    borderColor: '#38BDF8',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },
  eyebrow: {
    color: '#38BDF8',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '900',
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    backgroundColor: COLORS.bgDeep,
    borderWidth: 1,
    borderColor: '#38BDF8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: 16,
    gap: 12,
  },
  hint: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  mapBox: {
    width: '100%',
    borderWidth: 2,
    borderColor: '#38BDF8',
    overflow: 'hidden',
    backgroundColor: COLORS.bgDeep,
  },
  viewport3D: {
    width: '100%',
    height: 320,
    backgroundColor: '#040914',
    borderWidth: 2.5,
    borderColor: '#38BDF8',
    overflow: 'hidden',
    position: 'relative',
  },
  beaconPillarWrap: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
  },
  beaconBeam: {
    position: 'absolute',
    width: 4,
    height: 120,
    bottom: '50%',
    backgroundColor: 'rgba(255, 122, 0, 0.75)',
  },
  beaconRing: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 3,
    borderColor: '#38BDF8',
    backgroundColor: 'rgba(255, 122, 0, 0.2)',
  },
  beaconDot: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#FF7A00',
  },
  hudTop: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  hudPill: {
    backgroundColor: 'rgba(5, 7, 10, 0.85)',
    borderWidth: 1.5,
    borderColor: '#38BDF8',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  hudPillText: {
    color: '#38BDF8',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  dragHintBar: {
    position: 'absolute',
    bottom: 8,
    alignSelf: 'center',
    backgroundColor: 'rgba(5, 7, 10, 0.78)',
    borderWidth: 1,
    borderColor: '#38BDF8',
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  dragHintText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  controlsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  cursorPad: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    backgroundColor: COLORS.bgDeep,
    borderWidth: 1.5,
    borderColor: '#38BDF8',
    ...(Platform.OS === 'web' ? ({ cursor: 'crosshair', userSelect: 'none' } as any) : {}),
  },
  nudgeLabel: {
    color: '#38BDF8',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  cursorCoords: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    marginTop: 2,
  },
  ctrlBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 9,
    backgroundColor: COLORS.bgDeep,
    borderWidth: 1.5,
    borderColor: '#38BDF8',
  },
  ctrlText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  backBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: COLORS.bgDeep,
    borderWidth: 1.5,
    borderColor: '#38BDF8',
  },
  backBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
  },
  photoBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    backgroundColor: '#FF7A00',
  },
  photoBtnText: {
    color: '#05070A',
    fontSize: 12,
    fontWeight: '900',
  },
  previewCard: {
    padding: 12,
    backgroundColor: COLORS.bgDeep,
    borderWidth: 1.5,
    borderColor: '#38BDF8',
    gap: 10,
  },
  previewLbl: {
    color: '#38BDF8',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  previewImg: {
    width: '100%',
    aspectRatio: 720 / 440,
    backgroundColor: '#000',
  },
  confirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 13,
    backgroundColor: '#FF7A00',
  },
  confirmBtnText: {
    color: '#05070A',
    fontSize: 12,
    fontWeight: '900',
  },
  epicLabel: {
    color: '#38BDF8',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  epicInput: {
    backgroundColor: '#05070A',
    borderWidth: 1.5,
    borderColor: '#38BDF8',
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  epicErrText: {
    color: COLORS.danger,
    fontSize: 12,
    fontWeight: '700',
  },
});
