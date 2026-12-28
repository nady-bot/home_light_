export type AdminAlertKind =
  | 'order'
  | 'booking'
  | 'inquiry'
  | 'review'
  | 'chat'
  | 'stock';

export interface AdminAlertPrefs {
  soundEnabled: boolean;
  browserNotifyEnabled: boolean;
}

const PREFS_STORAGE_KEY = 'homelite_admin_alert_prefs_v1';

export function loadAdminAlertPrefs(): AdminAlertPrefs {
  if (typeof window === 'undefined') {
    return { soundEnabled: true, browserNotifyEnabled: false };
  }
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { soundEnabled: true, browserNotifyEnabled: false };
    const parsed = JSON.parse(raw) as Partial<AdminAlertPrefs>;
    return {
      soundEnabled: parsed.soundEnabled !== false,
      browserNotifyEnabled: Boolean(parsed.browserNotifyEnabled),
    };
  } catch {
    return { soundEnabled: true, browserNotifyEnabled: false };
  }
}

export function saveAdminAlertPrefs(prefs: AdminAlertPrefs): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
}

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctx) return null;
  try {
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new Ctx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      void sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch {
    return null;
  }
}

/**
 * Plays a gentle synthesized chime using the Web Audio API (no external audio assets).
 * Safe on mobile WebViews and when autoplay policies restrict audio before user gesture.
 */
export function playAdminAlertChime(kind: AdminAlertKind): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const notes: Record<AdminAlertKind, number[]> = {
      order: [587.33, 880, 1174.66], // D5 -> A5 -> D6 (clear celebration chime)
      booking: [523.25, 659.25], // C5 -> E5
      inquiry: [493.88, 659.25], // B4 -> E5
      review: [523.25, 783.99], // C5 -> G5
      chat: [659.25, 880], // E5 -> A5
      stock: [392, 329.63], // G4 -> E4 (gentle warning)
    };

    const freqs = notes[kind] ?? notes.chat;
    freqs.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'stock' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.11);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.09, now + idx * 0.11 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.11 + 0.34);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.36);
    });
  } catch {
    // Silently ignore if audio output is unavailable
  }
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestAdminNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  try {
    if (Notification.permission === 'granted') return 'granted';
    return await Notification.requestPermission();
  } catch {
    return 'unsupported';
  }
}

export function sendAdminBrowserNotification(title: string, body: string): void {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') return;
  if (Notification.permission !== 'granted') return;
  try {
    const notification = new Notification(title, {
      body,
      dir: 'rtl',
      lang: 'ar',
      icon: '/pwa-192x192.png',
      tag: `homelite-admin-${Date.now()}`,
    });
    window.setTimeout(() => notification.close(), 6000);
  } catch {
    // Mobile browsers that require ServiceWorkerRegistration.showNotification will safely fall back to in-app toast
  }
}
