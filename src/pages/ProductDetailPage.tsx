import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  MessageCircle,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  formatEGP,
  type Product,
  type ProductReview,
} from '../data/storeData';
import {
  buildProductAbsoluteUrl,
  buildProductInquiryWhatsAppUrl,
  buildProductShareText,
  shareOrCopyProduct,
} from '../lib/productLinks';
import {
  fetchApprovedReviewsForProduct,
  submitProductReview,
} from '../lib/firestoreStore';
import { trackStoreMetric } from '../lib/siteAnalytics';
import type { NavigateOptions, PageId } from '../types/navigation';
import { ProductVisual } from '../components/ProductVisual';
import { ProductCard } from '../components/ProductCard';

interface ProductDetailPageProps {
  products: Product[];
  productId: string;
  wishlist: string[];
  whatsappNumber: string;
  ratingSummaries?: Record<string, { avg: number; count: number }>;
  recentlyViewedIds?: string[];
  onToggleWishlist: (productId: string) => void;
  onAddToCart: (product: Product, variant: string, quantity: number) => void;
  onNavigate: (page: PageId, options?: NavigateOptions) => void;
  onQuickAdd: (product: Product) => void;
}

export function ProductDetailPage({
  products,
  productId,
  wishlist,
  whatsappNumber,
  ratingSummaries,
  recentlyViewedIds = [],
  onToggleWishlist,
  onAddToCart,
  onNavigate,
  onQuickAdd,
}: ProductDetailPageProps) {
  const product = products.find((p) => p.id === productId) ?? products[0];
  const [selectedVariant, setSelectedVariant] = useState(
    product?.variants?.[0] ?? 'قياسي'
  );
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxZoomed, setLightboxZoomed] = useState(false);

  // Customer Reviews state
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [loadingReviews, setLoadingReviews] = useState(false);
  const [reviewAuthor, setReviewAuthor] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const [reviewMessage, setReviewMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const galleryList = useMemo(() => {
    if (!product) return [];
    const primary =
      product.visual.type === 'photo'
        ? product.visual.src
        : '/src/assets/images/homelite_cat_lighting_1797575638872.jpg';
    const extras = (product.galleryImages ?? []).filter(
      (img) => Boolean(img) && img !== primary
    );
    return Array.from(new Set([primary, ...extras])).slice(0, 5);
  }, [product]);

  useEffect(() => {
    if (product) {
      setSelectedVariant(product.variants[0] ?? 'قياسي');
      setQuantity(1);
      setAddedFeedback(false);
      setActiveImageIndex(0);
      setLightboxOpen(false);
      setLightboxZoomed(false);
      setReviewMessage(null);
      setLoadingReviews(true);
      fetchApprovedReviewsForProduct(product.id)
        .then((items) => setReviews(items))
        .catch(() => setReviews([]))
        .finally(() => setLoadingReviews(false));
    }
  }, [product]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxOpen(false);
        setLightboxZoomed(false);
      } else if (e.key === 'ArrowLeft' && galleryList.length > 1) {
        setActiveImageIndex((idx) => (idx + 1) % galleryList.length);
        setLightboxZoomed(false);
      } else if (e.key === 'ArrowRight' && galleryList.length > 1) {
        setActiveImageIndex((idx) => (idx - 1 + galleryList.length) % galleryList.length);
        setLightboxZoomed(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen, galleryList.length]);

  if (!product) {
    return null;
  }

  const maxStock =
    typeof product.stockQuantity === 'number' ? product.stockQuantity : undefined;
  const isAvailable =
    product.inStock && (maxStock === undefined || maxStock > 0);
  const lowStock = isAvailable && maxStock !== undefined && maxStock <= 5;
  const discountPercent =
    product.oldPrice && product.oldPrice > product.price
      ? Math.round(((product.oldPrice - product.price) / product.oldPrice) * 100)
      : 0;

  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : null;

  const relatedProducts = products
    .filter((p) => p.category === product.category && p.id !== product.id)
    .slice(0, 3);

  const isWishlisted = wishlist.includes(product.id);
  const currentVisual =
    activeImageIndex === 0
      ? product.visual
      : { type: 'photo' as const, src: galleryList[activeImageIndex] ?? '' };

  const productUrl = buildProductAbsoluteUrl(product.id);
  const whatsappInquiryUrl = buildProductInquiryWhatsAppUrl(
    whatsappNumber,
    product,
    selectedVariant
  );
  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(
    buildProductShareText(product)
  )}`;

  const handleAdd = () => {
    if (!isAvailable) return;
    onAddToCart(product, selectedVariant, quantity);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1800);
  };

  const handleCopyShareLink = async () => {
    const result = await shareOrCopyProduct(product);
    if (result === 'copied') {
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } else if (result === 'failed') {
      try {
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(productUrl);
          setCopiedLink(true);
          window.setTimeout(() => setCopiedLink(false), 2000);
        }
      } catch {
        // ignore clipboard errors in restricted contexts
      }
    }
  };

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (reviewAuthor.trim().length < 2 || reviewComment.trim().length < 3) {
      setReviewMessage({
        type: 'error',
        text: 'يرجى كتابة الاسم وتعليق قصير لا يقل عن 3 أحرف.',
      });
      return;
    }
    setSubmittingReview(true);
    setReviewMessage(null);
    try {
      await submitProductReview({
        productId: product.id,
        productName: product.name,
        authorName: reviewAuthor.trim(),
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      setReviewAuthor('');
      setReviewRating(5);
      setReviewComment('');
      setReviewMessage({
        type: 'success',
        text: 'شكراً لك! تم استلام تقييمك وسيظهر بعد مراجعة الإدارة.',
      });
    } catch {
      setReviewMessage({
        type: 'error',
        text: 'تعذر إرسال التقييم حالياً، يرجى المحاولة لاحقاً.',
      });
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] px-3 sm:px-6 py-5 sm:py-10 pb-28 sm:pb-16 space-y-8 sm:space-y-14">
      {/* Breadcrumb & Share Actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="hover:text-zinc-950 transition-colors"
          >
            الرئيسية
          </button>
          <span aria-hidden="true">/</span>
          <button
            type="button"
            onClick={() => onNavigate('shop', { category: product.category })}
            className="hover:text-zinc-950 transition-colors"
          >
            {product.categoryLabel}
          </button>
          <span aria-hidden="true">/</span>
          <span className="font-medium text-zinc-900 truncate max-w-xs">
            {product.name}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <a
            href={whatsappShareUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors"
          >
            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>مشاركة واتساب</span>
          </a>

          <button
            type="button"
            onClick={handleCopyShareLink}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 transition-colors"
          >
            {copiedLink ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                <span className="text-emerald-800">تم نسخ الرابط</span>
              </>
            ) : (
              <>
                <Share2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>مشاركة / نسخ الرابط</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 2-Column Sticky Gallery + Contiguous Purchase Module */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-7 lg:sticky lg:top-24 space-y-4">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-zinc-200 bg-[#F2F1ED] group">
            <button
              type="button"
              onClick={() => {
                setLightboxZoomed(false);
                setLightboxOpen(true);
              }}
              aria-label={`تكبير صورة ${product.name}`}
              className="h-full w-full block cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-700"
            >
              <ProductVisual visual={currentVisual} alt={product.name} eager />
            </button>
            <button
              type="button"
              onClick={() => {
                setLightboxZoomed(false);
                setLightboxOpen(true);
              }}
              aria-label="فتح الصورة بالحجم الكامل"
              className="absolute bottom-3 left-3 inline-flex items-center gap-1.5 rounded-lg border border-zinc-200/90 bg-white/90 px-2.5 py-1.5 text-[11px] font-semibold text-zinc-800 backdrop-blur-xs hover:bg-white shadow-xs"
            >
              <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>تكبير</span>
            </button>
            {discountPercent > 0 && (
              <span className="absolute top-4 right-4 rounded-md bg-amber-700 px-2.5 py-1 text-xs font-bold text-white tabular-nums shadow-sm pointer-events-none">
                وفر {discountPercent}%
              </span>
            )}
          </div>

          {galleryList.length > 1 && (
            <div className="grid grid-cols-5 gap-2.5">
              {galleryList.map((imgSrc, idx) => {
                const active = activeImageIndex === idx;
                return (
                  <button
                    key={`${imgSrc}-${idx}`}
                    type="button"
                    onClick={() => setActiveImageIndex(idx)}
                    aria-label={`عرض الصورة ${idx + 1}`}
                    className={`aspect-[4/3] overflow-hidden rounded-xl border-2 bg-[#F2F1ED] transition-all ${
                      active
                        ? 'border-amber-700 ring-2 ring-amber-700/20'
                        : 'border-zinc-200 opacity-75 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={imgSrc}
                      alt={`${product.name} - صورة ${idx + 1}`}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={() => onNavigate('shop', { category: product.category })}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-600 hover:text-zinc-950"
          >
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            <span>العودة إلى قسم {product.categoryLabel}</span>
          </button>
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 space-y-6">
          <div className="space-y-3 border-b border-zinc-100 pb-5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
              <span>{product.categoryLabel}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{product.sku}</span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  isAvailable
                    ? 'text-emerald-700 font-medium tabular-nums'
                    : 'text-red-700 font-medium'
                }
              >
                {!isAvailable
                  ? 'غير متوفر مؤقتاً'
                  : maxStock !== undefined
                    ? `متوفر (${maxStock} قطعة)`
                    : 'متوفر للتوصيل الفوري'}
              </span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold leading-snug text-zinc-950 [text-wrap:balance]">
              {product.name}
            </h1>

            {avgRating && (
              <div className="flex items-center gap-1.5 text-xs text-zinc-600">
                <Star className="h-4 w-4 fill-amber-500 text-amber-500" aria-hidden="true" />
                <span className="font-bold text-zinc-950 tabular-nums">{avgRating}</span>
                <span className="tabular-nums">({reviews.length} تقييم)</span>
              </div>
            )}

            <div className="flex items-baseline gap-3 pt-1">
              <span className="text-2xl font-bold text-zinc-950 tabular-nums">
                {formatEGP(product.price)}
              </span>
              {product.oldPrice && (
                <span className="text-sm text-zinc-400 line-through tabular-nums">
                  {formatEGP(product.oldPrice)}
                </span>
              )}
              {discountPercent > 0 && (
                <span className="text-xs font-semibold text-amber-800 tabular-nums">
                  خصم {discountPercent}%
                </span>
              )}
            </div>

            {lowStock && (
              <p className="text-xs font-semibold text-amber-800 tabular-nums">
                باقي {maxStock} قطع فقط في المخزون — اطلب الآن قبل النفاد.
              </p>
            )}
          </div>

          <p className="text-sm leading-relaxed text-zinc-600">
            {product.description}
          </p>

          {/* Variant Selector */}
          <div className="space-y-2.5">
            <p className="text-xs font-semibold text-zinc-800">
              اختر المواصفة أو اللون:
            </p>
            <div className="flex flex-wrap gap-2">
              {product.variants.map((variant) => {
                const active = selectedVariant === variant;
                return (
                  <button
                    key={variant}
                    type="button"
                    onClick={() => setSelectedVariant(variant)}
                    className={`min-h-[40px] rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'border-amber-700 bg-amber-50 text-amber-900 font-semibold'
                        : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400'
                    }`}
                  >
                    {variant}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quantity + Primary Add to Cart + Wishlist */}
          <div className="space-y-2.5 pt-1">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex h-11 items-center rounded-lg border border-zinc-300 bg-white">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="تقليل الكمية"
                  className="inline-flex h-full w-10 items-center justify-center text-zinc-700 hover:bg-zinc-100 rounded-r-lg"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>
                <span className="w-10 text-center text-sm font-semibold tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  disabled={!isAvailable || (maxStock !== undefined && quantity >= maxStock)}
                  onClick={() =>
                    setQuantity((q) =>
                      maxStock !== undefined ? Math.min(maxStock, q + 1) : q + 1
                    )
                  }
                  aria-label="زيادة الكمية"
                  className="inline-flex h-full w-10 items-center justify-center text-zinc-700 hover:bg-zinc-100 rounded-l-lg disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                disabled={!isAvailable}
                onClick={handleAdd}
                className={`flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg px-6 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap ${
                  !isAvailable
                    ? 'cursor-not-allowed bg-zinc-200 text-zinc-500'
                    : addedFeedback
                      ? 'bg-emerald-700 text-white'
                      : 'bg-zinc-900 text-white hover:bg-amber-700'
                }`}
              >
                {addedFeedback ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>تمت الإضافة للسلة</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                    <span>{isAvailable ? 'أضف إلى السلة' : 'غير متوفر حالياً'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                aria-label={isWishlisted ? 'إزالة من المفضلة' : 'حفظ في المفضلة'}
                className={`inline-flex h-11 w-11 items-center justify-center rounded-lg border transition-colors ${
                  isWishlisted
                    ? 'border-amber-700 bg-amber-50 text-amber-800'
                    : 'border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50'
                }`}
              >
                <Heart
                  className={`h-4 w-4 ${isWishlisted ? 'fill-current' : ''}`}
                  aria-hidden="true"
                />
              </button>
            </div>

            <a
              href={whatsappInquiryUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackStoreMetric('whatsappClicks')}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>استفسر عن المنتج عبر واتساب</span>
            </a>
          </div>

          <div className="space-y-2 border-t border-zinc-100 pt-4 text-xs text-zinc-600">
            <div className="flex items-center gap-2">
              <ShieldCheck
                className="h-4 w-4 text-amber-700 shrink-0"
                aria-hidden="true"
              />
              <span>{product.warranty} ضد عيوب الصناعة · استبدال 14 يوم</span>
            </div>
            <div className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-amber-700 shrink-0" aria-hidden="true" />
              <span>شحن سريع خلال 24–72 ساعة لجميع محافظات مصر</span>
            </div>
          </div>

          {/* Technical Specifications Table */}
          <div className="border-t border-zinc-200 pt-5 space-y-3">
            <h2 className="text-sm font-bold text-zinc-950">المواصفات الفنية</h2>
            <dl className="divide-y divide-zinc-100 text-xs">
              {product.specs.map((spec) => (
                <div
                  key={spec.label}
                  className="flex items-center justify-between gap-4 py-2.5"
                >
                  <dt className="text-zinc-500">{spec.label}</dt>
                  <dd className="font-semibold text-zinc-900 tabular-nums text-left">
                    {spec.value}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </div>

      {/* Customer Reviews Section */}
      <section className="border-t border-zinc-200 pt-10 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-2xl font-bold text-zinc-950">
              آراء العملاء ({reviews.length})
            </h2>
            {avgRating && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-bold text-amber-900 tabular-nums">
                <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" aria-hidden="true" />
                {avgRating} / 5
              </span>
            )}
          </div>

          {loadingReviews ? (
            <p className="text-sm text-zinc-500 py-4">جارٍ تحميل التقييمات...</p>
          ) : reviews.length === 0 ? (
            <div className="rounded-xl border border-zinc-200 bg-white p-6 text-sm text-zinc-600">
              لا توجد تقييمات معتمدة لهذا المنتج بعد. كن أول من يشارك تجربته!
            </div>
          ) : (
            <div className="space-y-3">
              {reviews.map((rev) => (
                <article
                  key={rev.id}
                  className="rounded-xl border border-zinc-200 bg-white p-5 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-zinc-950">
                        {rev.authorName}
                      </span>
                      <div className="flex items-center gap-0.5" aria-label={`${rev.rating} من 5`}>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`h-3.5 w-3.5 ${
                              star <= rev.rating
                                ? 'fill-amber-500 text-amber-500'
                                : 'text-zinc-300'
                            }`}
                            aria-hidden="true"
                          />
                        ))}
                      </div>
                    </div>
                    <span className="text-[11px] text-zinc-500 tabular-nums">
                      {rev.createdAt}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-zinc-700">{rev.comment}</p>
                </article>
              ))}
            </div>
          )}
        </div>

        <form
          onSubmit={handleReviewSubmit}
          className="lg:col-span-5 rounded-2xl border border-zinc-200 bg-white p-6 space-y-4 h-fit"
        >
          <h3 className="font-display text-lg font-bold text-zinc-950">
            أضف تقييمك للمنتج
          </h3>

          <label className="block space-y-1.5 text-xs font-semibold text-zinc-800">
            <span>الاسم</span>
            <input
              type="text"
              value={reviewAuthor}
              onChange={(e) => setReviewAuthor(e.target.value)}
              placeholder="مثال: أحمد علي"
              maxLength={80}
              className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-base sm:text-sm font-normal text-zinc-900 focus:border-amber-700 focus:outline-none"
            />
          </label>

          <div className="space-y-1.5 text-xs font-semibold text-zinc-800">
            <span>التقييم</span>
            <div className="flex items-center gap-1.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setReviewRating(star)}
                  aria-label={`تقييم ${star} نجوم`}
                  className="p-1"
                >
                  <Star
                    className={`h-6 w-6 transition-colors ${
                      star <= reviewRating
                        ? 'fill-amber-500 text-amber-500'
                        : 'text-zinc-300 hover:text-amber-400'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>
          </div>

          <label className="block space-y-1.5 text-xs font-semibold text-zinc-800">
            <span>رأيك في المنتج</span>
            <textarea
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              rows={3}
              maxLength={600}
              placeholder="شارك تجربتك مع الجودة والإضاءة والتوصيل..."
              className="w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] p-3 text-base sm:text-sm font-normal text-zinc-900 focus:border-amber-700 focus:outline-none"
            />
          </label>

          {reviewMessage && (
            <p
              className={`rounded-lg px-3 py-2 text-xs font-medium ${
                reviewMessage.type === 'success'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-red-50 text-red-700 border border-red-200'
              }`}
            >
              {reviewMessage.text}
            </p>
          )}

          <button
            type="submit"
            disabled={submittingReview}
            className="w-full min-h-[42px] rounded-lg bg-zinc-900 px-5 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60 transition-colors"
          >
            {submittingReview ? 'جارٍ الإرسال...' : 'إرسال التقييم'}
          </button>
        </form>
      </section>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="border-t border-zinc-200 pt-10 space-y-6">
          <h2 className="font-display text-2xl font-bold text-zinc-950">
            منتجات مشابهة قد تهمك
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3">
            {relatedProducts.map((rel) => (
              <ProductCard
                key={rel.id}
                product={rel}
                isWishlisted={wishlist.includes(rel.id)}
                whatsappNumber={whatsappNumber}
                ratingSummary={ratingSummaries?.[rel.id]}
                onToggleWishlist={onToggleWishlist}
                onSelectProduct={(id) => onNavigate('product', { productId: id })}
                onQuickAdd={onQuickAdd}
              />
            ))}
          </div>
        </section>
      )}

      {/* Recently Viewed excluding current product */}
      {(() => {
        const recent = recentlyViewedIds
          .filter((id) => id !== product.id)
          .map((id) => products.find((p) => p.id === id))
          .filter((p): p is Product => Boolean(p))
          .slice(0, 4);
        if (recent.length === 0) return null;
        return (
          <section className="border-t border-zinc-200 pt-8 space-y-5">
            <h2 className="font-display text-xl sm:text-2xl font-bold text-zinc-950">
              منتجات شاهدتها مؤخراً
            </h2>
            <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
              {recent.map((item) => (
                <ProductCard
                  key={`pdp-recent-${item.id}`}
                  product={item}
                  isWishlisted={wishlist.includes(item.id)}
                  whatsappNumber={whatsappNumber}
                  ratingSummary={ratingSummaries?.[item.id]}
                  onToggleWishlist={onToggleWishlist}
                  onSelectProduct={(id) => onNavigate('product', { productId: id })}
                  onQuickAdd={onQuickAdd}
                />
              ))}
            </div>
          </section>
        );
      })()}

      {/* Full-Screen Zoomable Lightbox Modal */}
      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`معاينة صورة ${product.name}`}
          className="fixed inset-0 z-50 flex flex-col bg-black/95 text-white"
          onClick={() => {
            setLightboxOpen(false);
            setLightboxZoomed(false);
          }}
        >
          <div
            className="flex items-center justify-between gap-3 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] border-b border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{product.name}</p>
              {galleryList.length > 1 && (
                <p className="text-[11px] text-zinc-400 tabular-nums">
                  صورة {activeImageIndex + 1} من {galleryList.length}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setLightboxZoomed((z) => !z)}
                aria-label={lightboxZoomed ? 'تصغير الصورة' : 'تكبير الصورة'}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white hover:bg-white/20"
              >
                {lightboxZoomed ? (
                  <ZoomOut className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <ZoomIn className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setLightboxOpen(false);
                  setLightboxZoomed(false);
                }}
                aria-label="إغلاق المعاينة"
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white hover:bg-white/20"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div
            className="relative flex-1 overflow-auto flex items-center justify-center p-4"
            onClick={(e) => e.stopPropagation()}
          >
            {galleryList.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setActiveImageIndex((idx) => (idx - 1 + galleryList.length) % galleryList.length);
                    setLightboxZoomed(false);
                  }}
                  aria-label="الصورة السابقة"
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/60 text-white hover:bg-black/80"
                >
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveImageIndex((idx) => (idx + 1) % galleryList.length);
                    setLightboxZoomed(false);
                  }}
                  aria-label="الصورة التالية"
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/60 text-white hover:bg-black/80"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>
              </>
            )}

            <img
              src={galleryList[activeImageIndex] ?? ''}
              alt={product.name}
              onClick={() => setLightboxZoomed((z) => !z)}
              referrerPolicy="no-referrer"
              className={`rounded-xl object-contain transition-transform duration-200 select-none ${
                lightboxZoomed
                  ? 'max-h-none w-[180%] max-w-none cursor-zoom-out'
                  : 'max-h-[82vh] max-w-full cursor-zoom-in'
              }`}
            />
          </div>
        </div>
      )}

      {/* Compact Sticky Mobile Buy Bar */}
      <div className="fixed bottom-0 inset-x-0 z-30 flex items-center justify-between gap-2.5 border-t border-zinc-200 bg-white/95 px-3 pt-2.5 pb-[max(0.625rem,env(safe-area-inset-bottom))] backdrop-blur-md lg:hidden">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-medium text-zinc-700">
            {product.name}
          </p>
          <p className="text-sm font-bold text-zinc-950 tabular-nums">
            {formatEGP(product.price)}
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <a
            href={whatsappInquiryUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackStoreMetric('whatsappClicks')}
            aria-label={`استفسر عن ${product.name} عبر واتساب`}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 active:scale-95"
          >
            <MessageCircle className="h-[18px] w-[18px]" aria-hidden="true" />
          </a>
          <button
            type="button"
            disabled={!isAvailable}
            onClick={handleAdd}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white active:scale-[0.98] whitespace-nowrap shrink-0 disabled:opacity-50"
          >
            <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isAvailable ? 'أضف للسلة' : 'غير متوفر'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
