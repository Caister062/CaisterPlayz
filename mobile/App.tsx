import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import {
  api,
  CommunityPoll,
  GlobalAnnouncement,
  hydrateStoredConfig,
  JoinRequest,
  UserNotification,
} from './src/services/api';
import {
  Beacon,
  DraftPreload,
  FortniteMapData,
  FortniteNewsData,
  FortniteShopData,
  Realm,
  ServerHealth,
  UserProfile,
} from './src/types';
import { COLORS, formatCompactNumber, realmAccent } from './src/theme/tokens';
import { isAdminCallsign } from './src/utils/moderation';
import { AtlasScreen } from './src/screens/AtlasScreen';
import { LiveStreamScreen } from './src/screens/LiveStreamScreen';
import { RadarScreen } from './src/screens/RadarScreen';
import { CommandProfileScreen } from './src/screens/CommandProfileScreen';
import { SpotlightDeckScreen } from './src/screens/SpotlightDeckScreen';
import { CommunityScreen } from './src/screens/CommunityScreen';
import { AuthGateModal } from './src/components/AuthGateModal';
import { DropComposerModal } from './src/components/DropComposerModal';
import { BeaconDossierModal } from './src/components/BeaconDossierModal';
import { BootSplashScreen } from './src/components/BootSplashScreen';
import { PollPopupCard } from './src/components/PollPopupCard';

type Tab = 'atlas' | 'live' | 'deck' | 'community' | 'radar' | 'command';

const NAV_ITEMS: {
  key: Tab;
  label: string;
  shortLabel: string;
  icon: keyof typeof Ionicons.glyphMap;
  iconActive: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: 'atlas', label: 'World Map', shortLabel: 'MAP', icon: 'compass-outline', iconActive: 'compass' },
  { key: 'deck', label: 'Play Deck', shortLabel: 'DECK', icon: 'albums-outline', iconActive: 'albums' },
  { key: 'community', label: 'Chat & Polls', shortLabel: 'CHAT', icon: 'chatbubbles-outline', iconActive: 'chatbubbles' },
  { key: 'radar', label: 'Shop & Games', shortLabel: 'SHOP', icon: 'flame-outline', iconActive: 'flame' },
  { key: 'command', label: 'Profile', shortLabel: 'PROFILE', icon: 'person-outline', iconActive: 'person' },
];

