import { Platform } from 'react-native';

const DEFAULT_LOCAL_URL =
  Platform.OS === 'web' && typeof window !== 'undefined'
    ? window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
      ? `${window.location.protocol}//${window.location.hostname}:4100`
      : window.location.origin
    : 'https://caisterplayz.onrender.com';

let runtimeBaseUrl = (process.env.EXPO_PUBLIC_API_URL || DEFAULT_LOCAL_URL).replace(/\/+$/, '');

export function getApiBaseUrl(): string {
  return runtimeBaseUrl;
}

export function setApiBaseUrl(nextUrl: string): void {
  const cleaned = nextUrl.trim().replace(/\/+$/, '');
  if (cleaned.startsWith('http://') || cleaned.startsWith('https://')) {
    runtimeBaseUrl = cleaned;
  }
}

export function getWsUrl(): string {
  const base = getApiBaseUrl();
  if (base.startsWith('https://')) {
    return `${base.replace('https://', 'wss://')}/ws`;
  }
  return `${base.replace('http://', 'ws://')}/ws`;
}

export function resolveMediaUrl(url?: string | null): string {
  if (!url) return '';
  if (
    url.startsWith('http://') ||
    url.startsWith('https://') ||
    url.startsWith('data:') ||
    url.startsWith('blob:') ||
    url.startsWith('file:')
  ) {
    return url;
  }
  return `${getApiBaseUrl()}${url.startsWith('/') ? '' : '/'}${url}`;
}
