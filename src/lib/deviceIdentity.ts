// Persistent browser/device identifier helper.
// Note: Web browsers strictly block access to hardware MAC addresses for privacy/security.
// We generate a durable, deterministic device identifier stored in localStorage + cookie
// (seeded with lightweight non-PII browser/device signals) so returning messages from
// the same phone/browser automatically route back into the exact same Admin chat thread.

const DEVICE_ID_STORAGE_KEY = 'homelite_device_id_v1';
const DEVICE_COOKIE_NAME = 'homelite_dev_id';
let inMemoryFallbackToken = '';

function fnv1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function readCookie(name: string): string {
  try {
    if (typeof document === 'undefined' || !document.cookie) return '';
    const match = document.cookie.match(
      new RegExp(`(?:^|;\\s*)${name}=([^;]+)`)
    );
    if (!match || !match[1]) return '';
    return decodeURIComponent(match[1]);
  } catch {
    return '';
  }
}

function writeCookie(name: string, value: string): void {
  try {
    if (typeof document === 'undefined') return;
    const maxAge = 60 * 60 * 24 * 365 * 2; // 2 years
    document.cookie = `${name}=${encodeURIComponent(value)}; max-age=${maxAge}; path=/; SameSite=Lax`;
  } catch {
    // Restricted WebViews / sandboxed frames may disallow cookies
  }
}

function safeRandomSuffix(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID().replace(/-/g, '').slice(0, 12);
    }
  } catch {
    // ignore
  }
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const bytes = new Uint8Array(6);
      crypto.getRandomValues(bytes);
      return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    }
  } catch {
    // ignore
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`.slice(0, 12);
}

function generateRawDeviceToken(): string {
  let timeZone = '';
  try {
    if (typeof Intl !== 'undefined' && typeof Intl.DateTimeFormat === 'function') {
      timeZone = Intl.DateTimeFormat().resolvedOptions()?.timeZone || '';
    }
  } catch {
    timeZone = '';
  }

  let sig = 'unknown';
  try {
    if (typeof navigator !== 'undefined' && typeof screen !== 'undefined') {
      sig = [
        (navigator.userAgent || '').slice(0, 80),
        navigator.platform || '',
        `${screen.width || 0}x${screen.height || 0}`,
        timeZone,
      ].join('|');
    }
  } catch {
    sig = 'unknown';
  }

  const sigHash = fnv1aHex(sig);
  const rand = safeRandomSuffix();
  const combined = `${sigHash}${rand}`.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
  return combined.length >= 16 ? combined : `${combined}0000000000000000`.slice(0, 20);
}

export function getOrCreateDeviceToken(): string {
  if (typeof window === 'undefined') return '00000000000000000000';
  if (inMemoryFallbackToken && /^[a-z0-9]{16,32}$/i.test(inMemoryFallbackToken)) {
    return inMemoryFallbackToken;
  }

  try {
    const fromStorage = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY) || '';
    if (/^[a-z0-9]{16,32}$/i.test(fromStorage)) {
      const normalized = fromStorage.toLowerCase();
      inMemoryFallbackToken = normalized;
      writeCookie(DEVICE_COOKIE_NAME, normalized);
      return normalized;
    }
  } catch {
    // ignore storage restrictions
  }

  const fromCookie = readCookie(DEVICE_COOKIE_NAME);
  if (/^[a-z0-9]{16,32}$/i.test(fromCookie)) {
    const normalized = fromCookie.toLowerCase();
    inMemoryFallbackToken = normalized;
    try {
      window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, normalized);
    } catch {
      // ignore
    }
    return normalized;
  }

  const fresh = generateRawDeviceToken();
  inMemoryFallbackToken = fresh;
  try {
    window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, fresh);
  } catch {
    // ignore
  }
  writeCookie(DEVICE_COOKIE_NAME, fresh);
  return fresh;
}

// Deterministic Firestore-safe session ID tied to this device (length >= 29 chars, passes firestore.rules)
export function getDeviceChatSessionId(): string {
  try {
    const token = getOrCreateDeviceToken();
    return `chat_dev_${token}`.slice(0, 64);
  } catch {
    return `chat_dev_${fnv1aHex('fallback')}000000000000`.slice(0, 64);
  }
}

// Extract a human-readable device tag like "DEV-8F3A21C9" from a chat session ID
export function formatDeviceBadgeFromSessionId(sessionId: string): string {
  if (!sessionId) return 'ID-GUEST';
  if (sessionId.startsWith('chat_dev_')) {
    const raw = sessionId.slice('chat_dev_'.length).slice(0, 8).toUpperCase();
    return `DEV-${raw}`;
  }
  const tail = sessionId.replace(/^chat_/, '').slice(0, 8).toUpperCase();
  return `ID-${tail || 'GUEST'}`;
}

// Compact OS / Browser label shown inside Admin chats (no PII)
export function getCompactDeviceLabel(): string {
  try {
    if (typeof navigator === 'undefined') return 'جهاز';
    const ua = navigator.userAgent || '';
    if (/iPhone/i.test(ua)) return 'iPhone';
    if (/iPad/i.test(ua)) return 'iPad';
    if (/Android/i.test(ua)) return 'Android';
    if (/Windows/i.test(ua)) return 'Windows';
    if (/Mac/i.test(ua)) return 'Mac';
    return 'جهاز';
  } catch {
    return 'جهاز';
  }
}
