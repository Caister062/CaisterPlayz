export type Realm = 'fortnite' | 'roblox';

export type SignalType =
  | 'squad_call'
  | 'island_portal'
  | 'loadout_drop'
  | 'event_watch'
  | 'blox_showcase';

export interface UserProfile {
  id: string;
  callsign: string;
  displayName: string;
  email: string | null;
  hasAppleSignIn: boolean;
  epicName: string;
  robloxUserId: number | null;
  robloxUsername: string;
  robloxDisplayName: string;
  robloxAvatarUrl: string;
  robloxVerifiedBadge: boolean;
  customAvatarUrl?: string;
  bannerUrl?: string;
  bio: string;
  createdAt: string;
}

export interface BeaconAuthor {
  id: string;
  callsign: string;
  displayName: string;
  epicName: string;
  robloxUsername: string;
  robloxAvatarUrl: string;
  robloxVerifiedBadge?: boolean;
}

export interface SquadMember {
  userId: string;
  callsign: string;
  displayName: string;
  epicName: string;
  robloxUsername: string;
  robloxAvatarUrl: string;
  roleNote: string;
  joinedAt: string;
}

export interface Beacon {
  id: string;
  realm: Realm;
  signalType: SignalType;
  title: string;
  brief: string;
  mapX: number;
  mapY: number;
  sectorId: string;
  sectorLabel: string;
  squadMax: number;
  fortnite: {
    islandCode: string;
    cosmeticId: string;
    cosmeticName: string;
    cosmeticImage: string;
    cosmeticRarity: string;
  } | null;
  roblox: {
    placeId: number;
    universeId: number;
    gameName: string;
    gameIcon: string;
    gameBanner: string;
    creatorName: string;
    playing: number;
    visits: number;
    webUrl: string;
    deepLinkUrl: string;
  } | null;
  mediaUrl: string;
  createdAt: string;
  author: BeaconAuthor | null;
  flareCount: number;
  viewerFlared: boolean;
  squadMembers: SquadMember[];
  viewerInSquad: boolean;
  transmissionCount: number;
}

export interface Transmission {
  id: string;
  beaconId: string;
  body: string;
  createdAt: string;
  author: BeaconAuthor;
}

export interface FortnitePoi {
  id: string;
  name: string;
  worldX: number;
  worldY: number;
  worldZ: number;
  mapX: number;
  mapY: number;
}

export interface FortniteMapData {
  source: string;
  fetchedAt: string;
  images: {
    blank: string;
    pois: string;
  };
  pois: FortnitePoi[];
}

export interface FortniteNewsMotd {
  id: string;
  title: string;
  tabTitle: string;
  body: string;
  image: string;
}

export interface FortniteNewsData {
  source: string;
  fetchedAt: string;
  date: string | null;
  bannerImage: string;
  motds: FortniteNewsMotd[];
}

export interface FortniteShopEntry {
  id: string;
  cosmeticId: string;
  name: string;
  description: string;
  type: string;
  rarity: string;
  section: string;
  regularPrice: number;
  finalPrice: number;
  image: string;
}

export interface FortniteShopData {
  source: string;
  fetchedAt: string;
  date: string | null;
  vbuckIcon: string;
  entries: FortniteShopEntry[];
}

export interface FortniteCosmetic {
  id: string;
  name: string;
  description: string;
  type: string;
  rarity: string;
  image: string;
  icon: string;
}

export interface RobloxGameResult {
  placeId: number;
  universeId: number;
  name: string;
  description: string;
  creatorName: string;
  creatorVerified: boolean;
  playing: number;
  visits?: number;
  upVotes: number;
  downVotes: number;
  iconUrl: string;
  bannerUrl: string;
  webUrl: string;
  deepLinkUrl: string;
}

export interface RobloxUserResult {
  source: string;
  id: number;
  username: string;
  displayName: string;
  hasVerifiedBadge: boolean;
  avatarUrl: string;
  description: string;
  created: string | null;
  profileUrl: string;
}

export interface ServerHealth {
  ok: boolean;
  service: string;
  mode: string;
  uptimeSeconds: number;
  connectedLiveClients: number;
  stats: {
    users: number;
    totalBeacons: number;
    fortniteBeacons: number;
    robloxBeacons: number;
  };
}

export interface DraftPreload {
  realm: Realm;
  mapX?: number;
  mapY?: number;
  sectorId?: string;
  sectorLabel?: string;
  signalType?: SignalType;
  fortniteCosmetic?: {
    id: string;
    name: string;
    image: string;
    rarity: string;
  };
  robloxGame?: RobloxGameResult;
  mediaUrl?: string;
  epicName?: string;
}
