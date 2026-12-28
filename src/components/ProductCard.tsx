import { Check, Heart, MessageCircle, Plus, Share2, Star } from 'lucide-react';
import { useState } from 'react';
import {
  STORE_WHATSAPP_NUMBER,
  formatEGP,
  type Product,
} from '../data/storeData';
import {
  buildProductInquiryWhatsAppUrl,
  shareOrCopyProduct,
} from '../lib/productLinks';
import { trackStoreMetric } from '../lib/siteAnalytics';
import { ProductVisual } from './ProductVisual';

interface ProductCardProps {
  product: Product;
  isWishlisted: boolean;
  whatsappNumber?: string;
  ratingSummary?: { avg: number; count: number };
  onToggleWishlist: (productId: string) => void;
  onSelectProduct: (productId: string) => void;
  onQuickAdd: (product: Product) => void;
}

export function ProductCard({
  product,
  isWishlisted,
  whatsappNumber = STORE_WHATSAPP_NUMBER,
  ratingSummary,
  onToggleWishlist,
  onSelectProduct,
  onQuickAdd,
}: ProductCardProps) {
  const [shareState, setShareState] = useState<'idle' | 'copied'>('idle');

  const isAvailable =
    product.inStock &&
    (product.stockQuantity === undefined || product.stockQuantity > 0);
  const lowStock =
    isAvailable &&
    typeof product.stockQuantity === 'number' &&
    product.stockQuantity <= 5;
  const discountPercent =
    product.oldPrice && product.oldPrice > product.price
      ? Math.round(((product.oldPrice - product.price) / product.oldPrice) * 100)
      : 0;

  const whatsappUrl = buildProductInquiryWhatsAppUrl(whatsappNumber, product);

  const handleShare = async () => {
    const result = await shareOrCopyProduct(product);
    if (result === 'copied') {
      setShareState('copied');
      window.setTimeout(() => setShareState('idle'), 2000);
    }
  };

  return (
    <article className="group flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white transition-transform duration-200 ease-out hover:-translate-y-0.5">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F2F1ED]">
        <button
          type="button"
          onClick={() => onSelectProduct(product.id)}
          aria-label={`عرض تفاصيل ${product.name}`}
          className="h-full w-full block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-amber-700"
        >
          <ProductVisual
            visual={product.visual}
            alt={product.name}
            className="transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </button>

        {discountPercent > 0 && (
          <span className="absolute top-2 right-2 sm:top-3 sm:right-3 rounded-md bg-amber-700 px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-[11px] font-bold text-white tabular-nums shadow-sm">
            وفر {discountPercent}%
          </span>
        )}

        <div className="absolute top-2 left-2 sm:top-3 sm:left-3 flex flex-col gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={() => onToggleWishlist(product.id)}
            aria-label={isWishlisted ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
            title={isWishlisted ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
            className={`inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border backdrop-blur-xs transition-colors ${
              isWishlisted
                ? 'border-amber-700 bg-amber-700 text-white'
                : 'border-zinc-200/90 bg-white/90 text-zinc-700 hover:bg-white hover:text-zinc-950'
            }`}
          >
            <Heart
              className={`h-3.5 w-3.5 sm:h-4 sm:w-4 ${isWishlisted ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={handleShare}
            aria-label={`مشاركة رابط ${product.name}`}
            title={shareState === 'copied' ? 'تم نسخ رابط المنتج' : 'مشاركة رابط المنتج'}
            className={`inline-flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg border backdrop-blur-xs transition-colors ${
              shareState === 'copied'
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-zinc-200/90 bg-white/90 text-zinc-700 hover:bg-white hover:text-zinc-950'
            }`}
          >
            {shareState === 'copied' ? (
              <Check className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            ) : (
              <Share2 className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-3 sm:p-5">
        <div className="space-y-1.5 sm:space-y-2">
          <div className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs text-zinc-500">
            <span className="truncate">{product.categoryLabel}</span>
            <span className="hidden sm:inline" aria-hidden="true">·</span>
            <span className="hidden sm:inline truncate">{product.shortSpec}</span>
          </div>

          <button
            type="button"
            onClick={() => onSelectProduct(product.id)}
            className="text-right text-[13px] sm:text-base font-semibold leading-snug text-zinc-950 transition-colors hover:text-amber-800 line-clamp-2 min-h-[2.6em] sm:min-h-0"
          >
            {product.name}
          </button>

          {ratingSummary && ratingSummary.count > 0 && (
            <div className="flex items-center gap-1 text-[11px] sm:text-xs text-zinc-600">
              <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500 shrink-0" aria-hidden="true" />
              <span className="font-bold text-zinc-950 tabular-nums">{ratingSummary.avg.toFixed(1)}</span>
              <span className="text-zinc-500 tabular-nums">({ratingSummary.count})</span>
            </div>
          )}

          {lowStock && (
            <p className="text-[10px] sm:text-[11px] font-semibold text-amber-800 tabular-nums">
              متبقي {product.stockQuantity} قطع فقط
            </p>
          )}
        </div>

        <div className="mt-3 sm:mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between border-t border-zinc-100 pt-2.5 sm:pt-4">
          <div className="flex items-baseline gap-2 sm:flex-col sm:items-start sm:gap-0 min-w-0">
            <span className="text-[14px] sm:text-[15px] font-bold text-zinc-950 tabular-nums">
              {formatEGP(product.price)}
            </span>
            {product.oldPrice && (
              <span className="text-[11px] sm:text-xs text-zinc-400 line-through tabular-nums">
                {formatEGP(product.oldPrice)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackStoreMetric('whatsappClicks')}
              aria-label={`استفسر عن ${product.name} عبر واتساب`}
              title="استفسر عن هذا المنتج عبر واتساب"
              className="inline-flex h-9 w-9 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 transition-colors hover:border-emerald-600 hover:bg-emerald-600 hover:text-white active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              <MessageCircle className="h-[17px] w-[17px] sm:h-[18px] sm:w-[18px]" aria-hidden="true" />
            </a>

            <button
              type="button"
              disabled={!isAvailable}
              onClick={() => onQuickAdd(product)}
              className={`flex-1 sm:flex-none inline-flex h-9 sm:min-h-[40px] items-center justify-center gap-1 sm:gap-1.5 rounded-lg px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-[11px] sm:text-xs font-semibold transition-colors active:scale-[0.98] whitespace-nowrap ${
                isAvailable
                  ? 'bg-zinc-900 text-white hover:bg-amber-700'
                  : 'cursor-not-allowed bg-zinc-100 text-zinc-400'
              }`}
            >
              <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{isAvailable ? 'أضف للسلة' : 'نفدت الكمية'}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
