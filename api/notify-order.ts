// Vercel Serverless Function: sends optional instant Telegram notification for orders, bookings, inquiries, new chats, and AI errors.
// Configure TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in Vercel Project Environment Variables.

type NotificationType = 'order' | 'booking' | 'inquiry' | 'chat' | 'ai_error';

interface IncomingPayload {
  type?: NotificationType;
  title?: string;
  lines?: string[];
}

interface VercelRequestLike {
  method?: string;
  body?: IncomingPayload | string;
  headers?: Record<string, string | string[] | undefined>;
}

interface VercelResponseLike {
  status: (code: number) => { json: (body: Record<string, unknown>) => void };
}

const RATE_WINDOW_MS = 5 * 60 * 1000;
const RATE_MAX_REQUESTS = 15;
const ipBuckets = new Map<string, number[]>();

function isRateLimited(ipKey: string): boolean {
  const now = Date.now();
  const prev = ipBuckets.get(ipKey) ?? [];
  const active = prev.filter((ts) => now - ts < RATE_WINDOW_MS);
  if (active.length >= RATE_MAX_REQUESTS) {
    ipBuckets.set(ipKey, active);
    return true;
  }
  active.push(now);
  ipBuckets.set(ipKey, active);
  if (ipBuckets.size > 500) {
    for (const [key, list] of ipBuckets.entries()) {
      if (list.every((ts) => now - ts >= RATE_WINDOW_MS)) {
        ipBuckets.delete(key);
      }
    }
  }
  return false;
}

function getClientIp(req: VercelRequestLike): string {
  const fwd = req.headers?.['x-forwarded-for'];
  const raw = Array.isArray(fwd) ? fwd[0] : fwd;
  if (typeof raw === 'string' && raw.trim()) {
    return raw.split(',')[0].trim().slice(0, 64);
  }
  return 'unknown';
}

function clamp(text: string, maxLen: number): string {
  return String(text ?? '').trim().slice(0, maxLen);
}

const ALLOWED_TYPES = new Set<NotificationType>([
  'order',
  'booking',
  'inquiry',
  'chat',
  'ai_error',
]);

export default async function handler(
  req: VercelRequestLike,
  res: VercelResponseLike
) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const botToken = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!botToken || !chatId) {
    res.status(200).json({ ok: true, skipped: true });
    return;
  }

  const clientIp = getClientIp(req);
  if (isRateLimited(clientIp)) {
    res.status(429).json({ ok: false, error: 'Too many requests' });
    return;
  }

  let parsed: IncomingPayload = {};
  try {
    parsed =
      typeof req.body === 'string'
        ? (JSON.parse(req.body) as IncomingPayload)
        : (req.body ?? {});
  } catch {
    res.status(400).json({ error: 'Invalid JSON payload' });
    return;
  }

  const safeType: NotificationType =
    parsed.type && ALLOWED_TYPES.has(parsed.type) ? parsed.type : 'inquiry';

  const typeLabel =
    safeType === 'order'
      ? '🛒 طلب جديد'
      : safeType === 'booking'
        ? '🛠️ حجز معاينة/تركيب جديد'
        : safeType === 'chat'
          ? '💬 محادثة زائر جديدة'
          : safeType === 'ai_error'
            ? '⚠️ تنبيه خطأ بالمساعد الذكي'
            : '📩 استفسار جديد';

  const title = clamp(parsed.title ?? typeLabel, 140);
  const lines = Array.isArray(parsed.lines)
    ? parsed.lines.slice(0, 12).map((line) => clamp(String(line), 240))
    : [];

  const message = [`${typeLabel} — هوم لايت`, title, ...lines]
    .filter(Boolean)
    .join('\n');

  try {
    const tgRes = await fetch(
      `https://api.telegram.org/bot${botToken}/sendMessage`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: message,
        }),
      }
    );

    if (!tgRes.ok) {
      res.status(502).json({ ok: false, error: 'Upstream notify failed' });
      return;
    }

    res.status(200).json({ ok: true });
  } catch {
    res.status(500).json({ ok: false, error: 'Notification request failed' });
  }
}
