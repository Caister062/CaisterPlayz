const BANNED_WORDS = [
  'fuck',
  'fucking',
  'fucker',
  'fucked',
  'fuk',
  'fck',
  'shit',
  'shitty',
  'bullshit',
  'bitch',
  'bitches',
  'asshole',
  'bastard',
  'damn',
  'cunt',
  'dick',
  'pussy',
  'cock',
  'whore',
  'slut',
  'nigger',
  'nigga',
  'faggot',
  'fag',
  'retard',
  'retarded',
  'kys',
  'stfu',
  'wtf',
  'lmfao',
  'motherfucker',
  'jackass',
  'dumbass',
  'piss',
  'crap',
  'twat',
  'wanker',
  'bollocks',
];

function normalizeForCheck(input: string): string {
  return String(input || '')
    .toLowerCase()
    .replace(/[@4]/g, 'a')
    .replace(/[3]/g, 'e')
    .replace(/[1!|]/g, 'i')
    .replace(/[0]/g, 'o')
    .replace(/[$5]/g, 's')
    .replace(/[7]/g, 't')
    .replace(/[^a-z0-9\s]/g, ' ');
}

export function containsProfanity(text: string): boolean {
  if (!text) return false;
  const normalized = normalizeForCheck(text);
  const words = normalized.split(/\s+/).filter(Boolean);
  for (const w of words) {
    if (BANNED_WORDS.includes(w)) return true;
  }
  const squished = normalized.replace(/\s+/g, '');
  for (const bad of BANNED_WORDS) {
    if (bad.length >= 4 && squished.includes(bad)) return true;
  }
  return false;
}

export function assertCleanText(text: string, label = 'Message'): void {
  if (containsProfanity(text)) {
    throw new Error(`${label} blocked: Swearing is not allowed on CaisterPlayz. Please keep it clean!`);
  }
}

export function isAdminCallsign(callsign?: string | null): boolean {
  const cleaned = String(callsign || '').trim().replace(/^@+/, '').toLowerCase();
  return cleaned === 'caister_fn';
}
