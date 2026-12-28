const STORAGE_KEY = 'homelite_recently_viewed_v1';
const MAX_ITEMS = 8;

export function getRecentlyViewedIds(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string' && id.length > 0).slice(0, MAX_ITEMS);
  } catch {
    return [];
  }
}

export function recordRecentlyViewed(productId: string): string[] {
  if (!productId || typeof window === 'undefined') return [];
  const clean = productId.trim();
  if (!clean) return [];
  const existing = getRecentlyViewedIds().filter((id) => id !== clean);
  const next = [clean, ...existing].slice(0, MAX_ITEMS);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or restricted WebView errors
  }
  return next;
}
