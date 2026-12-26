// Vercel Serverless Function: sends optional instant Telegram notification when a new order or booking arrives.
// Configure TELEGRAM_BOT_TOKEN and TELEGRAM_CHAT_ID in Vercel Project Environment Variables.

interface IncomingPayload {
  type?: 'order' | 'booking' | 'inquiry';
  title?: string;
  lines?: string[];
}

interface VercelRequestLike {
  method?: string;
  body?: IncomingPayload | string;
}

interface VercelResponseLike {
  status: (code: number) => { json: (body: Record<string, unknown>) => void };
}

function clamp(text: string, maxLen: number): string {
  return String(text ?? '').trim().slice(0, maxLen);
}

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

  const typeLabel =
    parsed.type === 'order'
      ? 'طلب جديد'
      : parsed.type === 'booking'
        ? 'حجز معاينة/تركيب جديد'
        : 'استفسار جديد';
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
