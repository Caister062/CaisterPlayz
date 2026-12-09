import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { api, saveServerUrl } from '../services/api';
import { getApiBaseUrl } from '../config';
import { Beacon, ServerHealth, UserProfile } from '../types';
import { COLORS, formatRelativeTime, realmAccent } from '../theme/tokens';

interface Props {
  user: UserProfile | null;
  health: ServerHealth | null;
  onRequireAuth: () => void;
  onUserUpdated: (user: UserProfile | null) => void;
  onOpenBeacon: (id: string) => void;
  onServerUrlChanged: () => void;
}

export function CommandProfileScreen({
  user,
  health,
  onRequireAuth,
  onUserUpdated,
  onOpenBeacon,
  onServerUrlChanged,
}: Props) {
  const [myBeacons, setMyBeacons] = useState<Beacon[]>([]);
  const [joinedBeacons, setJoinedBeacons] = useState<Beacon[]>([]);
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [epicName, setEpicName] = useState(user?.epicName || '');
  const [robloxUsername, setRobloxUsername] = useState(user?.robloxUsername || '');
  const [bio, setBio] = useState(user?.bio || '');
  const [customAvatarUrl, setCustomAvatarUrl] = useState(user?.customAvatarUrl || '');
  const [bannerUrl, setBannerUrl] = useState(user?.bannerUrl || '');
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [serverInput, setServerInput] = useState(getApiBaseUrl());

  useEffect(() => {
    setDisplayName(user?.displayName || '');
    setEpicName(user?.epicName || '');
    setRobloxUsername(user?.robloxUsername || '');
    setBio(user?.bio || '');
    setCustomAvatarUrl(user?.customAvatarUrl || '');
    setBannerUrl(user?.bannerUrl || '');

    if (!user) {
      setMyBeacons([]);
      setJoinedBeacons([]);
      return;
    }
    api
      .me()
      .then((res) => {
        setMyBeacons(res.myBeacons);
        setJoinedBeacons(res.joinedBeacons);
      })
      .catch(() => {});
  }, [user]);

  const handlePickProfileMedia = async (kind: 'avatar' | 'banner') => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setMsg('Photo permission is needed to pick an image.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      allowsEditing: true,
    });
    if (!result.canceled && result.assets[0]) {
      const uploaded = await api.uploadImage(result.assets[0]);
      if (kind === 'avatar') {
        setCustomAvatarUrl(uploaded.url);
        const res = await api.updateProfile({ customAvatarUrl: uploaded.url });
        onUserUpdated(res.user);
        setMsg('Profile picture updated!');
      } else {
        setBannerUrl(uploaded.url);
        const res = await api.updateProfile({ bannerUrl: uploaded.url });
        onUserUpdated(res.user);
        setMsg('Profile banner updated!');
      }
    }
  };

  const handleSaveProfile = async () => {
    setSaving(true);
    setMsg(null);
    try {
      const res = await api.updateProfile({
        displayName,
        epicName,
        robloxUsername,
        bio,
        customAvatarUrl,
        bannerUrl,
      });
      onUserUpdated(res.user);
      setMsg('Profile saved!');
    } catch (err: unknown) {
      setMsg((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await api.logout();
    onUserUpdated(null);
  };

  const handleDeleteAccount = () => {
    const runDelete = async () => {
      await api.deleteAccount();
      onUserUpdated(null);
    };
    if (Platform.OS === 'web') {
      if (window.confirm('Permanently delete your CaisterPlayz account and all deployed beacons?')) {
        runDelete();
      }
      return;
    }
    Alert.alert(
      'Delete Account',
      'This permanently deletes your CaisterPlayz account and all your deployed beacons.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete Forever', style: 'destructive', onPress: runDelete },
      ]
    );
  };

  const handleSaveServer = async () => {
    await saveServerUrl(serverInput);
    onServerUrlChanged();
    setMsg(`Connected endpoint updated to ${serverInput}`);
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.headerBlock}>
        <Text style={styles.eyebrow}>YOUR ACCOUNT</Text>
        <Text style={styles.heading}>Profile & Settings</Text>
      </View>

      {!user ? (
        <View style={styles.guestCard}>
          <Ionicons name="person-circle-outline" size={38} color={COLORS.fortnite} />
          <Text style={styles.guestTitle}>Sign in to CaisterPlayz</Text>
          <Text style={styles.guestSub}>
            Sign in with Apple (on iOS) or create an account to post on the Fortnite & Roblox maps, link your real Roblox avatar, and join squads.
          </Text>
          <Pressable onPress={onRequireAuth} style={styles.primaryBtn}>
            <Text style={styles.primaryBtnText}>SIGN IN / CREATE ACCOUNT</Text>
          </Pressable>
        </View>
      ) : (
        <>
          {/* Identity Card with Custom Banner & Avatar */}
          <View style={styles.profileCard}>
            <Pressable
              onPress={() => handlePickProfileMedia('banner')}
              style={styles.bannerWrap}
            >
              {bannerUrl ? (
                <Image source={{ uri: bannerUrl }} style={styles.bannerImg} resizeMode="cover" />
              ) : (
                <View style={styles.bannerEmpty}>
                  <Ionicons name="image-outline" size={20} color={COLORS.fortnite} />
                  <Text style={styles.bannerEmptyText}>TAP TO UPLOAD PROFILE BANNER</Text>
                </View>
              )}
              <View style={styles.editBannerTag}>
                <Ionicons name="camera" size={12} color="#05070A" />
                <Text style={styles.editBannerText}>CHANGE BANNER</Text>
              </View>
            </Pressable>

            <View style={styles.profileTop}>
              <Pressable onPress={() => handlePickProfileMedia('avatar')} style={{ position: 'relative' }}>
                {customAvatarUrl || user.robloxAvatarUrl ? (
                  <Image
                    source={{ uri: customAvatarUrl || user.robloxAvatarUrl }}
                    style={styles.avatar}
                  />
                ) : (
                  <View style={styles.avatarPlaceholder}>
                    <Text style={styles.avatarLetter}>
                      {user.displayName[0]?.toUpperCase() || 'C'}
                    </Text>
                  </View>
                )}
                <View style={styles.avatarEditBadge}>
                  <Ionicons name="camera" size={11} color="#05070A" />
                </View>
              </Pressable>
              <View style={{ flex: 1 }}>
                <Text style={styles.profileName}>{user.displayName}</Text>
                <Text style={styles.profileHandle}>@{user.callsign}</Text>
                {!!user.bio && <Text style={styles.profileBio}>{user.bio}</Text>}
                <View style={styles.badgeRow}>
                  {user.hasAppleSignIn && (
                    <View style={styles.applePill}>
                      <Ionicons name="logo-apple" size={11} color="#FFF" />
                      <Text style={styles.applePillText}>Apple ID Linked</Text>
                    </View>
                  )}
                  {!!user.robloxUsername && (
                    <View style={styles.rbxPill}>
                      <Text style={styles.rbxPillText}>
                        RBX: {user.robloxUsername} {user.robloxVerifiedBadge ? '✓' : ''}
                      </Text>
                    </View>
                  )}
                </View>
              </View>
            </View>

            <View style={styles.statsStrip}>
              <View style={styles.statBox}>
                <Text style={styles.statNum}>{myBeacons.length}</Text>
                <Text style={styles.statLbl}>MY BEACONS</Text>
              </View>
              <View style={styles.statBox}>
                <Text style={styles.statNum}>{joinedBeacons.length}</Text>
                <Text style={styles.statLbl}>SQUADS JOINED</Text>
              </View>
            </View>
          </View>

          {/* Live Profile & Game Account Linking */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>LINKED REAL GAME PROFILES</Text>

            <Text style={styles.label}>Display Name</Text>
            <TextInput
              style={styles.input}
              value={displayName}
              onChangeText={setDisplayName}
              placeholderTextColor={COLORS.textDim}
            />

            <Text style={styles.label}>Epic Games / Fortnite Name</Text>
            <TextInput
              style={styles.input}
              value={epicName}
              onChangeText={setEpicName}
              placeholder="Your real Epic Display Name"
              placeholderTextColor={COLORS.textDim}
            />

            <Text style={styles.label}>
              Roblox Username (auto-verified live via Roblox API)
            </Text>
            <TextInput
              style={styles.input}
              value={robloxUsername}
              onChangeText={setRobloxUsername}
              placeholder="Exact Roblox username"
              placeholderTextColor={COLORS.textDim}
              autoCapitalize="none"
            />

            <Text style={styles.label}>Tactical Bio</Text>
            <TextInput
              style={styles.input}
              value={bio}
              onChangeText={setBio}
              placeholder="Main modes, creative maps, favorite Roblox games..."
              placeholderTextColor={COLORS.textDim}
            />

            {msg && <Text style={styles.statusText}>{msg}</Text>}

            <Pressable onPress={handleSaveProfile} disabled={saving} style={styles.primaryBtn}>
              {saving ? (
                <ActivityIndicator color="#060A11" />
              ) : (
                <Text style={styles.primaryBtnText}>SAVE & VERIFY PROFILE</Text>
              )}
            </Pressable>
          </View>

          {/* User's Real Beacons */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>MY ACTIVE BEACONS ({myBeacons.length})</Text>
            {myBeacons.length === 0 ? (
              <Text style={styles.muted}>
                You haven't deployed any beacons yet. Tap the Atlas map to drop your first!
              </Text>
            ) : (
              myBeacons.map((b) => (
                <Pressable
                  key={b.id}
                  onPress={() => onOpenBeacon(b.id)}
                  style={styles.beaconRow}
                >
                  <View
                    style={[
                      styles.realmDot,
                      { backgroundColor: realmAccent(b.realm) },
                    ]}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.beaconRowTitle} numberOfLines={1}>
                      {b.title}
                    </Text>
                    <Text style={styles.muted}>
                      {b.sectorLabel} · {b.squadMembers.length}/{b.squadMax} squad ·{' '}
                      {formatRelativeTime(b.createdAt)}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={COLORS.textDim} />
                </Pressable>
              ))
            )}
          </View>

          {/* Account Management (Apple App Store Guideline 5.1.1(v) compliant) */}
          <View style={styles.accountActions}>
            <Pressable onPress={handleLogout} style={styles.logoutBtn}>
              <Text style={styles.logoutText}>SIGN OUT</Text>
            </Pressable>
            <Pressable onPress={handleDeleteAccount} style={styles.deleteBtn}>
              <Text style={styles.deleteText}>DELETE ACCOUNT</Text>
            </Pressable>
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 60,
    gap: 16,
    width: '100%',
    maxWidth: 860,
    alignSelf: 'center',
  },
  headerBlock: { gap: 4 },
  eyebrow: {
    color: COLORS.fortnite,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1.6,
  },
  heading: {
    color: COLORS.text,
    fontSize: 28,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: 0.6,
  },
  guestCard: {
    padding: 28,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderLeftWidth: 4,
    borderColor: COLORS.border,
    borderLeftColor: COLORS.fortnite,
    alignItems: 'center',
    gap: 12,
  },
  guestTitle: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: '900',
    textAlign: 'center',
  },
  guestSub: {
    color: COLORS.textMuted,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
  },
  profileCard: {
    padding: 20,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderLeftWidth: 4,
    borderColor: COLORS.border,
    borderLeftColor: COLORS.fortnite,
    gap: 16,
  },
  bannerWrap: {
    width: '100%',
    height: 150,
    backgroundColor: COLORS.bgDeep,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    position: 'relative',
  },
  bannerImg: { width: '100%', height: '100%' },
  bannerEmpty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  bannerEmptyText: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  editBannerTag: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.fortnite,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  editBannerText: { color: '#05070A', fontSize: 10, fontWeight: '900', letterSpacing: 0.8 },
  avatarEditBadge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 24,
    height: 24,
    backgroundColor: COLORS.fortnite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileBio: {
    color: '#CBD5E1',
    fontSize: 12,
    marginTop: 4,
    lineHeight: 17,
  },
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  avatar: {
    width: 76,
    height: 76,
    borderRadius: 6,
    backgroundColor: COLORS.bgDeep,
  },
  avatarPlaceholder: {
    width: 76,
    height: 76,
    borderRadius: 6,
    backgroundColor: COLORS.fortniteGlow,
    borderWidth: 2,
    borderColor: COLORS.fortnite,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarLetter: {
    color: COLORS.fortnite,
    fontSize: 26,
    fontWeight: '900',
  },
  profileName: { color: COLORS.text, fontSize: 19, fontWeight: '900' },
  profileHandle: { color: COLORS.textMuted, fontSize: 13, marginTop: 1 },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  applePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1E293B',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  applePillText: { color: '#FFF', fontSize: 10, fontWeight: '800' },
  rbxPill: {
    backgroundColor: COLORS.robloxGlow,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  rbxPillText: { color: COLORS.roblox, fontSize: 10, fontWeight: '800' },
  statsStrip: {
    flexDirection: 'row',
    gap: 10,
  },
  statBox: {
    flex: 1,
    padding: 12,
    borderRadius: 12,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
  },
  statNum: { color: COLORS.text, fontSize: 20, fontWeight: '900' },
  statLbl: { color: COLORS.textDim, fontSize: 10, fontWeight: '800', letterSpacing: 0.8 },
  card: {
    padding: 18,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  cardTitle: {
    color: COLORS.fortnite,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 1,
  },
  label: { color: COLORS.textMuted, fontSize: 11, fontWeight: '700', marginTop: 4 },
  input: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    color: COLORS.text,
    fontSize: 14,
  },
  primaryBtn: {
    marginTop: 8,
    backgroundColor: COLORS.fortnite,
    borderRadius: 12,
    paddingVertical: 13,
    paddingHorizontal: 18,
    alignItems: 'center',
    width: '100%',
  },
  primaryBtnText: {
    color: '#060A11',
    fontSize: 12,
    fontWeight: '900',
    letterSpacing: 0.9,
  },
  muted: { color: COLORS.textMuted, fontSize: 12, lineHeight: 17 },
  statusText: { color: COLORS.liveGreen, fontSize: 12, fontWeight: '700' },
  beaconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 12,
    backgroundColor: COLORS.bg,
  },
  realmDot: { width: 10, height: 10, borderRadius: 5 },
  beaconRowTitle: { color: COLORS.text, fontSize: 13, fontWeight: '800' },
  accountActions: { flexDirection: 'row', gap: 10 },
  logoutBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceElevated,
    borderWidth: 1,
    borderColor: COLORS.borderBright,
    alignItems: 'center',
  },
  logoutText: { color: COLORS.text, fontSize: 11, fontWeight: '900', letterSpacing: 0.8 },
  deleteBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(239,68,68,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(239,68,68,0.4)',
    alignItems: 'center',
  },
  deleteText: { color: COLORS.danger, fontSize: 11, fontWeight: '900', letterSpacing: 0.8 },
  serverRow: { flexDirection: 'row', gap: 8 },
  serverSaveBtn: {
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: COLORS.surfaceHighlight,
    justifyContent: 'center',
  },
  serverSaveText: { color: COLORS.fortnite, fontSize: 11, fontWeight: '900' },
});
