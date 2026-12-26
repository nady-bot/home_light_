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
}

export function buildLiveStoreContext({
  storeSettings,
  categories,
  products,
  packages,
  services,
  shippingRates,
  branches,
}: LiveStoreContextParams): string {
  const waDirect = buildWhatsAppUrl(
    storeSettings.whatsappNumber,
    `مرحباً ${storeSettings.storeName}، أود التواصل مع الإدارة.`
  );

  const discountProducts = products.filter(
    (p) => typeof p.oldPrice === 'number' && p.oldPrice > p.price
  );

  const lines: string[] = [
    `اسم المتجر: ${storeSettings.storeName}`,
    `الوصف: ${storeSettings.tagline}`,
    `هاتف رئيسي: ${storeSettings.phonePrimary}`,
    `هاتف إضافي: ${storeSettings.phoneSecondary}`,
    `واتساب الإدارة المباشر: ${waDirect}`,
    `العنوان الرئيسي: ${storeSettings.address}`,
    `مواعيد العمل: ${storeSettings.workingHours}`,
    `الشحن المجاني للطلبات فوق: ${formatEGP(storeSettings.freeShippingThreshold)}`,
    storeSettings.announcementEnabled && storeSettings.announcementText
      ? `الإعلان والعرض الحالي في الشريط العلوي: ${storeSettings.announcementText}`
      : '',
    '',
    'روابط صفحات الموقع:',
    '- الرئيسية: /',
    '- المتجر الكامل: /shop',
    '- باقات تجهيز البيت: /packages',
    '- خدمات المعاينة والتركيب والصيانة: /services',
    '- تتبع الطلبات والفروع وتواصل معنا: /orders',
    '- إتمام الشراء: /checkout',
    '- سياسة الاستبدال والضمان والخصوصية: /policies',
    '',
    'الأقسام:',
    ...categories.map(
      (c) => `- ${c.name}: ${c.subtitle} | الرابط: /shop/${encodeURIComponent(c.id)}`
    ),
    '',
    `المنتجات المتاحة في المتجر (${products.length} منتج):`,
    ...products.map((p) => {
      const avail =
        !p.inStock || (typeof p.stockQuantity === 'number' && p.stockQuantity <= 0)
          ? 'نفدت الكمية'
          : typeof p.stockQuantity === 'number'
            ? `متوفر (${p.stockQuantity})`
            : 'متوفر';
      const discount =
        p.oldPrice && p.oldPrice > p.price
          ? ` (بدلاً من ${formatEGP(p.oldPrice)})`
          : '';
      const variants = p.variants?.length ? p.variants.join(' / ') : '';
      return `- [ID=${p.id}] ${p.name} | كود: ${p.sku} | القسم: ${p.categoryLabel} | السعر: ${formatEGP(p.price)}${discount} | الحالة: ${avail} | المواصفة: ${p.shortSpec} | الضمان: ${p.warranty}${variants ? ` | الخيارات: ${variants}` : ''} | الرابط: /product/${encodeURIComponent(p.id)}`;
    }),
  ];

  if (discountProducts.length > 0) {
    lines.push(
      '',
      `ملخص المنتجات التي عليها خصم حالي (${discountProducts.length}):`,
      ...discountProducts.map(
        (p) =>
          `- ${p.name}: ${formatEGP(p.price)} بدلاً من ${formatEGP(p.oldPrice ?? p.price)} | /product/${encodeURIComponent(p.id)}`
      )
    );
  }

  if (packages.length > 0) {
    lines.push(
      '',
      'باقات تجهيز البيت (/packages):',
      ...packages.map(
        (pkg) =>
          `- ${pkg.name} (${pkg.areaLabel}) | السعر: ${formatEGP(pkg.price)} بدلاً من ${formatEGP(pkg.regularPrice)} | يشمل: ${pkg.items.join('، ')} | الضمان: ${pkg.warranty}`
      )
    );
  }

  if (services.length > 0) {
    lines.push(
      '',
      'خدمات المعاينة والتركيب (/services):',
      ...services.map(
        (svc) =>
          `- ${svc.title} | المدة: ${svc.duration} | يبدأ من: ${formatEGP(svc.startingPrice)} | ${svc.summary}`
      )
    );
  }

  if (shippingRates.length > 0) {
    lines.push(
      '',
      'أسعار ومدة الشحن:',
      ...shippingRates.map(
        (r) =>
          `- ${r.governorate}: ${formatEGP(r.fee)} (مجاني فوق ${formatEGP(r.freeThreshold)}) | المدة: ${r.estimatedDays}`
      )
    );
  }

  if (branches.length > 0) {
    lines.push(
      '',
      'الفروع:',
      ...branches.map(
        (b) =>
          `- ${b.name} (${b.city}): ${b.address} | المواعيد: ${b.hours} | هاتف: ${b.phone}`
      )
    );
  }

  lines.push(
    '',
    'الأسئلة الشائعة:',
    ...STORE_FAQS.map((f) => `- س: ${f.question} | ج: ${f.answer}`)
  );

  // Keep under server context cap gracefully
  return lines.filter((line) => line !== undefined).join('\n').slice(0, 17500);
}
