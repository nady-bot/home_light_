import { Check, Heart, MessageCircle, Plus, Share2 } from 'lucide-react';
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
  onToggleWishlist: (productId: string) => void;
  onSelectProduct: (productId: string) => void;
  onQuickAdd: (product: Product) => void;
}

export function ProductCard({
  product,
  isWishlisted,
  whatsappNumber = STORE_WHATSAPP_NUMBER,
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
          <span className="absolute top-3 right-3 rounded-md bg-amber-700 px-2 py-0.5 text-[11px] font-bold text-white tabular-nums shadow-sm">
            وفر {discountPercent}%
          </span>
        )}

        <div className="absolute top-3 left-3 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => onToggleWishlist(product.id)}
            aria-label={isWishlisted ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
            title={isWishlisted ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
              isWishlisted
                ? 'border-amber-700 bg-amber-700 text-white'
                : 'border-zinc-200/90 bg-white/90 text-zinc-700 hover:bg-white hover:text-zinc-950'
            }`}
          >
            <Heart
              className={`h-4 w-4 ${isWishlisted ? 'fill-current' : ''}`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            onClick={handleShare}
            aria-label={`مشاركة رابط ${product.name}`}
            title={shareState === 'copied' ? 'تم نسخ رابط المنتج' : 'مشاركة رابط المنتج'}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border transition-colors ${
              shareState === 'copied'
                ? 'border-emerald-600 bg-emerald-600 text-white'
                : 'border-zinc-200/90 bg-white/90 text-zinc-700 hover:bg-white hover:text-zinc-950'
            }`}
          >
            {shareState === 'copied' ? (
              <Check className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Share2 className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <span>{product.categoryLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{product.shortSpec}</span>
          </div>

          <button
            type="button"
            onClick={() => onSelectProduct(product.id)}
            className="text-right text-base font-semibold leading-snug text-zinc-950 transition-colors hover:text-amber-800 line-clamp-2"
          >
            {product.name}
          </button>

          {lowStock && (
            <p className="text-[11px] font-semibold text-amber-800 tabular-nums">
              متبقي {product.stockQuantity} قطع فقط في المخزون
            </p>
          )}
        </div>

        <div className="mt-5 flex items-center justify-between gap-2 border-t border-zinc-100 pt-4">
          <div className="flex flex-col min-w-0">
            <span className="text-[15px] font-bold text-zinc-950 tabular-nums">
              {formatEGP(product.price)}
            </span>
            {product.oldPrice && (
              <span className="text-xs text-zinc-400 line-through tabular-nums">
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
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 transition-colors hover:border-emerald-600 hover:bg-emerald-600 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
            >
              <MessageCircle className="h-[18px] w-[18px]" aria-hidden="true" />
            </a>

            <button
              type="button"
              disabled={!isAvailable}
              onClick={() => onQuickAdd(product)}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                isAvailable
                  ? 'bg-zinc-900 text-white hover:bg-amber-700'
                  : 'cursor-not-allowed bg-zinc-100 text-zinc-400'
              }`}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isAvailable ? 'أضف للسلة' : 'نفدت الكمية'}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
