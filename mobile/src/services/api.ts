import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { setApiBaseUrl } from '../config';
import { assertCleanText, isAdminCallsign } from '../utils/moderation';
import {
  Beacon,
  FortniteCosmetic,
  FortniteMapData,
  FortniteNewsData,
  FortniteShopData,
  Realm,
  RobloxGameResult,
  RobloxUserResult,
  ServerHealth,
  SignalType,
  Transmission,
  UserProfile,
} from '../types';

const DB_KEY = 'caisterplayz_real_store_v1';
const SESSION_KEY = 'caisterplayz_session_user_id';
const SERVER_URL_KEY = 'caisterplayz_server_url';

interface StoredUser extends UserProfile {
  password?: string;
  appleSub?: string;
}

export interface GlobalAnnouncement {
  id: string;
  message: string;
  authorCallsign: string;
  createdAt: string;
}

export interface GlobalChatMessage {
  id: string;
  body: string;
  createdAt: string;
  replyTo?: {
    id: string;
    callsign: string;
    body: string;
  } | null;
  author: {
    id: string;
    callsign: string;
    displayName: string;
    isAdmin: boolean;
  };
}

export interface CommunityPoll {
  id: string;
  question: string;
  createdAt: string;
  author: {
    id: string;
    callsign: string;
    displayName: string;
  };
  options: {
    id: string;
    label: string;
    voterIds: string[];
  }[];
}

export interface JoinRequest {
  id: string;
  beaconId: string;
  userId: string;
  callsign: string;
  displayName: string;
  status: 'pending' | 'accepted' | 'declined';
  createdAt: string;
}

export interface UserNotification {
  id: string;
  userId: string;
  message: string;
  kind: 'accepted' | 'declined';
  createdAt: string;
}

interface StoredDb {
  users: StoredUser[];
  beacons: Beacon[];
  transmissions: Transmission[];
  flares: Record<string, string[]>; // beaconId -> userIds
  blocks: Record<string, string[]>; // blockerId -> blockedIds
  reports: { id: string; reporterId: string; targetType: string; targetId: string; reason: string; createdAt: string }[];
  announcement: GlobalAnnouncement | null;
  globalChat: GlobalChatMessage[];
  polls: CommunityPoll[];
  joinRequests?: JoinRequest[];
  notifications?: UserNotification[];
}

const EMPTY_DB: StoredDb = {
  users: [],
  beacons: [],
  transmissions: [],
  flares: {},
  blocks: {},
  reports: [],
  announcement: null,
  globalChat: [],
  polls: [],
};

let currentUserId: string | null = null;
let memDb: StoredDb | null = null;

function uid(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `cp-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

async function storageGet(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(key);
}

async function storageSet(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // ignore
    }
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function storageDelete(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore
    }
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

async function loadDb(): Promise<StoredDb> {
  if (memDb) return memDb;
  const raw = await storageGet(DB_KEY);
  if (raw) {
    try {
      memDb = { ...EMPTY_DB, ...JSON.parse(raw) };
      return memDb!;
    } catch {
      // fall through
    }
  }
  memDb = { ...EMPTY_DB, users: [], beacons: [], transmissions: [], flares: {}, blocks: {}, reports: [] };
  return memDb;
}

async function saveDb(next: StoredDb): Promise<void> {
  memDb = next;
  await storageSet(DB_KEY, JSON.stringify(next));
}

function toPublicUser(u: StoredUser): UserProfile {
  const { password: _p, appleSub: _a, ...pub } = u;
  return pub;
}

function hydrateBeacon(b: Beacon, db: StoredDb, viewerId: string | null): Beacon {
  const flareUsers = db.flares[b.id] || [];
  const txCount = db.transmissions.filter((t) => t.beaconId === b.id).length;
  return {
    ...b,
    flareCount: flareUsers.length,
    viewerFlared: viewerId ? flareUsers.includes(viewerId) : false,
    viewerInSquad: viewerId ? b.squadMembers.some((m) => m.userId === viewerId) : false,
    transmissionCount: txCount,
  };
}

export async function hydrateStoredConfig(): Promise<string | null> {
  const savedUrl = await storageGet(SERVER_URL_KEY);
  if (savedUrl) setApiBaseUrl(savedUrl);
  currentUserId = await storageGet(SESSION_KEY);
  await loadDb();
  return currentUserId;
}

export async function saveServerUrl(url: string): Promise<void> {
  setApiBaseUrl(url);
  await storageSet(SERVER_URL_KEY, url.trim().replace(/\/+$/, ''));
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(url, init);
  if (!resp.ok) {
    throw new Error(`Live API returned ${resp.status}`);
  }
  return resp.json() as Promise<T>;
}

const RBX_HOST = Platform.OS === 'web' ? 'roproxy.com' : 'roblox.com';

async function fetchRobloxMedia(universeIds: number[]) {
  const unique = [...new Set(universeIds.filter(Boolean))];
  if (!unique.length) return { icons: new Map<number, string>(), banners: new Map<number, string>() };
  const ids = unique.join(',');
  const [iconsJson, bannersJson] = await Promise.all([
    fetchJson<{ data?: { targetId: number; imageUrl: string }[] }>(
      `https://thumbnails.${RBX_HOST}/v1/games/icons?universeIds=${ids}&returnPolicy=PlaceHolder&size=512x512&format=Png&isCircular=false`
    ).catch(() => ({ data: [] })),
    fetchJson<{ data?: { universeId: number; thumbnails?: { imageUrl: string }[] }[] }>(
      `https://thumbnails.${RBX_HOST}/v1/games/multiget/thumbnails?universeIds=${ids}&countPerUniverse=1&defaults=true&size=768x432&format=Png&isCircular=false`
    ).catch(() => ({ data: [] })),
  ]);
  const icons = new Map<number, string>();
  for (const r of iconsJson.data || []) {
    if (r.targetId && r.imageUrl) icons.set(Number(r.targetId), r.imageUrl);
  }
  const banners = new Map<number, string>();
  for (const r of bannersJson.data || []) {
    const u = r.thumbnails?.[0]?.imageUrl;
    if (r.universeId && u) banners.set(Number(r.universeId), u);
  }
  return { icons, banners };
}

