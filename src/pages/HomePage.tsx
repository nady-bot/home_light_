import {
  ArrowLeft,
  Calculator,
  ChevronDown,
  CreditCard,
  Search,
  ShieldCheck,
  Truck,
  Wrench,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  HERO_IMAGE,
  SHOWROOM_IMAGE,
  STORE_FAQS,
  formatEGP,
  type CategoryInfo,
  type Product,
  type StoreSettings,
} from '../data/storeData';
import type { NavigateOptions, PageId } from '../types/navigation';
import { ProductCard } from '../components/ProductCard';
import { PWAInstallButton } from '../components/PWAInstallButton';

interface HomePageProps {
  categories: CategoryInfo[];
  products: Product[];
  wishlist: string[];
  storeSettings: StoreSettings;
  ratingSummaries?: Record<string, { avg: number; count: number }>;
  recentlyViewedIds?: string[];
  onToggleWishlist: (productId: string) => void;
  onNavigate: (page: PageId, options?: NavigateOptions) => void;
  onQuickAdd: (product: Product) => void;
}

export function HomePage({
  categories,
  products,
  wishlist,
  storeSettings,
  ratingSummaries,
  recentlyViewedIds = [],
  onToggleWishlist,
  onNavigate,
  onQuickAdd,
}: HomePageProps) {
  const [heroSearch, setHeroSearch] = useState('');
  const [heroImgError, setHeroImgError] = useState(false);
  const [showroomImgError, setShowroomImgError] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const featuredProducts = products.filter((p) => p.featured).slice(0, 6);
  const recentlyViewedProducts = recentlyViewedIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p))
    .slice(0, 4);
  const heroImageSrc = storeSettings.heroImage?.trim() || HERO_IMAGE;

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    onNavigate('shop', { category: 'all', searchQuery: heroSearch.trim() });
  };

  return (
    <div className="space-y-10 sm:space-y-16 pb-10 sm:pb-16">
      {/* 1. Storefront Hero Split + 4-Column Trust Strip */}
      <section className="mx-auto max-w-[1200px] px-3 sm:px-6 pt-4 sm:pt-12 space-y-5 sm:space-y-8">
        <PWAInstallButton variant="banner" className="sm:hidden" />
        <div className="grid grid-cols-1 gap-6 sm:gap-8 lg:grid-cols-12 lg:items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between gap-5 sm:gap-8 py-1 sm:py-2">
            <div className="space-y-3.5 sm:space-y-5">
              <p className="text-[11px] sm:text-xs font-medium text-amber-800">
                {storeSettings.storeName} · {storeSettings.tagline}
              </p>
              <h1 className="font-display text-[1.75rem] sm:text-4xl lg:text-[2.75rem] font-bold leading-[1.24] tracking-tight text-zinc-950 [text-wrap:balance]">
                {storeSettings.heroTitle}
              </h1>
              <p className="max-w-xl text-sm sm:text-base leading-relaxed text-zinc-600">
                {storeSettings.heroSubtitle}
              </p>

              <form
                onSubmit={handleSearchSubmit}
                className="flex flex-col sm:flex-row gap-2.5 pt-1 max-w-lg"
              >
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={heroSearch}
                    onChange={(e) => setHeroSearch(e.target.value)}
                    placeholder="ابحث عن سبوت، ثريا، دريل، مثبت جهد..."
                    aria-label="ابحث في منتجات هوم لايت"
                    className="h-11 w-full rounded-lg border border-zinc-300 bg-white pr-10 pl-4 text-base sm:text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-amber-700 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-zinc-900 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-amber-700 active:scale-[0.98] whitespace-nowrap shrink-0"
                >
                  بحث في المتجر
                </button>
              </form>
            </div>

            <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5 sm:gap-4 pt-1">
              <button
                type="button"
                onClick={() => onNavigate('shop', { category: 'all' })}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-amber-700 px-4 sm:px-6 py-2.5 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-amber-800 active:scale-[0.98] whitespace-nowrap shrink-0"
              >
                <span>تصفح المتجر</span>
                <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('packages')}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-zinc-300 bg-white px-4 sm:px-6 py-2.5 text-xs sm:text-sm font-semibold text-zinc-900 transition-colors hover:border-zinc-400 hover:bg-zinc-50 active:scale-[0.98] whitespace-nowrap shrink-0"
              >
                <span>باقات تجهيز البيت</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full min-h-[200px] sm:min-h-[280px] overflow-hidden rounded-2xl border border-zinc-200 bg-[#F2F1ED]">
              {heroImgError ? (
                <div className="flex h-full w-full items-center justify-center p-8 text-center text-sm text-zinc-600">
                  إضاءة معمارية وأجهزة منزلية حديثة من هوم لايت
                </div>
              ) : (
                <img
                  src={heroImageSrc}
                  alt={`واجهة ${storeSettings.storeName} للإضاءة المعمارية والأجهزة المنزلية`}
                  loading="eager"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgError(true)}
                  className="aspect-video w-full object-cover lg:aspect-auto lg:h-full"
                />
              )}
            </div>
          </div>
        </div>

        {/* 4-Column Trust Strip Below Hero (2x2 compact on mobile) */}
        <div className="grid grid-cols-2 gap-x-3 gap-y-4 border-y border-zinc-200 py-4 sm:py-6 lg:grid-cols-4">
          <div className="flex items-start gap-2.5 sm:gap-3">
            <ShieldCheck className="mt-0.5 h-4 w-4 sm:h-5 sm:w-5 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <h2 className="text-xs sm:text-sm font-semibold text-zinc-950">ضمان استبدال معتمد</h2>
              <p className="mt-0.5 text-[11px] sm:text-xs text-zinc-600 leading-snug">حتى 5 سنوات للمفاتيح و3 للإضاءة</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 sm:gap-3">
            <Truck className="mt-0.5 h-4 w-4 sm:h-5 sm:w-5 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <h2 className="text-xs sm:text-sm font-semibold text-zinc-950">شحن لجميع المحافظات</h2>
              <p className="mt-0.5 text-[11px] sm:text-xs text-zinc-600 leading-snug tabular-nums">
                مجاني فوق {formatEGP(storeSettings.freeShippingThreshold)}
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 sm:gap-3">
            <Wrench className="mt-0.5 h-4 w-4 sm:h-5 sm:w-5 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <h2 className="text-xs sm:text-sm font-semibold text-zinc-950">معاينة وتركيب احترافي</h2>
              <p className="mt-0.5 text-[11px] sm:text-xs text-zinc-600 leading-snug">مهندسون لتوزيع الإضاءة والأحمال</p>
            </div>
          </div>

          <div className="flex items-start gap-2.5 sm:gap-3">
            <CreditCard className="mt-0.5 h-4 w-4 sm:h-5 sm:w-5 shrink-0 text-amber-700" aria-hidden="true" />
            <div>
              <h2 className="text-xs sm:text-sm font-semibold text-zinc-950">مرونة كاملة في السداد</h2>
              <p className="mt-0.5 text-[11px] sm:text-xs text-zinc-600 leading-snug">عند الاستلام أو بالبطاقة</p>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Categories Grid */}
      <section className="mx-auto max-w-[1200px] px-3 sm:px-6 space-y-4 sm:space-y-6">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] sm:text-xs font-medium text-zinc-500">الأقسام الرئيسية</p>
            <h2 className="font-display text-xl sm:text-3xl font-bold text-zinc-950">
              تصفح حسب احتياج منزلك
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('shop', { category: 'all' })}
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-amber-800 hover:text-amber-900 whitespace-nowrap shrink-0"
          >
            <span>عرض الكل</span>
            <ArrowLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
          {categories.map((category) => (
            <button
              key={category.id}
              type="button"
              onClick={() => onNavigate('shop', { category: category.id })}
              className="group text-right overflow-hidden rounded-xl border border-zinc-200 bg-white transition-transform duration-200 hover:-translate-y-0.5 active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-[#F2F1ED]">
                <img
                  src={category.image}
                  alt={category.alt}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-3 sm:p-4 space-y-0.5 sm:space-y-1">
                <h3 className="font-display text-sm sm:text-base font-bold text-zinc-950 group-hover:text-amber-800 transition-colors leading-snug">
                  {category.name}
                </h3>
                <p className="text-[11px] sm:text-xs leading-relaxed text-zinc-600 line-clamp-2">
                  {category.subtitle}
                </p>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 3. Featured Collection (3 Columns Desktop / 2 Mobile & Tablet) */}
      <section className="mx-auto max-w-[1200px] px-3 sm:px-6 space-y-4 sm:space-y-6">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-[11px] sm:text-xs font-medium text-zinc-500">الأكثر اختياراً للبيوت الحديثة</p>
            <h2 className="font-display text-xl sm:text-3xl font-bold text-zinc-950">
              مختارات هوم لايت
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('shop', { category: 'all' })}
            className="inline-flex items-center gap-1 text-xs sm:text-sm font-semibold text-amber-800 hover:text-amber-900 whitespace-nowrap shrink-0"
          >
            <span className="tabular-nums">الكل ({products.length})</span>
            <ArrowLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3">
          {featuredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              isWishlisted={wishlist.includes(product.id)}
              whatsappNumber={storeSettings.whatsappNumber}
              ratingSummary={ratingSummaries?.[product.id]}
              onToggleWishlist={onToggleWishlist}
              onSelectProduct={(id) => onNavigate('product', { productId: id })}
              onQuickAdd={onQuickAdd}
            />
          ))}
        </div>
      </section>

      {/* Recently Viewed Strip (localStorage-backed) */}
      {recentlyViewedProducts.length > 0 && (
        <section className="mx-auto max-w-[1200px] px-3 sm:px-6 space-y-4 sm:space-y-5">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[11px] sm:text-xs font-medium text-zinc-500">تصفحك الأخير</p>
              <h2 className="font-display text-lg sm:text-2xl font-bold text-zinc-950">
                منتجات شاهدتها مؤخراً
              </h2>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
            {recentlyViewedProducts.map((product) => (
              <ProductCard
                key={`recent-${product.id}`}
                product={product}
                isWishlisted={wishlist.includes(product.id)}
                whatsappNumber={storeSettings.whatsappNumber}
                ratingSummary={ratingSummaries?.[product.id]}
                onToggleWishlist={onToggleWishlist}
                onSelectProduct={(id) => onNavigate('product', { productId: id })}
                onQuickAdd={onQuickAdd}
              />
            ))}
          </div>
        </section>
      )}

      {/* Interactive Room Lighting Calculator Callout */}
      <section className="mx-auto max-w-[1200px] px-3 sm:px-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-amber-200 bg-amber-50/70 p-5 sm:p-8">
          <div className="space-y-1.5 max-w-xl">
            <p className="text-[11px] sm:text-xs font-semibold text-amber-800 flex items-center gap-1.5">
              <Calculator className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>أداة مجانية ذكية</span>
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-zinc-950">
              مش متأكد غرفتك تحتاج كام سبوت أو كام وات؟
            </h2>
            <p className="text-xs sm:text-sm text-zinc-700 leading-relaxed">
              احسب إضاءة غرفتك بالمساحة ودرجة اللون في ثوانٍ، واحصل على ترشيح جاهز من منتجات هوم لايت تقدر تضيفه للسلة بضغطة واحدة.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('calculator')}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-zinc-900 px-6 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-amber-700 transition-colors whitespace-nowrap shrink-0"
          >
            <span>احسب إضاءة غرفتك</span>
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* 4. Showroom & Services Split Showcase */}
      <section className="mx-auto max-w-[1200px] px-3 sm:px-6">
        <div className="grid grid-cols-1 gap-0 sm:gap-8 overflow-hidden rounded-2xl border border-zinc-200 bg-white lg:grid-cols-12 lg:items-stretch">
          <div className="lg:col-span-7 bg-[#F2F1ED]">
            {showroomImgError ? (
              <div className="flex h-full min-h-[260px] items-center justify-center p-8 text-sm text-zinc-600">
                معرض هوم لايت للإضاءة الحديثة — البصراط - أول شارع المحطة
              </div>
            ) : (
              <img
                src={SHOWROOM_IMAGE}
                alt="صالة عرض هوم لايت للإضاءة والأجهزة الكهربائية المنزلية"
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                onError={() => setShowroomImgError(true)}
                className="aspect-video w-full object-cover lg:aspect-auto lg:h-full"
              />
            )}
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between gap-5 p-5 sm:p-10">
            <div className="space-y-3 sm:space-y-4">
              <p className="text-[11px] sm:text-xs font-medium text-amber-800">
                استشارة وتنفيذ متكامل
              </p>
              <h2 className="font-display text-xl sm:text-3xl font-bold leading-snug text-zinc-950 [text-wrap:balance]">
                من مخطط الإضاءة حتى التركيب وتشغيل الأجهزة
              </h2>
              <p className="text-xs sm:text-sm leading-relaxed text-zinc-600">
                تبدأ راحتك باختيار الأحمال الصحيحة ودرجة الإضاءة المناسبة لكل
                غرفة. احجز زيارة معاينة مع مهندسي هوم لايت أو زر أقرب صالة عرض
                لتجربة المنتجات على الطبيعة قبل الشراء.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={() => onNavigate('services')}
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-zinc-900 px-4 sm:px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-amber-700 active:scale-[0.98] whitespace-nowrap shrink-0"
              >
                احجز خدمة معاينة أو تركيب
              </button>
              <button
                type="button"
                onClick={() => onNavigate('contact')}
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-zinc-300 bg-white px-4 sm:px-5 py-2.5 text-xs font-semibold text-zinc-900 transition-colors hover:bg-zinc-50 active:scale-[0.98] whitespace-nowrap shrink-0"
              >
                عناوين الفروع
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Frequently Asked Questions (FAQ) */}
      <section className="mx-auto max-w-[1200px] px-3 sm:px-6 space-y-4 sm:space-y-6">
        <div className="space-y-0.5 sm:space-y-1">
          <p className="text-[11px] sm:text-xs font-medium text-zinc-500">إجابات سريعة</p>
          <h2 className="font-display text-xl sm:text-3xl font-bold text-zinc-950">
            الأسئلة الشائعة
          </h2>
        </div>

        <div className="divide-y divide-zinc-200 overflow-hidden rounded-2xl border border-zinc-200 bg-white">
          {STORE_FAQS.map((faq, idx) => {
            const isOpen = openFaqIndex === idx;
            return (
              <div key={faq.question}>
                <button
                  type="button"
                  onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 px-4 sm:px-6 py-3.5 sm:py-4 text-right text-xs sm:text-sm font-semibold text-zinc-950 hover:bg-zinc-50 transition-colors"
                >
                  <span>{faq.question}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-zinc-500 transition-transform duration-200 ${
                      isOpen ? 'rotate-180 text-amber-700' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <p className="px-6 pb-5 text-sm leading-relaxed text-zinc-600">
                    {faq.answer}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
