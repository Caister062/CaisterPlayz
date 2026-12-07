import React, { useMemo, useState } from 'react';
import {
  Image,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import {
  Beacon,
  DraftPreload,
  FortniteNewsData,
  FortniteShopData,
} from '../types';
import { resolveMediaUrl } from '../config';
import {
  COLORS,
  formatCompactNumber,
  formatRelativeTime,
  rarityGradient,
  realmAccent,
  SIGNAL_META,
} from '../theme/tokens';

interface Props {
  beacons: Beacon[];
  fortniteNews: FortniteNewsData | null;
  fortniteShop: FortniteShopData | null;
  onOpenBeacon: (id: string) => void;
  onDropWithPreload: (preload: DraftPreload) => void;
  onOpenNewPost: () => void;
}

type DeckFilter = 'all' | 'posts' | 'shop' | 'news';

interface DeckCard {
  id: string;
  kind: 'post' | 'shop' | 'news';
  badge: string;
  accent: string;
  bgGrad: [string, string];
  title: string;
  subtitle: string;
  description: string;
  image: string;
  metaPill: string;
  beacon?: Beacon;
  shopItem?: FortniteShopData['entries'][number];
}

export function SpotlightDeckScreen({
  beacons,
  fortniteNews,
  fortniteShop,
  onOpenBeacon,
  onDropWithPreload,
  onOpenNewPost,
}: Props) {
  const [filter, setFilter] = useState<DeckFilter>('all');
  const [index, setIndex] = useState(0);

  const cards = useMemo<DeckCard[]>(() => {
    const out: DeckCard[] = [];

    // 1. Real User Posts
    if (filter === 'all' || filter === 'posts') {
      for (const b of beacons) {
        const meta = SIGNAL_META[b.signalType] || SIGNAL_META.squad_call;
        const img =
          resolveMediaUrl(b.mediaUrl) ||
          b.roblox?.gameBanner ||
          b.roblox?.gameIcon ||
          b.fortnite?.cosmeticImage ||
          '';
        out.push({
          id: `post-${b.id}`,
          kind: 'post',
          badge: `${b.realm.toUpperCase()} · ${meta.label.toUpperCase()}`,
          accent: realmAccent(b.realm),
          bgGrad: b.realm === 'fortnite' ? ['#071B2E', '#030407'] : ['#2B051B', '#030407'],
          title: b.title,
          subtitle: `@${b.author?.callsign || 'player'} · ${b.sectorLabel || 'Map Post'} · ${formatRelativeTime(b.createdAt)}`,
          description: b.brief,
          image: img,
          metaPill: `SQUAD ${b.squadMembers.length}/${b.squadMax} · ${formatCompactNumber(b.flareCount)} BOOSTS`,
          beacon: b,
        });
      }
    }

    // 2. Live Fortnite News
    if (filter === 'all' || filter === 'news') {
      for (const m of fortniteNews?.motds || []) {
        out.push({
          id: `news-${m.id}`,
          kind: 'news',
          badge: 'FORTNITE LIVE NEWS',
          accent: COLORS.fortniteAlt,
          bgGrad: ['#04213A', '#030407'],
          title: m.title,
          subtitle: 'Live from Fortnite Battle Royale',
          description: m.body,
          image: m.image,
          metaPill: 'LIVE UPDATE',
        });
      }
    }

    // 3. Today's Live Item Shop Spotlight
    if (filter === 'all' || filter === 'shop') {
      for (const item of (fortniteShop?.entries || []).slice(0, 18)) {
        out.push({
          id: `shop-${item.id}`,
          kind: 'shop',
          badge: `ITEM SHOP · ${item.rarity.toUpperCase()}`,
          accent: COLORS.fortnite,
          bgGrad: rarityGradient(item.rarity),
          title: item.name,
          subtitle: `${item.type} · ${formatCompactNumber(item.finalPrice)} V-Bucks`,
          description: item.description || 'Available in today’s live Fortnite Item Shop.',
          image: item.image,
          metaPill: `${formatCompactNumber(item.finalPrice)} VB`,
          shopItem: item,
        });
      }
    }

    return out;
  }, [beacons, fortniteNews, fortniteShop, filter]);

  const safeIdx = cards.length ? Math.min(index, cards.length - 1) : 0;
  const current = cards[safeIdx] || null;

  const goPrev = () => {
    if (!cards.length) return;
    setIndex((i) => (i <= 0 ? cards.length - 1 : i - 1));
  };

  const goNext = () => {
    if (!cards.length) return;
    setIndex((i) => (i >= cards.length - 1 ? 0 : i + 1));
  };

  const handleFilter = (next: DeckFilter) => {
    setFilter(next);
    setIndex(0);
  };

  const handleLaunchRoblox = async (b: Beacon) => {
    if (!b.roblox) return;
    if (Platform.OS !== 'web') {
      const ok = await Linking.canOpenURL(b.roblox.deepLinkUrl).catch(() => false);
      if (ok) {
        await Linking.openURL(b.roblox.deepLinkUrl);
        return;
      }
    }
    await Linking.openURL(b.roblox.webUrl);
  };

  return (
    <View style={styles.root}>
      {current ? (
        <LinearGradient colors={current.bgGrad} style={StyleSheet.absoluteFill} />
      ) : (
        <LinearGradient colors={['#08101E', '#030407']} style={StyleSheet.absoluteFill} />
      )}

      {/* Top Filter Pills + Progress Segments */}
      <View style={styles.topBar}>
        <View style={styles.filterRow}>
          {(
            [
              ['all', 'All'],
              ['posts', `Posts (${beacons.length})`],
              ['shop', 'Item Shop'],
              ['news', 'News'],
            ] as [DeckFilter, string][]
          ).map(([key, label]) => {
            const active = filter === key;
            return (
              <Pressable
                key={key}
                onPress={() => handleFilter(key)}
                style={[
                  styles.filterPill,
                  active && { borderColor: COLORS.fortnite, backgroundColor: COLORS.fortniteGlow },
                ]}
              >
                <Text style={[styles.filterText, active && { color: COLORS.fortnite }]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {cards.length > 0 && (
          <View style={styles.progressRow}>
            {cards.slice(0, Math.min(12, cards.length)).map((c, i) => (
              <View
                key={c.id}
                style={[
                  styles.progressSeg,
                  i === safeIdx % Math.min(12, cards.length) && {
                    backgroundColor: current?.accent || COLORS.fortnite,
                  },
                ]}
              />
            ))}
          </View>
        )}
      </View>

      {/* Main Full-Screen Interactive Play Card */}
      {!current ? (
        <View style={styles.emptyBox}>
          <Ionicons name="albums-outline" size={44} color={COLORS.fortnite} />
          <Text style={styles.emptyTitle}>No posts in Play Deck yet</Text>
          <Text style={styles.emptySub}>
            Create a Fortnite or Roblox post to see it featured full-screen here!
          </Text>
          <Pressable onPress={onOpenNewPost} style={styles.emptyBtn}>
            <Text style={styles.emptyBtnText}>CREATE FIRST POST</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.stage}>
          <View style={[styles.cardFrame, { borderColor: `${current.accent}88` }]}>
            {!!current.image ? (
              (current.image.startsWith('data:video/') ||
                current.image.includes('#video') ||
                /\.(mp4|mov|webm|m4v)(\?|$)/i.test(current.image)) &&
              Platform.OS === 'web' ? (
                // @ts-ignore web video playback in Play Deck
                <video
                  key={current.id}
                  src={current.image.replace(/#video$/, '')}
                  autoPlay
                  loop
                  muted
                  playsInline
                  controls
                  style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    backgroundColor: '#000',
                  }}
                />
              ) : (
                <Image
                  source={{ uri: current.image }}
                  style={styles.cardImage}
                  resizeMode="cover"
                />
              )
            ) : (
              <LinearGradient
                colors={[current.bgGrad[0], '#070A12']}
                style={styles.cardImage}
              />
            )}

            <LinearGradient
              pointerEvents="none"
              colors={['rgba(3,4,7,0.16)', 'rgba(3,4,7,0.35)', 'rgba(3,4,7,0.96)']}
              style={StyleSheet.absoluteFill}
            />

            {/* Top Badges inside card */}
            <View style={styles.cardTopRow}>
              <View style={[styles.kindBadge, { backgroundColor: current.accent }]}>
                <Text
                  style={[
                    styles.kindBadgeText,
                    { color: current.accent === COLORS.fortnite ? '#030407' : '#FFF' },
                  ]}
                >
                  {current.badge}
                </Text>
              </View>
              <View style={styles.counterBadge}>
                <Text style={styles.counterText}>
                  {safeIdx + 1} / {cards.length}
                </Text>
              </View>
            </View>

            {/* Bottom Content + Interactive Action Buttons */}
            <View style={styles.cardBottom}>
              <View style={styles.metaChip}>
                <Text style={[styles.metaChipText, { color: current.accent }]}>
                  {current.metaPill}
                </Text>
              </View>
              <Text style={styles.cardTitle} numberOfLines={2}>
                {current.title}
              </Text>
              <Text style={styles.cardSub} numberOfLines={1}>
                {current.subtitle}
              </Text>
              <Text style={styles.cardDesc} numberOfLines={3}>
                {current.description}
              </Text>

              <View style={styles.actionRow}>
                {current.kind === 'post' && current.beacon && (
                  <>
                    <Pressable
                      onPress={() => onOpenBeacon(current.beacon!.id)}
                      style={[styles.primaryAction, { backgroundColor: current.accent }]}
                    >
                      <Ionicons
                        name="people"
                        size={16}
                        color={current.accent === COLORS.fortnite ? '#030407' : '#FFF'}
                      />
                      <Text
                        style={[
                          styles.primaryActionText,
                          { color: current.accent === COLORS.fortnite ? '#030407' : '#FFF' },
                        ]}
                      >
                        OPEN POST & SQUAD
                      </Text>
                    </Pressable>
                    {current.beacon.roblox && (
                      <Pressable
                        onPress={() => handleLaunchRoblox(current.beacon!)}
                        style={styles.secondaryAction}
                      >
                        <Ionicons name="play" size={16} color="#FFF" />
                        <Text style={styles.secondaryActionText}>PLAY</Text>
                      </Pressable>
                    )}
                  </>
                )}

                {current.kind === 'shop' && current.shopItem && (
                  <Pressable
                    onPress={() =>
                      onDropWithPreload({
                        realm: 'fortnite',
                        signalType: 'loadout_drop',
                        sectorLabel: 'Item Shop Drop',
                        fortniteCosmetic: {
                          id: current.shopItem!.cosmeticId,
                          name: current.shopItem!.name,
                          image: current.shopItem!.image,
                          rarity: current.shopItem!.rarity,
                        },
                      })
                    }
                    style={[styles.primaryAction, { backgroundColor: COLORS.fortnite }]}
                  >
                    <Ionicons name="add-circle" size={16} color="#030407" />
                    <Text style={[styles.primaryActionText, { color: '#030407' }]}>
                      POST THIS ITEM ON MAP
                    </Text>
                  </Pressable>
                )}

                {current.kind === 'news' && (
                  <Pressable
                    onPress={onOpenNewPost}
                    style={[styles.primaryAction, { backgroundColor: COLORS.fortniteAlt }]}
                  >
                    <Ionicons name="chatbubble-ellipses" size={16} color="#FFF" />
                    <Text style={[styles.primaryActionText, { color: '#FFF' }]}>
                      POST ABOUT THIS
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>
          </View>

          {/* Left / Right Card Flip Controls */}
          <View style={styles.navControls}>
            <Pressable onPress={goPrev} style={styles.navBtn}>
              <Ionicons name="chevron-back" size={22} color="#FFF" />
              <Text style={styles.navBtnText}>PREV</Text>
            </Pressable>
            <Pressable onPress={goNext} style={[styles.navBtn, { borderColor: current.accent }]}>
              <Text style={[styles.navBtnText, { color: current.accent }]}>NEXT CARD</Text>
              <Ionicons name="chevron-forward" size={22} color={current.accent} />
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    paddingBottom: 92,
  },
  topBar: {
    paddingHorizontal: 14,
    paddingTop: 10,
    gap: 8,
    width: '100%',
    maxWidth: 540,
    alignSelf: 'center',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 6,
    justifyContent: 'center',
  },
  filterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: 'rgba(5,7,13,0.8)',
    borderWidth: 1,
    borderColor: COLORS.border,
    transform: [{ skewX: '-8deg' }],
  },
  filterText: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '900',
    transform: [{ skewX: '8deg' }],
  },
  progressRow: {
    flexDirection: 'row',
    gap: 4,
  },
  progressSeg: {
    flex: 1,
    height: 3,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 2,
  },
  stage: {
    flex: 1,
    paddingHorizontal: 14,
    paddingTop: 10,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  cardFrame: {
    flex: 1,
    minHeight: 460,
    width: '100%',
    maxWidth: 460,
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1.5,
    backgroundColor: '#05070D',
    position: 'relative',
  },
  cardImage: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 14,
  },
  kindBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    transform: [{ skewX: '-10deg' }],
  },
  kindBadgeText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.9,
    transform: [{ skewX: '10deg' }],
  },
  counterBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    backgroundColor: 'rgba(3,4,7,0.75)',
    borderRadius: 999,
  },
  counterText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '800',
  },
  cardBottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: 18,
    gap: 6,
  },
  metaChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: 'rgba(3,4,7,0.82)',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  metaChipText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.8,
  },
  cardTitle: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '900',
    fontStyle: 'italic',
  },
  cardSub: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  cardDesc: {
    color: '#E2E8F0',
    fontSize: 13,
    lineHeight: 19,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 8,
  },
  primaryAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 13,
    transform: [{ skewX: '-8deg' }],
  },
  primaryActionText: {
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.8,
    transform: [{ skewX: '8deg' }],
  },
  secondaryAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 16,
    paddingVertical: 13,
    backgroundColor: COLORS.roblox,
    transform: [{ skewX: '-8deg' }],
  },
  secondaryActionText: {
    color: '#FFF',
    fontSize: 12,
    fontWeight: '900',
    transform: [{ skewX: '8deg' }],
  },
  navControls: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
    maxWidth: 460,
  },
  navBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    backgroundColor: 'rgba(5,7,13,0.9)',
    borderWidth: 1,
    borderColor: COLORS.borderBright,
  },
  navBtnText: {
    color: '#FFF',
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  emptyBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 28,
    gap: 10,
  },
  emptyTitle: { color: '#FFF', fontSize: 18, fontWeight: '900' },
  emptySub: { color: COLORS.textMuted, fontSize: 13, textAlign: 'center' },
  emptyBtn: {
    marginTop: 6,
    paddingHorizontal: 18,
    paddingVertical: 12,
    backgroundColor: COLORS.fortnite,
  },
  emptyBtnText: { color: '#030407', fontSize: 12, fontWeight: '900' },
});
