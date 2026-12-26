import { Heart, ShoppingBag, Trash2, X } from 'lucide-react';
import { formatEGP, type Product } from '../data/storeData';
import type { NavigateOptions, PageId } from '../types/navigation';
import { ProductVisual } from './ProductVisual';

interface WishlistDrawerProps {
  isOpen: boolean;
  wishlist: string[];
  products: Product[];
  onClose: () => void;
  onRemove: (productId: string) => void;
  onClearAll: () => void;
  onQuickAdd: (product: Product) => void;
  onNavigate: (page: PageId, options?: NavigateOptions) => void;
}

export function WishlistDrawer({
  isOpen,
  wishlist,
  products,
  onClose,
  onRemove,
  onClearAll,
  onQuickAdd,
  onNavigate,
}: WishlistDrawerProps) {
  if (!isOpen) return null;

  const savedProducts = wishlist
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => Boolean(p));

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="قائمة المفضلة"
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-md flex-col bg-[#FAFAF8] text-zinc-900 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-zinc-200 bg-white px-6 py-4">
          <div className="flex items-center gap-2">
            <Heart className="h-5 w-5 text-amber-700 fill-amber-700" aria-hidden="true" />
            <h2 className="font-display text-lg font-bold">
              المفضلة ({savedProducts.length})
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {savedProducts.length > 0 && (
              <button
                type="button"
                onClick={onClearAll}
                className="text-xs font-medium text-zinc-500 hover:text-red-700 transition-colors"
              >
                مسح الكل
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق المفضلة"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-200 text-zinc-700 hover:bg-zinc-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-3">
          {savedProducts.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center py-12 space-y-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-zinc-200/70 text-zinc-500">
                <Heart className="h-6 w-6" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="font-display text-base font-semibold text-zinc-900">
                  قائمة المفضلة فارغة
                </p>
                <p className="text-sm text-zinc-600">
                  اضغط على رمز القلب لحفظ المنتجات التي تعجبك والعودة لها بسهولة.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onNavigate('shop', { category: 'all' });
                }}
                className="inline-flex min-h-[40px] items-center rounded-lg bg-zinc-900 px-5 py-2 text-xs font-semibold text-white hover:bg-zinc-800 transition-colors"
              >
                تصفح المنتجات
              </button>
            </div>
          ) : (
            savedProducts.map((product) => {
              const available =
                product.inStock &&
                (product.stockQuantity === undefined || product.stockQuantity > 0);
              return (
                <div
                  key={product.id}
                  className="flex gap-3 rounded-xl border border-zinc-200 bg-white p-3"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onNavigate('product', { productId: product.id });
                    }}
                    className="h-20 w-24 shrink-0 overflow-hidden rounded-lg bg-[#F2F1ED]"
                  >
                    <ProductVisual visual={product.visual} alt={product.name} />
                  </button>

                  <div className="flex flex-1 flex-col justify-between gap-2 min-w-0">
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onNavigate('product', { productId: product.id });
                        }}
                        className="text-right text-sm font-semibold text-zinc-900 hover:text-amber-800 line-clamp-2"
                      >
                        {product.name}
                      </button>
                      <p className="mt-0.5 text-sm font-bold text-zinc-950 tabular-nums">
                        {formatEGP(product.price)}
                      </p>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        disabled={!available}
                        onClick={() => {
                          onQuickAdd(product);
                          onClose();
                        }}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-amber-700 disabled:opacity-40"
                      >
                        <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{available ? 'أضف للسلة' : 'غير متوفر'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onRemove(product.id)}
                        aria-label={`إزالة ${product.name} من المفضلة`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-md text-zinc-400 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </aside>
    </div>
  );
}
