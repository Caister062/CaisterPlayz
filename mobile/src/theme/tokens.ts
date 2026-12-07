import { Realm, SignalType } from '../types';

export const COLORS = {
  bg: '#070A0E',
  bgDeep: '#05070A',
  surface: '#0D1219',
  surfaceGlass: 'rgba(13, 18, 25, 0.92)',
  surfaceElevated: '#131A24',
  surfaceHighlight: '#1B2534',
  border: 'rgba(255, 255, 255, 0.09)',
  borderBright: 'rgba(255, 255, 255, 0.18)',
  text: '#F8FAFC',
  textMuted: '#A8B3C7',
  textDim: '#64748B',

  // Signature CAISTERPLAYZ Neon Lime + Sophisticated Competitive Accents
  fortnite: '#D9FF00',
  fortniteAlt: '#00B2FF',
  fortniteGlow: 'rgba(217, 255, 0, 0.12)',
  fortniteGold: '#F5B800',

  // Roblox Hyper-Crimson + Solar Orange + Electric Violet
  roblox: '#FF1E56',
  robloxAlt: '#FF6B00',
  robloxGlow: 'rgba(255, 30, 86, 0.14)',
  robloxViolet: '#A855F7',

  liveGreen: '#22C55E',
  warning: '#F59E0B',
  danger: '#EF4444',
};

export function realmAccent(realm: Realm): string {
  return realm === 'fortnite' ? COLORS.fortnite : COLORS.roblox;
}

export function realmSecondary(realm: Realm): string {
  return realm === 'fortnite' ? COLORS.fortniteAlt : COLORS.robloxAlt;
}

export function realmGradient(realm: Realm): [string, string] {
  return realm === 'fortnite' ? ['#D9FF00', '#00E5A0'] : ['#FF1E56', '#FF6B00'];
}

export function rarityGradient(rarity?: string): [string, string] {
  const r = (rarity || '').toLowerCase();
  if (r.includes('legend')) return ['#FF8C00', '#3D1E00'];
  if (r.includes('epic') || r.includes('dark') || r.includes('shadow')) return ['#A855F7', '#2A0A4A'];
  if (r.includes('rare') || r.includes('frozen') || r.includes('slurp')) return ['#00B2FF', '#042742'];
  if (r.includes('icon')) return ['#00F5D4', '#053B38'];
  if (r.includes('marvel') || r.includes('lava')) return ['#FF1E56', '#450514'];
  if (r.includes('uncommon')) return ['#65FF00', '#133600'];
  return ['#334155', '#0B101B'];
}

export const SIGNAL_META: Record<
  SignalType,
  { label: string; short: string; color: string; icon: string; realms: Realm[] }
> = {
  squad_call: {
    label: 'Squad Up',
    short: 'Squad Up',
    color: '#D9FF00',
    icon: 'people',
    realms: ['fortnite', 'roblox'],
  },
  island_portal: {
    label: 'Map Code',
    short: 'Map Code',
    color: '#00B2FF',
    icon: 'planet',
    realms: ['fortnite', 'roblox'],
  },
  loadout_drop: {
    label: 'Loadout',
    short: 'Loadout',
    color: '#FFB800',
    icon: 'flash',
    realms: ['fortnite'],
  },
  event_watch: {
    label: 'Live Event',
    short: 'Live Event',
    color: '#FF6B00',
    icon: 'radio',
    realms: ['fortnite', 'roblox'],
  },
  blox_showcase: {
    label: 'Roblox Game',
    short: 'Roblox Game',
    color: '#FF1E56',
    icon: 'cube',
    realms: ['roblox'],
  },
};

export interface RobloxSector {
  id: string;
  label: string;
  code: string;
  subtitle: string;
  x: number;
  y: number;
  color: string;
}

export const ROBLOX_SECTORS: RobloxSector[] = [
  {
    id: 'obby_nebula',
    label: 'Obbys',
    code: '01',
    subtitle: 'Parkour & Towers',
    x: 0.22,
    y: 0.27,
    color: '#00E5FF',
  },
  {
    id: 'combat_rift',
    label: 'PvP & Fighting',
    code: '02',
    subtitle: 'Battlegrounds & Action',
    x: 0.78,
    y: 0.26,
    color: '#FF1E56',
  },
  {
    id: 'roleplay_core',
    label: 'Roleplay',
    code: '03',
    subtitle: 'Cities & Hangouts',
    x: 0.5,
    y: 0.49,
    color: '#B829FF',
  },
  {
    id: 'tycoon_belt',
    label: 'Tycoons',
    code: '04',
    subtitle: 'Simulators & Grinding',
    x: 0.21,
    y: 0.72,
    color: '#D9FF00',
  },
  {
    id: 'horror_sector',
    label: 'Horror',
    code: '05',
    subtitle: 'Scary & Survival',
    x: 0.79,
    y: 0.71,
    color: '#FF6B00',
  },
  {
    id: 'ugc_forge',
    label: 'Avatars & UGC',
    code: '06',
    subtitle: 'Outfits & Creations',
    x: 0.5,
    y: 0.81,
    color: '#00FF87',
  },
];

export function findNearestRobloxSector(mapX: number, mapY: number): RobloxSector {
  let best = ROBLOX_SECTORS[0];
  let bestDist = Infinity;
  for (const s of ROBLOX_SECTORS) {
    const d = Math.hypot(s.x - mapX, s.y - mapY);
    if (d < bestDist) {
      bestDist = d;
      best = s;
    }
  }
  return best;
}

export function formatCompactNumber(n?: number | null): string {
  if (typeof n !== 'number' || Number.isNaN(n)) return '0';
  const abs = Math.abs(n);
  const trim = (val: number) => val.toFixed(1).replace(/\.0$/, '');
  if (abs >= 1_000_000_000_000) return `${trim(n / 1_000_000_000_000)}T`;
  if (abs >= 1_000_000_000) return `${trim(n / 1_000_000_000)}B`;
  if (abs >= 1_000_000) return `${trim(n / 1_000_000)}M`;
  if (abs >= 1_000) return `${trim(n / 1_000)}K`;
  return String(Math.round(n));
}

export function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 45) return 'NOW';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}M AGO`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}H AGO`;
  return `${Math.floor(diffSec / 86400)}D AGO`;
}
