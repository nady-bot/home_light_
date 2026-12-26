// Persistent browser/device identifier helper.
// Note: Web browsers strictly block access to hardware MAC addresses for privacy/security.
// We generate a durable, deterministic device identifier stored in localStorage + cookie
// (seeded with lightweight non-PII browser/device signals) so returning messages from
// the same phone/browser automatically route back into the exact same Admin chat thread.

const DEVICE_ID_STORAGE_KEY = 'homelite_device_id_v1';
const DEVICE_COOKIE_NAME = 'homelite_dev_id';

function fnv1aHex(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

function readCookie(name: string): string {
  if (typeof document === 'undefined') return '';
  const match = document.cookie.match(
    new RegExp(`(?:^|;\\s*)${name}=([^;]+)`)
  );
  return match ? decodeURIComponent(match[1]) : '';
}

function writeCookie(name: string, value: string): void {
  if (typeof document === 'undefined') return;
  const maxAge = 60 * 60 * 24 * 365 * 2; // 2 years
  document.cookie = `${name}=${encodeURIComponent(value)}; max-age=${maxAge}; path=/; SameSite=Lax`;
}

function generateRawDeviceToken(): string {
  const sig =
    typeof navigator !== 'undefined' && typeof screen !== 'undefined'
      ? [
          navigator.userAgent.slice(0, 80),
          navigator.platform || '',
          `${screen.width}x${screen.height}`,
          Intl.DateTimeFormat().resolvedOptions().timeZone || '',
        ].join('|')
      : 'unknown';

  const sigHash = fnv1aHex(sig);
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`.slice(0, 12);

  return `${sigHash}${rand}`.replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
}

export function getOrCreateDeviceToken(): string {
  if (typeof window === 'undefined') return '00000000000000000000';

  try {
    const fromStorage = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY) || '';
    if (/^[a-z0-9]{16,32}$/i.test(fromStorage)) {
      writeCookie(DEVICE_COOKIE_NAME, fromStorage);
      return fromStorage.toLowerCase();
    }
  } catch {
    // ignore storage restrictions
  }

  const fromCookie = readCookie(DEVICE_COOKIE_NAME);
  if (/^[a-z0-9]{16,32}$/i.test(fromCookie)) {
    try {
      window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, fromCookie);
    } catch {
      // ignore
    }
    return fromCookie.toLowerCase();
  }

  const fresh = generateRawDeviceToken();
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
  const token = getOrCreateDeviceToken();
  return `chat_dev_${token}`.slice(0, 64);
}

// Extract a human-readable device tag like "DEV-8F3A21C9" from a chat session ID
export function formatDeviceBadgeFromSessionId(sessionId: string): string {
  if (sessionId.startsWith('chat_dev_')) {
    const raw = sessionId.slice('chat_dev_'.length).slice(0, 8).toUpperCase();
    return `DEV-${raw}`;
  }
  const tail = sessionId.replace(/^chat_/, '').slice(0, 8).toUpperCase();
  return `ID-${tail || 'GUEST'}`;
}

// Compact OS / Browser label shown inside Admin chats (no PII)
export function getCompactDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'جهاز';
  const ua = navigator.userAgent || '';
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/iPad/i.test(ua)) return 'iPad';
  if (/Android/i.test(ua)) return 'Android';
  if (/Windows/i.test(ua)) return 'Windows';
  if (/Mac/i.test(ua)) return 'Mac';
  return 'جهاز';
}
