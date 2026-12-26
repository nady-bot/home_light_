import {
  collection,
  doc,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from './firebase';

export type AnalyticsMetricKey =
  | 'visitors'
  | 'pageViews'
  | 'productViews'
  | 'cartAdds'
  | 'whatsappClicks'
  | 'aiChats'
  | 'ordersCount';

export interface DailyAnalyticsDoc {
  date: string; // YYYY-MM-DD
  visitors: number;
  pageViews: number;
  productViews: number;
  cartAdds: number;
  whatsappClicks: number;
  aiChats: number;
  ordersCount: number;
}

const DAILY_VISIT_KEY = 'homelite_visit_day_v1';

export function getCairoDateKey(offsetDays = 0): string {
  const now = new Date();
  if (offsetDays !== 0) {
    now.setDate(now.getDate() + offsetDays);
  }
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Africa/Cairo',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
    const m = parts.find((p) => p.type === 'month')?.value ?? '01';
    const d = parts.find((p) => p.type === 'day')?.value ?? '01';
    return `${y}-${m}-${d}`;
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

export function buildEmptyDay(date: string): DailyAnalyticsDoc {
  return {
    date,
    visitors: 0,
    pageViews: 0,
    productViews: 0,
    cartAdds: 0,
    whatsappClicks: 0,
    aiChats: 0,
    ordersCount: 0,
  };
}

// Fire-and-forget monotonic +1 counter (zero reads for guests!)
// Attempts updateDoc first; if today's document doesn't exist yet, creates it.
export async function trackStoreMetrics(
  metrics: AnalyticsMetricKey[]
): Promise<void> {
  if (typeof window === 'undefined' || metrics.length === 0) return;
  const unique = Array.from(new Set(metrics));
  const dateKey = getCairoDateKey(0);
  const ref = doc(db, 'siteAnalyticsDaily', dateKey);

  const incPatch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  for (const key of unique) {
    incPatch[key] = increment(1);
  }

  try {
    await updateDoc(ref, incPatch);
  } catch (err) {
    const code = (err as { code?: string })?.code ?? '';
    if (code === 'not-found') {
      const initialDoc: Record<string, unknown> = {
        date: dateKey,
        visitors: unique.includes('visitors') ? 1 : 0,
        pageViews: unique.includes('pageViews') ? 1 : 0,
        productViews: unique.includes('productViews') ? 1 : 0,
        cartAdds: unique.includes('cartAdds') ? 1 : 0,
        whatsappClicks: unique.includes('whatsappClicks') ? 1 : 0,
        aiChats: unique.includes('aiChats') ? 1 : 0,
        ordersCount: unique.includes('ordersCount') ? 1 : 0,
        updatedAt: serverTimestamp(),
      };
      try {
        await setDoc(ref, initialDoc);
      } catch (createErr) {
        const createCode = (createErr as { code?: string })?.code ?? '';
        if (createCode === 'already-exists' || createCode === 'permission-denied') {
          // Concurrent first visitor created the doc milliseconds earlier — retry update once
          try {
            await updateDoc(ref, incPatch);
          } catch {
            // Silently skip non-critical analytics write
          }
        }
      }
    }
  }
}

export function trackStoreMetric(metric: AnalyticsMetricKey): void {
  void trackStoreMetrics([metric]);
}

export function trackDailyVisitAndPageView(): void {
  if (typeof window === 'undefined') return;
  const today = getCairoDateKey(0);
  const metrics: AnalyticsMetricKey[] = ['pageViews'];
  try {
    const lastVisitDay = window.localStorage.getItem(DAILY_VISIT_KEY);
    if (lastVisitDay !== today) {
      metrics.push('visitors');
      window.localStorage.setItem(DAILY_VISIT_KEY, today);
    }
  } catch {
    metrics.push('visitors');
  }
  void trackStoreMetrics(metrics);
}

export function fillMissingDays(
  docs: DailyAnalyticsDoc[],
  daysCount: number
): DailyAnalyticsDoc[] {
  const byDate = new Map(docs.map((d) => [d.date, d]));
  const result: DailyAnalyticsDoc[] = [];
  for (let i = daysCount - 1; i >= 0; i--) {
    const key = getCairoDateKey(-i);
    result.push(byDate.get(key) ?? buildEmptyDay(key));
  }
  return result;
}

export function subscribeDailyAnalytics(
  onData: (days: DailyAnalyticsDoc[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'siteAnalyticsDaily'),
    orderBy('date', 'desc'),
    limit(35)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: DailyAnalyticsDoc[] = snap.docs.map((d) => {
        const data = d.data() as Record<string, unknown>;
        return {
          date: String(data.date ?? d.id),
          visitors: Number(data.visitors ?? 0),
          pageViews: Number(data.pageViews ?? 0),
          productViews: Number(data.productViews ?? 0),
          cartAdds: Number(data.cartAdds ?? 0),
          whatsappClicks: Number(data.whatsappClicks ?? 0),
          aiChats: Number(data.aiChats ?? 0),
          ordersCount: Number(data.ordersCount ?? 0),
        };
      });
      onData(items);
    },
    (err) => {
      onError?.(err);
    }
  );
}
