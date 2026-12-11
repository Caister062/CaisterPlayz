import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { api, JoinRequest } from '../services/api';
import { resolveMediaUrl } from '../config';
import { Beacon, Transmission, UserProfile } from '../types';
import {
  COLORS,
  formatCompactNumber,
  formatRelativeTime,
  realmAccent,
  SIGNAL_META,
} from '../theme/tokens';

interface Props {
  beaconId: string | null;
  currentUser: UserProfile | null;
  onClose: () => void;
  onRequireAuth: () => void;
  onBeaconUpdated: (beacon: Beacon) => void;
  onBeaconDeleted: (beaconId: string) => void;
}

export function BeaconDossierModal({
  beaconId,
  currentUser,
  onClose,
  onRequireAuth,
  onBeaconUpdated,
  onBeaconDeleted,
}: Props) {
  const [beacon, setBeacon] = useState<Beacon | null>(null);
  const [transmissions, setTransmissions] = useState<Transmission[]>([]);
  const [loading, setLoading] = useState(false);
  const [radioText, setRadioText] = useState('');
  const [sending, setSending] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [pendingRequests, setPendingRequests] = useState<JoinRequest[]>([]);
  const [myRequest, setMyRequest] = useState<JoinRequest | null>(null);
  const [reportMenuOpen, setReportMenuOpen] = useState(false);
  const [selectedReportReason, setSelectedReportReason] = useState<string | null>(null);

  const REPORT_REASONS = [
    'Toxic behavior',
    'Inappropriate name or profile image',
    'Slurring',
    'Cursing',
    'Exploiting',
    'Bug abuse',
  ] as const;

  useEffect(() => {
    if (!beaconId) {
      setBeacon(null);
      setTransmissions([]);
      setPendingRequests([]);
      setMyRequest(null);
      return;
    }
    let active = true;
    setLoading(true);
    setStatusMsg(null);
    Promise.all([api.getBeacon(beaconId), api.getJoinRequests(beaconId)])
      .then(([res, reqs]) => {
        if (!active) return;
        setBeacon(res.beacon);
        setTransmissions(res.transmissions);
        setPendingRequests(reqs.pending);
        setMyRequest(reqs.myRequest);
      })
      .catch((err: Error) => {
        if (active) setStatusMsg(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [beaconId]);

  const handleFlare = async () => {
    if (!currentUser) return onRequireAuth();
    if (!beacon) return;
    try {
      const res = await api.toggleFlare(beacon.id);
      setBeacon(res.beacon);
      onBeaconUpdated(res.beacon);
    } catch (err: unknown) {
      setStatusMsg((err as Error).message);
    }
  };

  const handleSquadToggle = async () => {
    if (!currentUser) return onRequireAuth();
    if (!beacon) return;
    setStatusMsg(null);
    try {
      if (beacon.viewerInSquad) {
        const res = await api.toggleSquad(beacon.id);
        setBeacon(res.beacon);
        onBeaconUpdated(res.beacon);
      } else {
        const isRedo = Boolean(myRequest);
        const res = await api.requestJoinSquad(beacon.id);
        setMyRequest(res.request);
        setStatusMsg(isRedo ? 'Join request re-sent to the host!' : 'Join request sent to the host!');
      }
    } catch (err: unknown) {
      setStatusMsg((err as Error).message);
    }
  };

  const handleRespondRequest = async (requestId: string, decision: 'accept' | 'decline') => {
    if (!beacon) return;
    setStatusMsg(null);
    try {
      const res = await api.respondJoinRequest(requestId, decision);
      setBeacon(res.beacon);
      onBeaconUpdated(res.beacon);
      setPendingRequests((prev) => prev.filter((r) => r.id !== requestId));
      setStatusMsg(
        decision === 'accept'
          ? `Accepted @${res.request.callsign} into your squad!`
          : `Declined @${res.request.callsign} — they have been notified.`
      );
    } catch (err: unknown) {
      setStatusMsg((err as Error).message);
    }
  };

  const handleSendRadio = async () => {
    if (!currentUser) return onRequireAuth();
    if (!beacon || !radioText.trim()) return;
    setSending(true);
    try {
      const res = await api.sendTransmission(beacon.id, radioText.trim());
      setTransmissions((prev) => [...prev, res.transmission]);
      setRadioText('');
    } catch (err: unknown) {
      setStatusMsg((err as Error).message);
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async () => {
    if (!beacon) return;
    try {
      await api.deleteBeacon(beacon.id);
      onBeaconDeleted(beacon.id);
      onClose();
    } catch (err: unknown) {
      setStatusMsg((err as Error).message);
    }
  };

  const handleReport = () => {
    if (!currentUser) return onRequireAuth();
    if (!beacon) return;
    setSelectedReportReason(null);
    setReportMenuOpen((prev) => !prev);
  };

  const handleSubmitReport = async () => {
    if (!currentUser) return onRequireAuth();
    if (!beacon || !selectedReportReason) return;
    try {
      await api.report('beacon', beacon.id, selectedReportReason);
      setReportMenuOpen(false);
      setStatusMsg(`Report submitted (${selectedReportReason}). Thank you for keeping CaisterPlayz safe.`);
      setSelectedReportReason(null);
    } catch (err: unknown) {
      setStatusMsg((err as Error).message);
    }
  };

  const handleBlockAuthor = async () => {
    if (!currentUser) return onRequireAuth();
    if (!beacon?.author) return;
    try {
      await api.blockUser(beacon.author.id);
      onBeaconDeleted(beacon.id);
      onClose();
    } catch (err: unknown) {
      setStatusMsg((err as Error).message);
    }
  };

  const handleLaunchRoblox = async () => {
    if (!beacon?.roblox) return;
    const { deepLinkUrl, webUrl } = beacon.roblox;
    if (Platform.OS !== 'web') {
      const supported = await Linking.canOpenURL(deepLinkUrl).catch(() => false);
      if (supported) {
        await Linking.openURL(deepLinkUrl);
        return;
      }
    }
    await Linking.openURL(webUrl).catch(() => {
      Alert.alert('Roblox Link', webUrl);
    });
  };

  const meta = beacon ? SIGNAL_META[beacon.signalType] || SIGNAL_META.squad_call : SIGNAL_META.squad_call;
  const accent = beacon ? realmAccent(beacon.realm) : COLORS.fortnite;
  const isOwner = Boolean(currentUser && beacon?.author?.id === currentUser.id);

  return (
    <Modal visible={Boolean(beaconId)} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.backdrop}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.eyebrow, { color: meta.color }]}>
                {beacon ? `${beacon.realm.toUpperCase()} · ${meta.label.toUpperCase()}` : 'LOADING DOSSIER'}
              </Text>
              <Text style={styles.title} numberOfLines={2}>
                {beacon?.title
                  ? beacon.title.replace(/^Dropping\s+/i, 'Landing at ')
                  : 'Loading post...'}
              </Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={COLORS.textMuted} />
            </Pressable>
          </View>

          {loading || !beacon ? (
            <View style={styles.loadingWrap}>
              <ActivityIndicator size="large" color={COLORS.fortnite} />
            </View>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
              {/* LOBBY DROP CARD (game-style, not a social post) */}
              <View style={styles.dropCard}>
                <View style={styles.dropCardLeft}>
                  <Text style={styles.dropLabel}>DROP ZONE</Text>
                  <Text style={styles.dropPoi} numberOfLines={2}>
                    {(beacon.sectorLabel || 'Custom Spot').toUpperCase()}
                  </Text>
                  <View style={styles.dropStatsRow}>
                    <View style={styles.dropStat}>
                      <Text style={styles.dropStatLbl}>GRID</Text>
                      <Text style={styles.dropStatVal}>
                        {(beacon.mapX * 100).toFixed(0)}-{(beacon.mapY * 100).toFixed(0)}
                      </Text>
                    </View>
                    <View style={styles.dropStat}>
                      <Text style={styles.dropStatLbl}>SQUAD</Text>
                      <Text style={styles.dropStatVal}>
                        {beacon.squadMembers.length}/{beacon.squadMax}
                      </Text>
                    </View>
                    <View style={styles.dropStat}>
                      <Text style={styles.dropStatLbl}>LOCKED</Text>
                      <Text style={styles.dropStatVal}>{formatRelativeTime(beacon.createdAt)}</Text>
                    </View>
                  </View>
                </View>
                <View style={styles.hostChip}>
                  <Text style={styles.hostChipLbl}>HOST</Text>
                  <Text style={styles.hostChipName} numberOfLines={1}>
                    {beacon.author?.epicName || beacon.author?.displayName || 'Unknown'}
                  </Text>
                </View>
              </View>

              {/* Real Uploaded Photo or Video */}
              {!!beacon.mediaUrl &&
                ((beacon.mediaUrl.startsWith('data:video/') ||
                  beacon.mediaUrl.includes('#video') ||
                  /\.(mp4|mov|webm|m4v)(\?|$)/i.test(beacon.mediaUrl)) &&
                Platform.OS === 'web' ? (
                  // @ts-ignore web video element
                  <video
                    src={resolveMediaUrl(beacon.mediaUrl).replace(/#video$/, '')}
                    controls
                    playsInline
                    style={{
                      width: '100%',
                      height: 220,
                      borderRadius: 14,
                      backgroundColor: '#000',
                      objectFit: 'cover',
                    }}
                  />
                ) : (
                  <Image
                    source={{ uri: resolveMediaUrl(beacon.mediaUrl) }}
                    style={styles.mediaImg}
                    resizeMode="contain"
                  />
                ))}

              {/* Fortnite Live Attachment */}
              {beacon.fortnite &&
                (beacon.fortnite.islandCode || beacon.fortnite.cosmeticName) && (
                  <View style={styles.gameCard}>
                    {!!beacon.fortnite.cosmeticImage && (
                      <Image
                        source={{ uri: beacon.fortnite.cosmeticImage }}
                        style={styles.cosmeticImg}
                      />
                    )}
                    <View style={{ flex: 1, gap: 4 }}>
                      {!!beacon.fortnite.cosmeticName && (
                        <>
                          <Text style={styles.gameCardEyebrow}>FORTNITE LOADOUT PIN</Text>
                          <Text style={styles.gameCardTitle}>{beacon.fortnite.cosmeticName}</Text>
                          <Text style={styles.gameCardSub}>{beacon.fortnite.cosmeticRarity}</Text>
                        </>
                      )}
                      {!!beacon.fortnite.islandCode && (
                        <View style={styles.codePill}>
                          <Ionicons name="planet" size={14} color={COLORS.fortnite} />
                          <Text style={styles.codeText}>
                            ISLAND CODE: {beacon.fortnite.islandCode}
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                )}

              {/* Roblox Live Experience Card */}
              {beacon.roblox && (
                <View style={styles.rbxCard}>
                  {!!beacon.roblox.gameBanner && (
                    <Image
                      source={{ uri: beacon.roblox.gameBanner }}
                      style={styles.rbxBanner}
                      resizeMode="cover"
                    />
                  )}
                  <View style={styles.rbxBody}>
                    <View style={styles.rbxTop}>
                      {!!beacon.roblox.gameIcon && (
                        <Image source={{ uri: beacon.roblox.gameIcon }} style={styles.rbxIcon} />
                      )}
                      <View style={{ flex: 1 }}>
                        <Text style={styles.rbxTitle} numberOfLines={1}>
                          {beacon.roblox.gameName}
                        </Text>
                        <Text style={styles.gameCardSub}>
                          by {beacon.roblox.creatorName} · Place #{beacon.roblox.placeId}
                        </Text>
                        <Text style={styles.rbxStats}>
                          {formatCompactNumber(beacon.roblox.playing)} playing ·{' '}
                          {formatCompactNumber(beacon.roblox.visits)} visits
                        </Text>
                      </View>
                    </View>
                    <Pressable onPress={handleLaunchRoblox} style={styles.launchRbxBtn}>
                      <Ionicons name="play" size={15} color="#FFF" />
                      <Text style={styles.launchRbxText}>LAUNCH LIVE IN ROBLOX</Text>
                    </Pressable>
                  </View>
                </View>
              )}

              {/* Action Row: Flare + Squad Drop-In */}
              <View style={styles.actionRow}>
                <Pressable
                  onPress={handleFlare}
                  style={[
                    styles.actionBtn,
                    beacon.viewerFlared && {
                      borderColor: COLORS.fortniteGold,
                      backgroundColor: 'rgba(250, 204, 21, 0.16)',
                    },
                  ]}
                >
                  <Ionicons
                    name={beacon.viewerFlared ? 'flame' : 'flame-outline'}
                    size={18}
                    color={beacon.viewerFlared ? COLORS.fortniteGold : COLORS.text}
                  />
                  <Text style={styles.actionBtnText}>
                    BOOST ({formatCompactNumber(beacon.flareCount)})
                  </Text>
                </Pressable>

                <Pressable
                  onPress={handleSquadToggle}
                  style={[
                    styles.actionBtn,
                    styles.squadActionBtn,
                    {
                      backgroundColor: beacon.viewerInSquad ? COLORS.surfaceHighlight : accent,
                      borderColor: accent,
                    },
                  ]}
                >
                  <Ionicons
                    name={beacon.viewerInSquad ? 'checkmark-circle' : 'people'}
                    size={18}
                    color={
                      beacon.viewerInSquad
                        ? accent
                        : beacon.realm === 'fortnite'
                        ? '#060A11'
                        : '#FFF'
                    }
                  />
                  <Text
                    style={[
                      styles.actionBtnText,
                      {
                        color: beacon.viewerInSquad
                          ? accent
                          : beacon.realm === 'fortnite'
                          ? '#060A11'
                          : '#FFF',
                      },
                    ]}
                  >
                    {beacon.viewerInSquad
                      ? `IN SQUAD (${beacon.squadMembers.length}/${beacon.squadMax})`
                      : myRequest?.status === 'pending'
                      ? 'PENDING · TAP TO REDO REQUEST'
                      : myRequest?.status === 'declined'
                      ? 'DECLINED · TAP TO REDO REQUEST'
                      : `REQUEST TO JOIN (${beacon.squadMembers.length}/${beacon.squadMax})`}
                  </Text>
                </Pressable>
              </View>

              {/* Host Approval Panel for Incoming Join Requests */}
              {isOwner && pendingRequests.length > 0 && (
                <View style={[styles.sectionBox, { borderColor: '#38BDF8' }]}>
                  <Text style={[styles.sectionTitle, { color: '#38BDF8' }]}>
                    JOIN REQUESTS ({pendingRequests.length})
                  </Text>
                  <View style={{ gap: 8 }}>
                    {pendingRequests.map((req) => (
                      <View key={req.id} style={styles.reqRow}>
                        <View style={{ flex: 1 }}>
                          <Text style={styles.slotName}>{req.displayName}</Text>
                          <Text style={styles.slotMeta}>@{req.callsign} wants to join</Text>
                        </View>
                        <Pressable
                          onPress={() => handleRespondRequest(req.id, 'accept')}
                          style={styles.acceptBtn}
                        >
                          <Text style={styles.acceptText}>ACCEPT</Text>
                        </Pressable>
                        <Pressable
                          onPress={() => handleRespondRequest(req.id, 'decline')}
                          style={styles.declineBtn}
                        >
                          <Text style={styles.declineText}>DECLINE</Text>
                        </Pressable>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              {/* LOBBY SLOTS (side-by-side like a game lobby) */}
              <View style={styles.sectionBox}>
                <Text style={styles.sectionTitle}>LOBBY</Text>
                <View style={styles.lobbyRow}>
                  {beacon.squadMembers.map((m, idx) => (
                    <View key={m.userId} style={styles.lobbySlotFilled}>
                      <Text style={styles.lobbySlotNum}>{idx + 1}</Text>
                      <View style={styles.lobbyAvatar}>
                        <Text style={styles.lobbyAvatarTxt}>
                          {(m.epicName || m.displayName || '?')[0].toUpperCase()}
                        </Text>
                      </View>
                      <Text style={styles.lobbyName} numberOfLines={1}>
                        {m.epicName || m.displayName}
                      </Text>
                      <Text style={styles.lobbyRole}>{idx === 0 ? 'HOST' : 'READY'}</Text>
                    </View>
                  ))}
                  {Array.from({
                    length: Math.max(0, Math.min(4, beacon.squadMax - beacon.squadMembers.length)),
                  }).map((_, i) => (
                    <View key={`open-${i}`} style={styles.lobbySlotOpen}>
                      <Ionicons name="add" size={22} color="#38BDF8" />
                      <Text style={styles.lobbyOpenTxt}>OPEN</Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* Squad Comms */}
              <View style={styles.sectionBox}>
                <Text style={styles.sectionTitle}>
                  SQUAD COMMS ({transmissions.length})
                </Text>
                {transmissions.length === 0 ? (
                  <Text style={styles.emptyRadio}>
                    Quiet so far. Drop a message for the squad.
                  </Text>
                ) : (
                  <View style={{ gap: 8 }}>
                    {transmissions.map((t) => (
                      <View key={t.id} style={styles.radioMsg}>
                        <View style={styles.radioHeader}>
                          <Text style={[styles.radioAuthor, { color: accent }]}>
                            @{t.author.callsign}
                          </Text>
                          <Text style={styles.radioTime}>{formatRelativeTime(t.createdAt)}</Text>
                        </View>
                        <Text style={styles.radioBody}>{t.body}</Text>
                      </View>
                    ))}
                  </View>
                )}

                <View style={styles.radioInputRow}>
                  <TextInput
                    style={styles.radioInput}
                    value={radioText}
                    onChangeText={setRadioText}
                    placeholder="Write a comment..."
                    placeholderTextColor={COLORS.textDim}
                    onSubmitEditing={handleSendRadio}
                  />
                  <Pressable
                    onPress={handleSendRadio}
                    disabled={sending}
                    style={[styles.sendBtn, { backgroundColor: accent }]}
                  >
                    {sending ? (
                      <ActivityIndicator size="small" color="#060A11" />
                    ) : (
                      <Ionicons
                        name="send"
                        size={16}
                        color={beacon.realm === 'fortnite' ? '#060A11' : '#FFF'}
                      />
                    )}
                  </Pressable>
                </View>
              </View>

              {statusMsg && <Text style={styles.statusText}>{statusMsg}</Text>}

              {/* 4-Option Report Reason Picker */}
              {reportMenuOpen && !isOwner && (
                <View style={styles.reportCard}>
                  <View style={styles.reportHeader}>
                    <Text style={styles.reportTitle}>SELECT A REPORT REASON</Text>
                    <Pressable onPress={() => setReportMenuOpen(false)}>
                      <Ionicons name="close" size={16} color={COLORS.textMuted} />
                    </Pressable>
                  </View>
                  <View style={{ gap: 8 }}>
                    {REPORT_REASONS.map((reason) => {
                      const active = selectedReportReason === reason;
                      return (
                        <Pressable
                          key={reason}
                          onPress={() => setSelectedReportReason(reason)}
                          style={({ pressed }) => [
                            styles.reportOptionBtn,
                            active && {
                              borderColor: '#EF4444',
                              backgroundColor: 'rgba(239, 68, 68, 0.16)',
                            },
                            pressed && { opacity: 0.75 },
                          ]}
                        >
                          <Ionicons
                            name={active ? 'radio-button-on' : 'radio-button-off'}
                            size={16}
                            color={active ? '#EF4444' : COLORS.textMuted}
                          />
                          <Text style={styles.reportOptionText}>{reason}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                    <Pressable
                      onPress={() => {
                        setReportMenuOpen(false);
                        setSelectedReportReason(null);
                      }}
                      style={[styles.safetyBtn, { flex: 1, justifyContent: 'center' }]}
                    >
                      <Text style={styles.safetyText}>CANCEL</Text>
                    </Pressable>
                    <Pressable
                      disabled={!selectedReportReason}
                      onPress={handleSubmitReport}
                      style={[
                        styles.reportSubmitBtn,
                        !selectedReportReason && { opacity: 0.4 },
                      ]}
                    >
                      <Text style={styles.reportSubmitText}>SUBMIT REPORT</Text>
                    </Pressable>
                  </View>
                </View>
              )}

              {/* Safety / Owner Controls (Apple App Store Guideline 1.2) */}
              <View style={styles.safetyRow}>
                {isOwner ? (
                  <Pressable onPress={handleDelete} style={styles.dangerBtn}>
                    <Ionicons name="trash-outline" size={14} color={COLORS.danger} />
                    <Text style={styles.dangerText}>DELETE POST</Text>
                  </Pressable>
                ) : (
                  <>
                    <Pressable onPress={handleReport} style={styles.safetyBtn}>
                      <Ionicons name="flag-outline" size={14} color={COLORS.textMuted} />
                      <Text style={styles.safetyText}>REPORT</Text>
                    </Pressable>
                    <Pressable onPress={handleBlockAuthor} style={styles.safetyBtn}>
                      <Ionicons name="ban-outline" size={14} color={COLORS.danger} />
                      <Text style={[styles.safetyText, { color: COLORS.danger }]}>BLOCK USER</Text>
                    </Pressable>
                  </>
                )}
              </View>
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 6, 14, 0.84)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  sheet: {
    backgroundColor: '#0B1018',
    borderRadius: 0,
    borderWidth: 1.5,
    borderColor: '#38BDF8',
    borderTopWidth: 4,
    borderTopColor: '#FF7A00',
    width: '100%',
    maxWidth: 580,
    alignSelf: 'center',
    maxHeight: '90%',
    paddingBottom: 16,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 12,
    borderBottomWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '900',
    marginTop: 2,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.22)',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingWrap: {
    height: 240,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    padding: 18,
    gap: 14,
  },
  metaStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  authorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.bg,
  },
  avatarFallback: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 16,
    fontWeight: '900',
  },
  authorName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '800',
  },
  authorSub: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginTop: 1,
  },
  coordTag: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  coordText: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '800',
  },
  briefText: {
    color: '#E2E8F0',
    fontSize: 14,
    lineHeight: 21,
  },
  mediaImg: {
    width: '100%',
    aspectRatio: 720 / 440,
    borderRadius: 10,
    backgroundColor: '#05070A',
    borderWidth: 1.5,
    borderColor: '#38BDF8',
  },
  gameCard: {
    flexDirection: 'row',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: 'rgba(0, 229, 255, 0.25)',
    alignItems: 'center',
  },
  cosmeticImg: {
    width: 68,
    height: 68,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceElevated,
  },
  gameCardEyebrow: {
    color: COLORS.fortnite,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1,
  },
  gameCardTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '800',
  },
  gameCardSub: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  codePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    marginTop: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.fortniteGlow,
  },
  codeText: {
    color: COLORS.fortnite,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.6,
  },
  rbxCard: {
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: 'rgba(255, 46, 99, 0.35)',
  },
  rbxBanner: {
    width: '100%',
    height: 130,
  },
  rbxBody: {
    padding: 12,
    gap: 10,
  },
  rbxTop: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
  },
  rbxIcon: {
    width: 48,
    height: 48,
    borderRadius: 10,
  },
  rbxTitle: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: '900',
  },
  rbxStats: {
    color: COLORS.roblox,
    fontSize: 11,
    fontWeight: '800',
    marginTop: 2,
  },
  launchRbxBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.roblox,
    borderRadius: 10,
    paddingVertical: 10,
  },
  launchRbxText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    backgroundColor: COLORS.bg,
  },
  squadActionBtn: {
    flex: 1,
  },
  actionBtnText: {
    color: COLORS.text,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  sectionBox: {
    padding: 14,
    borderRadius: 16,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  sectionTitle: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  squadGrid: {
    gap: 8,
  },
  squadSlotFilled: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceElevated,
  },
  slotIndex: {
    color: COLORS.fortniteGold,
    fontSize: 12,
    fontWeight: '900',
  },
  slotName: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: '800',
  },
  slotMeta: {
    color: COLORS.textMuted,
    fontSize: 11,
  },
  squadSlotOpen: {
    padding: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  slotOpenText: {
    color: COLORS.textDim,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
  },
  emptyRadio: {
    color: COLORS.textDim,
    fontSize: 12,
    fontStyle: 'italic',
  },
  radioMsg: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceElevated,
    gap: 3,
  },
  radioHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  radioAuthor: {
    fontSize: 11,
    fontWeight: '800',
  },
  radioTime: {
    color: COLORS.textDim,
    fontSize: 10,
  },
  radioBody: {
    color: COLORS.text,
    fontSize: 13,
    lineHeight: 18,
  },
  radioInputRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  radioInput: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: COLORS.text,
    fontSize: 13,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusText: {
    color: COLORS.fortniteGold,
    fontSize: 12,
    fontWeight: '600',
  },
  safetyRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
    paddingTop: 4,
  },
  safetyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: COLORS.bg,
  },
  safetyText: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  dangerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.4)',
    backgroundColor: 'rgba(239,68,68,0.1)',
  },
  dangerText: {
    color: COLORS.danger,
    fontSize: 11,
    fontWeight: '900',
  },
  reqRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    backgroundColor: COLORS.surfaceElevated,
  },
  acceptBtn: {
    backgroundColor: '#22C55E',
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  acceptText: { color: '#05070A', fontSize: 10, fontWeight: '900' },
  declineBtn: {
    backgroundColor: 'rgba(239,68,68,0.18)',
    borderWidth: 1,
    borderColor: COLORS.danger,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  declineText: { color: COLORS.danger, fontSize: 10, fontWeight: '900' },
  dropCard: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    backgroundColor: '#0A0E16',
    borderLeftWidth: 4,
    borderLeftColor: '#FF7A00',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    transform: [{ skewX: '-2deg' }],
  },
  dropCardLeft: { flex: 1, gap: 6 },
  dropLabel: { color: '#38BDF8', fontSize: 10, fontWeight: '900', letterSpacing: 1.6 },
  dropPoi: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 0.5,
  },
  dropStatsRow: { flexDirection: 'row', gap: 18, marginTop: 4 },
  dropStat: { gap: 1 },
  dropStatLbl: { color: '#64748B', fontSize: 9, fontWeight: '900', letterSpacing: 1.2 },
  dropStatVal: { color: '#FF7A00', fontSize: 14, fontWeight: '900' },
  hostChip: {
    alignSelf: 'flex-start',
    backgroundColor: '#FF7A00',
    paddingHorizontal: 12,
    paddingVertical: 8,
    maxWidth: 140,
    transform: [{ skewX: '-8deg' }],
  },
  hostChipLbl: { color: '#05070A', fontSize: 9, fontWeight: '900', letterSpacing: 1.2 },
  hostChipName: { color: '#05070A', fontSize: 14, fontWeight: '900' },
  lobbyRow: { flexDirection: 'row', gap: 8 },
  lobbySlotFilled: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 6,
    gap: 6,
    backgroundColor: '#131A26',
    borderBottomWidth: 3,
    borderBottomColor: '#FF7A00',
  },
  lobbySlotNum: { position: 'absolute', top: 4, left: 6, color: '#64748B', fontSize: 10, fontWeight: '900' },
  lobbyAvatar: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#05070A',
    borderWidth: 2,
    borderColor: '#38BDF8',
    transform: [{ rotate: '45deg' }],
  },
  lobbyAvatarTxt: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
    transform: [{ rotate: '-45deg' }],
  },
  lobbyName: { color: '#FFFFFF', fontSize: 12, fontWeight: '900', marginTop: 4, maxWidth: '100%' },
  lobbyRole: { color: '#22C55E', fontSize: 9, fontWeight: '900', letterSpacing: 1 },
  lobbySlotOpen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 4,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(56, 189, 248, 0.45)',
    minHeight: 110,
  },
  lobbyOpenTxt: { color: '#38BDF8', fontSize: 10, fontWeight: '900', letterSpacing: 1.2 },
  reportCard: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: '#0A0E16',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.45)',
    gap: 10,
  },
  reportHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reportTitle: {
    color: '#EF4444',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  reportOptionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#131A26',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  reportOptionText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  reportSubmitBtn: {
    flex: 1.4,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: '#EF4444',
  },
  reportSubmitText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
});