export default function App() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 960;

  const [tab, setTab] = useState<Tab>('atlas');
  const [communitySubTab, setCommunitySubTab] = useState<'chat' | 'polls' | 'admin'>('chat');
  const [realm, setRealm] = useState<Realm>('fortnite');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [health, setHealth] = useState<ServerHealth | null>(null);
  const [beacons, setBeacons] = useState<Beacon[]>([]);
  const [fortniteMap, setFortniteMap] = useState<FortniteMapData | null>(null);
  const [fortniteNews, setFortniteNews] = useState<FortniteNewsData | null>(null);
  const [fortniteShop, setFortniteShop] = useState<FortniteShopData | null>(null);
  const [announcement, setAnnouncement] = useState<GlobalAnnouncement | null>(null);
  const [featuredPoll, setFeaturedPoll] = useState<CommunityPoll | null>(null);
  const [dismissedPollId, setDismissedPollId] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [mapLoading, setMapLoading] = useState(true);
  const [mapError, setMapError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [authVisible, setAuthVisible] = useState(false);
  const [composerPreload, setComposerPreload] = useState<DraftPreload | null>(null);
  const [composerVisible, setComposerVisible] = useState(false);
  const [activeBeaconId, setActiveBeaconId] = useState<string | null>(null);
  const [incomingRequests, setIncomingRequests] = useState<
    Array<JoinRequest & { beaconTitle: string; sectorLabel: string }>
  >([]);
  const [dismissedReqIds, setDismissedReqIds] = useState<string[]>([]);
  const [respondingReq, setRespondingReq] = useState(false);

  const pendingPreloadRef = useRef<DraftPreload | null>(null);

  // Badass kinetic tab transition animation
  const tabOpacity = useRef(new Animated.Value(1)).current;
  const tabSlideY = useRef(new Animated.Value(0)).current;
  const tabScale = useRef(new Animated.Value(1)).current;
  const slashAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    tabOpacity.setValue(0);
    tabSlideY.setValue(14);
    tabScale.setValue(0.985);
    slashAnim.setValue(0);

    Animated.parallel([
      Animated.timing(tabOpacity, {
        toValue: 1,
        duration: 240,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(tabSlideY, {
        toValue: 0,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(tabScale, {
        toValue: 1,
        duration: 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(slashAnim, {
        toValue: 1,
        duration: 280,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]).start();
  }, [tab, tabOpacity, tabSlideY, tabScale, slashAnim]);

  const slashTranslateX = slashAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [-width * 0.6, width * 1.2],
  });
  const slashOpacity = slashAnim.interpolate({
    inputRange: [0, 0.25, 0.85, 1],
    outputRange: [0, 0.55, 0.25, 0],
  });

  const loadAll = useCallback(async () => {
    try {
      const [h, b, comm, notifRes, reqRes] = await Promise.all([
        api.health(),
        api.listBeacons(),
        api.getCommunity(),
        api.getMyNotifications(),
        api.getIncomingJoinRequests(),
      ]);
      setHealth(h);
      setBeacons(b.beacons);
      setAnnouncement(comm.announcement);
      setFeaturedPoll(comm.polls?.[0] || null);
      setNotifications(notifRes.notifications);
      setIncomingRequests(reqRes.requests);
    } catch {
      setHealth(null);
    }
  }, []);

  // Poll every 10s for new landing spots & incoming squad join requests
  useEffect(() => {
    const id = setInterval(() => {
      loadAll();
    }, 10_000);
    return () => clearInterval(id);
  }, [loadAll]);

  const activeIncomingReq = incomingRequests.find(
    (r) => !dismissedReqIds.includes(r.id)
  );

  const handlePopupRespond = async (requestId: string, decision: 'accept' | 'decline') => {
    setRespondingReq(true);
    setDismissedReqIds((prev) => (prev.includes(requestId) ? prev : [...prev, requestId]));
    try {
      const res = await api.respondJoinRequest(requestId, decision);
      setIncomingRequests((prev) => prev.filter((r) => r.id !== requestId));
      setBeacons((prev) => prev.map((x) => (x.id === res.beacon.id ? res.beacon : x)));
    } catch {
      // already dismissed
    } finally {
      setRespondingReq(false);
    }
  };

  const loadFortniteMap = useCallback(async () => {
    setMapLoading(true);
    setMapError(null);
    try {
      const [mapRes, newsRes, shopRes] = await Promise.all([
        api.liveFortniteMap(),
        api.liveFortniteNews().catch(() => null),
        api.liveFortniteShop().catch(() => null),
      ]);
      setFortniteMap(mapRes);
      if (newsRes) setFortniteNews(newsRes);
      if (shopRes) setFortniteShop(shopRes);
    } catch (err: unknown) {
      setMapError((err as Error).message);
    } finally {
      setMapLoading(false);
    }
  }, []);

  const bootstrap = useCallback(async () => {
    const token = await hydrateStoredConfig();
    await Promise.all([
      loadAll(),
      loadFortniteMap(),
      token
        ? api
            .me()
            .then((res) => setUser(res.user))
            .catch(() => setUser(null))
        : Promise.resolve(),
    ]);
  }, [loadAll, loadFortniteMap]);

  useEffect(() => {
    bootstrap();
  }, [bootstrap]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await Promise.all([loadAll(), loadFortniteMap()]);
    setRefreshing(false);
  };

  const handleRequestDeploy = async (preload: DraftPreload) => {
    if (!user) {
      pendingPreloadRef.current = preload;
      setAuthVisible(true);
      return;
    }
    // Save required Fortnite display name & instant 1-click landing spot lock
    try {
      if (preload.epicName && preload.epicName.trim() && preload.epicName.trim() !== user.epicName) {
        const up = await api.updateProfile({ epicName: preload.epicName.trim() });
        setUser(up.user);
      }
      const poiName = preload.sectorLabel || 'Landing Spot';
      const epicTag = preload.epicName?.trim() || user.epicName || user.displayName;
      const res = await api.createBeacon({
        realm: 'fortnite',
        signalType: 'squad_call',
        title: `Landing at ${poiName}`,
        brief: `Fortnite Display Name: ${epicTag} · Locked landing spot at ${poiName}`,
        mapX: preload.mapX ?? 0.5,
        mapY: preload.mapY ?? 0.5,
        sectorId: preload.sectorId || 'custom_drop',
        sectorLabel: poiName,
        squadMax: 4,
        mediaUrl: preload.mediaUrl || undefined,
      });
      setBeacons((prev) => [res.beacon, ...prev.filter((x) => x.id !== res.beacon.id)]);
      setActiveBeaconId(res.beacon.id);
    } catch {
      setComposerPreload(preload);
      setComposerVisible(true);
    }
  };

  const accent = realmAccent(realm);
  const isAdmin = isAdminCallsign(user?.callsign);
  const featuredNews = fortniteNews?.motds?.[0] || null;

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root} edges={['top']}>
        <StatusBar style="light" />

        {/* LIVE JOIN REQUEST ACCEPTED / DECLINED MESSAGE */}
        {notifications.length > 0 && (
          <View
            style={[
              styles.notifBar,
              {
                borderBottomColor:
                  notifications[0].kind === 'accepted' ? '#22C55E' : COLORS.danger,
              },
            ]}
          >
            <Ionicons
              name={notifications[0].kind === 'accepted' ? 'checkmark-circle' : 'close-circle'}
              size={16}
              color={notifications[0].kind === 'accepted' ? '#22C55E' : COLORS.danger}
            />
            <Text style={styles.notifText}>{notifications[0].message}</Text>
            <Pressable
              onPress={async () => {
                const id = notifications[0].id;
                await api.dismissNotification(id);
                setNotifications((prev) => prev.filter((n) => n.id !== id));
              }}
              style={{ padding: 4 }}
            >
              <Ionicons name="close" size={16} color={COLORS.textMuted} />
            </Pressable>
          </View>
        )}

        {/* TOP NAVIGATION BAR (World Map & Profile) */}
        <View style={styles.topBar}>
          <Pressable onPress={() => setTab('atlas')} style={styles.brandRow}>
            <View style={[styles.emblemBox, { backgroundColor: accent }]}>
              <Text style={[styles.emblemText, { color: '#05070A' }]}>CP</Text>
            </View>
            <View>
              <Text style={styles.brandTitle}>CAISTERPLAYZ</Text>
              <View style={styles.subRow}>
                <View style={styles.liveDot} />
                <Text style={styles.brandSub}>World Map</Text>
              </View>
            </View>
          </Pressable>

          <View style={styles.rightControls}>
            <Pressable
              onPress={() => setTab('atlas')}
              style={[
                styles.topNavItem,
                { borderWidth: 1.5, borderColor: '#38BDF8' },
                tab === 'atlas' && { backgroundColor: '#FF7A00' },
              ]}
            >
              <Text style={[styles.topNavText, tab === 'atlas' && { color: '#05070A' }]}>
                WORLD MAP
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setTab('live')}
              style={[
                styles.topNavItem,
                { borderWidth: 1.5, borderColor: '#38BDF8' },
                tab === 'live' && { backgroundColor: '#FF7A00' },
              ]}
            >
              <Text style={[styles.topNavText, tab === 'live' && { color: '#05070A' }]}>
                LIVE
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setTab('command')}
              style={[
                styles.topNavItem,
                { borderWidth: 1.5, borderColor: '#38BDF8' },
                tab === 'command' && { backgroundColor: '#FF7A00' },
              ]}
            >
              <Text style={[styles.topNavText, tab === 'command' && { color: '#05070A' }]}>
                PROFILE
              </Text>
            </Pressable>
          </View>
        </View>

        {/* BODY: WORLD MAP & PROFILE */}
        <View style={styles.bodyRow}>
          <View style={styles.main}>
            {tab === 'live' ? (
              <LiveStreamScreen
                currentUser={user}
                onRequireAuth={() => setAuthVisible(true)}
              />
            ) : tab === 'command' ? (
              <CommandProfileScreen
                user={user}
                health={health}
                onRequireAuth={() => setAuthVisible(true)}
                onUserUpdated={setUser}
                onOpenBeacon={setActiveBeaconId}
                onServerUrlChanged={bootstrap}
              />
            ) : (
              <AtlasScreen
                realm={realm}
                onChangeRealm={setRealm}
                beacons={beacons}
                fortniteMap={fortniteMap}
                fortniteNews={fortniteNews}
                fortniteShop={fortniteShop}
                health={health}
                mapLoading={mapLoading}
                mapError={mapError}
                refreshing={refreshing}
                onRefresh={handleRefresh}
                onRetryMap={loadFortniteMap}
                onOpenComposer={handleRequestDeploy}
                onOpenBeacon={setActiveBeaconId}
              />
            )}
          </View>
        </View>

        {/* Modals */}
        <AuthGateModal
          visible={authVisible}
          onClose={() => setAuthVisible(false)}
          onAuthenticated={async (u) => {
            setUser(u);
            if (pendingPreloadRef.current) {
              const pending = pendingPreloadRef.current;
              pendingPreloadRef.current = null;
              const poiName = pending.sectorLabel || 'Landing Spot';
              try {
                const res = await api.createBeacon({
                  realm: 'fortnite',
                  signalType: 'squad_call',
                  title: `Landing at ${poiName}`,
                  brief: `Locked landing spot at ${poiName}`,
                  mapX: pending.mapX ?? 0.5,
                  mapY: pending.mapY ?? 0.5,
                  sectorId: pending.sectorId || 'custom_drop',
                  sectorLabel: poiName,
                  squadMax: 4,
                  mediaUrl: pending.mediaUrl || undefined,
                });
                setBeacons((prev) => [res.beacon, ...prev.filter((x) => x.id !== res.beacon.id)]);
                setActiveBeaconId(res.beacon.id);
              } catch {
                // ignore
              }
            }
          }}
        />

        <DropComposerModal
          visible={composerVisible}
          preload={composerPreload}
          onClose={() => setComposerVisible(false)}
          onCreated={(created) => {
            setBeacons((prev) => [created, ...prev.filter((x) => x.id !== created.id)]);
            setRealm(created.realm);
            setActiveBeaconId(created.id);
          }}
        />

        <BeaconDossierModal
          beaconId={activeBeaconId}
          currentUser={user}
          onClose={() => setActiveBeaconId(null)}
          onRequireAuth={() => {
            setActiveBeaconId(null);
            setAuthVisible(true);
          }}
          onBeaconUpdated={(updated) => {
            setBeacons((prev) => prev.map((x) => (x.id === updated.id ? updated : x)));
          }}
          onBeaconDeleted={(deletedId) => {
            setBeacons((prev) => prev.filter((x) => x.id !== deletedId));
          }}
        />

        {/* Incoming Squad Join Request Popup */}
        <Modal
          visible={Boolean(activeIncomingReq)}
          transparent
          animationType="fade"
          onRequestClose={() => {
            if (activeIncomingReq) {
              setDismissedReqIds((prev) => [...prev, activeIncomingReq.id]);
            }
          }}
        >
          <View style={styles.joinPopupBackdrop}>
            <View style={styles.joinPopupCard}>
              <View style={styles.joinPopupBadge}>
                <Ionicons name="person-add" size={14} color="#05070A" />
                <Text style={styles.joinPopupBadgeText}>NEW JOIN REQUEST</Text>
              </View>
              <Text style={styles.joinPopupTitle}>
                {activeIncomingReq?.displayName} (@{activeIncomingReq?.callsign})
              </Text>
              <Text style={styles.joinPopupSub}>
                wants to join your landing spot:{' '}
                <Text style={{ color: '#FF7A00', fontWeight: '900' }}>
                  {activeIncomingReq?.sectorLabel}
                </Text>
              </Text>
              <View style={styles.joinPopupActions}>
                <Pressable
                  disabled={respondingReq}
                  onPress={() =>
                    activeIncomingReq && handlePopupRespond(activeIncomingReq.id, 'accept')
                  }
                  style={styles.joinPopupAccept}
                >
                  <Ionicons name="checkmark-circle" size={16} color="#05070A" />
                  <Text style={styles.joinPopupAcceptText}>ACCEPT</Text>
                </Pressable>
                <Pressable
                  disabled={respondingReq}
                  onPress={() =>
                    activeIncomingReq && handlePopupRespond(activeIncomingReq.id, 'decline')
                  }
                  style={styles.joinPopupDecline}
                >
                  <Ionicons name="close-circle" size={16} color="#FFFFFF" />
                  <Text style={styles.joinPopupDeclineText}>DECLINE</Text>
                </Pressable>
              </View>
              <Pressable
                onPress={() =>
                  activeIncomingReq &&
                  setDismissedReqIds((prev) => [...prev, activeIncomingReq.id])
                }
                style={styles.joinPopupLater}
              >
                <Text style={styles.joinPopupLaterText}>DECIDE LATER</Text>
              </Pressable>
            </View>
          </View>
        </Modal>

        <BootSplashScreen ready={!mapLoading} />
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bgDeep,
  },
  joinPopupBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(2, 4, 8, 0.82)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  joinPopupCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: '#0A1016',
    borderWidth: 2,
    borderColor: '#38BDF8',
    padding: 20,
    gap: 12,
    alignItems: 'center',
  },
  joinPopupBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FF7A00',
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  joinPopupBadgeText: {
    color: '#05070A',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  joinPopupTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'center',
  },
  joinPopupSub: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
  },
  joinPopupActions: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    marginTop: 4,
  },
  joinPopupAccept: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    backgroundColor: '#22C55E',
  },
  joinPopupAcceptText: {
    color: '#05070A',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  joinPopupDecline: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    backgroundColor: '#EF4444',
  },
  joinPopupDeclineText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  joinPopupLater: {
    paddingVertical: 6,
  },
  joinPopupLaterText: {
    color: '#38BDF8',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  notifBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#0A1016',
    borderBottomWidth: 2,
  },
  notifText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
    flexShrink: 1,
  },
  globalAnnounceBar: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 9,
    backgroundColor: '#0A1016',
    borderBottomWidth: 2,
    borderBottomColor: COLORS.fortnite,
  },
  globalAnnounceCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    maxWidth: 960,
    width: '100%',
  },
  globalBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.fortnite,
    paddingHorizontal: 8,
    paddingVertical: 3,
    transform: [{ skewX: '-10deg' }],
  },
  globalBadgeText: {
    color: '#05070A',
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
    transform: [{ skewX: '10deg' }],
  },
  globalAnnounceText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
    textAlign: 'center',
    flexShrink: 1,
  },
  globalAnnounceAuthor: {
    color: COLORS.fortnite,
    fontWeight: '900',
  },
  globalReplyPill: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderWidth: 1,
    borderColor: COLORS.fortnite,
    backgroundColor: 'rgba(217, 255, 0, 0.1)',
  },
  globalAnnounceReply: {
    color: COLORS.fortnite,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: 62,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  emblemBox: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ skewX: '-10deg' }],
  },
  emblemText: {
    fontSize: 14,
    fontWeight: '900',
    fontStyle: 'italic',
    transform: [{ skewX: '10deg' }],
  },
  brandTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 1.2,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.liveGreen,
  },
  brandSub: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '600',
  },
  topNavPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bgDeep,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 4,
    gap: 4,
  },
  topNavItem: {
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  topNavText: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  rightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  newPostTopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 14,
    paddingVertical: 9,
    transform: [{ skewX: '-8deg' }],
  },
  newPostTopText: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.9,
    transform: [{ skewX: '8deg' }],
  },
  adminTopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 9,
    backgroundColor: COLORS.fortnite,
  },
  adminTopText: {
    color: '#05070A',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  profilePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: COLORS.bgDeep,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    maxWidth: 180,
  },
  pillAvatar: {
    width: 30,
    height: 30,
    borderRadius: 4,
  },
  pillAvatarFallback: {
    width: 30,
    height: 30,
    borderRadius: 4,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surfaceElevated,
  },
  pillAvatarChar: {
    fontSize: 13,
    fontWeight: '900',
  },
  pillTextWrap: {
    maxWidth: 120,
  },
  pillName: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
  pillHandle: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '600',
  },
  bodyRow: {
    flex: 1,
    flexDirection: 'row',
  },
  leftSidebar: {
    width: 232,
    backgroundColor: COLORS.surface,
    borderRightWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    justifyContent: 'space-between',
  },
  sideNavGroup: {
    gap: 4,
  },
  sideSectionLbl: {
    color: COLORS.textDim,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.2,
    marginBottom: 6,
    paddingHorizontal: 10,
  },
  sideNavBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    borderLeftWidth: 3,
    borderLeftColor: 'transparent',
  },
  sideNavBtnActive: {
    backgroundColor: COLORS.surfaceElevated,
  },
  sideNavText: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '800',
  },
  nowFeaturedCard: {
    backgroundColor: COLORS.bgDeep,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 10,
    gap: 7,
  },
  nowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  nowLabel: {
    color: COLORS.liveGreen,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  nowImg: {
    width: '100%',
    height: 94,
    backgroundColor: COLORS.surfaceElevated,
  },
  nowTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '900',
  },
  nowSub: {
    color: COLORS.textMuted,
    fontSize: 11,
    lineHeight: 15,
  },
  main: {
    flex: 1,
  },
  tabSlash: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 90,
    zIndex: 50,
  },
  mobileDockWrap: {
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderColor: COLORS.border,
  },
  mobileDock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  mobileDockBtn: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  mobileDockLbl: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: '800',
  },
  mobilePostBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    transform: [{ skewX: '-8deg' }],
    marginHorizontal: 6,
  },
});
