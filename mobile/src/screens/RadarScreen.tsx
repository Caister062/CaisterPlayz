import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../services/api';
import {
  DraftPreload,
  FortniteNewsData,
  FortniteShopData,
  RobloxGameResult,
  RobloxUserResult,
} from '../types';
import { COLORS, formatCompactNumber, rarityGradient, ROBLOX_SECTORS } from '../theme/tokens';

interface Props {
  onDropWithPreload: (preload: DraftPreload) => void;
}

const LIVE_ROBLOX_PRESETS = [
  'Blox Fruits',
  'Brookhaven',
  'Doors',
  'Dress To Impress',
  'Rivals',
  'Adopt Me',
];

export function RadarScreen({ onDropWithPreload }: Props) {
  const [section, setSection] = useState<'fortnite' | 'roblox'>('fortnite');

  // Fortnite live state
  const [news, setNews] = useState<FortniteNewsData | null>(null);
  const [shop, setShop] = useState<FortniteShopData | null>(null);
  const [fnLoading, setFnLoading] = useState(false);
  const [fnError, setFnError] = useState<string | null>(null);

  // Roblox live scanner state
  const [rbxQuery, setRbxQuery] = useState('');
  const [rbxGames, setRbxGames] = useState<RobloxGameResult[]>([]);
  const [rbxLoading, setRbxLoading] = useState(false);
  const [rbxError, setRbxError] = useState<string | null>(null);

  const [rbxUserQuery, setRbxUserQuery] = useState('');
  const [rbxUser, setRbxUser] = useState<RobloxUserResult | null>(null);
  const [rbxUserLoading, setRbxUserLoading] = useState(false);
  const [rbxUserError, setRbxUserError] = useState<string | null>(null);

  const loadFortniteTelemetry = async () => {
    setFnLoading(true);
    setFnError(null);
    try {
      const [n, s] = await Promise.all([api.liveFortniteNews(), api.liveFortniteShop()]);
      setNews(n);
      setShop(s);
    } catch (err: unknown) {
      setFnError((err as Error).message);
    } finally {
      setFnLoading(false);
    }
  };

  useEffect(() => {
    loadFortniteTelemetry();
  }, []);

  const searchRoblox = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? rbxQuery).trim();
    if (!q) return;
    if (overrideQuery) setRbxQuery(overrideQuery);
    setRbxLoading(true);
    setRbxError(null);
    try {
      if (/^\d{5,}$/.test(q)) {
        const game = await api.lookupRobloxPlace(q);
        setRbxGames([game]);
      } else {
        const res = await api.searchRobloxGames(q);
        setRbxGames(res.games);
        if (res.games.length === 0) setRbxError('No live Roblox games matched that search.');
      }
    } catch (err: unknown) {
      setRbxError((err as Error).message);
    } finally {
      setRbxLoading(false);
    }
  };

  const scanRobloxUser = async () => {
    const u = rbxUserQuery.trim();
    if (!u) return;
    setRbxUserLoading(true);
    setRbxUserError(null);
    setRbxUser(null);
    try {
      const res = await api.lookupRobloxUser(u);
      setRbxUser(res);
    } catch (err: unknown) {
      setRbxUserError((err as Error).message);
    } finally {
      setRbxUserLoading(false);
    }
  };

  const launchRoblox = async (g: RobloxGameResult) => {
    if (Platform.OS !== 'web') {
      const ok = await Linking.canOpenURL(g.deepLinkUrl).catch(() => false);
      if (ok) {
        await Linking.openURL(g.deepLinkUrl);
        return;
      }
    }
    await Linking.openURL(g.webUrl);
  };

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={section === 'fortnite' ? ['#07121E', '#030407'] : ['#180318', '#030407']}
        style={StyleSheet.absoluteFill}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroHeader}>
          <Text style={[styles.eyebrow, { color: section === 'fortnite' ? COLORS.fortnite : COLORS.roblox }]}>
            LIVE FORTNITE & ROBLOX DATA
          </Text>
          <Text style={styles.heading}>SHOP & GAMES</Text>
        </View>

        {/* Game Switcher */}
        <View style={styles.switcher}>
          <Pressable
            onPress={() => setSection('fortnite')}
            style={[styles.switchBtn, section === 'fortnite' && styles.switchBtnFn]}
          >
            {section === 'fortnite' && (
              <LinearGradient
                colors={['#D9FF00', '#7DFF00']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={StyleSheet.absoluteFill}
              />
            )}
            <Text
              style={[
                styles.switchText,
                section === 'fortnite' && { color: '#030407' },
              ]}
            >
              FORTNITE SHOP & NEWS
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setSection('roblox')}
            style={[styles.switchBtn, section === 'roblox' && styles.switchBtnRbx]}
          >
            {section === 'roblox' && (
              <LinearGradient
                colors={['#FF1E56', '#FF6B00']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={StyleSheet.absoluteFill}
              />
            )}
            <Text
              style={[
                styles.switchText,
                section === 'roblox' && { color: '#FFFFFF' },
              ]}
            >
              ROBLOX GAMES & PLAYERS
            </Text>
          </Pressable>
        </View>

        {section === 'fortnite' ? (
          <>
            {fnLoading && !shop && (
              <View style={styles.loadingCard}>
                <ActivityIndicator color={COLORS.fortnite} size="large" />
                <Text style={styles.muted}>STREAMING LIVE FORTNITE NEWS & ITEM SHOP...</Text>
              </View>
            )}
            {fnError && (
              <View style={styles.errorCard}>
                <Text style={styles.errorText}>{fnError}</Text>
                <Pressable onPress={loadFortniteTelemetry} style={styles.retryBtn}>
                  <Text style={styles.retryText}>RETRY</Text>
                </Pressable>
              </View>
            )}

            {/* Live Fortnite BR News Banners */}
            {news && news.motds.length > 0 && (
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>// LIVE BATTLE ROYALE INTEL</Text>
                  <Text style={styles.sourceTag}>FORTNITE-API.COM</Text>
                </View>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={styles.rowGap}>
                    {news.motds.map((m) => (
                      <View key={m.id} style={styles.newsCard}>
                        {!!m.image && (
                          <Image
                            source={{ uri: m.image }}
                            style={styles.newsImage}
                            resizeMode="cover"
                          />
                        )}
                        <LinearGradient
                          colors={['transparent', 'rgba(3,4,7,0.96)']}
                          style={styles.newsGrad}
                        >
                          <View style={styles.newsBadge}>
                            <Text style={styles.newsBadgeText}>LIVE DISPATCH</Text>
                          </View>
                          <Text style={styles.newsTitle} numberOfLines={1}>
                            {m.title}
                          </Text>
                          <Text style={styles.newsDesc} numberOfLines={2}>
                            {m.body}
                          </Text>
                        </LinearGradient>
                      </View>
                    ))}
                  </View>
                </ScrollView>
              </View>
            )}

            {/* Holographic Live Item Shop Grid */}
            {shop && shop.entries.length > 0 && (
              <View style={styles.sectionBlock}>
                <View style={styles.sectionHeader}>
                  <Text style={styles.sectionTitle}>
                    // TODAY'S LIVE ITEM SHOP ({shop.entries.length})
                  </Text>
                  <Text style={[styles.sourceTag, { color: COLORS.fortnite }]}>
                    PIN TO ISLAND
                  </Text>
                </View>
                <View style={styles.shopGrid}>
                  {shop.entries.slice(0, 24).map((item) => (
                    <View key={item.id} style={styles.shopCard}>
                      <LinearGradient
                        colors={rarityGradient(item.rarity)}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.shopArtWrap}
                      >
                        <Image
                          source={{ uri: item.image }}
                          style={styles.shopImg}
                          resizeMode="cover"
                        />
                        <View style={styles.priceBadge}>
                          <Text style={styles.priceText}>{formatCompactNumber(item.finalPrice)} VB</Text>
                        </View>
                      </LinearGradient>

                      <View style={styles.shopBody}>
                        <Text style={styles.shopRarity} numberOfLines={1}>
                          {item.rarity.toUpperCase()} · {item.type.toUpperCase()}
                        </Text>
                        <Text style={styles.shopName} numberOfLines={1}>
                          {item.name}
                        </Text>
                        <Pressable
                          onPress={() =>
                            onDropWithPreload({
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
                          style={styles.dropChip}
                        >
                          <Ionicons name="radio" size={12} color="#030407" />
                          <Text style={styles.dropChipText}>DROP ON ISLAND</Text>
                        </Pressable>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </>
        ) : (
          <>
            {/* Live Roblox Experience Scanner */}
            <View style={styles.scannerCard}>
              <Text style={styles.scannerTitle}>// LIVE ROBLOX EXPERIENCE SCANNER</Text>
              <Text style={styles.muted}>
                Queries official Roblox APIs live — tap a quick scan or search any Experience / Place ID.
              </Text>

              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.presetRow}>
                  {LIVE_ROBLOX_PRESETS.map((preset) => (
                    <Pressable
                      key={preset}
                      onPress={() => searchRoblox(preset)}
                      style={styles.presetChip}
                    >
                      <Text style={styles.presetText}>{preset.toUpperCase()}</Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>

              <View style={styles.searchRow}>
                <TextInput
                  style={styles.searchInput}
                  value={rbxQuery}
                  onChangeText={setRbxQuery}
                  placeholder="Experience name or Place ID (e.g. 2753915549)"
                  placeholderTextColor={COLORS.textDim}
                  onSubmitEditing={() => searchRoblox()}
                />
                <Pressable onPress={() => searchRoblox()} style={styles.rbxSearchBtn}>
                  {rbxLoading ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <Ionicons name="search" size={18} color="#FFF" />
                  )}
                </Pressable>
              </View>
              {rbxError && <Text style={styles.errorText}>{rbxError}</Text>}
            </View>

            {rbxGames.map((g) => (
              <View key={g.universeId} style={styles.rbxGameCard}>
                {!!g.bannerUrl && (
                  <View style={styles.rbxBannerWrap}>
                    <Image
                      source={{ uri: g.bannerUrl }}
                      style={styles.rbxBanner}
                      resizeMode="cover"
                    />
                    <LinearGradient
                      colors={['transparent', 'rgba(5,2,10,0.95)']}
                      style={StyleSheet.absoluteFill}
                    />
                    <View style={styles.liveCountPill}>
                      <View style={styles.liveGreenDot} />
                      <Text style={styles.liveCountText}>
                        {formatCompactNumber(g.playing)} PLAYING NOW
                      </Text>
                    </View>
                  </View>
                )}
                <View style={styles.rbxGameBody}>
                  <View style={styles.rbxGameHeader}>
                    {!!g.iconUrl && (
                      <Image source={{ uri: g.iconUrl }} style={styles.rbxIcon} />
                    )}
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rbxGameTitle} numberOfLines={1}>
                        {g.name}
                      </Text>
                      <Text style={styles.muted}>
                        BY {g.creatorName.toUpperCase()} · PLACE #{g.placeId}
                      </Text>
                      <Text style={styles.rbxUpvotes}>
                        ▲ {formatCompactNumber(g.upVotes)} LIVE UPVOTES
                      </Text>
                    </View>
                  </View>
                  <View style={styles.rbxBtnRow}>
                    <Pressable onPress={() => launchRoblox(g)} style={styles.rbxLaunchBtn}>
                      <Ionicons name="play" size={14} color="#FFF" />
                      <Text style={styles.rbxBtnText}>LAUNCH ROBLOX</Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        onDropWithPreload({
                          realm: 'roblox',
                          signalType: 'blox_showcase',
                          sectorId: ROBLOX_SECTORS[2].id,
                          sectorLabel: ROBLOX_SECTORS[2].label,
                          mapX: ROBLOX_SECTORS[2].x,
                          mapY: ROBLOX_SECTORS[2].y,
                          robloxGame: g,
                        })
                      }
                      style={styles.rbxDropBtn}
                    >
                      <Ionicons name="planet" size={14} color={COLORS.roblox} />
                      <Text style={[styles.rbxBtnText, { color: COLORS.roblox }]}>
                        PIN TO GALAXY
                      </Text>
                    </Pressable>
                  </View>
                </View>
              </View>
            ))}

            {/* Live 3D Roblox Player Verifier */}
            <View style={styles.scannerCard}>
              <Text style={styles.scannerTitle}>// LIVE ROBLOX 3D AVATAR SCANNER</Text>
              <Text style={styles.muted}>
                Verify any real Roblox username live from users.roblox.com.
              </Text>
              <View style={styles.searchRow}>
                <TextInput
                  style={styles.searchInput}
                  value={rbxUserQuery}
                  onChangeText={setRbxUserQuery}
                  placeholder="Exact Roblox username..."
                  placeholderTextColor={COLORS.textDim}
                  autoCapitalize="none"
                  onSubmitEditing={scanRobloxUser}
                />
                <Pressable onPress={scanRobloxUser} style={styles.rbxSearchBtn}>
                  {rbxUserLoading ? (
                    <ActivityIndicator size="small" color="#FFF" />
                  ) : (
                    <Ionicons name="scan" size={18} color="#FFF" />
                  )}
                </Pressable>
              </View>
              {rbxUserError && <Text style={styles.errorText}>{rbxUserError}</Text>}
              {rbxUser && (
                <View style={styles.userResult}>
                  {!!rbxUser.avatarUrl && (
                    <Image source={{ uri: rbxUser.avatarUrl }} style={styles.userAvatar} />
                  )}
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rbxGameTitle}>
                      {rbxUser.displayName} {rbxUser.hasVerifiedBadge ? '✓' : ''}
                    </Text>
                    <Text style={styles.muted}>
                      @{rbxUser.username} · ID #{rbxUser.id}
                    </Text>
                    {!!rbxUser.description && (
                      <Text style={styles.userBio} numberOfLines={2}>
                        {rbxUser.description}
                      </Text>
                    )}
                  </View>
                </View>
              )}
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bgDeep },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 120,
    gap: 16,
    width: '100%',
    maxWidth: 720,
    alignSelf: 'center',
  },
  heroHeader: { gap: 2 },
  eyebrow: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 1.6,
  },
  heading: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 0.8,
  },
  switcher: {
    flexDirection: 'row',
    gap: 10,
  },
  switchBtn: {
    flex: 1,
    height: 42,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    transform: [{ skewX: '-10deg' }],
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  switchBtnFn: { borderColor: COLORS.fortnite },
  switchBtnRbx: { borderColor: COLORS.roblox },
  switchText: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
    transform: [{ skewX: '10deg' }],
  },
  loadingCard: {
    padding: 36,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    gap: 10,
  },
  errorCard: {
    padding: 16,
    backgroundColor: 'rgba(255,42,75,0.12)',
    borderWidth: 1,
    borderColor: COLORS.danger,
    gap: 8,
  },
  errorText: { color: COLORS.danger, fontSize: 12, fontWeight: '700' },
  retryBtn: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 7,
    backgroundColor: COLORS.danger,
  },
  retryText: { color: '#FFF', fontSize: 11, fontWeight: '900' },
  sectionBlock: { gap: 10 },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.1,
  },
  sourceTag: {
    color: COLORS.textDim,
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  rowGap: { flexDirection: 'row', gap: 12 },
  newsCard: {
    width: 290,
    height: 184,
    overflow: 'hidden',
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: 'rgba(217,255,0,0.28)',
    position: 'relative',
  },
  newsImage: { width: '100%', height: '100%' },
  newsGrad: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 12,
    paddingTop: 40,
    gap: 3,
  },
  newsBadge: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.fortnite,
    paddingHorizontal: 6,
    paddingVertical: 2,
    transform: [{ skewX: '-10deg' }],
    marginBottom: 2,
  },
  newsBadgeText: {
    color: '#030407',
    fontSize: 8,
    fontWeight: '900',
    letterSpacing: 1,
  },
  newsTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '900',
    fontStyle: 'italic',
  },
  newsDesc: { color: COLORS.textMuted, fontSize: 11, lineHeight: 15 },
  shopGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  shopCard: {
    width: '48%',
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
  },
  shopArtWrap: {
    width: '100%',
    height: 152,
    position: 'relative',
  },
  shopImg: { width: '100%', height: '100%' },
  priceBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(3,4,7,0.88)',
    borderWidth: 1,
    borderColor: COLORS.fortnite,
    paddingHorizontal: 7,
    paddingVertical: 2,
    transform: [{ skewX: '-10deg' }],
  },
  priceText: {
    color: COLORS.fortnite,
    fontSize: 10,
    fontWeight: '900',
  },
  shopBody: { padding: 10, gap: 4 },
  shopRarity: {
    color: COLORS.textDim,
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  shopName: { color: '#FFFFFF', fontSize: 14, fontWeight: '900' },
  dropChip: {
    marginTop: 5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    backgroundColor: COLORS.fortnite,
    paddingVertical: 8,
    transform: [{ skewX: '-8deg' }],
  },
  dropChipText: {
    color: '#030407',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
    transform: [{ skewX: '8deg' }],
  },
  scannerCard: {
    padding: 16,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderLeftWidth: 3,
    borderColor: COLORS.border,
    borderLeftColor: COLORS.roblox,
    gap: 10,
  },
  scannerTitle: {
    color: COLORS.roblox,
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 1.1,
  },
  muted: { color: COLORS.textMuted, fontSize: 11, lineHeight: 16 },
  presetRow: { flexDirection: 'row', gap: 8 },
  presetChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    backgroundColor: 'rgba(255,30,86,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,30,86,0.45)',
    transform: [{ skewX: '-10deg' }],
  },
  presetText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
    transform: [{ skewX: '10deg' }],
  },
  searchRow: { flexDirection: 'row', gap: 8 },
  searchInput: {
    flex: 1,
    backgroundColor: COLORS.bgDeep,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: '#FFFFFF',
    fontSize: 14,
  },
  rbxSearchBtn: {
    width: 48,
    height: 46,
    backgroundColor: COLORS.roblox,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rbxGameCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: 'rgba(255,30,86,0.35)',
    overflow: 'hidden',
  },
  rbxBannerWrap: { width: '100%', height: 158, position: 'relative' },
  rbxBanner: { width: '100%', height: '100%' },
  liveCountPill: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(3,4,7,0.86)',
    borderWidth: 1,
    borderColor: COLORS.liveGreen,
    paddingHorizontal: 9,
    paddingVertical: 4,
    transform: [{ skewX: '-10deg' }],
  },
  liveGreenDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.liveGreen,
  },
  liveCountText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
    transform: [{ skewX: '10deg' }],
  },
  rbxGameBody: { padding: 14, gap: 12 },
  rbxGameHeader: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  rbxIcon: { width: 52, height: 52, borderRadius: 6 },
  rbxGameTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '900' },
  rbxUpvotes: {
    color: COLORS.robloxAlt,
    fontSize: 11,
    fontWeight: '900',
    marginTop: 2,
  },
  rbxBtnRow: { flexDirection: 'row', gap: 10 },
  rbxLaunchBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    backgroundColor: COLORS.roblox,
    transform: [{ skewX: '-8deg' }],
  },
  rbxDropBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderWidth: 1.5,
    borderColor: COLORS.roblox,
    backgroundColor: COLORS.robloxGlow,
    transform: [{ skewX: '-8deg' }],
  },
  rbxBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 0.8,
    transform: [{ skewX: '8deg' }],
  },
  userResult: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    backgroundColor: COLORS.bgDeep,
    borderWidth: 1,
    borderColor: COLORS.roblox,
  },
  userAvatar: { width: 60, height: 60, borderRadius: 30 },
  userBio: { color: '#CBD5E1', fontSize: 12, marginTop: 4 },
});
