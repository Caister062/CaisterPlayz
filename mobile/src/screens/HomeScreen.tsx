import React, { useState } from 'react';
import { Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FortniteMapData } from '../types';

const CHANNEL_URL = 'https://www.youtube.com/@CaisterPlayz';

interface Props {
  map: FortniteMapData | null;
  loading: boolean;
  error: string | null;
  openMap: () => void;
  retry: () => void;
}

export function HomeScreen({ map, loading, error, openMap, retry }: Props) {
  const [channelError, setChannelError] = useState(false);
  const [failedImage, setFailedImage] = useState('');
  const image = map?.images.blank || map?.images.pois;
  const live = !loading && !error && !!map;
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
            <Text style={styles.heading}>Live tracker</Text>
            <View style={styles.lights} accessible accessibilityLabel={status}>
              <View style={[styles.light, { backgroundColor: live ? '#63da7b' : '#b5d6b9' }]} />
              <View style={[styles.light, { backgroundColor: unavailable ? '#ff4c46' : '#ecc4bd' }]} />
            </View>
            <Text style={styles.caption} accessibilityLiveRegion="polite">{status}</Text>
            {unavailable && <Pressable accessibilityRole="button" onPress={retry} style={styles.retry}><Text style={styles.action}>Retry feed</Text></Pressable>}
          </View>
          <View style={styles.channel}>
            <Text style={styles.heading}>Link to channel</Text>
            <Ionicons name="arrow-down" size={28} color="#232328" />
            <Pressable accessibilityRole="link" accessibilityLabel="Open CaisterPlayz on YouTube" onPress={openChannel} style={styles.pill}>
              <Ionicons name="logo-youtube" size={16} color="#cc2828" />
              <Text style={styles.action}>CaisterPlayz</Text>
            </Pressable>
            {channelError && <Text style={styles.caption}>Couldn’t open YouTube. Tap to retry.</Text>}
          </View>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel="Open the current Fortnite map" onPress={openMap} style={styles.mapButton}>
          <View style={styles.mapCircle}>
            {image && image !== failedImage
              ? <Image source={{ uri: image }} onError={() => setFailedImage(image)} style={styles.mapImage} resizeMode="cover" />
              : <Ionicons name="map-outline" size={68} color="#506660" />}
          </View>
          <View style={styles.mapLabel}>
            <Ionicons name="arrow-up-outline" size={36} color="#232328" style={styles.mapArrow} />
            <Text style={styles.mapTitle}>Current map</Text>
          </View>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#faf8f0' },
  page: { flexGrow: 1, alignItems: 'center' },
  canvas: { width: '100%', maxWidth: 720, paddingBottom: 32 },
  top: { flexDirection: 'row', alignItems: 'stretch' },
  tracker: { width: '52%', minHeight: 192, justifyContent: 'center', alignItems: 'flex-start', padding: 18, backgroundColor: '#fffdf4', borderRightWidth: 4, borderBottomWidth: 4, borderColor: '#f7bd38', borderBottomRightRadius: 66 },
  heading: { color: '#232328', fontWeight: '800', fontSize: 23, lineHeight: 27, letterSpacing: -0.7 },
  lights: { flexDirection: 'row', gap: 20, marginTop: 16, marginBottom: 8 },
  light: { width: 16, height: 16, borderRadius: 8 },
  caption: { fontSize: 13, color: '#494b46' },
  retry: { minHeight: 44, justifyContent: 'center' },
  action: { fontSize: 14, fontWeight: '700', color: '#232328', flexShrink: 1 },
  channel: { flex: 1, gap: 8, paddingHorizontal: 10, paddingVertical: 18, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, minHeight: 44, borderRadius: 28, borderWidth: 2, borderColor: '#232328', backgroundColor: '#fff' },
  mapButton: { alignItems: 'flex-start', marginTop: 26, paddingHorizontal: 20 },
  mapCircle: { width: '65%', maxWidth: 290, aspectRatio: 1, borderRadius: 200, borderWidth: 3, borderColor: '#232328', backgroundColor: '#dfebe4', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  mapImage: { width: '100%', height: '100%' },
  mapLabel: { alignSelf: 'center', alignItems: 'center', marginTop: -12, paddingLeft: 44 },
  mapArrow: { transform: [{ rotate: '-40deg' }] },
  mapTitle: { fontWeight: '800', color: '#232328', fontSize: 31, letterSpacing: -1 },
});