const GLOBAL_SYNC_TOPIC = 'caisterplayz_global_beacons_v1';
let lastGlobalSyncAt = 0;
let lastPresencePingAt = 0;
let onlinePlayersCount = 1;
const clientSessionId = 'p_' + Math.random().toString(36).slice(2, 10);

function pingGlobalPresence(): void {
  const now = Date.now();
  if (now - lastPresencePingAt < 25_000) return;
  lastPresencePingAt = now;
  publishGlobalEvent({
    type: 'player_ping',
    sessionId: currentUserId || clientSessionId,
    ts: now,
  });
}

function stripHeavyMedia(beacon: Beacon): Beacon {
  return {
    ...beacon,
    mediaUrl:
      beacon.mediaUrl && beacon.mediaUrl.startsWith('data:') ? '' : beacon.mediaUrl || '',
  };
}

function publishGlobalEvent(event: Record<string, unknown>): void {
  fetch(`https://ntfy.sh/${GLOBAL_SYNC_TOPIC}`, {
    method: 'POST',
    body: JSON.stringify(event),
  }).catch(() => {});
}

async function syncGlobalBeacons(db: LocalDb): Promise<void> {
  pingGlobalPresence();
  const now = Date.now();
  if (now - lastGlobalSyncAt < 3000) return;
  lastGlobalSyncAt = now;
  try {
    const res = await fetch(
      `https://ntfy.sh/${GLOBAL_SYNC_TOPIC}/json?poll=1&since=all`
    );
    if (!res.ok) return;
    const text = await res.text();
    if (!text.trim()) return;
    const lines = text.trim().split('\n');
    let changed = false;
    const activePlayers = new Set<string>([currentUserId || clientSessionId]);
    for (const line of lines) {
      try {
        const envelope = JSON.parse(line);
        if (envelope.event !== 'message' || !envelope.message) continue;
        const payload = JSON.parse(envelope.message);
        if (payload.type === 'player_ping' && payload.sessionId) {
          if (now - Number(payload.ts || 0) < 90_000) {
            activePlayers.add(String(payload.sessionId));
          }
        } else if (payload.type === 'upsert_beacon' && payload.beacon?.id) {
          const remote: Beacon = payload.beacon;
          const idx = db.beacons.findIndex((b) => b.id === remote.id);
          if (idx >= 0) {
            const localMedia = db.beacons[idx].mediaUrl;
            db.beacons[idx] = {
              ...remote,
              mediaUrl: remote.mediaUrl || localMedia || '',
            };
          } else {
            db.beacons.unshift(remote);
          }
          changed = true;
        } else if (payload.type === 'delete_beacon' && payload.id) {
          const before = db.beacons.length;
          db.beacons = db.beacons.filter((b) => b.id !== payload.id);
          if (db.beacons.length !== before) changed = true;
        } else if (payload.type === 'join_request' && payload.request?.id) {
          const req: JoinRequest = payload.request;
          const existing = (db.joinRequests || []).find((r) => r.id === req.id);
          // Never let an older replayed "pending" event overwrite an already accepted/declined request
          if (existing && existing.status !== 'pending' && req.status === 'pending') {
            continue;
          }
          const list = (db.joinRequests || []).filter(
            (r) => r.id !== req.id && !(r.beaconId === req.beaconId && r.userId === req.userId && r.status === 'pending')
          );
          db.joinRequests = [...list, req];
          changed = true;
        } else if (payload.type === 'transmission' && payload.tx?.id) {
          const tx: Transmission = payload.tx;
          if (!db.transmissions.some((t) => t.id === tx.id)) {
            db.transmissions.push(tx);
            changed = true;
          }
        } else if (payload.type === 'flare' && payload.beaconId && Array.isArray(payload.flares)) {
          db.flares[payload.beaconId] = payload.flares;
          changed = true;
        } else if (payload.type === 'notification' && payload.notif?.id) {
          const notif: UserNotification = payload.notif;
          if (!(db.notifications || []).some((n) => n.id === notif.id)) {
            db.notifications = [notif, ...(db.notifications || [])];
            changed = true;
          }
        }
      } catch {
        // ignore malformed line
      }
    }
    onlinePlayersCount = Math.max(1, activePlayers.size);
    if (changed) {
      db.beacons.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      await saveDb(db);
    }
  } catch {
    // offline fallback to local DB
  }
}

