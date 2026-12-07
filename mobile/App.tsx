import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { api, GlobalAnnouncement, hydrateStoredConfig } from './src/services/api';
import { getWsUrl } from './src/config';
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
import { COLORS, realmAccent, realmGradient } from './src/theme/tokens';
import { isAdminCallsign } from './src/utils/moderation';
import { AtlasScreen } from './src/screens/AtlasScreen';
import { RadarScreen } from './src/screens/RadarScreen';
import { CommandProfileScreen } from './src/screens/CommandProfileScreen';
import { SpotlightDeckScreen } from './src/screens/SpotlightDeckScreen';
import { CommunityScreen } from './src/screens/CommunityScreen';
import { AuthGateModal } from './src/components/AuthGateModal';
import { DropComposerModal } from './src/components/DropComposerModal';
import { BeaconDossierModal } from './src/components/BeaconDossierModal';

type Tab = 'atlas' | 'deck' | 'community' | 'radar' | 'command';

export default function App() {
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
  const [mapLoading, setMapLoading] = useState(true);
  const [mapError, setMapError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [wsLive, setWsLive] = useState(true);

  const [authVisible, setAuthVisible] = useState(false);
  const [composerPreload, setComposerPreload] = useState<DraftPreload | null>(null);
  const [composerVisible, setComposerVisible] = useState(false);
  const [activeBeaconId, setActiveBeaconId] = useState<string | null>(null);

  const pendingPreloadRef = useRef<DraftPreload | null>(null);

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
  const grad = realmGradient(realm);

  return (
    <SafeAreaProvider>
      <SafeAreaView style={styles.root} edges={['top']}>
        <StatusBar style="light" />

        {/* TOP GAME-OS TELEMETRY HUD */}
        <View style={[styles.topBar, { borderBottomColor: `${accent}33` }]}>
          <View style={styles.brandRow}>
            <View style={[styles.emblemBox, { borderColor: accent }]}>
              <LinearGradient
                colors={grad}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.emblemInner}
              >
                <Text
                  style={[
                    styles.emblemText,
                    { color: realm === 'fortnite' ? '#030407' : '#FFFFFF' },
                  ]}
                >
                  CP
                </Text>
              </LinearGradient>
            </View>
            <View>
              <Text style={styles.brandTitle}>CAISTERPLAYZ</Text>
              <View style={styles.subRow}>
                <View
                  style={[
                    styles.wsDot,
                    { backgroundColor: wsLive ? COLORS.liveGreen : COLORS.warning },
                  ]}
                />
                <Text style={styles.brandSub}>
                  Fortnite & Roblox · {wsLive ? `${beacons.length} Live Posts` : 'Connecting...'}
                </Text>
              </View>
            </View>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            {isAdminCallsign(user?.callsign) && (
              <Pressable
                onPress={() => {
                  setCommunitySubTab('admin');
                  setTab('community');
                }}
                style={[styles.operatorBtn, { borderColor: COLORS.fortnite, backgroundColor: COLORS.fortnite }]}
              >
                <View style={styles.operatorInner}>
                  <Ionicons name="shield-checkmark" size={13} color="#030407" />
                  <Text style={[styles.operatorText, { color: '#030407' }]}>ADMIN</Text>
                </View>
              </Pressable>
            )}

            <Pressable
              onPress={() => (user ? setTab('command') : setAuthVisible(true))}
              style={[styles.operatorBtn, { borderColor: accent }]}
            >
              <View style={styles.operatorInner}>
                <Ionicons
                  name={user ? 'shield-checkmark' : 'person-add'}
                  size={13}
                  color={accent}
                />
                <Text style={[styles.operatorText, { color: accent }]} numberOfLines={1}>
                  {user ? `@${user.callsign.toUpperCase()}` : 'SIGN IN'}
                </Text>
              </View>
            </Pressable>
          </View>
        </View>

        {/* GLOBAL ANNOUNCEMENT BANNER (Posted by Admin @caister_fn) */}
        {announcement && (
          <Pressable
            onPress={() => setTab('community')}
            style={styles.globalAnnounceBar}
          >
            <Ionicons name="megaphone" size={14} color="#030407" />
            <Text style={styles.globalAnnounceText} numberOfLines={1}>
              @{announcement.authorCallsign}: {announcement.message}
            </Text>
            <Text style={styles.globalAnnounceReply}>REPLY →</Text>
          </Pressable>
        )}

        {/* FULL-BLEED MAIN STAGE */}
        <View style={styles.main}>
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
        </View>

        {/* FLOATING ANGLED CYBER-CONSOLE DOCK */}
        <View pointerEvents="box-none" style={styles.dockOuter}>
          <SafeAreaView edges={['bottom']} style={styles.dockSafe}>
            <View style={[styles.dockPlate, { borderColor: `${accent}55` }]}>
              <Pressable
                onPress={() => setTab('atlas')}
                style={[styles.dockItem, tab === 'atlas' && styles.dockItemActive]}
              >
                <Ionicons
                  name={tab === 'atlas' ? 'compass' : 'compass-outline'}
                  size={19}
                  color={tab === 'atlas' ? accent : COLORS.textMuted}
                />
                <Text style={[styles.dockLabel, tab === 'atlas' && { color: accent }]}>
                  MAP
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setTab('deck')}
                style={[styles.dockItem, tab === 'deck' && styles.dockItemActive]}
              >
                <Ionicons
                  name={tab === 'deck' ? 'albums' : 'albums-outline'}
                  size={19}
                  color={tab === 'deck' ? accent : COLORS.textMuted}
                />
                <Text style={[styles.dockLabel, tab === 'deck' && { color: accent }]}>
                  PLAY DECK
                </Text>
              </Pressable>

              <Pressable
                onPress={() =>
                  handleRequestDeploy({
                    realm,
                    mapX: 0.5,
                    mapY: 0.5,
                    sectorLabel: realm === 'fortnite' ? 'Center of Map' : 'Roleplay',
                  })
                }
                style={styles.fabSkew}
              >
                <LinearGradient
                  colors={grad}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.fabGrad}
                >
                  <Ionicons
                    name="add-circle"
                    size={18}
                    color={realm === 'fortnite' ? '#030407' : '#FFFFFF'}
                  />
                  <Text
                    style={[
                      styles.fabText,
                      { color: realm === 'fortnite' ? '#030407' : '#FFFFFF' },
                    ]}
                  >
                    NEW POST
                  </Text>
                </LinearGradient>
              </Pressable>

              <Pressable
                onPress={() => setTab('community')}
                style={[styles.dockItem, tab === 'community' && styles.dockItemActive]}
              >
                <Ionicons
                  name={tab === 'community' ? 'chatbubbles' : 'chatbubbles-outline'}
                  size={19}
                  color={tab === 'community' ? accent : COLORS.textMuted}
                />
                <Text style={[styles.dockLabel, tab === 'community' && { color: accent }]}>
                  CHAT
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setTab('radar')}
                style={[styles.dockItem, tab === 'radar' && styles.dockItemActive]}
              >
                <Ionicons
                  name={tab === 'radar' ? 'flame' : 'flame-outline'}
                  size={19}
                  color={tab === 'radar' ? accent : COLORS.textMuted}
                />
                <Text style={[styles.dockLabel, tab === 'radar' && { color: accent }]}>
                  SHOP & GAMES
                </Text>
              </Pressable>

              <Pressable
                onPress={() => setTab('command')}
                style={[styles.dockItem, tab === 'command' && styles.dockItemActive]}
              >
                <Ionicons
                  name={tab === 'command' ? 'person' : 'person-outline'}
                  size={19}
                  color={tab === 'command' ? accent : COLORS.textMuted}
                />
                <Text style={[styles.dockLabel, tab === 'command' && { color: accent }]}>
                  PROFILE
                </Text>
              </Pressable>
            </View>
          </SafeAreaView>
        </View>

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
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bgDeep,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 9,
    backgroundColor: 'rgba(3, 4, 7, 0.96)',
    borderBottomWidth: 1,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  emblemBox: {
    width: 36,
    height: 32,
    borderWidth: 1.5,
    transform: [{ skewX: '-12deg' }],
    overflow: 'hidden',
  },
  emblemInner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emblemText: {
    fontSize: 13,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 0.5,
    transform: [{ skewX: '12deg' }],
  },
  brandTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 1.3,
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  wsDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  brandSub: {
    color: COLORS.textMuted,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1,
  },
  operatorBtn: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    backgroundColor: 'rgba(10, 13, 20, 0.9)',
    borderWidth: 1.5,
    transform: [{ skewX: '-10deg' }],
    maxWidth: 126,
  },
  operatorInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    transform: [{ skewX: '10deg' }],
  },
  operatorText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  main: {
    flex: 1,
  },
  globalAnnounceBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 7,
    backgroundColor: COLORS.fortnite,
  },
  globalAnnounceText: {
    flex: 1,
    color: '#030407',
    fontSize: 12,
    fontWeight: '900',
  },
  globalAnnounceReply: {
    color: '#030407',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  dockOuter: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 10,
    alignItems: 'center',
  },
  dockSafe: {
    width: '100%',
    maxWidth: 660,
  },
  dockPlate: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#07090F',
    borderWidth: 1.5,
    paddingHorizontal: 10,
    paddingVertical: 8,
    gap: 8,
  },
  dockItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 7,
    gap: 3,
  },
  dockItemActive: {
    backgroundColor: 'rgba(255,255,255,0.08)',
  },
  dockLabel: {
    color: '#B8C2D4',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  fabSkew: {
    transform: [{ skewX: '-10deg' }],
    overflow: 'hidden',
    shadowColor: '#D9FF00',
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 8,
  },
  fabGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  fabText: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
    transform: [{ skewX: '10deg' }],
  },
});
