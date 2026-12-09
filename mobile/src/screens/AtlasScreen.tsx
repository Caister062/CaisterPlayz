import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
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
  mapLoading,
  mapError,
  onRetryMap,
  onOpenComposer,
  onOpenBeacon,
}: Props) {
  const { width } = useWindowDimensions();
  const [trackerOnline, setTrackerOnline] = useState(true);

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
        {/* LIVE TRACKER */}
        <Pressable
          onPress={() => setTrackerOnline((v) => !v)}
          style={styles.trackerBubble}
        >
          <Text style={styles.trackerTitle}>Live{'\n'}Tracker</Text>
          <View style={styles.dotsRow}>
            <View
              style={[
                styles.statusDot,
                styles.greenDot,
                !trackerOnline && styles.dotDim,
              ]}
            />
            <View
              style={[
                styles.statusDot,
                styles.redDot,
                trackerOnline && styles.dotDim,
              ]}
            />
          </View>
          <Text style={styles.trackerStatus}>
            {trackerOnline ? 'Online' : 'Offline'} · {formatCompactNumber(beacons.length)} posts
          </Text>
        </Pressable>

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
          onPress={() =>
            onOpenComposer({
              realm: 'fortnite',
              mapX: 0.5,
              mapY: 0.5,
              sectorLabel: 'Current Map',
            })
          }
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
        <Text style={styles.mapHint}>Tap the map to add a post</Text>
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
    borderColor: '#F5B800',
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
    backgroundColor: COLORS.surface,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  channelPillText: {
    color: '#FFFFFF',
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
    borderWidth: 3,
    borderColor: COLORS.fortnite,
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
});
