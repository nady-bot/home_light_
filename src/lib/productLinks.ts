import { buildWhatsAppUrl, formatEGP, type Product } from '../data/storeData';

export function buildProductPath(productId: string): string {
  return `/product/${encodeURIComponent(productId)}`;
}

export function buildProductAbsoluteUrl(productId: string): string {
  const path = buildProductPath(productId);
  if (typeof window === 'undefined') return path;
  return `${window.location.origin}${path}`;
}

export function buildProductInquiryWhatsAppUrl(
  whatsappNumber: string,
  product: Product,
  selectedVariant?: string
): string {
  const productUrl = buildProductAbsoluteUrl(product.id);
  const lines = [
    'مرحباً هوم لايت، أود الاستفسار عن المنتج التالي:',
    `- الاسم: ${product.name}`,
    `- الكود: ${product.sku}`,
    selectedVariant ? `- الخيار: ${selectedVariant}` : '',
    `- السعر: ${formatEGP(product.price)}`,
    `- القسم: ${product.categoryLabel}`,
    `- الرابط: ${productUrl}`,
  ].filter(Boolean);
  return buildWhatsAppUrl(whatsappNumber, lines.join('\n'));
}

export function buildProductShareText(product: Product): string {
  return `${product.name} — ${formatEGP(product.price)}\n${buildProductAbsoluteUrl(product.id)}`;
}

export async function shareOrCopyProduct(
  product: Product
): Promise<'shared' | 'copied' | 'failed'> {
  const url = buildProductAbsoluteUrl(product.id);
  const title = `${product.name} | هوم لايت`;
  const text = `${product.name} — ${formatEGP(product.price)}`;

  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      await navigator.share({ title, text, url });
      return 'shared';
    } catch (err) {
      // If user cancelled the share sheet, do not overwrite clipboard
      if (err instanceof DOMException && err.name === 'AbortError') {
        return 'failed';
      }
    }
  }

  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url);
      return 'copied';
    }
  } catch {
    // Fallback below
  }

  try {
    if (typeof document !== 'undefined') {
      const textarea = document.createElement('textarea');
      textarea.value = url;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok ? 'copied' : 'failed';
    }
  } catch {
    // ignore
  }

  return 'failed';
}
