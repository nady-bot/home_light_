import {
  STORE_FAQS,
  buildWhatsAppUrl,
  formatEGP,
  type BranchInfo,
  type CategoryInfo,
  type HomePackage,
  type Product,
  type ServiceItem,
  type ShippingRate,
  type StoreSettings,
} from '../data/storeData';

export interface LiveStoreContextParams {
  storeSettings: StoreSettings;
  categories: CategoryInfo[];
  products: Product[];
  packages: HomePackage[];
  services: ServiceItem[];
  shippingRates: ShippingRate[];
  branches: BranchInfo[];
  userQuery?: string;
}

const STOP_WORDS = new Set([
  'في',
  'من',
  'على',
  'عن',
  'إلى',
  'الى',
  'هل',
  'ما',
  'ايه',
  'إيه',
  'عايز',
  'اريد',
  'أريد',
  'ممكن',
  'عندكم',
  'بكام',
  'كم',
  'سعر',
  'اسعار',
  'أسعار',
  'منتج',
  'منتجات',
  'هوم',
  'لايت',
]);

function rankProductsForQuery(products: Product[], userQuery?: string): Product[] {
  const q = (userQuery ?? '').trim().toLowerCase();
  if (!q) return products;

  const keywords = q
    .split(/[\s،,.\-?؟!]+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));

  return [...products].sort((a, b) => {
    const score = (p: Product) => {
      let s = 0;
      const hay = `${p.name} ${p.sku} ${p.categoryLabel} ${p.shortSpec} ${p.description} ${(p.variants ?? []).join(' ')}`.toLowerCase();
      for (const kw of keywords) {
        if (hay.includes(kw)) s += 5;
      }
      if (p.oldPrice && p.oldPrice > p.price) s += 2;
      if (p.featured) s += 1;
      return s;
    };
    return score(b) - score(a);
  });
}

export function buildLiveStoreContext({
  storeSettings,
  categories,
  products,
  packages,
  services,
  shippingRates,
  branches,
  userQuery,
}: LiveStoreContextParams): string {
  const waDirect = buildWhatsAppUrl(
    storeSettings.whatsappNumber,
    `مرحباً ${storeSettings.storeName}، أود التواصل مع الإدارة.`
  );

  const ranked = rankProductsForQuery(products, userQuery);
  // Send detailed entries for top 22 matched/featured products and ultra-compact index for the rest
  // so Groq never exceeds free-tier TPM limits while still knowing every product.
  const detailedProducts = ranked.slice(0, 22);
  const restProducts = ranked.slice(22, 65);

  const discountProducts = products.filter(
    (p) => typeof p.oldPrice === 'number' && p.oldPrice > p.price
  );

  const lines: string[] = [
    `متجر: ${storeSettings.storeName} — ${storeSettings.tagline}`,
    `هاتف رئيسي: ${storeSettings.phonePrimary} | إضافي: ${storeSettings.phoneSecondary}`,
    `واتساب الإدارة: ${waDirect}`,
    `العنوان: ${storeSettings.address} | المواعيد: ${storeSettings.workingHours}`,
    `شحن مجاني فوق: ${formatEGP(storeSettings.freeShippingThreshold)}`,
    storeSettings.announcementEnabled && storeSettings.announcementText
      ? `عرض حالي: ${storeSettings.announcementText}`
      : '',
    '',
    'روابط الصفحات: / | /shop | /packages | /services | /orders | /checkout | /policies',
    'الأقسام: ' +
      categories
        .map((c) => `${c.name} (/shop/${encodeURIComponent(c.id)})`)
        .join(' · '),
    '',
    `المنتجات (${products.length}):`,
    ...detailedProducts.map((p) => {
      const avail =
        !p.inStock || (typeof p.stockQuantity === 'number' && p.stockQuantity <= 0)
          ? 'نفد'
          : typeof p.stockQuantity === 'number'
            ? `متوفر(${p.stockQuantity})`
            : 'متوفر';
      const disc =
        p.oldPrice && p.oldPrice > p.price
          ? ` (بدلاً من ${formatEGP(p.oldPrice)})`
          : '';
      return `- ${p.name} | ${p.sku} | ${formatEGP(p.price)}${disc} | ${avail} | ${p.shortSpec} | ${p.warranty} | /product/${encodeURIComponent(p.id)}`;
    }),
  ];

  if (restProducts.length > 0) {
    lines.push(
      'منتجات إضافية: ' +
        restProducts
          .map(
            (p) =>
              `${p.name} (${formatEGP(p.price)}, /product/${encodeURIComponent(p.id)})`
          )
          .join(' | ')
    );
  }

  if (discountProducts.length > 0) {
    lines.push(
      '',
      `عليها خصم (${discountProducts.length}): ` +
        discountProducts
          .slice(0, 10)
          .map(
            (p) =>
              `${p.name} ${formatEGP(p.price)} بدلاً من ${formatEGP(p.oldPrice ?? p.price)} (/product/${encodeURIComponent(p.id)})`
          )
          .join(' | ')
    );
  }

  if (packages.length > 0) {
    lines.push(
      '',
      'الباقات (/packages): ' +
        packages
          .map(
            (pkg) =>
              `${pkg.name} ${formatEGP(pkg.price)} (بدلاً من ${formatEGP(pkg.regularPrice)})`
          )
          .join(' | ')
    );
  }

  if (services.length > 0) {
    lines.push(
      '',
      'الخدمات (/services): ' +
        services
          .map(
            (svc) => `${svc.title} (يبدأ من ${formatEGP(svc.startingPrice)})`
          )
          .join(' | ')
    );
  }

  if (shippingRates.length > 0) {
    lines.push(
      '',
      'الشحن: ' +
        shippingRates
          .slice(0, 10)
          .map((r) => `${r.governorate} ${formatEGP(r.fee)} (${r.estimatedDays})`)
          .join(' | ')
    );
  }

  if (branches.length > 0) {
    lines.push(
      '',
      'الفروع (/orders): ' +
        branches
          .map((b) => `${b.name}: ${b.address} (${b.hours}) هاتف ${b.phone}`)
          .join(' | ')
    );
  }

  lines.push(
    '',
    'معلومات مهمة:',
    ...STORE_FAQS.slice(0, 5).map((f) => `- ${f.question}: ${f.answer}`)
  );

  return lines.filter((l) => l !== '').join('\n').slice(0, 11000);
}
