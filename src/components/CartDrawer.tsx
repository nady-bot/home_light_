import { Minus, Plus, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import {
  FREE_SHIPPING_THRESHOLD,
  formatEGP,
  type Product,
} from '../data/storeData';
import type { CartItem, PageId } from '../types/navigation';
import { ProductVisual } from './ProductVisual';

interface CartDrawerProps {
  isOpen: boolean;
  items: CartItem[];
  products: Product[];
  freeShippingThreshold: number;
  onClose: () => void;
  onUpdateQty: (productId: string, variant: string, delta: number) => void;
  onRemoveItem: (productId: string, variant: string) => void;
  onCheckout: () => void;
  onNavigate: (page: PageId) => void;
}

export function CartDrawer({
  isOpen,
  items,
  products,
  freeShippingThreshold,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onCheckout,
  onNavigate,
}: CartDrawerProps) {
  if (!isOpen) return null;

  const resolvedItems = items
    .map((item) => {
      const product = products.find((p) => p.id === item.productId);
      if (!product) return null;
      return {
        ...item,
        product,
        title: item.customTitle ?? product.name,
        unitPrice: item.customPrice ?? product.price,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  const subtotal = resolvedItems.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );
  const threshold =
    freeShippingThreshold > 0 ? freeShippingThreshold : FREE_SHIPPING_THRESHOLD;
  const remainingForFreeShipping = Math.max(0, threshold - subtotal);
  const shippingProgress = Math.min(100, Math.round((subtotal / threshold) * 100));

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="سلة المشتريات"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col bg-[#FAFAF8] text-zinc-900 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-zinc-200 px-6 py-4 bg-white">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-amber-700" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold">سلة المشتريات</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق السلة"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-200 text-zinc-700 transition-colors hover:bg-zinc-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="border-b border-zinc-200 bg-[#F2F1ED] px-6 py-3 space-y-2 text-xs text-zinc-700">
          {remainingForFreeShipping > 0 ? (
            <span>
              أضف منتجات بقيمة{' '}
              <strong className="font-semibold text-zinc-950 tabular-nums">
                {formatEGP(remainingForFreeShipping)}
              </strong>{' '}
              للحصول على شحن مجاني
            </span>
          ) : (
            <span className="font-semibold text-emerald-800">
              مؤهل للشحن المجاني لجميع المحافظات
            </span>
          )}
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-300/70">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                remainingForFreeShipping === 0 ? 'bg-emerald-600' : 'bg-amber-700'
              }`}
              style={{ width: `${shippingProgress}%` }}
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {resolvedItems.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center py-12 space-y-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-zinc-200/70 text-zinc-500">
                <ShoppingBag className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="font-display text-base font-semibold text-zinc-900">
                  سلة المشتريات فارغة
                </p>
                <p className="text-sm text-zinc-600">
                  تصفح الإضاءة والأجهزة المنزلية وأضف ما يناسب منزلك.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('shop');
                }}
                className="inline-flex min-h-[40px] items-center rounded-lg bg-zinc-900 px-5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 transition-colors"
              >
                تصفح المتجر
              </button>
            </div>
          ) : (
            resolvedItems.map((entry) => {
              const maxStock =
                !entry.packageId && typeof entry.product.stockQuantity === 'number'
                  ? entry.product.stockQuantity
                  : undefined;
              const atMax = maxStock !== undefined && entry.quantity >= maxStock;

              return (
                <div
                  key={`${entry.productId}-${entry.variant}`}
                  className="flex gap-4 rounded-xl border border-zinc-200 bg-white p-3"
                >
                  <div className="h-20 w-24 shrink-0 overflow-hidden rounded-lg bg-[#F2F1ED]">
                    <ProductVisual
                      visual={entry.product.visual}
                      alt={entry.title}
                    />
                  </div>

                  <div className="flex flex-1 flex-col justify-between gap-2 min-w-0">
                    <div>
                      <h3 className="text-sm font-semibold text-zinc-900 line-clamp-2">
                        {entry.title}
                      </h3>
                      <p className="mt-0.5 text-xs text-zinc-500 truncate">
                        {entry.variant}
                      </p>
                      {maxStock !== undefined && entry.quantity >= maxStock && (
                        <p className="mt-0.5 text-[11px] font-medium text-amber-800 tabular-nums">
                          الحد الأقصى المتوفر ({maxStock})
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-zinc-950 tabular-nums">
                        {formatEGP(entry.unitPrice * entry.quantity)}
                      </span>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateQty(entry.productId, entry.variant, -1)
                          }
                          aria-label="تقليل الكمية"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 text-zinc-700 hover:bg-zinc-100"
                        >
                          <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <span className="w-7 text-center text-xs font-semibold tabular-nums">
                          {entry.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={atMax}
                          onClick={() =>
                            onUpdateQty(entry.productId, entry.variant, 1)
                          }
                          aria-label="زيادة الكمية"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-zinc-200 text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onRemoveItem(entry.productId, entry.variant)
                          }
                          aria-label="حذف المنتج"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-400 hover:bg-red-50 hover:text-red-700 mr-1"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {resolvedItems.length > 0 && (
          <div className="border-t border-zinc-200 bg-white px-6 py-5 space-y-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-zinc-600">الإجمالي الفرعي</span>
              <span className="text-lg font-bold text-zinc-950 tabular-nums">
                {formatEGP(subtotal)}
              </span>
            </div>
            <p className="flex items-center gap-1.5 text-[11px] text-amber-800 bg-amber-50 border border-amber-200/80 rounded-lg px-3 py-2">
              <Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>لديك كود خصم؟ يمكنك تطبيقه مباشرة في صفحة إتمام الطلب.</span>
            </p>
            <button
              type="button"
              onClick={onCheckout}
              className="w-full min-h-[44px] rounded-lg bg-zinc-900 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-amber-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
            >
              إتمام الطلب
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
