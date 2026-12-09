import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Image,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { api, CommunityPoll, GlobalAnnouncement, hydrateStoredConfig } from './src/services/api';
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
import { RadarScreen } from './src/screens/RadarScreen';
import { CommandProfileScreen } from './src/screens/CommandProfileScreen';
import { SpotlightDeckScreen } from './src/screens/SpotlightDeckScreen';
import { CommunityScreen } from './src/screens/CommunityScreen';
import { AuthGateModal } from './src/components/AuthGateModal';
import { DropComposerModal } from './src/components/DropComposerModal';
import { BeaconDossierModal } from './src/components/BeaconDossierModal';
import { BootSplashScreen } from './src/components/BootSplashScreen';
import { PollPopupCard } from './src/components/PollPopupCard';

type Tab = 'atlas' | 'deck' | 'community' | 'radar' | 'command';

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
  const [mapLoading, setMapLoading] = useState(true);
  const [mapError, setMapError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [authVisible, setAuthVisible] = useState(false);
  const [composerPreload, setComposerPreload] = useState<DraftPreload | null>(null);
  const [composerVisible, setComposerVisible] = useState(false);
  const [activeBeaconId, setActiveBeaconId] = useState<string | null>(null);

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
      const [h, b, comm] = await Promise.all([
        api.health(),
        api.listBeacons(),
        api.getCommunity(),
      ]);
      setHealth(h);
      setBeacons(b.beacons);
      setAnnouncement(comm.announcement);
      setFeaturedPoll(comm.polls?.[0] || null);
    } catch {
      setHealth(null);
    }
  }, []);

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

  const handleRequestDeploy = (preload: DraftPreload) => {
    if (!user) {
      pendingPreloadRef.current = preload;
      setAuthVisible(true);
      return;
    }
    setComposerPreload(preload);
    setComposerVisible(true);
  };

  const accent = realmAccent(realm);
  const isAdmin = isAdminCallsign(user?.callsign);
  const featuredNews = fortniteNews?.motds?.[0] || null;

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root} edges={['top']}>
        <StatusBar style="light" />

        {/* GLOBAL ANNOUNCEMENT BANNER (Posted by Admin @caister_fn) */}
        {announcement && (
          <Pressable
            onPress={() => {
              setCommunitySubTab('chat');
              setTab('community');
            }}
            style={({ pressed }) => [styles.globalAnnounceBar, pressed && { opacity: 0.9 }]}
          >
            <View style={styles.globalAnnounceCenter}>
              <View style={styles.globalBadge}>
                <Ionicons name="megaphone" size={11} color="#05070A" />
                <Text style={styles.globalBadgeText}>ANNOUNCEMENT</Text>
              </View>
              <Text style={styles.globalAnnounceText} numberOfLines={1}>
                <Text style={styles.globalAnnounceAuthor}>@{announcement.authorCallsign}</Text>
                {'  ·  '}
                {announcement.message}
              </Text>
              <View style={styles.globalReplyPill}>
                <Text style={styles.globalAnnounceReply}>REPLY →</Text>
              </View>
            </View>
          </Pressable>
        )}

        {/* TOP NAVIGATION BAR */}
        <View style={styles.topBar}>
          <Pressable onPress={() => setTab('atlas')} style={styles.brandRow}>
            <View style={[styles.emblemBox, { backgroundColor: accent }]}>
              <Text style={[styles.emblemText, { color: realm === 'fortnite' ? '#05070A' : '#FFF' }]}>
                CP
              </Text>
            </View>
            <View>
              <Text style={styles.brandTitle}>CAISTERPLAYZ</Text>
              <View style={styles.subRow}>
                <View style={styles.liveDot} />
                <Text style={styles.brandSub}>
                  {formatCompactNumber(beacons.length)} Live Posts · Fortnite & Roblox
                </Text>
              </View>
            </View>
          </Pressable>

          {/* Desktop Center Horizontal Nav (Only World Map enabled) */}
          {isDesktop && (
            <View style={styles.topNavPill}>
              {NAV_ITEMS.map((item) => {
                const active = tab === item.key;
                const disabled = item.key !== 'atlas';
                return (
                  <Pressable
                    key={item.key}
                    disabled={disabled}
                    onPress={() => {
                      if (!disabled) setTab(item.key);
                    }}
                    style={({ pressed }) => [
                      styles.topNavItem,
                      active && { backgroundColor: accent },
                      disabled && { opacity: 0.32 },
                      !disabled && pressed && { opacity: 0.85 },
                    ]}
                  >
                    <Text
                      style={[
                        styles.topNavText,
                        active && { color: realm === 'fortnite' ? '#05070A' : '#FFFFFF' },
                      ]}
                    >
                      {item.label.toUpperCase()}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          {/* Right Utility Controls */}
          <View style={styles.rightControls}>
            {isDesktop && (
              <Pressable
                onPress={() =>
                  handleRequestDeploy({
                    realm,
                    mapX: 0.5,
                    mapY: 0.5,
                    sectorLabel: realm === 'fortnite' ? 'Center of Map' : 'Roleplay',
                  })
                }
                style={({ pressed }) => [
                  styles.newPostTopBtn,
                  { backgroundColor: accent },
                  pressed && { opacity: 0.85 },
                ]}
              >
                <Ionicons
                  name="add"
                  size={16}
                  color={realm === 'fortnite' ? '#05070A' : '#FFF'}
                />
                <Text
                  style={[
                    styles.newPostTopText,
                    { color: realm === 'fortnite' ? '#05070A' : '#FFF' },
                  ]}
                >
                  NEW POST
                </Text>
              </Pressable>
            )}

            {isAdmin && (
              <Pressable
                onPress={() => {
                  setCommunitySubTab('admin');
                  setTab('community');
                }}
                style={styles.adminTopBtn}
              >
                <Ionicons name="shield-checkmark" size={13} color="#05070A" />
                <Text style={styles.adminTopText}>ADMIN</Text>
              </Pressable>
            )}

            <Pressable
              onPress={() => (user ? setTab('command') : setAuthVisible(true))}
              style={styles.profilePill}
            >
              {user?.customAvatarUrl || user?.robloxAvatarUrl ? (
                <Image
                  source={{ uri: user.customAvatarUrl || user.robloxAvatarUrl }}
                  style={styles.pillAvatar}
                />
              ) : (
                <View style={[styles.pillAvatarFallback, { borderColor: accent }]}>
                  <Text style={[styles.pillAvatarChar, { color: accent }]}>
                    {(user?.displayName || 'S')[0].toUpperCase()}
                  </Text>
                </View>
              )}
              <View style={styles.pillTextWrap}>
                <Text style={styles.pillName} numberOfLines={1}>
                  {user ? user.displayName : 'Sign In'}
                </Text>
                {user && (
                  <Text style={styles.pillHandle} numberOfLines={1}>
                    @{user.callsign}
                  </Text>
                )}
              </View>
            </Pressable>
          </View>
        </View>

        {/* BODY: DESKTOP LEFT RAIL + MAIN STAGE */}
        <View style={styles.bodyRow}>
          {isDesktop && (
            <View style={styles.leftSidebar}>
              <View style={styles.sideNavGroup}>
                <Text style={styles.sideSectionLbl}>NAVIGATION</Text>
                {NAV_ITEMS.map((item) => {
                  const active = tab === item.key;
                  const disabled = item.key !== 'atlas';
                  return (
                    <Pressable
                      key={item.key}
                      disabled={disabled}
                      onPress={() => {
                        if (!disabled) setTab(item.key);
                      }}
                      style={({ pressed }) => [
                        styles.sideNavBtn,
                        active && [styles.sideNavBtnActive, { borderLeftColor: accent }],
                        disabled && { opacity: 0.32 },
                        !disabled && pressed && { opacity: 0.85 },
                      ]}
                    >
                      <Ionicons
                        name={disabled ? 'lock-closed-outline' : active ? item.iconActive : item.icon}
                        size={18}
                        color={active ? accent : COLORS.textMuted}
                      />
                      <Text style={[styles.sideNavText, active && { color: '#FFFFFF' }]}>
                        {item.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              {/* Bottom "Live Now" Card in Left Sidebar (Higgsfield inspired, 100% Real Data!) */}
              {featuredNews && (
                <Pressable
                  onPress={() => setTab('radar')}
                  style={styles.nowFeaturedCard}
                >
                  <View style={styles.nowHeader}>
                    <View style={styles.liveDot} />
                    <Text style={styles.nowLabel}>LIVE IN FORTNITE</Text>
                  </View>
                  {!!featuredNews.image && (
                    <Image
                      source={{ uri: featuredNews.image }}
                      style={styles.nowImg}
                      resizeMode="cover"
                    />
                  )}
                  <Text style={styles.nowTitle} numberOfLines={2}>
                    {featuredNews.title}
                  </Text>
                  <Text style={styles.nowSub} numberOfLines={2}>
                    {featuredNews.body}
                  </Text>
                </Pressable>
              )}
            </View>
          )}

          {/* MAIN SCREEN CONTENT WITH KINETIC TRANSITION */}
          <View style={[styles.main, { overflow: 'hidden', position: 'relative' }]}>
            <Animated.View
              style={[
                styles.main,
                {
                  opacity: tabOpacity,
                  transform: [{ translateY: tabSlideY }, { scale: tabScale }],
                },
              ]}
            >
              {tab === 'atlas' && (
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

            {tab === 'deck' && (
              <SpotlightDeckScreen
                beacons={beacons}
                fortniteNews={fortniteNews}
                fortniteShop={fortniteShop}
                onOpenBeacon={setActiveBeaconId}
                onDropWithPreload={(preload) => {
                  setRealm(preload.realm);
                  setTab('atlas');
                  handleRequestDeploy(preload);
                }}
                onOpenNewPost={() =>
                  handleRequestDeploy({
                    realm,
                    mapX: 0.5,
                    mapY: 0.5,
                    sectorLabel: realm === 'fortnite' ? 'Center of Map' : 'Roleplay',
                  })
                }
              />
            )}

            {tab === 'community' && (
              <CommunityScreen
                user={user}
                announcement={announcement}
                initialTab={communitySubTab}
                onAnnouncementChanged={setAnnouncement}
                onPollCreated={(poll) => {
                  setFeaturedPoll(poll);
                  setDismissedPollId(null);
                }}
                onRequireAuth={() => setAuthVisible(true)}
              />
            )}

            {tab === 'radar' && (
              <RadarScreen
                onDropWithPreload={(preload) => {
                  setRealm(preload.realm);
                  setTab('atlas');
                  handleRequestDeploy(preload);
                }}
              />
            )}

            {tab === 'command' && (
              <CommandProfileScreen
                user={user}
                health={health}
                onRequireAuth={() => setAuthVisible(true)}
                onUserUpdated={setUser}
                onOpenBeacon={setActiveBeaconId}
                onServerUrlChanged={bootstrap}
              />
            )}
            </Animated.View>

            {/* Kinetic Neon Wipe Slash on Tab Switch */}
            <Animated.View
              pointerEvents="none"
              style={[
                styles.tabSlash,
                {
                  backgroundColor: accent,
                  opacity: slashOpacity,
                  transform: [{ translateX: slashTranslateX }, { skewX: '-22deg' }],
                },
              ]}
            />
          </View>
        </View>

        {/* MOBILE BOTTOM DOCK (Only on mobile/narrow viewports — desktop uses the left sidebar & top nav!) */}
        {!isDesktop && (
          <SafeAreaView edges={['bottom']} style={styles.mobileDockWrap}>
            <View style={styles.mobileDock}>
              {NAV_ITEMS.slice(0, 2).map((item) => {
                const active = tab === item.key;
                const disabled = item.key !== 'atlas';
                return (
                  <Pressable
                    key={item.key}
                    disabled={disabled}
                    onPress={() => {
                      if (!disabled) setTab(item.key);
                    }}
                    style={[styles.mobileDockBtn, disabled && { opacity: 0.32 }]}
                  >
                    <Ionicons
                      name={disabled ? 'lock-closed-outline' : active ? item.iconActive : item.icon}
                      size={20}
                      color={active ? accent : COLORS.textMuted}
                    />
                    <Text style={[styles.mobileDockLbl, active && { color: accent }]}>
                      {item.shortLabel}
                    </Text>
                  </Pressable>
                );
              })}

              <Pressable
                onPress={() =>
                  handleRequestDeploy({
                    realm,
                    mapX: 0.5,
                    mapY: 0.5,
                    sectorLabel: realm === 'fortnite' ? 'Center of Map' : 'Roleplay',
                  })
                }
                style={[styles.mobilePostBtn, { backgroundColor: accent }]}
              >
                <Ionicons
                  name="add"
                  size={22}
                  color={realm === 'fortnite' ? '#05070A' : '#FFF'}
                />
              </Pressable>

              {NAV_ITEMS.slice(2, 4).map((item) => {
                const active = tab === item.key;
                const disabled = item.key !== 'atlas';
                return (
                  <Pressable
                    key={item.key}
                    disabled={disabled}
                    onPress={() => {
                      if (!disabled) setTab(item.key);
                    }}
                    style={[styles.mobileDockBtn, disabled && { opacity: 0.32 }]}
                  >
                    <Ionicons
                      name={disabled ? 'lock-closed-outline' : active ? item.iconActive : item.icon}
                      size={20}
                      color={active ? accent : COLORS.textMuted}
                    />
                    <Text style={[styles.mobileDockLbl, active && { color: accent }]}>
                      {item.shortLabel}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </SafeAreaView>
        )}

        {/* Modals */}
        <AuthGateModal
          visible={authVisible}
          onClose={() => setAuthVisible(false)}
          onAuthenticated={(u) => {
            setUser(u);
            if (pendingPreloadRef.current) {
              const pending = pendingPreloadRef.current;
              pendingPreloadRef.current = null;
              setComposerPreload(pending);
              setComposerVisible(true);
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
            setTab('atlas');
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

        <PollPopupCard
          poll={featuredPoll && featuredPoll.id !== dismissedPollId ? featuredPoll : null}
          user={user}
          onVote={async (pollId, optionId) => {
            if (!user) {
              setAuthVisible(true);
              return;
            }
            const res = await api.votePoll(pollId, optionId);
            setFeaturedPoll(res.poll);
          }}
          onDismiss={() => setDismissedPollId(featuredPoll?.id || null)}
          onOpenAllPolls={() => {
            setCommunitySubTab('polls');
            setTab('community');
          }}
        />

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