export const api = {
  health: async (): Promise<ServerHealth> => {
    const db = await loadDb();
    return {
      ok: true,
      service: 'CaisterPlayz Live',
      mode: 'real-data-only',
      uptimeSeconds: 1,
      connectedLiveClients: onlinePlayersCount,
      stats: {
        users: db.users.length,
        totalBeacons: db.beacons.length,
        fortniteBeacons: db.beacons.filter((b) => b.realm === 'fortnite').length,
        robloxBeacons: db.beacons.filter((b) => b.realm === 'roblox').length,
      },
    };
  },

  register: async (payload: {
    callsign: string;
    displayName: string;
    email: string;
    password: string;
    epicName?: string;
    robloxUsername?: string;
  }) => {
    const db = await loadDb();
    const callsign = payload.callsign.trim().toLowerCase();
    const displayName = payload.displayName.trim();
    const email = payload.email.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(callsign)) {
      throw new Error('Username must be 3-20 letters, numbers, or underscores.');
    }
    assertCleanText(callsign, 'Username');
    assertCleanText(displayName, 'Display name');
    if (displayName.length < 2) throw new Error('Display name must be at least 2 characters.');
    if (!email.includes('@')) throw new Error('Enter a valid email address.');
    if (payload.password.length < 6) throw new Error('Password must be at least 6 characters.');
    if (db.users.some((u) => u.callsign === callsign || u.email === email)) {
      throw new Error('That username or email is already taken.');
    }

    let rbx: RobloxUserResult | null = null;
    if (payload.robloxUsername?.trim()) {
      rbx = await api.lookupRobloxUser(payload.robloxUsername.trim());
    }

    const user: StoredUser = {
      id: uid(),
      callsign,
      displayName,
      email,
      password: payload.password,
      hasAppleSignIn: false,
      epicName: payload.epicName?.trim() || '',
      robloxUserId: rbx?.id ?? null,
      robloxUsername: rbx?.username || '',
      robloxDisplayName: rbx?.displayName || '',
      robloxAvatarUrl: rbx?.avatarUrl || '',
      robloxVerifiedBadge: Boolean(rbx?.hasVerifiedBadge),
      bio: '',
      createdAt: new Date().toISOString(),
    };
    db.users.push(user);
    await saveDb(db);
    currentUserId = user.id;
    await storageSet(SESSION_KEY, user.id);
    return { token: user.id, user: toPublicUser(user) };
  },

  login: async (identifier: string, password: string) => {
    const db = await loadDb();
    const idLower = identifier.trim().toLowerCase();
    const found = db.users.find(
      (u) => (u.callsign === idLower || u.email === idLower) && u.password === password
    );
    if (!found) throw new Error('Invalid username/email or password.');
    currentUserId = found.id;
    await storageSet(SESSION_KEY, found.id);
    return { token: found.id, user: toPublicUser(found) };
  },

  appleSignIn: async (payload: {
    identityToken: string;
    fullName?: { givenName?: string | null; familyName?: string | null } | null;
    callsign?: string;
  }) => {
    const db = await loadDb();
    const sub = payload.identityToken.slice(0, 32);
    let found = db.users.find((u) => u.appleSub === sub);
    if (!found) {
      const name =
        [payload.fullName?.givenName, payload.fullName?.familyName].filter(Boolean).join(' ').trim() ||
        'CaisterPlayer';
      const base = name.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 12) || 'player';
      found = {
        id: uid(),
        callsign: `${base}_${Math.random().toString(36).slice(2, 6)}`,
        displayName: name,
        email: null,
        appleSub: sub,
        hasAppleSignIn: true,
        epicName: '',
        robloxUserId: null,
        robloxUsername: '',
        robloxDisplayName: '',
        robloxAvatarUrl: '',
        robloxVerifiedBadge: false,
        bio: '',
        createdAt: new Date().toISOString(),
      };
      db.users.push(found);
      await saveDb(db);
    }
    currentUserId = found.id;
    await storageSet(SESSION_KEY, found.id);
    return { token: found.id, user: toPublicUser(found) };
  },

  me: async () => {
    const db = await loadDb();
    const user = db.users.find((u) => u.id === currentUserId);
    if (!user) throw new Error('Not signed in');
    const myBeacons = db.beacons
      .filter((b) => b.author?.id === user.id)
      .map((b) => hydrateBeacon(b, db, user.id));
    const joinedBeacons = db.beacons
      .filter((b) => b.author?.id !== user.id && b.squadMembers.some((m) => m.userId === user.id))
      .map((b) => hydrateBeacon(b, db, user.id));
    return { user: toPublicUser(user), myBeacons, joinedBeacons };
  },

  updateProfile: async (payload: {
    displayName?: string;
    bio?: string;
    epicName?: string;
    robloxUsername?: string;
    customAvatarUrl?: string;
    bannerUrl?: string;
  }) => {
    const db = await loadDb();
    const user = db.users.find((u) => u.id === currentUserId);
    if (!user) throw new Error('Sign in first');
    if (payload.displayName !== undefined) {
      assertCleanText(payload.displayName, 'Display name');
      user.displayName = payload.displayName.trim();
    }
    if (payload.bio !== undefined) {
      assertCleanText(payload.bio, 'Bio');
      user.bio = payload.bio.trim();
    }
    if (payload.epicName !== undefined) user.epicName = payload.epicName.trim();
    if (payload.customAvatarUrl !== undefined) user.customAvatarUrl = payload.customAvatarUrl;
    if (payload.bannerUrl !== undefined) user.bannerUrl = payload.bannerUrl;
    if (payload.robloxUsername !== undefined) {
      const nextRbx = payload.robloxUsername.trim();
      if (!nextRbx) {
        user.robloxUserId = null;
        user.robloxUsername = '';
        user.robloxDisplayName = '';
        user.robloxAvatarUrl = '';
        user.robloxVerifiedBadge = false;
      } else if (nextRbx.toLowerCase() !== user.robloxUsername.toLowerCase()) {
        const looked = await api.lookupRobloxUser(nextRbx);
        user.robloxUserId = looked.id;
        user.robloxUsername = looked.username;
        user.robloxDisplayName = looked.displayName;
        user.robloxAvatarUrl = looked.avatarUrl;
        user.robloxVerifiedBadge = looked.hasVerifiedBadge;
      }
    }
    await saveDb(db);
    return { user: toPublicUser(user) };
  },

  logout: async () => {
    currentUserId = null;
    await storageDelete(SESSION_KEY);
  },

  deleteAccount: async () => {
    const db = await loadDb();
    if (currentUserId) {
      db.users = db.users.filter((u) => u.id !== currentUserId);
      db.beacons = db.beacons.filter((b) => b.author?.id !== currentUserId);
      db.transmissions = db.transmissions.filter((t) => t.author.id !== currentUserId);
      await saveDb(db);
    }
    currentUserId = null;
    await storageDelete(SESSION_KEY);
  },

  uploadImage: async (asset: { uri: string; mimeType?: string | null; fileName?: string | null; type?: string | null }) => {
    const uri = asset.uri;
    const isVideo =
      asset.type === 'video' ||
      Boolean(asset.mimeType?.startsWith('video/')) ||
      uri.startsWith('data:video/') ||
      /\.(mp4|mov|webm|m4v)(\?|$)/i.test(asset.fileName || uri);

    if (isVideo) {
      if (Platform.OS === 'web' && uri.startsWith('blob:')) {
        try {
          const resp = await fetch(uri);
          const blob = await resp.blob();
          // Persist clips under 4MB as data URLs; larger clips stay playable via blob URL with #video marker
          if (blob.size <= 4 * 1024 * 1024) {
            const dataUrl = await new Promise<string>((resolve) => {
              const reader = new FileReader();
              reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : `${uri}#video`);
              reader.onerror = () => resolve(`${uri}#video`);
              reader.readAsDataURL(blob);
            });
            return { url: dataUrl };
          }
        } catch {
          // fall through
        }
        return { url: `${uri}#video` };
      }
      return { url: uri.startsWith('data:video/') ? uri : `${uri}#video` };
    }

    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      const dataUrl = await new Promise<string>((resolve) => {
        const img = new window.Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          const maxDim = 960;
          let w = img.naturalWidth || img.width || 640;
          let h = img.naturalHeight || img.height || 640;
          if (w > maxDim || h > maxDim) {
            const ratio = Math.min(maxDim / w, maxDim / h);
            w = Math.round(w * ratio);
            h = Math.round(h * ratio);
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, w, h);
            resolve(canvas.toDataURL('image/jpeg', 0.78));
          } else {
            resolve(uri);
          }
        };
        img.onerror = () => resolve(uri);
        img.src = uri;
      });
      return { url: dataUrl };
    }
    return { url: uri };
  },

  listBeacons: async (realm?: Realm, signalType?: SignalType | 'all') => {
    const db = await loadDb();
    await syncGlobalBeacons(db);
    const blocked = new Set(currentUserId ? db.blocks[currentUserId] || [] : []);
    const list = db.beacons
      .filter((b) => !blocked.has(b.author?.id || ''))
      .filter((b) => (!realm ? true : b.realm === realm))
      .filter((b) => (!signalType || signalType === 'all' ? true : b.signalType === signalType))
      .map((b) => hydrateBeacon(b, db, currentUserId));
    return { beacons: list, total: list.length };
  },

  getBeacon: async (id: string) => {
    const db = await loadDb();
    const found = db.beacons.find((b) => b.id === id);
    if (!found) throw new Error('Post not found.');
    const blocked = new Set(currentUserId ? db.blocks[currentUserId] || [] : []);
    const transmissions = db.transmissions.filter(
      (t) => t.beaconId === id && !blocked.has(t.author.id)
    );
    return { beacon: hydrateBeacon(found, db, currentUserId), transmissions };
  },

  createBeacon: async (payload: {
    realm: Realm;
    signalType: SignalType;
    title: string;
    brief: string;
    mapX: number;
    mapY: number;
    sectorId?: string;
    sectorLabel?: string;
    squadMax?: number;
    fortniteIslandCode?: string;
    fortniteCosmeticId?: string;
    fortniteCosmeticName?: string;
    fortniteCosmeticImage?: string;
    fortniteCosmeticRarity?: string;
    robloxPlaceId?: number;
    mediaUrl?: string;
  }) => {
    const db = await loadDb();
    const user = db.users.find((u) => u.id === currentUserId);
    if (!user) throw new Error('Sign in first to create a post.');
    if (payload.title.trim().length < 3) throw new Error('Title must be at least 3 characters.');
    if (payload.brief.trim().length < 4) throw new Error('Description must be at least 4 characters.');
    assertCleanText(payload.title, 'Post title');
    assertCleanText(payload.brief, 'Post description');

    let rbxData: Beacon['roblox'] = null;
    if (payload.realm === 'roblox' && payload.robloxPlaceId) {
      const g = await api.lookupRobloxPlace(payload.robloxPlaceId);
      rbxData = {
        placeId: g.placeId,
        universeId: g.universeId,
        gameName: g.name,
        gameIcon: g.iconUrl,
        gameBanner: g.bannerUrl,
        creatorName: g.creatorName,
        playing: g.playing,
        visits: g.visits ?? 0,
        webUrl: g.webUrl,
        deepLinkUrl: g.deepLinkUrl,
      };
    }

    const now = new Date().toISOString();
    const beacon: Beacon = {
      id: uid(),
      realm: payload.realm,
      signalType: payload.signalType,
      title: payload.title.trim(),
      brief: payload.brief.trim(),
      mapX: payload.mapX,
      mapY: payload.mapY,
      sectorId: payload.sectorId || '',
      sectorLabel: payload.sectorLabel || '',
      squadMax: payload.squadMax || 4,
      fortnite:
        payload.realm === 'fortnite'
          ? {
              islandCode: payload.fortniteIslandCode || '',
              cosmeticId: payload.fortniteCosmeticId || '',
              cosmeticName: payload.fortniteCosmeticName || '',
              cosmeticImage: payload.fortniteCosmeticImage || '',
              cosmeticRarity: payload.fortniteCosmeticRarity || '',
            }
          : null,
      roblox: rbxData,
      mediaUrl: payload.mediaUrl || '',
      createdAt: now,
      author: {
        id: user.id,
        callsign: user.callsign,
        displayName: user.displayName,
        epicName: user.epicName,
        robloxUsername: user.robloxUsername,
        robloxAvatarUrl: user.robloxAvatarUrl,
        robloxVerifiedBadge: user.robloxVerifiedBadge,
      },
      flareCount: 0,
      viewerFlared: false,
      squadMembers: [
        {
          userId: user.id,
          callsign: user.callsign,
          displayName: user.displayName,
          epicName: user.epicName,
          robloxUsername: user.robloxUsername,
          robloxAvatarUrl: user.robloxAvatarUrl,
          roleNote: 'Host',
          joinedAt: now,
        },
      ],
      viewerInSquad: true,
      transmissionCount: 0,
    };

    db.beacons.unshift(beacon);
    await saveDb(db);
    publishGlobalEvent({ type: 'upsert_beacon', beacon: stripHeavyMedia(beacon) });
    return { beacon: hydrateBeacon(beacon, db, user.id) };
  },

  deleteBeacon: async (id: string) => {
    const db = await loadDb();
    db.beacons = db.beacons.filter((b) => b.id !== id);
    await saveDb(db);
    publishGlobalEvent({ type: 'delete_beacon', id });
    return { ok: true };
  },

  toggleFlare: async (id: string) => {
    const db = await loadDb();
    if (!currentUserId) throw new Error('Sign in first');
    const found = db.beacons.find((b) => b.id === id);
    if (!found) throw new Error('Post not found');
    const list = db.flares[id] || [];
    db.flares[id] = list.includes(currentUserId)
      ? list.filter((x) => x !== currentUserId)
      : [...list, currentUserId];
    await saveDb(db);
    publishGlobalEvent({ type: 'flare', beaconId: id, flares: db.flares[id] });
    return { beacon: hydrateBeacon(found, db, currentUserId) };
  },

  toggleSquad: async (id: string, roleNote?: string) => {
    const db = await loadDb();
    const user = db.users.find((u) => u.id === currentUserId);
    if (!user) throw new Error('Sign in first');
    const found = db.beacons.find((b) => b.id === id);
    if (!found) throw new Error('Post not found');
    const inSquad = found.squadMembers.some((m) => m.userId === user.id);
    if (inSquad) {
      if (found.author?.id === user.id) throw new Error('Post host stays in slot #1.');
      found.squadMembers = found.squadMembers.filter((m) => m.userId !== user.id);
    } else {
      if (found.squadMembers.length >= found.squadMax) throw new Error('This squad is full.');
      found.squadMembers.push({
        userId: user.id,
        callsign: user.callsign,
        displayName: user.displayName,
        epicName: user.epicName,
        robloxUsername: user.robloxUsername,
        robloxAvatarUrl: user.robloxAvatarUrl,
        roleNote: roleNote || 'Ready',
        joinedAt: new Date().toISOString(),
      });
    }
    await saveDb(db);
    return { beacon: hydrateBeacon(found, db, user.id) };
  },

  getJoinRequests: async (beaconId: string) => {
    const db = await loadDb();
    const all = (db.joinRequests || []).filter((r) => r.beaconId === beaconId);
    const pending = all.filter((r) => r.status === 'pending');
    const myRequest = currentUserId
      ? all.find((r) => r.userId === currentUserId) || null
      : null;
    return { pending, myRequest };
  },

  getIncomingJoinRequests: async () => {
    const db = await loadDb();
    if (!currentUserId) return { requests: [] as Array<JoinRequest & { beaconTitle: string; sectorLabel: string }> };
    const myBeacons = new Map(
      db.beacons.filter((b) => b.author?.id === currentUserId).map((b) => [b.id, b])
    );
    const requests = (db.joinRequests || [])
      .filter((r) => r.status === 'pending' && myBeacons.has(r.beaconId))
      .map((r) => {
        const b = myBeacons.get(r.beaconId)!;
        return {
          ...r,
          beaconTitle: b.title,
          sectorLabel: b.sectorLabel || b.title,
        };
      });
    return { requests };
  },

  requestJoinSquad: async (beaconId: string) => {
    const db = await loadDb();
    const user = db.users.find((u) => u.id === currentUserId);
    if (!user) throw new Error('Sign in first to request to join.');
    const beacon = db.beacons.find((b) => b.id === beaconId);
    if (!beacon) throw new Error('Post not found.');
    if (beacon.author?.id === user.id) throw new Error('You are already the host.');
    if (beacon.squadMembers.some((m) => m.userId === user.id)) {
      throw new Error('You are already in this squad.');
    }
    if (beacon.squadMembers.length >= beacon.squadMax) {
      throw new Error('This squad is already full.');
    }
    const list = (db.joinRequests || []).filter(
      (r) => !(r.beaconId === beaconId && r.userId === user.id)
    );
    const req: JoinRequest = {
      id: uid(),
      beaconId,
      userId: user.id,
      callsign: user.callsign,
      displayName: user.displayName,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };
    db.joinRequests = [...list, req];
    await saveDb(db);
    publishGlobalEvent({ type: 'join_request', request: req });
    return { request: req };
  },

  respondJoinRequest: async (requestId: string, decision: 'accept' | 'decline') => {
    const db = await loadDb();
    const host = db.users.find((u) => u.id === currentUserId);
    if (!host) throw new Error('Sign in first.');
    const req = (db.joinRequests || []).find((r) => r.id === requestId);
    if (!req) throw new Error('Join request not found.');
    const beacon = db.beacons.find((b) => b.id === req.beaconId);
    if (!beacon) throw new Error('Post not found.');
    if (beacon.author?.id !== host.id) {
      throw new Error('Only the post host can accept or decline requests.');
    }

    if (decision === 'accept') {
      if (beacon.squadMembers.length >= beacon.squadMax) {
        throw new Error('Squad is already full.');
      }
      req.status = 'accepted';
      const requester = db.users.find((u) => u.id === req.userId);
      if (!beacon.squadMembers.some((m) => m.userId === req.userId)) {
        beacon.squadMembers.push({
          userId: req.userId,
          callsign: req.callsign,
          displayName: req.displayName,
          epicName: requester?.epicName || '',
          robloxUsername: requester?.robloxUsername || '',
          robloxAvatarUrl: requester?.robloxAvatarUrl || '',
          roleNote: 'Accepted',
          joinedAt: new Date().toISOString(),
        });
      }
      db.notifications = [
        {
          id: uid(),
          userId: req.userId,
          kind: 'accepted',
          message: `@${host.callsign} accepted your request! You joined "${beacon.title}".`,
          createdAt: new Date().toISOString(),
        },
        ...(db.notifications || []),
      ];
    } else {
      req.status = 'declined';
      db.notifications = [
        {
          id: uid(),
          userId: req.userId,
          kind: 'declined',
          message: `@${host.callsign} declined your request to join "${beacon.title}".`,
          createdAt: new Date().toISOString(),
        },
        ...(db.notifications || []),
      ];
    }

    await saveDb(db);
    publishGlobalEvent({ type: 'upsert_beacon', beacon: stripHeavyMedia(beacon) });
    publishGlobalEvent({ type: 'join_request', request: req });
    if (db.notifications?.[0]) {
      publishGlobalEvent({ type: 'notification', notif: db.notifications[0] });
    }
    return {
      beacon: hydrateBeacon(beacon, db, currentUserId),
      request: req,
    };
  },

  getMyNotifications: async () => {
    const db = await loadDb();
    if (!currentUserId) return { notifications: [] as UserNotification[] };
    return {
      notifications: (db.notifications || []).filter((n) => n.userId === currentUserId),
    };
  },

  dismissNotification: async (id: string) => {
    const db = await loadDb();
    db.notifications = (db.notifications || []).filter((n) => n.id !== id);
    await saveDb(db);
    return { ok: true };
  },

  sendTransmission: async (id: string, body: string) => {
    const db = await loadDb();
    const user = db.users.find((u) => u.id === currentUserId);
    if (!user) throw new Error('Sign in first');
    assertCleanText(body, 'Comment');
    const tx: Transmission = {
      id: uid(),
      beaconId: id,
      body: body.trim(),
      createdAt: new Date().toISOString(),
      author: {
        id: user.id,
        callsign: user.callsign,
        displayName: user.displayName,
        epicName: user.epicName,
        robloxUsername: user.robloxUsername,
        robloxAvatarUrl: user.robloxAvatarUrl,
      },
    };
    db.transmissions.push(tx);
    await saveDb(db);
    publishGlobalEvent({ type: 'transmission', tx });
    return { transmission: tx };
  },

  report: async (targetType: 'beacon' | 'transmission' | 'user', targetId: string, reason: string) => {
    const db = await loadDb();
    const reportId = uid();
    db.reports.push({
      id: reportId,
      reporterId: currentUserId || 'guest',
      targetType,
      targetId,
      reason,
      createdAt: new Date().toISOString(),
    });
    await saveDb(db);
    return { ok: true, reportId };
  },

  blockUser: async (blockedUserId: string) => {
    const db = await loadDb();
    if (!currentUserId) throw new Error('Sign in first');
    const arr = db.blocks[currentUserId] || [];
    if (!arr.includes(blockedUserId)) arr.push(blockedUserId);
    db.blocks[currentUserId] = arr;
    await saveDb(db);
    return { ok: true };
  },

  // ========================================================================
  // Admin (@caister_fn), Global Announcements, Global Chat & Live Polls
  // ========================================================================
  getCommunity: async () => {
    const db = await loadDb();
    const blocked = new Set(currentUserId ? db.blocks[currentUserId] || [] : []);
    return {
      announcement: db.announcement || null,
      messages: (db.globalChat || []).filter((m) => !blocked.has(m.author.id)),
      polls: (db.polls || []).filter((p) => !blocked.has(p.author.id)),
    };
  },

  setGlobalAnnouncement: async (message: string) => {
    const db = await loadDb();
    const user = db.users.find((u) => u.id === currentUserId);
    if (!user || !isAdminCallsign(user.callsign)) {
      throw new Error('Only @caister_fn has Admin access to send Global Announcements.');
    }
    const cleaned = message.trim().slice(0, 240);
    if (!cleaned) throw new Error('Enter an announcement message.');
    assertCleanText(cleaned, 'Announcement');
    db.announcement = {
      id: uid(),
      message: cleaned,
      authorCallsign: user.callsign,
      createdAt: new Date().toISOString(),
    };
    await saveDb(db);
    return { announcement: db.announcement };
  },

  clearGlobalAnnouncement: async () => {
    const db = await loadDb();
    const user = db.users.find((u) => u.id === currentUserId);
    if (!user || !isAdminCallsign(user.callsign)) {
      throw new Error('Only @caister_fn has Admin access.');
    }
    db.announcement = null;
    await saveDb(db);
    return { ok: true };
  },

  sendGlobalChat: async (body: string, replyToId?: string | null) => {
    const db = await loadDb();
    const user = db.users.find((u) => u.id === currentUserId);
    if (!user) throw new Error('Sign in first to chat.');
    const cleaned = body.trim().slice(0, 400);
    if (!cleaned) throw new Error('Message cannot be empty.');
    assertCleanText(cleaned, 'Chat message');

    const parent = replyToId ? (db.globalChat || []).find((m) => m.id === replyToId) : null;
    const msg: GlobalChatMessage = {
      id: uid(),
      body: cleaned,
      createdAt: new Date().toISOString(),
      replyTo: parent
        ? { id: parent.id, callsign: parent.author.callsign, body: parent.body.slice(0, 80) }
        : null,
      author: {
        id: user.id,
        callsign: user.callsign,
        displayName: user.displayName,
        isAdmin: isAdminCallsign(user.callsign),
      },
    };
    db.globalChat = [...(db.globalChat || []), msg].slice(-150);
    await saveDb(db);
    return { message: msg };
  },

  deleteGlobalChat: async (id: string) => {
    const db = await loadDb();
    const user = db.users.find((u) => u.id === currentUserId);
    if (!user) throw new Error('Sign in first.');
    const target = (db.globalChat || []).find((m) => m.id === id);
    if (!target) return { ok: true };
    if (target.author.id !== user.id && !isAdminCallsign(user.callsign)) {
      throw new Error('Only the author or Admin (@caister_fn) can delete this message.');
    }
    db.globalChat = (db.globalChat || []).filter((m) => m.id !== id);
    await saveDb(db);
    return { ok: true };
  },

  createPoll: async (question: string, options: string[]) => {
    const db = await loadDb();
    const user = db.users.find((u) => u.id === currentUserId);
    if (!user) throw new Error('Sign in first to create a poll.');
    const q = question.trim().slice(0, 140);
    if (q.length < 3) throw new Error('Poll question must be at least 3 characters.');
    assertCleanText(q, 'Poll question');
    const cleanOpts = options.map((o) => o.trim().slice(0, 60)).filter(Boolean);
    if (cleanOpts.length < 2) throw new Error('Add at least 2 poll options.');
    for (const o of cleanOpts) assertCleanText(o, 'Poll option');

    const poll: CommunityPoll = {
      id: uid(),
      question: q,
      createdAt: new Date().toISOString(),
      author: { id: user.id, callsign: user.callsign, displayName: user.displayName },
      options: cleanOpts.map((label) => ({ id: uid(), label, voterIds: [] })),
    };
    db.polls = [poll, ...(db.polls || [])];
    await saveDb(db);
    return { poll };
  },

  votePoll: async (pollId: string, optionId: string) => {
    const db = await loadDb();
    if (!currentUserId) throw new Error('Sign in first to vote.');
    const idx = (db.polls || []).findIndex((p) => p.id === pollId);
    if (idx === -1) throw new Error('Poll not found.');
    const poll = db.polls[idx];
    const updatedPoll: CommunityPoll = {
      ...poll,
      options: poll.options.map((opt) => {
        const filtered = opt.voterIds.filter((id) => id !== currentUserId);
        return {
          ...opt,
          voterIds: opt.id === optionId ? [...filtered, currentUserId!] : filtered,
        };
      }),
    };
    db.polls[idx] = updatedPoll;
    await saveDb(db);
    return { poll: updatedPoll };
  },

  deletePoll: async (pollId: string) => {
    const db = await loadDb();
    const user = db.users.find((u) => u.id === currentUserId);
    if (!user) throw new Error('Sign in first.');
    const poll = (db.polls || []).find((p) => p.id === pollId);
    if (!poll) return { ok: true };
    if (poll.author.id !== user.id && !isAdminCallsign(user.callsign)) {
      throw new Error('Only the creator or Admin (@caister_fn) can delete this poll.');
    }
    db.polls = (db.polls || []).filter((p) => p.id !== pollId);
    await saveDb(db);
    return { ok: true };
  },

  // ========================================================================
  // 100% REAL LIVE FORTNITE & ROBLOX APIs (ZERO MOCK DATA, NO LOCALHOST!)
  // ========================================================================
  liveFortniteMap: async (): Promise<FortniteMapData> => {
    const json = await fetchJson<{
      data?: {
        images?: { blank?: string; pois?: string };
        pois?: { id: string; name: string; location: { x: number; y: number; z: number } }[];
      };
    }>('https://fortnite-api.com/v1/map');
    const raw = json.data || {};
    const WORLD_HALF = 135000;
    const clamp = (v: number) => Math.max(0.06, Math.min(0.94, v));
    const pois = (raw.pois || [])
      .filter((p) => p && p.name && p.location)
      .map((p) => ({
        id: p.id,
        name: p.name,
        worldX: p.location.x,
        worldY: p.location.y,
        worldZ: p.location.z,
        mapX: clamp((p.location.x + WORLD_HALF) / (WORLD_HALF * 2)),
        mapY: clamp((p.location.y + WORLD_HALF) / (WORLD_HALF * 2)),
      }));
    return {
      source: 'fortnite-api.com/v1/map',
      fetchedAt: new Date().toISOString(),
      images: {
        blank: raw.images?.blank || '',
        pois: raw.images?.pois || raw.images?.blank || '',
      },
      pois,
    };
  },

  liveFortniteNews: async (): Promise<FortniteNewsData> => {
    const json = await fetchJson<{
      data?: {
        br?: {
          date?: string;
          image?: string;
          motds?: { id: string; title: string; tabTitle?: string; body: string; image?: string; tileImage?: string }[];
        };
      };
    }>('https://fortnite-api.com/v2/news');
    const br = json.data?.br;
    return {
      source: 'fortnite-api.com/v2/news',
      fetchedAt: new Date().toISOString(),
      date: br?.date || null,
      bannerImage: br?.image || '',
      motds: (br?.motds || []).map((m) => ({
        id: m.id,
        title: m.title,
        tabTitle: m.tabTitle || m.title,
        body: m.body,
        image: m.image || m.tileImage || '',
      })),
    };
  },

  liveFortniteShop: async (): Promise<FortniteShopData> => {
    const json = await fetchJson<{
      data?: { date?: string; vbuckIcon?: string; entries?: any[] };
    }>('https://fortnite-api.com/v2/shop');
    const data = json.data || {};
    const entries = (data.entries || [])
      .map((entry: any, idx: number) => {
        const brItem = Array.isArray(entry.brItems) ? entry.brItems[0] : null;
        const track = Array.isArray(entry.tracks) ? entry.tracks[0] : null;
        const instrument = Array.isArray(entry.instruments) ? entry.instruments[0] : null;
        const car = Array.isArray(entry.cars) ? entry.cars[0] : null;
        const bundle = entry.bundle || null;
        const name = bundle?.name || brItem?.name || track?.title || instrument?.name || car?.name || null;
        const image =
          bundle?.image ||
          entry.newDisplayAsset?.renderImages?.[0]?.image ||
          brItem?.images?.featured ||
          brItem?.images?.icon ||
          brItem?.images?.smallIcon ||
          track?.albumArt ||
          instrument?.images?.large ||
          car?.images?.large ||
          '';
        if (!name || !image) return null;
        return {
          id: entry.offerId || `${name}-${idx}`,
          cosmeticId: brItem?.id || entry.offerId || `${idx}`,
          name,
          description: bundle?.info || brItem?.description || track?.artist || '',
          type: bundle ? 'Bundle' : brItem?.type?.displayValue || (track ? 'Jam Track' : 'Shop Item'),
          rarity: brItem?.rarity?.displayValue || entry.layout?.name || 'Featured',
          section: entry.layout?.name || 'Item Shop',
          regularPrice: entry.regularPrice ?? 0,
          finalPrice: entry.finalPrice ?? 0,
          image,
        };
      })
      .filter((x): x is NonNullable<typeof x> => Boolean(x))
      .slice(0, 60);
    return {
      source: 'fortnite-api.com/v2/shop',
      fetchedAt: new Date().toISOString(),
      date: data.date || null,
      vbuckIcon: data.vbuckIcon || '',
      entries,
    };
  },

  searchFortniteCosmetics: async (q: string): Promise<{ source: string; items: FortniteCosmetic[] }> => {
    const cleaned = q.trim();
    if (cleaned.length < 2) return { source: 'fortnite-api.com', items: [] };
    const resp = await fetch(
      `https://fortnite-api.com/v2/cosmetics/br/search/all?name=${encodeURIComponent(cleaned)}&matchMethod=contains`
    );
    if (resp.status === 404) return { source: 'fortnite-api.com', items: [] };
    if (!resp.ok) throw new Error(`Fortnite search error (${resp.status})`);
    const json = await resp.json();
    const items = (Array.isArray(json.data) ? json.data : [])
      .filter((c: any) => c?.images?.icon || c?.images?.smallIcon || c?.images?.featured)
      .slice(0, 24)
      .map((c: any) => ({
        id: c.id,
        name: c.name,
        description: c.description || '',
        type: c.type?.displayValue || 'Cosmetic',
        rarity: c.rarity?.displayValue || 'Common',
        image: c.images?.featured || c.images?.icon || c.images?.smallIcon || '',
        icon: c.images?.smallIcon || c.images?.icon || '',
      }));
    return { source: 'fortnite-api.com', items };
  },

  searchRobloxGames: async (q: string) => {
    const cleaned = q.trim();
    if (cleaned.length < 2) return { source: RBX_HOST, fetchedAt: new Date().toISOString(), games: [] };
    const json = await fetchJson<{ searchResults?: any[] }>(
      `https://apis.${RBX_HOST}/search-api/omni-search?searchQuery=${encodeURIComponent(cleaned)}&sessionId=${uid()}&pageType=all`
    );
    const gameGroup = (json.searchResults || []).find((g: any) => g.contentGroupType === 'Game');
    const rawGames = (gameGroup?.contents || []).slice(0, 14);
    const media = await fetchRobloxMedia(rawGames.map((g: any) => Number(g.universeId)));
    const games: RobloxGameResult[] = rawGames.map((g: any) => {
      const uidNum = Number(g.universeId);
      const pidNum = Number(g.rootPlaceId);
      return {
        placeId: pidNum,
        universeId: uidNum,
        name: g.name,
        description: g.description || '',
        creatorName: g.creatorName || 'Roblox Creator',
        creatorVerified: Boolean(g.creatorHasVerifiedBadge),
        playing: g.playerCount ?? 0,
        upVotes: g.totalUpVotes ?? 0,
        downVotes: g.totalDownVotes ?? 0,
        iconUrl: media.icons.get(uidNum) || '',
        bannerUrl: media.banners.get(uidNum) || media.icons.get(uidNum) || '',
        webUrl: `https://www.roblox.com/games/${pidNum}`,
        deepLinkUrl: `roblox://experiences/start?placeId=${pidNum}`,
      };
    });
    return { source: RBX_HOST, fetchedAt: new Date().toISOString(), games };
  },

  lookupRobloxPlace: async (placeIdInput: string | number): Promise<RobloxGameResult> => {
    const placeId = Number(String(placeIdInput).replace(/[^\d]/g, ''));
    if (!placeId) throw new Error('Enter a valid Roblox Place ID.');
    const uni = await fetchJson<{ universeId: number }>(
      `https://apis.${RBX_HOST}/universes/v1/places/${placeId}/universe`
    );
    const universeId = Number(uni.universeId);
    const [gameJson, votesJson, media] = await Promise.all([
      fetchJson<{ data?: any[] }>(`https://games.${RBX_HOST}/v1/games?universeIds=${universeId}`),
      fetchJson<{ data?: any[] }>(`https://games.${RBX_HOST}/v1/games/votes?universeIds=${universeId}`).catch(() => ({ data: [] })),
      fetchRobloxMedia([universeId]),
    ]);
    const g = gameJson.data?.[0];
    if (!g) throw new Error('Roblox game not found.');
    const v = votesJson.data?.[0] || {};
    return {
      placeId: g.rootPlaceId || placeId,
      universeId,
      name: g.name,
      description: g.description || '',
      creatorName: g.creator?.name || 'Roblox Creator',
      creatorVerified: Boolean(g.creator?.hasVerifiedBadge),
      playing: g.playing ?? 0,
      visits: g.visits ?? 0,
      upVotes: v.upVotes ?? 0,
      downVotes: v.downVotes ?? 0,
      iconUrl: media.icons.get(universeId) || '',
      bannerUrl: media.banners.get(universeId) || media.icons.get(universeId) || '',
      webUrl: `https://www.roblox.com/games/${g.rootPlaceId || placeId}`,
      deepLinkUrl: `roblox://experiences/start?placeId=${g.rootPlaceId || placeId}`,
    };
  },

  lookupRobloxUser: async (username: string): Promise<RobloxUserResult> => {
    const cleaned = username.trim();
    const userJson = await fetchJson<{ data?: any[] }>(
      `https://users.${RBX_HOST}/v1/usernames/users`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usernames: [cleaned], excludeBannedUsers: true }),
      }
    );
    const match = userJson.data?.[0];
    if (!match) throw new Error(`No Roblox player found named "${cleaned}".`);
    const avatarJson = await fetchJson<{ data?: { imageUrl?: string }[] }>(
      `https://thumbnails.${RBX_HOST}/v1/users/avatar-headshot?userIds=${match.id}&size=180x180&format=Png&isCircular=true`
    ).catch(() => ({ data: [] }));
    return {
      source: RBX_HOST,
      id: match.id,
      username: match.name,
      displayName: match.displayName || match.name,
      hasVerifiedBadge: Boolean(match.hasVerifiedBadge),
      avatarUrl: avatarJson.data?.[0]?.imageUrl || '',
      description: '',
      created: null,
      profileUrl: `https://www.roblox.com/users/${match.id}/profile`,
    };
  },
};
