import React, { useMemo, useState } from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import {
  Beacon,
  DraftPreload,
  FortniteMapData,
  FortniteNewsData,
  FortniteShopData,
  Realm,
  ServerHealth,
  SignalType,
} from '../types';
import { FortniteAtlasMap } from '../components/FortniteAtlasMap';
import { RobloxGalaxyAtlas } from '../components/RobloxGalaxyAtlas';
import {
  COLORS,
  formatCompactNumber,
  formatRelativeTime,
  rarityGradient,
  realmAccent,
  realmGradient,
  ROBLOX_SECTORS,
  SIGNAL_META,
} from '../theme/tokens';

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

export function AtlasScreen({
  realm,
  onChangeRealm,
  beacons,
  fortniteMap,
  fortniteNews,
  fortniteShop,
  health,
  mapLoading,
  mapError,
  onRetryMap,
  onOpenComposer,
  onOpenBeacon,
}: Props) {
  const { width } = useWindowDimensions();
  const isWideCockpit = width >= 1040;

  const [filter, setFilter] = useState<SignalType | 'all'>('all');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [selectedPoint, setSelectedPoint] = useState<{
    mapX: number;
    mapY: number;
    sectorId: string;
    sectorLabel: string;
  } | null>(null);

  const realmBeacons = useMemo(
    () =>
      beacons.filter(
        (b) => b.realm === realm && (filter === 'all' || b.signalType === filter)
      ),
    [beacons, realm, filter]
  );

  const fnCount = useMemo(() => beacons.filter((b) => b.realm === 'fortnite').length, [beacons]);
  const rbxCount = useMemo(() => beacons.filter((b) => b.realm === 'roblox').length, [beacons]);
  const accent = realmAccent(realm);
  const grad = realmGradient(realm);

  const filterKeys: (SignalType | 'all')[] =
    realm === 'fortnite'
      ? ['all', 'squad_call', 'island_portal', 'loadout_drop', 'event_watch']
      : ['all', 'blox_showcase', 'squad_call', 'island_portal', 'event_watch'];

  const handleRealmSwitch = (next: Realm) => {
    onChangeRealm(next);
    setFilter('all');
    setSelectedPoint(null);
  };

  const featuredNews = fortniteNews?.motds?.[0] || null;
  const featuredShop = (fortniteShop?.entries || []).slice(0, 4);
  const topPois = (fortniteMap?.pois || []).slice(0, 14);

  return (
    <View style={styles.root}>
      {/* LIVE STATS BAR */}
      <View style={[styles.tickerBar, { borderBottomColor: `${accent}33` }]}>
        <View style={[styles.tickerTag, { backgroundColor: accent }]}>
          <Text style={[styles.tickerTagText, { color: realm === 'fortnite' ? '#030407' : '#FFF' }]}>
            LIVE
          </Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tickerTrack}>
          <Text style={styles.tickerItem}>
            {fortniteMap?.pois.length ?? 0} Fortnite Map Locations
          </Text>
          <Text style={styles.tickerSep}>·</Text>
          <Text style={styles.tickerItem}>
            {fortniteShop?.entries.length ?? 0} Items in Today's Shop
          </Text>
          <Text style={styles.tickerSep}>·</Text>
          <Text style={styles.tickerItem}>
            {health?.stats.totalBeacons ?? 0} Live Posts
          </Text>
          <Text style={styles.tickerSep}>·</Text>
          <Text style={styles.tickerItem}>
            Real Fortnite & Roblox Live Data
          </Text>
        </ScrollView>
      </View>

      {/* GAME SWITCHER BAR */}
      <View style={styles.warpHeader}>
        <View style={styles.warpRow}>
          <Pressable
            onPress={() => handleRealmSwitch('fortnite')}
            style={[styles.warpSlot, realm === 'fortnite' && styles.warpSlotActiveFn]}
          >
            {realm === 'fortnite' && (
              <LinearGradient
                colors={['#D9FF00', '#7DFF00']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={StyleSheet.absoluteFill}
              />
            )}
            <View style={styles.unskewRow}>
              <Ionicons
                name="flash"
                size={14}
                color={realm === 'fortnite' ? '#030407' : COLORS.textMuted}
              />
              <Text style={[styles.warpText, realm === 'fortnite' && { color: '#030407' }]}>
                FORTNITE
              </Text>
              <View style={[styles.warpBadge, realm === 'fortnite' && { backgroundColor: 'rgba(3,4,7,0.22)' }]}>
                <Text style={[styles.warpBadgeText, realm === 'fortnite' && { color: '#030407' }]}>
                  {fnCount}
                </Text>
              </View>
            </View>
          </Pressable>

          <Pressable
            onPress={() => handleRealmSwitch('roblox')}
            style={[styles.warpSlot, realm === 'roblox' && styles.warpSlotActiveRbx]}
          >
            {realm === 'roblox' && (
              <LinearGradient
                colors={['#FF1E56', '#FF6B00']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={StyleSheet.absoluteFill}
              />
            )}
            <View style={styles.unskewRow}>
              <Ionicons
                name="cube"
                size={14}
                color={realm === 'roblox' ? '#FFFFFF' : COLORS.textMuted}
              />
              <Text style={[styles.warpText, realm === 'roblox' && { color: '#FFFFFF' }]}>
                ROBLOX
              </Text>
              <View style={[styles.warpBadge, realm === 'roblox' && { backgroundColor: 'rgba(0,0,0,0.3)' }]}>
                <Text style={styles.warpBadgeText}>{rbxCount}</Text>
              </View>
            </View>
          </Pressable>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {filterKeys.map((key) => {
            const active = filter === key;
            const label = key === 'all' ? 'All' : SIGNAL_META[key].short;
            const color = key === 'all' ? accent : SIGNAL_META[key].color;
            return (
              <Pressable
                key={key}
                onPress={() => setFilter(key)}
                style={[styles.filterTag, active && { borderColor: color, backgroundColor: 'rgba(3,4,7,0.95)' }]}
              >
                <View style={[styles.filterDot, { backgroundColor: color }]} />
                <Text style={[styles.filterTagText, active && { color }]}>{label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {/* 3-COLUMN MISSION CONTROL COCKPIT (Left Wing + Center Map + Right Wing on wide screens) */}
      <View style={styles.cockpitBody}>
        {/* LEFT COCKPIT WING: Live Intel + Quick-Lock POIs / Sectors */}
        {isWideCockpit && (
          <View style={[styles.wingPanel, { borderRightColor: `${accent}33` }]}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.wingScroll}>
              {realm === 'fortnite' && featuredNews && (
                <View style={styles.wingCard}>
                  <Text style={[styles.wingEyebrow, { color: COLORS.fortnite }]}>
                    FORTNITE NEWS
                  </Text>
                  {!!featuredNews.image && (
                    <Image
                      source={{ uri: featuredNews.image }}
                      style={styles.wingNewsImg}
                      resizeMode="cover"
                    />
                  )}
                  <Text style={styles.wingTitle} numberOfLines={2}>
                    {featuredNews.title}
                  </Text>
                  <Text style={styles.wingSub} numberOfLines={3}>
                    {featuredNews.body}
                  </Text>
                </View>
              )}

              <View style={styles.wingCard}>
                <Text style={[styles.wingEyebrow, { color: accent }]}>
                  {realm === 'fortnite'
                    ? `MAP LOCATIONS (${fortniteMap?.pois.length ?? 0})`
                    : 'ROBLOX CATEGORIES'}
                </Text>
                <View style={styles.poiList}>
                  {realm === 'fortnite'
                    ? topPois.map((poi) => {
                        const locked = selectedPoint?.sectorId === poi.id;
                        return (
                          <Pressable
                            key={poi.id}
                            onPress={() =>
                              setSelectedPoint({
                                mapX: poi.mapX,
                                mapY: poi.mapY,
                                sectorId: poi.id,
                                sectorLabel: poi.name.toUpperCase(),
                              })
                            }
                            style={[
                              styles.poiRow,
                              locked && { borderColor: COLORS.fortnite, backgroundColor: COLORS.fortniteGlow },
                            ]}
                          >
                            <View style={[styles.poiDot, locked && { backgroundColor: COLORS.fortnite }]} />
                            <Text style={[styles.poiName, locked && { color: COLORS.fortnite }]} numberOfLines={1}>
                              {poi.name.toUpperCase()}
                            </Text>
                            <Text style={styles.poiCoord}>
                              {(poi.mapX * 100).toFixed(0)}·{(poi.mapY * 100).toFixed(0)}
                            </Text>
                          </Pressable>
                        );
                      })
                    : ROBLOX_SECTORS.map((sec) => {
                        const locked = selectedPoint?.sectorId === sec.id;
                        return (
                          <Pressable
                            key={sec.id}
                            onPress={() =>
                              setSelectedPoint({
                                mapX: sec.x,
                                mapY: sec.y,
                                sectorId: sec.id,
                                sectorLabel: sec.label,
                              })
                            }
                            style={[
                              styles.poiRow,
                              locked && { borderColor: sec.color, backgroundColor: `${sec.color}22` },
                            ]}
                          >
                            <View style={[styles.poiDot, { backgroundColor: sec.color }]} />
                            <View style={{ flex: 1 }}>
                              <Text style={styles.poiName}>{sec.label}</Text>
                              <Text style={styles.wingSub}>{sec.subtitle}</Text>
                            </View>
                          </Pressable>
                        );
                      })}
                </View>
              </View>
            </ScrollView>
          </View>
        )}

        {/* CENTER HERO MAP STAGE */}
        <View style={styles.centerStage}>
          {realm === 'fortnite' ? (
            <FortniteAtlasMap
              mapData={fortniteMap}
              loading={mapLoading}
              error={mapError}
              beacons={realmBeacons}
              selectedPoint={selectedPoint}
              onSelectPoint={setSelectedPoint}
              onSelectBeacon={(b) => onOpenBeacon(b.id)}
              onRetry={onRetryMap}
            />
          ) : (
            <RobloxGalaxyAtlas
              beacons={realmBeacons}
              selectedPoint={selectedPoint}
              onSelectPoint={setSelectedPoint}
              onSelectBeacon={(b) => onOpenBeacon(b.id)}
            />
          )}
        </View>

        {/* RIGHT COCKPIT WING: Live Item Shop Holograms + Active Beacons Matrix */}
        {isWideCockpit && (
          <View style={[styles.wingPanel, { borderLeftColor: `${accent}33`, borderRightWidth: 0, borderLeftWidth: 1 }]}>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.wingScroll}>
              {/* Live Stats */}
              <View style={styles.wingCard}>
                <Text style={[styles.wingEyebrow, { color: accent }]}>
                  LIVE STATS
                </Text>
                <View style={styles.matrixGrid}>
                  <View style={styles.matrixCell}>
                    <Text style={[styles.matrixNum, { color: COLORS.fortnite }]}>{formatCompactNumber(fnCount)}</Text>
                    <Text style={styles.matrixLbl}>FORTNITE POSTS</Text>
                  </View>
                  <View style={styles.matrixCell}>
                    <Text style={[styles.matrixNum, { color: COLORS.roblox }]}>{formatCompactNumber(rbxCount)}</Text>
                    <Text style={styles.matrixLbl}>ROBLOX POSTS</Text>
                  </View>
                  <View style={styles.matrixCell}>
                    <Text style={styles.matrixNum}>{formatCompactNumber(health?.stats.users ?? 0)}</Text>
                    <Text style={styles.matrixLbl}>PLAYERS</Text>
                  </View>
                  <View style={styles.matrixCell}>
                    <Text style={[styles.matrixNum, { color: COLORS.liveGreen }]}>
                      {formatCompactNumber(health?.connectedLiveClients ?? 1)}
                    </Text>
                    <Text style={styles.matrixLbl}>ONLINE</Text>
                  </View>
                </View>
              </View>

              {/* Community Post Cards (Avatars, Reactions, Comments & Squad Invites) */}
              <View style={styles.wingCard}>
                <Text style={[styles.wingEyebrow, { color: accent }]}>
                  COMMUNITY POSTS ({formatCompactNumber(realmBeacons.length)})
                </Text>
                {realmBeacons.length === 0 ? (
                  <View style={styles.emptyCommunityBox}>
                    <Text style={styles.wingSub}>
                      No {realm} posts yet. Click any spot on the map to drop the first post and invite a squad!
                    </Text>
                  </View>
                ) : (
                  realmBeacons.slice(0, 6).map((b) => {
                    const meta = SIGNAL_META[b.signalType] || SIGNAL_META.squad_call;
                    return (
                      <Pressable
                        key={b.id}
                        onPress={() => onOpenBeacon(b.id)}
                        style={({ pressed }) => [
                          styles.communityCard,
                          { borderLeftColor: meta.color },
                          pressed && { opacity: 0.85 },
                        ]}
                      >
                        <View style={styles.communityTop}>
                          {b.author?.robloxAvatarUrl ? (
                            <Image
                              source={{ uri: b.author.robloxAvatarUrl }}
                              style={styles.communityAvatar}
                            />
                          ) : (
                            <View style={[styles.communityAvatarFallback, { borderColor: accent }]}>
                              <Text style={[styles.communityAvatarChar, { color: accent }]}>
                                {(b.author?.displayName || 'P')[0].toUpperCase()}
                              </Text>
                            </View>
                          )}
                          <View style={{ flex: 1 }}>
                            <Text style={styles.communityAuthor} numberOfLines={1}>
                              {b.author?.displayName || 'Player'}{' '}
                              <Text style={styles.communityHandle}>@{b.author?.callsign}</Text>
                            </Text>
                            <Text style={styles.communityMeta} numberOfLines={1}>
                              {b.sectorLabel} · {formatRelativeTime(b.createdAt)}
                            </Text>
                          </View>
                          <View style={[styles.communityTypePill, { backgroundColor: `${meta.color}22` }]}>
                            <Text style={[styles.communityTypeText, { color: meta.color }]}>
                              {meta.short}
                            </Text>
                          </View>
                        </View>

                        <Text style={styles.communityTitle} numberOfLines={2}>
                          {b.title}
                        </Text>
                        <Text style={styles.communityBrief} numberOfLines={2}>
                          {b.brief}
                        </Text>

                        <View style={styles.communityFoot}>
                          <View style={styles.communityStat}>
                            <Ionicons name="flame" size={13} color={COLORS.fortniteGold} />
                            <Text style={styles.communityStatText}>
                              {formatCompactNumber(b.flareCount)}
                            </Text>
                          </View>
                          <View style={styles.communityStat}>
                            <Ionicons name="chatbubble-ellipses" size={13} color={COLORS.textMuted} />
                            <Text style={styles.communityStatText}>
                              {formatCompactNumber(b.transmissionCount)}
                            </Text>
                          </View>
                          <View style={[styles.squadInviteBadge, { borderColor: accent }]}>
                            <Ionicons name="people" size={12} color={accent} />
                            <Text style={[styles.squadInviteText, { color: accent }]}>
                              SQUAD {b.squadMembers.length}/{b.squadMax}
                            </Text>
                          </View>
                        </View>
                      </Pressable>
                    );
                  })
                )}
              </View>

              {/* Live Fortnite Shop Preview */}
              {featuredShop.length > 0 && (
                <View style={styles.wingCard}>
                  <Text style={[styles.wingEyebrow, { color: COLORS.fortniteGold }]}>
                    TODAY'S ITEM SHOP
                  </Text>
                  <View style={styles.miniShopGrid}>
                    {featuredShop.map((item) => (
                      <Pressable
                        key={item.id}
                        onPress={() =>
                          onOpenComposer({
                            realm: 'fortnite',
                            signalType: 'loadout_drop',
                            sectorLabel: 'ITEM SHOP DROP',
                            fortniteCosmetic: {
                              id: item.cosmeticId,
                              name: item.name,
                              image: item.image,
                              rarity: item.rarity,
                            },
                          })
                        }
                        style={styles.miniShopCard}
                      >
                        <LinearGradient
                          colors={rarityGradient(item.rarity)}
                          style={styles.miniShopArt}
                        >
                          <Image source={{ uri: item.image }} style={styles.miniShopImg} />
                        </LinearGradient>
                        <Text style={styles.miniShopName} numberOfLines={1}>
                          {item.name}
                        </Text>
                        <Text style={styles.miniShopPrice}>{formatCompactNumber(item.finalPrice)} VB</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              )}
            </ScrollView>
          </View>
        )}
      </View>

      {/* FLOATING BOTTOM TARGET-LOCK / CONTACTS HUD */}
      <View pointerEvents="box-none" style={styles.bottomHud}>
        {selectedPoint ? (
          <View style={[styles.targetBanner, { borderColor: accent }]}>
            <View style={styles.targetLeft}>
              <Text style={[styles.targetEyebrow, { color: accent }]}>
                SELECTED SPOT
              </Text>
              <Text style={styles.targetName} numberOfLines={1}>
                {selectedPoint.sectorLabel}
              </Text>
            </View>
            <Pressable
              onPress={() =>
                onOpenComposer({
                  realm,
                  mapX: selectedPoint.mapX,
                  mapY: selectedPoint.mapY,
                  sectorId: selectedPoint.sectorId,
                  sectorLabel: selectedPoint.sectorLabel,
                })
              }
              style={styles.launchWrap}
            >
              <LinearGradient
                colors={grad}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.launchGrad}
              >
                <Ionicons
                  name="add-circle"
                  size={15}
                  color={realm === 'fortnite' ? '#030407' : '#FFFFFF'}
                />
                <Text
                  style={[
                    styles.launchText,
                    { color: realm === 'fortnite' ? '#030407' : '#FFFFFF' },
                  ]}
                >
                  POST HERE
                </Text>
              </LinearGradient>
            </Pressable>
            <Pressable onPress={() => setSelectedPoint(null)} style={styles.clearTarget}>
              <Ionicons name="close" size={16} color={COLORS.textMuted} />
            </Pressable>
          </View>
        ) : !isWideCockpit ? (
          <Pressable
            onPress={() => setDrawerOpen((v) => !v)}
            style={[styles.contactsPill, { borderColor: `${accent}66` }]}
          >
            <View style={[styles.pulseDot, { backgroundColor: accent }]} />
            <Text style={styles.contactsText}>
              {realmBeacons.length === 0
                ? `TAP ${realm === 'fortnite' ? 'ISLAND' : 'GALAXY'} TO LOCK DROP · 0 ACTIVE`
                : `${realmBeacons.length} LIVE ${realm.toUpperCase()} BEACONS · INSPECT`}
            </Text>
            <Ionicons name={drawerOpen ? 'chevron-down' : 'chevron-up'} size={15} color={accent} />
          </Pressable>
        ) : null}

        {drawerOpen && !isWideCockpit && (
          <View style={[styles.drawerPanel, { borderColor: `${accent}55` }]}>
            {realmBeacons.length === 0 ? (
              <Text style={styles.wingSub}>
                Sector clear. Tap the map or hit DROP BEACON to broadcast the first real signal.
              </Text>
            ) : (
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.deckRow}>
                  {realmBeacons.map((b) => {
                    const meta = SIGNAL_META[b.signalType] || SIGNAL_META.squad_call;
                    return (
                      <Pressable
                        key={b.id}
                        onPress={() => onOpenBeacon(b.id)}
                        style={[styles.contactCard, { borderLeftColor: meta.color }]}
                      >
                        <Text style={[styles.contactSig, { color: meta.color }]}>
                          {meta.short} · {formatRelativeTime(b.createdAt)}
                        </Text>
                        <Text style={styles.poiName} numberOfLines={1}>
                          {b.title}
                        </Text>
                        <Text style={styles.wingSub}>
                          {b.squadMembers.length}/{b.squadMax} SQUAD
                          {b.roblox?.playing ? ` · ${formatCompactNumber(b.roblox.playing)} LIVE` : ''}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </ScrollView>
            )}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bgDeep,
  },
  tickerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#05070C',
    borderBottomWidth: 1,
    height: 26,
  },
  tickerTag: {
    paddingHorizontal: 10,
    height: '100%',
    justifyContent: 'center',
  },
  tickerTagText: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  tickerTrack: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    gap: 12,
  },
  tickerItem: {
    color: '#CBD5E1',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
  },
  tickerSep: {
    color: COLORS.textDim,
    fontSize: 10,
    fontWeight: '900',
  },
  warpHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: 'rgba(4, 6, 11, 0.96)',
    borderBottomWidth: 1,
    borderColor: COLORS.border,
  },
  warpRow: {
    flexDirection: 'row',
    gap: 8,
    width: 340,
    maxWidth: '100%',
  },
  warpSlot: {
    flex: 1,
    height: 34,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.16)',
    transform: [{ skewX: '-12deg' }],
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  warpSlotActiveFn: { borderColor: COLORS.fortnite },
  warpSlotActiveRbx: { borderColor: COLORS.roblox },
  unskewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    transform: [{ skewX: '12deg' }],
  },
  warpText: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  warpBadge: {
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 2,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  warpBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 6,
  },
  filterTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    transform: [{ skewX: '-10deg' }],
  },
  filterDot: { width: 6, height: 6, borderRadius: 3 },
  filterTagText: {
    color: COLORS.textMuted,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.9,
    transform: [{ skewX: '10deg' }],
  },
  cockpitBody: {
    flex: 1,
    flexDirection: 'row',
    paddingBottom: 74,
  },
  wingPanel: {
    width: 326,
    backgroundColor: '#07090F',
    borderRightWidth: 1,
  },
  wingScroll: {
    padding: 14,
    gap: 14,
  },
  wingCard: {
    backgroundColor: '#0D111A',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    padding: 14,
    gap: 10,
  },
  wingEyebrow: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.2,
  },
  wingNewsImg: {
    width: '100%',
    height: 128,
    backgroundColor: COLORS.bgDeep,
  },
  wingTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
    fontStyle: 'italic',
  },
  wingSub: {
    color: '#B8C2D4',
    fontSize: 12,
    lineHeight: 18,
  },
  emptyCommunityBox: {
    padding: 12,
    backgroundColor: '#07090F',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  communityCard: {
    padding: 12,
    backgroundColor: '#07090F',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderLeftWidth: 3,
    gap: 7,
  },
  communityTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  communityAvatar: {
    width: 34,
    height: 34,
    borderRadius: 4,
    backgroundColor: '#121722',
  },
  communityAvatarFallback: {
    width: 34,
    height: 34,
    borderRadius: 4,
    borderWidth: 1.5,
    backgroundColor: '#121722',
    alignItems: 'center',
    justifyContent: 'center',
  },
  communityAvatarChar: { fontSize: 14, fontWeight: '900' },
  communityAuthor: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  communityHandle: { color: COLORS.textMuted, fontSize: 11, fontWeight: '600' },
  communityMeta: { color: COLORS.textDim, fontSize: 11, marginTop: 1 },
  communityTypePill: { paddingHorizontal: 7, paddingVertical: 2 },
  communityTypeText: { fontSize: 9, fontWeight: '900', letterSpacing: 0.7 },
  communityTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  communityBrief: { color: '#CBD5E1', fontSize: 12, lineHeight: 17 },
  communityFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingTop: 6,
    borderTopWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  communityStat: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  communityStatText: { color: '#CBD5E1', fontSize: 11, fontWeight: '800' },
  squadInviteBadge: {
    marginLeft: 'auto',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
  },
  squadInviteText: { fontSize: 10, fontWeight: '900', letterSpacing: 0.6 },
  poiList: { gap: 5 },
  poiRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    backgroundColor: COLORS.bgDeep,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  poiDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.textDim,
  },
  poiName: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  poiCoord: {
    color: COLORS.textDim,
    fontSize: 9,
    fontWeight: '800',
  },
  centerStage: {
    flex: 1,
    position: 'relative',
  },
  matrixGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  matrixCell: {
    width: '48%',
    padding: 8,
    backgroundColor: COLORS.bgDeep,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.07)',
  },
  matrixNum: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '900',
  },
  matrixLbl: {
    color: COLORS.textDim,
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  wingBeaconRow: {
    padding: 8,
    backgroundColor: COLORS.bgDeep,
    borderLeftWidth: 3,
    gap: 2,
  },
  miniShopGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  miniShopCard: {
    width: '47%',
    backgroundColor: COLORS.bgDeep,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 6,
    gap: 4,
  },
  miniShopArt: {
    width: '100%',
    height: 72,
    overflow: 'hidden',
  },
  miniShopImg: { width: '100%', height: '100%' },
  miniShopName: { color: '#FFF', fontSize: 10, fontWeight: '800' },
  miniShopPrice: { color: COLORS.fortnite, fontSize: 9, fontWeight: '900' },
  bottomHud: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 82,
    alignItems: 'center',
    gap: 8,
  },
  targetBanner: {
    width: '100%',
    maxWidth: 520,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: 'rgba(4, 6, 11, 0.96)',
    borderWidth: 1.5,
    borderLeftWidth: 4,
  },
  targetLeft: { flex: 1 },
  targetEyebrow: { fontSize: 9, fontWeight: '900', letterSpacing: 1.2 },
  targetName: { color: '#FFF', fontSize: 14, fontWeight: '900', marginTop: 1 },
  launchWrap: { transform: [{ skewX: '-10deg' }], overflow: 'hidden' },
  launchGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  launchText: {
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
    transform: [{ skewX: '10deg' }],
  },
  clearTarget: { width: 28, height: 28, alignItems: 'center', justifyContent: 'center' },
  contactsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: 'rgba(4, 6, 11, 0.9)',
    borderWidth: 1,
    transform: [{ skewX: '-10deg' }],
  },
  pulseDot: { width: 7, height: 7, borderRadius: 4 },
  contactsText: {
    color: '#FFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.9,
    transform: [{ skewX: '10deg' }],
  },
  drawerPanel: {
    width: '100%',
    maxWidth: 640,
    backgroundColor: 'rgba(5, 7, 13, 0.96)',
    borderWidth: 1,
    padding: 12,
  },
  deckRow: { flexDirection: 'row', gap: 10 },
  contactCard: {
    width: 210,
    padding: 10,
    backgroundColor: COLORS.surfaceElevated,
    borderLeftWidth: 3,
    gap: 4,
  },
  contactSig: { fontSize: 9, fontWeight: '900', letterSpacing: 1 },
});
