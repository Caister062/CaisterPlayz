import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../services/api';
import {
  Beacon,
  DraftPreload,
  FortniteCosmetic,
  Realm,
  RobloxGameResult,
  SignalType,
} from '../types';
import {
  COLORS,
  formatCompactNumber,
  realmAccent,
  ROBLOX_SECTORS,
  SIGNAL_META,
} from '../theme/tokens';

interface Props {
  visible: boolean;
  preload: DraftPreload | null;
  onClose: () => void;
  onCreated: (beacon: Beacon) => void;
}

const SQUAD_SIZES = [1, 2, 4, 8, 16];

export function DropComposerModal({ visible, preload, onClose, onCreated }: Props) {
  const [realm, setRealm] = useState<Realm>('fortnite');
  const [signalType, setSignalType] = useState<SignalType>('squad_call');
  const [title, setTitle] = useState('');
  const [brief, setBrief] = useState('');
  const [squadMax, setSquadMax] = useState(4);
  const [mapX, setMapX] = useState(0.5);
  const [mapY, setMapY] = useState(0.5);
  const [sectorId, setSectorId] = useState('');
  const [sectorLabel, setSectorLabel] = useState('');

  // Fortnite attachments
  const [islandCode, setIslandCode] = useState('');
  const [cosmeticQuery, setCosmeticQuery] = useState('');
  const [cosmeticResults, setCosmeticResults] = useState<FortniteCosmetic[]>([]);
  const [searchingCosmetics, setSearchingCosmetics] = useState(false);
  const [selectedCosmetic, setSelectedCosmetic] = useState<{
    id: string;
    name: string;
    image: string;
    rarity: string;
  } | null>(null);

  // Roblox attachments
  const [robloxQuery, setRobloxQuery] = useState('');
  const [robloxResults, setRobloxResults] = useState<RobloxGameResult[]>([]);
  const [searchingRoblox, setSearchingRoblox] = useState(false);
  const [selectedRoblox, setSelectedRoblox] = useState<RobloxGameResult | null>(null);

  // Real photo or video upload
  const [pickedImage, setPickedImage] = useState<{
    uri: string;
    mimeType?: string | null;
    fileName?: string | null;
    type?: string | null;
  } | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    const nextRealm = preload?.realm || 'fortnite';
    setRealm(nextRealm);
    setSignalType(
      preload?.signalType || (nextRealm === 'fortnite' ? 'squad_call' : 'blox_showcase')
    );
    setMapX(preload?.mapX ?? 0.5);
    setMapY(preload?.mapY ?? 0.5);
    setSectorId(preload?.sectorId || (nextRealm === 'roblox' ? ROBLOX_SECTORS[2].id : ''));
    setSectorLabel(preload?.sectorLabel || (nextRealm === 'roblox' ? ROBLOX_SECTORS[2].label : 'Custom Coordinates'));
    setSelectedCosmetic(preload?.fortniteCosmetic || null);
    setSelectedRoblox(preload?.robloxGame || null);
    setTitle('');
    setBrief('');
    setIslandCode('');
    setCosmeticQuery('');
    setCosmeticResults([]);
    setRobloxQuery('');
    setRobloxResults([]);
    setPickedImage(preload?.mediaUrl ? { uri: preload.mediaUrl, mimeType: 'image/jpeg' } : null);
    setError(null);
  }, [visible, preload]);

  const accent = realmAccent(realm);

  const allowedSignals = (Object.keys(SIGNAL_META) as SignalType[]).filter((k) =>
    SIGNAL_META[k].realms.includes(realm)
  );

  const handleSearchCosmetics = async () => {
    if (cosmeticQuery.trim().length < 2) return;
    setSearchingCosmetics(true);
    setError(null);
    try {
      const res = await api.searchFortniteCosmetics(cosmeticQuery.trim());
      setCosmeticResults(res.items);
      if (res.items.length === 0) setError('No real Fortnite cosmetics matched that search.');
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setSearchingCosmetics(false);
    }
  };

  const handleSearchRoblox = async () => {
    const q = robloxQuery.trim();
    if (!q) return;
    setSearchingRoblox(true);
    setError(null);
    try {
      if (/^\d{5,}$/.test(q)) {
        const game = await api.lookupRobloxPlace(q);
        setSelectedRoblox(game);
        setRobloxResults([]);
      } else {
        const res = await api.searchRobloxGames(q);
        setRobloxResults(res.games);
        if (res.games.length === 0) setError('No live Roblox experiences matched that search.');
      }
    } catch (err: unknown) {
      setError((err as Error).message);
    } finally {
      setSearchingRoblox(false);
    }
  };

  const handlePickImage = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError('Photo & video library permission is needed to attach media.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      quality: 0.85,
    });
    if (!result.canceled && result.assets[0]) {
      const a = result.assets[0];
      setPickedImage({
        uri: a.uri,
        mimeType: a.mimeType,
        fileName: a.fileName,
        type: a.type,
      });
    }
  };

  const handleDeploy = async () => {
    setError(null);
    setSubmitting(true);
    try {
      let uploadedMediaUrl = '';
      if (pickedImage) {
        const up = await api.uploadImage(pickedImage);
        uploadedMediaUrl = up.url;
      }

      const res = await api.createBeacon({
        realm,
        signalType,
        title,
        brief,
        mapX,
        mapY,
        sectorId,
        sectorLabel,
        squadMax,
        fortniteIslandCode: realm === 'fortnite' ? islandCode.trim() : undefined,
        fortniteCosmeticId: realm === 'fortnite' ? selectedCosmetic?.id : undefined,
        fortniteCosmeticName: realm === 'fortnite' ? selectedCosmetic?.name : undefined,
        fortniteCosmeticImage: realm === 'fortnite' ? selectedCosmetic?.image : undefined,
        fortniteCosmeticRarity: realm === 'fortnite' ? selectedCosmetic?.rarity : undefined,
        robloxPlaceId: realm === 'roblox' ? selectedRoblox?.placeId : undefined,
        mediaUrl: uploadedMediaUrl || undefined,
      });

      onCreated(res.beacon);
      onClose();
    } catch (err: unknown) {
      setError((err as Error).message || 'Could not deploy beacon.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View style={[styles.sheet, { borderColor: accent }]}>
          <View style={styles.header}>
            <View>
              <Text style={[styles.eyebrow, { color: accent }]}>
                NEW {realm.toUpperCase()} POST
              </Text>
              <Text style={styles.title}>
                {sectorLabel || 'Map Spot'}
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={COLORS.textMuted} />
            </Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
            {/* Realm Toggle */}
            <View style={styles.realmRow}>
              {(['fortnite', 'roblox'] as Realm[]).map((r) => (
                <Pressable
                  key={r}
                  onPress={() => {
                    setRealm(r);
                    setSignalType(r === 'fortnite' ? 'squad_call' : 'blox_showcase');
                    if (r === 'roblox' && !ROBLOX_SECTORS.some((s) => s.id === sectorId)) {
                      setSectorId(ROBLOX_SECTORS[2].id);
                      setSectorLabel(ROBLOX_SECTORS[2].label);
                    }
                  }}
                  style={[
                    styles.realmBtn,
                    realm === r && {
                      borderColor: realmAccent(r),
                      backgroundColor: r === 'fortnite' ? COLORS.fortniteGlow : COLORS.robloxGlow,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.realmBtnText,
                      realm === r && { color: realmAccent(r) },
                    ]}
                  >
                    {r === 'fortnite' ? 'FORTNITE' : 'ROBLOX'}
                  </Text>
                </Pressable>
              ))}
            </View>

            {/* Post Type */}
            <Text style={styles.label}>POST TYPE</Text>
            <View style={styles.chipWrap}>
              {allowedSignals.map((sig) => {
                const meta = SIGNAL_META[sig];
                const active = signalType === sig;
                return (
                  <Pressable
                    key={sig}
                    onPress={() => setSignalType(sig)}
                    style={[
                      styles.chip,
                      active && { borderColor: meta.color, backgroundColor: `${meta.color}22` },
                    ]}
                  >
                    <Ionicons
                      name={meta.icon as keyof typeof Ionicons.glyphMap}
                      size={13}
                      color={active ? meta.color : COLORS.textMuted}
                    />
                    <Text style={[styles.chipText, active && { color: meta.color }]}>
                      {meta.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* Roblox Category Quick Pick */}
            {realm === 'roblox' && (
              <>
                <Text style={styles.label}>ROBLOX CATEGORY</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={styles.rowGap}>
                    {ROBLOX_SECTORS.map((sec) => {
                      const active = sectorId === sec.id;
                      return (
                        <Pressable
                          key={sec.id}
                          onPress={() => {
                            setSectorId(sec.id);
                            setSectorLabel(sec.label);
                            setMapX(sec.x);
                            setMapY(sec.y);
                          }}
                          style={[
                            styles.chip,
                            active && {
                              borderColor: sec.color,
                              backgroundColor: `${sec.color}22`,
                            },
                          ]}
                        >
                          <Text style={[styles.chipText, active && { color: sec.color }]}>
                            {sec.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </ScrollView>
              </>
            )}

            <Text style={styles.label}>POST TITLE</Text>
            <TextInput
              style={styles.input}
              value={title}
              onChangeText={setTitle}
              placeholder={
                realm === 'fortnite'
                  ? 'e.g. Zero Build Trios — Need 1 more'
                  : 'e.g. Blox Fruits Leviathan Hunt'
              }
              placeholderTextColor={COLORS.textDim}
              maxLength={80}
            />

            <Text style={styles.label}>DESCRIPTION</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={brief}
              onChangeText={setBrief}
              placeholder="Write what you're playing, your map code, or what you want to share..."
              placeholderTextColor={COLORS.textDim}
              multiline
              maxLength={600}
            />

            <Text style={styles.label}>SQUAD SLOTS</Text>
            <View style={styles.rowGap}>
              {SQUAD_SIZES.map((n) => (
                <Pressable
                  key={n}
                  onPress={() => setSquadMax(n)}
                  style={[
                    styles.sizeBtn,
                    squadMax === n && { borderColor: accent, backgroundColor: `${accent}22` },
                  ]}
                >
                  <Text style={[styles.sizeBtnText, squadMax === n && { color: accent }]}>
                    {n}P
                  </Text>
                </Pressable>
              ))}
            </View>

            {/* Realm-specific LIVE Game Data Attachment */}
            {realm === 'fortnite' ? (
              <View style={styles.attachCard}>
                <Text style={[styles.attachTitle, { color: COLORS.fortnite }]}>
                  ATTACH REAL FORTNITE DATA
                </Text>
                <Text style={styles.subLabel}>Creative Island Code (optional)</Text>
                <TextInput
                  style={styles.input}
                  value={islandCode}
                  onChangeText={setIslandCode}
                  placeholder="0000-0000-0000"
                  placeholderTextColor={COLORS.textDim}
                  autoCapitalize="none"
                />

                <Text style={styles.subLabel}>Pin Live Fortnite Cosmetic (fortnite-api.com)</Text>
                <View style={styles.searchRow}>
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    value={cosmeticQuery}
                    onChangeText={setCosmeticQuery}
                    placeholder="Search real skin, pickaxe, emote..."
                    placeholderTextColor={COLORS.textDim}
                    onSubmitEditing={handleSearchCosmetics}
                  />
                  <Pressable onPress={handleSearchCosmetics} style={styles.searchBtn}>
                    {searchingCosmetics ? (
                      <ActivityIndicator size="small" color="#060A11" />
                    ) : (
                      <Ionicons name="search" size={18} color="#060A11" />
                    )}
                  </Pressable>
                </View>

                {selectedCosmetic && (
                  <View style={styles.selectedPreview}>
                    <Image source={{ uri: selectedCosmetic.image }} style={styles.previewThumb} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.previewName}>{selectedCosmetic.name}</Text>
                      <Text style={styles.previewMeta}>{selectedCosmetic.rarity} · Pinned</Text>
                    </View>
                    <Pressable onPress={() => setSelectedCosmetic(null)}>
                      <Ionicons name="close-circle" size={20} color={COLORS.textMuted} />
                    </Pressable>
                  </View>
                )}

                {cosmeticResults.length > 0 && (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View style={styles.rowGap}>
                      {cosmeticResults.slice(0, 10).map((item) => (
                        <Pressable
                          key={item.id}
                          onPress={() => {
                            setSelectedCosmetic({
                              id: item.id,
                              name: item.name,
                              image: item.image,
                              rarity: item.rarity,
                            });
                            setCosmeticResults([]);
                          }}
                          style={styles.resultMiniCard}
                        >
                          <Image source={{ uri: item.icon || item.image }} style={styles.miniThumb} />
                          <Text style={styles.miniName} numberOfLines={1}>
                            {item.name}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  </ScrollView>
                )}
              </View>
            ) : (
              <View style={[styles.attachCard, { borderColor: 'rgba(255,46,99,0.28)' }]}>
                <Text style={[styles.attachTitle, { color: COLORS.roblox }]}>
                  LINK LIVE ROBLOX EXPERIENCE (REAL API)
                </Text>
                <Text style={styles.subLabel}>Search by Game Name OR enter exact Place ID</Text>
                <View style={styles.searchRow}>
                  <TextInput
                    style={[styles.input, { flex: 1 }]}
                    value={robloxQuery}
                    onChangeText={setRobloxQuery}
                    placeholder="e.g. Blox Fruits, Brookhaven, or 2753915549"
                    placeholderTextColor={COLORS.textDim}
                    onSubmitEditing={handleSearchRoblox}
                  />
                  <Pressable
                    onPress={handleSearchRoblox}
                    style={[styles.searchBtn, { backgroundColor: COLORS.roblox }]}
                  >
                    {searchingRoblox ? (
                      <ActivityIndicator size="small" color="#FFF" />
                    ) : (
                      <Ionicons name="search" size={18} color="#FFF" />
                    )}
                  </Pressable>
                </View>

                {selectedRoblox && (
                  <View style={styles.selectedPreview}>
                    {!!selectedRoblox.iconUrl && (
                      <Image source={{ uri: selectedRoblox.iconUrl }} style={styles.previewThumb} />
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={styles.previewName} numberOfLines={1}>
                        {selectedRoblox.name}
                      </Text>
                      <Text style={styles.previewMeta}>
                        {formatCompactNumber(selectedRoblox.playing)} playing · Place #
                        {selectedRoblox.placeId}
                      </Text>
                    </View>
                    <Pressable onPress={() => setSelectedRoblox(null)}>
                      <Ionicons name="close-circle" size={20} color={COLORS.textMuted} />
                    </Pressable>
                  </View>
                )}

                {robloxResults.length > 0 && (
                  <View style={{ gap: 8, marginTop: 6 }}>
                    {robloxResults.slice(0, 5).map((g) => (
                      <Pressable
                        key={g.universeId}
                        onPress={() => {
                          setSelectedRoblox(g);
                          setRobloxResults([]);
                        }}
                        style={styles.rbxRow}
                      >
                        {!!g.iconUrl && <Image source={{ uri: g.iconUrl }} style={styles.rbxIcon} />}
                        <View style={{ flex: 1 }}>
                          <Text style={styles.previewName} numberOfLines={1}>
                            {g.name}
                          </Text>
                          <Text style={styles.previewMeta}>
                            by {g.creatorName} · {formatCompactNumber(g.playing)} active now
                          </Text>
                        </View>
                        <Ionicons name="add-circle-outline" size={20} color={COLORS.roblox} />
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
            )}

            {/* Real Photo / Video Attachment */}
            <Pressable onPress={handlePickImage} style={styles.mediaBtn}>
              <Ionicons name="videocam-outline" size={18} color={accent} />
              <Text style={[styles.mediaBtnText, { color: accent }]}>
                {pickedImage ? 'REPLACE PHOTO OR VIDEO' : 'UPLOAD PHOTO OR VIDEO CLIP'}
              </Text>
            </Pressable>

            {pickedImage && (
              <View style={styles.pickedWrap}>
                {pickedImage.type === 'video' || pickedImage.mimeType?.startsWith('video/') ? (
                  Platform.OS === 'web' ? (
                    // @ts-ignore web video element
                    <video
                      src={pickedImage.uri}
                      controls
                      muted
                      playsInline
                      style={{ width: '100%', height: 180, borderRadius: 14, backgroundColor: '#000', objectFit: 'cover' }}
                    />
                  ) : (
                    <View style={[styles.pickedImg, { backgroundColor: '#0A0E17', alignItems: 'center', justifyContent: 'center' }]}>
                      <Ionicons name="videocam" size={32} color={accent} />
                      <Text style={{ color: '#FFF', marginTop: 6, fontWeight: '700' }}>Video clip ready to upload</Text>
                    </View>
                  )
                ) : (
                  <Image source={{ uri: pickedImage.uri }} style={styles.pickedImg} />
                )}
                <Pressable onPress={() => setPickedImage(null)} style={styles.removeImgBtn}>
                  <Ionicons name="trash-outline" size={16} color="#FFF" />
                </Pressable>
              </View>
            )}

            {error && <Text style={styles.errorText}>{error}</Text>}

            <Pressable
              onPress={handleDeploy}
              disabled={submitting}
              style={[
                styles.deployBtn,
                { backgroundColor: accent },
                submitting && { opacity: 0.6 },
              ]}
            >
              {submitting ? (
                <ActivityIndicator color="#060A11" />
              ) : (
                <Text
                  style={[
                    styles.deployBtnText,
                    { color: realm === 'fortnite' ? '#060A11' : '#FFFFFF' },
                  ]}
                >
                  PUBLISH POST
                </Text>
              )}
            </Pressable>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 14, 0.86)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.surface,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1.5,
    maxHeight: '92%',
    paddingBottom: 26,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 18,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.3,
  },
  title: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: '800',
    marginTop: 2,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: COLORS.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: 18,
    gap: 10,
  },
  realmRow: {
    flexDirection: 'row',
    gap: 10,
  },
  realmBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
  },
  realmBtnText: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  label: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.9,
    marginTop: 4,
  },
  subLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  rowGap: {
    flexDirection: 'row',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
  chipText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  input: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: COLORS.text,
    fontSize: 14,
  },
  textArea: {
    minHeight: 80,
    textAlignVertical: 'top',
  },
  sizeBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
  sizeBtnText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '800',
  },
  attachCard: {
    marginTop: 6,
    padding: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 255, 0.25)',
    gap: 8,
  },
  attachTitle: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  searchBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.fortnite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectedPreview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 12,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
  },
  previewThumb: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceElevated,
  },
  previewName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '800',
  },
  previewMeta: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 2,
  },
  resultMiniCard: {
    width: 84,
    padding: 6,
    borderRadius: 10,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    gap: 4,
  },
  miniThumb: {
    width: 58,
    height: 58,
    borderRadius: 8,
  },
  miniName: {
    color: COLORS.text,
    fontSize: 10,
    fontWeight: '700',
  },
  rbxRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 8,
    borderRadius: 12,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  rbxIcon: {
    width: 40,
    height: 40,
    borderRadius: 9,
  },
  mediaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.borderBright,
    backgroundColor: COLORS.bg,
  },
  mediaBtnText: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  pickedWrap: {
    position: 'relative',
    borderRadius: 14,
    overflow: 'hidden',
  },
  pickedImg: {
    width: '100%',
    height: 160,
    borderRadius: 14,
  },
  removeImgBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(239, 68, 68, 0.9)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '600',
  },
  deployBtn: {
    marginTop: 6,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
  },
  deployBtnText: {
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1,
  },
});
