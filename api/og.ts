// Self-contained Vercel Serverless Function & Express handler for dynamic OpenGraph previews on shared product links.
// Reads public product documents via Firestore REST API (no Admin SDK secrets required).

const FIREBASE_PROJECT_ID = 'eng-gantry-8skhn';
const FIRESTORE_DATABASE_ID =
  'ai-studio-karimstreetstory-78ab757b-6019-440e-a882-99607f384071';

interface VercelRequestLike {
  method?: string;
  query?: Record<string, unknown>;
  headers?: Record<string, string | string[] | undefined>;
}

interface VercelResponseLike {
  setHeader?: (name: string, value: string) => void;
  status: (code: number) => {
    send?: (body: string) => void;
    end?: (body?: string) => void;
    json?: (body: Record<string, unknown>) => void;
  };
}

interface FirestoreFieldValue {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  mapValue?: { fields?: Record<string, FirestoreFieldValue> };
}

function escapeHtml(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getSafeImageUrl(raw: string | undefined, origin: string): string {
  const fallback = `${origin}/og-image.jpg`;
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (trimmed.startsWith('https://')) return trimmed;
  if (trimmed.startsWith('http://')) return trimmed;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('\\')) {
    return `${origin}${trimmed}`;
  }
  return fallback;
}

function getOrigin(req: VercelRequestLike): string {
  const protoHeader = req.headers?.['x-forwarded-proto'];
  const hostHeader = req.headers?.['x-forwarded-host'] ?? req.headers?.host;
  const proto =
    (Array.isArray(protoHeader) ? protoHeader[0] : protoHeader)?.split(',')[0]?.trim() ||
    'https';
  const host =
    (Array.isArray(hostHeader) ? hostHeader[0] : hostHeader)?.split(',')[0]?.trim() ||
    'homelight-tawny.vercel.app';
  const safeProto = proto === 'http' ? 'http' : 'https';
  const safeHost = /^[a-zA-Z0-9.:-]+$/.test(host) ? host : 'homelight-tawny.vercel.app';
  return `${safeProto}://${safeHost}`;
}

function extractNumber(field?: FirestoreFieldValue): number {
  if (!field) return 0;
  if (typeof field.doubleValue === 'number') return field.doubleValue;
  if (typeof field.integerValue === 'string') return Number(field.integerValue) || 0;
  return 0;
}

export default async function handler(
  req: VercelRequestLike,
  res: VercelResponseLike
) {
  if (req.method && req.method !== 'GET' && req.method !== 'HEAD') {
    res.setHeader?.('Content-Type', 'application/json; charset=utf-8');
    res.status(405).json?.({ error: 'Method not allowed' });
    return;
  }

  const rawId = req.query?.id;
  const idText =
    typeof rawId === 'string'
      ? rawId
      : Array.isArray(rawId) && typeof rawId[0] === 'string'
        ? rawId[0]
        : '';
  const productId = idText.trim();
  const safeId = /^[a-zA-Z0-9_-]{2,64}$/.test(productId) ? productId : '';

  const origin = getOrigin(req);
  let title = 'هوم لايت | للأجهزة الكهربائية والإضاءة المنزلية';
  let description =
    'كل ما يحتاجه بيتك من إضاءة معمارية وأجهزة منزلية ومعدات كهربائية بضمان فعلي وتوصيل لجميع المحافظات.';
  let imageUrl = `${origin}/og-image.jpg`;
  const targetPath = safeId ? `/product/${encodeURIComponent(safeId)}` : '/';
  const canonicalUrl = `${origin}${targetPath}`;

  if (safeId) {
    try {
      const apiUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
        FIREBASE_PROJECT_ID
      )}/databases/${encodeURIComponent(
        FIRESTORE_DATABASE_ID
      )}/documents/products/${encodeURIComponent(safeId)}`;

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3500);
      try {
        const fsRes = await fetch(apiUrl, { signal: controller.signal });
        if (fsRes.ok) {
          const docJson = (await fsRes.json()) as {
            fields?: Record<string, FirestoreFieldValue>;
          };
          const fields = docJson.fields ?? {};
          const name = fields.name?.stringValue?.trim();
          const desc = fields.description?.stringValue?.trim();
          const shortSpec = fields.shortSpec?.stringValue?.trim();
          const price = extractNumber(fields.price);
          const visualFields = fields.visual?.mapValue?.fields;
          const imgSrc = visualFields?.src?.stringValue;

          if (name) {
            title =
              price > 0
                ? `${name} — ${price.toLocaleString('en-US')} ج.م | هوم لايت`
                : `${name} | هوم لايت`;
          }
          if (desc || shortSpec) {
            const summary = [
              price > 0 ? `السعر: ${price.toLocaleString('en-US')} ج.م` : '',
              shortSpec || '',
              desc || '',
            ]
              .filter(Boolean)
              .join(' · ')
              .slice(0, 180);
            if (summary) description = summary;
          }
          imageUrl = getSafeImageUrl(imgSrc, origin);
        }
      } finally {
        clearTimeout(timeout);
      }
    } catch {
      // Fallback cleanly to store defaults when offline or timed out
    }
  }

  const safeTitle = escapeHtml(title);
  const safeDesc = escapeHtml(description);
  const safeImg = escapeHtml(imageUrl);
  const safeCanonical = escapeHtml(canonicalUrl);
  const safeRedirectAttr = escapeHtml(targetPath);
  const safeRedirectJs = JSON.stringify(targetPath).replace(/</g, '\\u003c');

  const html = `<!doctype html>
<html lang="ar" dir="rtl">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${safeTitle}</title>
    <meta name="description" content="${safeDesc}" />
    <meta property="og:site_name" content="هوم لايت" />
    <meta property="og:locale" content="ar_EG" />
    <meta property="og:type" content="product" />
    <meta property="og:title" content="${safeTitle}" />
    <meta property="og:description" content="${safeDesc}" />
    <meta property="og:image" content="${safeImg}" />
    <meta property="og:url" content="${safeCanonical}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${safeTitle}" />
    <meta name="twitter:description" content="${safeDesc}" />
    <meta name="twitter:image" content="${safeImg}" />
    <link rel="canonical" href="${safeCanonical}" />
    <meta http-equiv="refresh" content="0;url=${safeRedirectAttr}" />
  </head>
  <body style="font-family:system-ui,sans-serif;text-align:center;padding:40px 16px;background:#FAFAF8;color:#18181B;">
    <p>${safeTitle}</p>
    <p><a href="${safeRedirectAttr}" style="color:#B45309;">اضغط هنا لفتح المنتج في متجر هوم لايت</a></p>
    <script>window.location.replace(${safeRedirectJs});</script>
  </body>
</html>`;

  res.setHeader?.('Content-Type', 'text/html; charset=utf-8');
  res.setHeader?.('X-Content-Type-Options', 'nosniff');
  res.setHeader?.('Cache-Control', 'public, max-age=300, s-maxage=600');
  const out = res.status(200);
  if (out.send) {
    out.send(html);
  } else if (out.end) {
    out.end(html);
  }
}
