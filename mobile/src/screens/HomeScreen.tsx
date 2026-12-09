import React, { useState } from 'react';
import { Image, Linking, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FortniteMapData } from '../types';

const CHANNEL_URL = 'https://www.youtube.com/@CaisterPlayz';
const ink = '#1f342d';
const paper = '#faf8ee';
const serif = Platform.select({ ios: 'Georgia', web: 'Georgia, serif', default: 'serif' });

interface Props {
  map: FortniteMapData | null;
  loading: boolean;
  error: string | null;
  openMap: () => void;
  retry: () => void;
}

function MapPreview({ map }: { map: FortniteMapData | null }) {
  const [failedUrls, setFailedUrls] = useState<string[]>([]);
  const uri = [map?.images.blank, map?.images.pois].find(url => url && !failedUrls.includes(url));

  return (
    <View style={styles.rim}>
      <View style={styles.chart}>
        {uri ? (
          <Image
            source={{ uri }}
            style={styles.image}
            resizeMode="cover"
            onError={() => setFailedUrls(urls => [...urls, uri])}
          />
        ) : (
          <>
            <View style={styles.meridian} />
            <View style={styles.parallel} />
            {map?.pois.map(point => (
              <View key={point.id} style={[styles.pin, { left: `${point.mapX * 100}%`, top: `${point.mapY * 100}%` }]} />
            ))}
            {!map?.pois.length && <Ionicons name="compass-outline" color="#86a59a" size={54} />}
          </>
        )}
      </View>
    </View>
  );
}

export function HomeScreen({ map, loading, error, openMap, retry }: Props) {
  const [channelError, setChannelError] = useState(false);
  const live = !!map && !error && !loading;
  const unavailable = !loading && !live;
  const status = loading ? 'Checking map feed…' : live ? 'Map feed is live' : 'Map feed unavailable';

  async function openChannel() {
    try {
      await Linking.openURL(CHANNEL_URL);
      setChannelError(false);
    } catch {
      setChannelError(true);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.page}>
      <View style={styles.canvas}>
        <View style={styles.top}>
          <View style={styles.tracker}>
            <Text accessibilityRole="header" style={styles.heading}>Live tracker</Text>
            <View style={styles.lights}>
              <View style={[styles.lamp, live && styles.liveLamp]} />
              <View style={[styles.lamp, unavailable && styles.offlineLamp]} />
            </View>
            <Text accessibilityLiveRegion="polite" style={styles.caption}>{status}</Text>
            {unavailable && (
              <Pressable accessibilityRole="button" onPress={retry} style={styles.retry}>
                <Text style={styles.retryText}>Retry feed</Text>
              </Pressable>
            )}
          </View>
          <View style={styles.channel}>
            <Text style={styles.channelTitle}>My channel</Text>
            <Ionicons name="arrow-down" size={24} color={ink} />
            <Pressable
              accessibilityRole="link"
              accessibilityLabel="Open CaisterPlayz on YouTube"
              onPress={openChannel}
              style={({ pressed }) => [styles.pill, pressed && styles.pressed]}
            >
              <Ionicons name="logo-youtube" size={18} color="#ef5749" />
              <Text style={styles.handle}>CaisterPlayz</Text>
            </Pressable>
            {channelError && <Text accessibilityLiveRegion="polite" style={styles.caption}>Couldn’t open YouTube. Tap again to retry.</Text>}
          </View>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Open the current Fortnite map"
          onPress={openMap}
          style={({ pressed }) => [styles.mapButton, pressed && styles.pressed]}
        >
          <MapPreview key={map?.fetchedAt} map={map} />
          <View style={styles.mapLabel}>
            <Ionicons name="arrow-up-outline" size={30} color={ink} style={styles.arrow} />
            <Text style={styles.mapTitle}>Current map</Text>
            <Text style={styles.caption}>
              {error && map ? 'Last loaded Fortnite map' : 'Open Fortnite atlas'}
            </Text>
          </View>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: paper },
  page: { flexGrow: 1, alignItems: 'center', paddingBottom: 32 },
  canvas: { width: '100%', maxWidth: 760 },
  top: { flexDirection: 'row' },
  tracker: {
    flex: 1, minHeight: 202, alignItems: 'flex-start', justifyContent: 'center',
    padding: 20, paddingBottom: 28, backgroundColor: '#fff1bb',
    borderRightWidth: 3, borderBottomWidth: 3, borderColor: '#e1ab32', borderBottomRightRadius: 72,
  },
  heading: { fontFamily: serif, fontSize: 34, lineHeight: 38, color: ink, letterSpacing: -1 },
  lights: { flexDirection: 'row', gap: 12, marginTop: 16, marginBottom: 9 },
  lamp: { width: 14, height: 14, borderRadius: 7, borderWidth: 1, borderColor: '#8f896c', backgroundColor: '#e8dfbf' },
  liveLamp: { backgroundColor: '#27995f', borderColor: '#206c49' },
  offlineLamp: { backgroundColor: '#d94d39', borderColor: '#9e3829' },
  caption: { fontSize: 13, lineHeight: 18, color: '#45554c' },
  retry: { justifyContent: 'center', minHeight: 44 },
  retryText: { fontWeight: '600', color: ink, textDecorationLine: 'underline' },
  channel: { flex: 1, paddingHorizontal: 10, paddingVertical: 20, gap: 8, alignItems: 'center', justifyContent: 'center' },
  channelTitle: { fontFamily: serif, fontStyle: 'italic', fontSize: 24, textAlign: 'center', color: ink },
  pill: {
    maxWidth: '100%', minHeight: 44, paddingVertical: 8, paddingHorizontal: 12,
    flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: ink, borderRadius: 24,
  },
  handle: { fontSize: 14, fontWeight: '600', color: paper, flexShrink: 1 },
  pressed: { opacity: 0.78 },
  mapButton: { marginTop: 28, marginHorizontal: 20, alignItems: 'flex-start' },
  rim: {
    width: '69%', maxWidth: 350, aspectRatio: 1, borderRadius: 300, padding: 5,
    borderWidth: 2, borderColor: ink,
  },
  chart: { flex: 1, borderRadius: 300, backgroundColor: '#29483f', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  meridian: { position: 'absolute', height: '100%', width: '48%', borderWidth: 1, borderColor: '#577368', borderRadius: 300 },
  parallel: { position: 'absolute', width: '100%', height: '44%', borderWidth: 1, borderColor: '#577368', borderRadius: 300 },
  pin: { position: 'absolute', width: 5, height: 5, marginLeft: -2.5, marginTop: -2.5, borderRadius: 3, backgroundColor: '#ffe392' },
  mapLabel: { marginLeft: '32%', marginTop: -6, alignItems: 'flex-start' },
  arrow: { transform: [{ rotate: '-35deg' }], marginLeft: 16 },
  mapTitle: { fontFamily: serif, fontSize: 42, letterSpacing: -1.5, lineHeight: 49, color: ink },
});
