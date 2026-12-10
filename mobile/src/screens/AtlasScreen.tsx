import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  Beacon,
  DraftPreload,
  FortniteMapData,
  FortniteNewsData,
  FortniteShopData,
  Realm,
  ServerHealth,
} from '../types';
import { COLORS, formatCompactNumber } from '../theme/tokens';
import { DropSpot3DModal } from '../components/DropSpot3DModal';

interface Props {
  realm: Realm;
  onChangeRealm: (r: Realm) => void;
  beacons: Beacon[];
  fortniteMap: FortniteMapData | null;
  fortniteNews: FortniteNewsData | null;
  fortniteShop: FortniteShopData | null;
  health: ServerHealth | null;
  mapLoading: boolean;
  mapError: string | null;
  refreshing: boolean;
  onRefresh: () => void;
  onRetryMap: () => void;
  onOpenComposer: (preload: DraftPreload) => void;
  onOpenBeacon: (beaconId: string) => void;
}

const CHANNEL_URL = 'https://www.youtube.com/@CaisterPlayz';

export function AtlasScreen({
  realm,
  onChangeRealm,
  beacons,
  fortniteMap,
  health,
  mapLoading,
  mapError,
  onRetryMap,
  onOpenComposer,
  onOpenBeacon,
}: Props) {
  const { width } = useWindowDimensions();
  const [isCaisterLive, setIsCaisterLive] = useState(false);
  const [show3DModal, setShow3DModal] = useState(false);

  // Automatically check if CaisterPlayz is truly live on YouTube (read-only, non-clickable)
  useEffect(() => {
    let active = true;
    const checkLiveStatus = async () => {
      try {
        const liveUrl = `${CHANNEL_URL}/live`;
        let html = '';
        if (Platform.OS === 'web') {
          const res = await fetch(
            `https://api.allorigins.win/get?url=${encodeURIComponent(liveUrl)}`
          );
          if (res.ok) {
            const data = await res.json();
            html = typeof data?.contents === 'string' ? data.contents : '';
          }
        } else {
          const res = await fetch(liveUrl);
          if (res.ok) html = await res.text();
        }
        const trulyLive =
          html.includes('"isLive":true') || html.includes('"isLiveNow":true');
        if (active) setIsCaisterLive(trulyLive);
      } catch {
        if (active) setIsCaisterLive(false);
      }
    };
    checkLiveStatus();
    const timer = setInterval(checkLiveStatus, 60_000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  const fnBeacons = useMemo(
    () => beacons.filter((b) => b.realm === 'fortnite'),
    [beacons]
  );

  const mapCircleSize = Math.max(260, Math.min(width - 48, 440));
  const mapImage = fortniteMap?.images?.pois || fortniteMap?.images?.blank || '';

  const handleOpenChannel = () => {
    Linking.openURL(CHANNEL_URL).catch(() => {});
  };

  return (
    <ScrollView
      style={styles.root}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* TOP ROW: Left = Live Tracker (gold outline + green & red dots) | Right = Link to Channel */}
      <View style={styles.topRow}>
        {/* LIVE TRACKER (Read-only — reflects real YouTube live status for CaisterPlayz) */}
        <View pointerEvents="none" style={styles.trackerBubble}>
          <Text style={styles.trackerTitle}>Live{'\n'}Tracker</Text>
          <View style={styles.dotsRow}>
            <View
              style={[
                styles.statusDot,
                styles.greenDot,
                !isCaisterLive && styles.dotDim,
              ]}
            />
            <View
              style={[
                styles.statusDot,
                styles.redDot,
                isCaisterLive && styles.dotDim,
              ]}
            />
          </View>
          <Text style={styles.trackerStatus}>
            {isCaisterLive ? 'LIVE NOW' : 'Offline'} · {formatCompactNumber(beacons.length)} posts
          </Text>
        </View>

        {/* LINK TO CHANNEL */}
        <View style={styles.channelCol}>
          <Text style={styles.channelHeading}>Link to{'\n'}Channel</Text>
          <Ionicons name="arrow-down" size={26} color="#FFFFFF" style={{ marginVertical: 4 }} />
          <Pressable
            onPress={handleOpenChannel}
            style={({ pressed }) => [styles.channelPill, pressed && { opacity: 0.85 }]}
          >
            <Ionicons name="logo-youtube" size={18} color="#FF1E56" />
            <Text style={styles.channelPillText}>CaisterPlayz</Text>
          </Pressable>
        </View>
      </View>

      {/* BOTTOM SECTION: Big Circular Current Map + "Current Map" label */}
      <View style={styles.mapSection}>
        <Pressable
          onPress={() => setShow3DModal(true)}
          style={[
            styles.mapCircle,
            {
              width: mapCircleSize,
              height: mapCircleSize,
              borderRadius: mapCircleSize / 2,
            },
          ]}
        >
          {mapLoading && !mapImage ? (
            <View style={styles.mapCenter}>
              <ActivityIndicator size="large" color={COLORS.fortnite} />
            </View>
          ) : mapError && !mapImage ? (
            <Pressable onPress={onRetryMap} style={styles.mapCenter}>
              <Text style={styles.retryText}>Tap to reload map</Text>
            </Pressable>
          ) : (
            <>
              <Image
                source={{ uri: mapImage }}
                style={StyleSheet.absoluteFill}
                resizeMode="cover"
              />
              {/* Real user post pins right on the circular map */}
              {fnBeacons.map((b) => (
                <Pressable
                  key={b.id}
                  onPress={(e) => {
                    e.stopPropagation();
                    onOpenBeacon(b.id);
                  }}
                  style={[
                    styles.pinDot,
                    {
                      left: b.mapX * mapCircleSize - 12,
                      top: b.mapY * mapCircleSize - 12,
                    },
                  ]}
                >
                  <Ionicons name="location" size={14} color="#05070A" />
                </Pressable>
              ))}
            </>
          )}
        </Pressable>

        <View style={styles.mapLabelRow}>
          <Ionicons name="arrow-up" size={26} color={COLORS.fortnite} />
          <Text style={styles.currentMapTitle}>Current Map</Text>
        </View>
        <Text style={styles.mapHint}>Tap the map to lock a landing spot</Text>

        <Pressable
          onPress={() => setShow3DModal(true)}
          style={({ pressed }) => [styles.btn3D, pressed && { opacity: 0.85 }]}
        >
          <Ionicons name="cube-outline" size={18} color="#05070A" />
          <Text style={styles.btn3DText}>3D EXAMPLE — PICK EXACT DROP SPOT</Text>
        </Pressable>
      </View>

      <DropSpot3DModal
        visible={show3DModal}
        mapData={fortniteMap}
        onClose={() => setShow3DModal(false)}
        onConfirmDrop={(preload) => onOpenComposer(preload)}
      />

      {/* SCROLL DOWN #1: Current Online Players (# pill) */}
      <View style={styles.scrollHintRow}>
        <Text style={styles.scrollHintText}>Scroll</Text>
        <Ionicons name="arrow-down" size={20} color={COLORS.textMuted} />
      </View>

      <View style={styles.onlineBubble}>
        <Text style={styles.onlineTitle}>Current{'\n'}Online{'\n'}Players</Text>
        <View style={styles.countRow}>
          <Text style={styles.hashSymbol}>#</Text>
          <View style={styles.countPill}>
            <Text style={styles.countPillText}>
              {formatCompactNumber(Math.max(health?.stats.users ?? 0, health?.connectedLiveClients ?? 1))}
            </Text>
          </View>
        </View>
      </View>

      {/* SCROLL DOWN #2: Find Team (Online users locked onto a landing spot) */}
      <View style={styles.findTeamSection}>
        <Text style={styles.findTeamTitle}>Find Team</Text>
        <View style={styles.findTeamDivider} />

        {beacons.length === 0 ? (
          <View style={styles.findTeamEmpty}>
            <Text style={styles.findTeamEmptyText}>
              Any online website users will appear here when in a lock on landing spot.
            </Text>
            <Pressable
              onPress={() => setShow3DModal(true)}
              style={styles.lockSpotBtn}
            >
              <Text style={styles.lockSpotBtnText}>LOCK A LANDING SPOT</Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.teamList}>
            {beacons.map((b) => (
              <Pressable
                key={b.id}
                onPress={() => onOpenBeacon(b.id)}
                style={styles.teamRow}
              >
                <View style={styles.onlineDotSmall} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.teamUser}>
                    {b.author?.displayName || 'Player'} @{b.author?.callsign}
                  </Text>
                  <Text style={styles.teamSpot}>
                    Landing spot: {b.sectorLabel || b.title} · {b.squadMembers.length}/{b.squadMax}
                  </Text>
                </View>
                <View style={styles.joinTeamPill}>
                  <Text style={styles.joinTeamText}>VIEW</Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bgDeep,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 22,
    paddingBottom: 80,
    alignItems: 'center',
    gap: 28,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    gap: 16,
  },
  trackerBubble: {
    flex: 1,
    minHeight: 170,
    backgroundColor: COLORS.surface,
    borderWidth: 3,
    borderColor: '#38BDF8',
    borderRadius: 36,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    gap: 12,
  },
  trackerTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
    textAlign: 'center',
    lineHeight: 26,
  },
  dotsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 22,
  },
  statusDot: {
    width: 18,
    height: 18,
    borderRadius: 9,
  },
  greenDot: {
    backgroundColor: '#22C55E',
  },
  redDot: {
    backgroundColor: '#EF4444',
  },
  dotDim: {
    opacity: 0.25,
  },
  trackerStatus: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  channelCol: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  channelHeading: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
    textAlign: 'center',
    lineHeight: 26,
  },
  channelPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: '#FF7A00',
    borderWidth: 2.5,
    borderColor: '#38BDF8',
  },
  channelPillText: {
    color: '#05070A',
    fontSize: 14,
    fontWeight: '900',
  },
  mapSection: {
    alignItems: 'center',
    gap: 12,
    width: '100%',
  },
  mapCircle: {
    overflow: 'hidden',
    borderWidth: 3.5,
    borderColor: '#38BDF8',
    backgroundColor: COLORS.surface,
    position: 'relative',
  },
  mapCenter: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: {
    color: COLORS.fortnite,
    fontSize: 14,
    fontWeight: '800',
  },
  pinDot: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.fortnite,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: '#05070A',
  },
  mapLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  currentMapTitle: {
    color: '#FFFFFF',
    fontSize: 30,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  mapHint: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  btn3D: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FF7A00',
    borderWidth: 2.5,
    borderColor: '#38BDF8',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 999,
  },
  btn3DText: {
    color: '#05070A',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.7,
  },
  scrollHintRow: {
    alignItems: 'center',
    gap: 2,
    marginTop: 6,
  },
  scrollHintText: {
    color: COLORS.textMuted,
    fontSize: 14,
    fontWeight: '800',
  },
  onlineBubble: {
    width: '100%',
    maxWidth: 360,
    alignSelf: 'flex-start',
    backgroundColor: COLORS.surface,
    borderWidth: 3,
    borderColor: '#38BDF8',
    borderRadius: 42,
    paddingVertical: 24,
    paddingHorizontal: 26,
    gap: 16,
  },
  onlineTitle: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '900',
    lineHeight: 33,
  },
  countRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  hashSymbol: {
    color: '#FF7A00',
    fontSize: 34,
    fontWeight: '900',
  },
  countPill: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 999,
    backgroundColor: COLORS.bgDeep,
    borderWidth: 2.5,
    borderColor: '#38BDF8',
    alignItems: 'center',
  },
  countPillText: {
    color: '#FF7A00',
    fontSize: 20,
    fontWeight: '900',
  },
  findTeamSection: {
    width: '100%',
    gap: 12,
    marginTop: 10,
  },
  findTeamTitle: {
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '900',
  },
  findTeamDivider: {
    width: '100%',
    height: 2.5,
    backgroundColor: '#38BDF8',
  },
  findTeamEmpty: {
    paddingVertical: 20,
    gap: 14,
  },
  findTeamEmptyText: {
    color: '#E2E8F0',
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 26,
  },
  lockSpotBtn: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.fortnite,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  lockSpotBtnText: {
    color: '#05070A',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  teamList: {
    gap: 10,
  },
  teamRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
  },
  onlineDotSmall: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#22C55E',
  },
  teamUser: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
  },
  teamSpot: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
    marginTop: 2,
  },
  joinTeamPill: {
    backgroundColor: COLORS.fortnite,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  joinTeamText: {
    color: '#05070A',
    fontSize: 11,
    fontWeight: '900',
  },
});
