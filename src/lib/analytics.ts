const GA_SCRIPT_ID = 'homelite-ga4-script';
const PIXEL_SCRIPT_ID = 'homelite-meta-pixel-script';

export function injectAnalyticsScripts(
  gaMeasurementId?: string,
  metaPixelId?: string
): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const cleanGa = (gaMeasurementId ?? '').trim();
  if (/^G-[A-Z0-9]{6,16}$/i.test(cleanGa) && !document.getElementById(GA_SCRIPT_ID)) {
    const script = document.createElement('script');
    script.id = GA_SCRIPT_ID;
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cleanGa)}`;
    document.head.appendChild(script);

    const w = window as unknown as {
      dataLayer?: unknown[];
      gtag?: (...args: unknown[]) => void;
    };
    w.dataLayer = w.dataLayer ?? [];
    w.gtag = function (...args: unknown[]) {
      w.dataLayer?.push(args);
    };
    w.gtag('js', new Date());
    w.gtag('config', cleanGa);
  }

  const cleanPixel = (metaPixelId ?? '').trim();
  if (/^\d{8,20}$/.test(cleanPixel) && !document.getElementById(PIXEL_SCRIPT_ID)) {
    const script = document.createElement('script');
    script.id = PIXEL_SCRIPT_ID;
    script.async = true;
    script.src = 'https://connect.facebook.net/en_US/fbevents.js';
    document.head.appendChild(script);

    type FbqFn = {
      (...args: unknown[]): void;
      queue?: unknown[];
      loaded?: boolean;
      version?: string;
      callMethod?: (...args: unknown[]) => void;
    };
    const w = window as unknown as {
      fbq?: FbqFn;
      _fbq?: unknown;
    };
    if (!w.fbq) {
      const fbqFn: FbqFn = Object.assign(
        (...args: unknown[]) => {
          if (fbqFn.callMethod) {
            fbqFn.callMethod(...args);
          } else {
            fbqFn.queue?.push(args);
          }
        },
        {
          queue: [] as unknown[],
          loaded: true,
          version: '2.0',
        }
      );
      w.fbq = fbqFn;
      w._fbq = fbqFn;
    }
    w.fbq('init', cleanPixel);
    w.fbq('track', 'PageView');
  }
}
