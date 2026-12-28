import { ChevronDown, Search, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type {
  CategoryId,
  CategoryInfo,
  Product,
} from '../data/storeData';
import type { NavigateOptions, PageId } from '../types/navigation';
import { ProductCard } from '../components/ProductCard';

interface ShopPageProps {
  categories: CategoryInfo[];
  products: Product[];
  initialCategory: CategoryId | 'all';
  initialSearch: string;
  wishlist: string[];
  whatsappNumber?: string;
  ratingSummaries?: Record<string, { avg: number; count: number }>;
  onToggleWishlist: (productId: string) => void;
  onNavigate: (page: PageId, options?: NavigateOptions) => void;
  onQuickAdd: (product: Product) => void;
}

type SortOption = 'featured' | 'price-asc' | 'price-desc';

const INITIAL_VISIBLE_COUNT = 9;
const LOAD_MORE_STEP = 6;

export function ShopPage({
  categories,
  products,
  initialCategory,
  initialSearch,
  wishlist,
  whatsappNumber,
  ratingSummaries,
  onToggleWishlist,
  onNavigate,
  onQuickAdd,
}: ShopPageProps) {
  const [selectedCategory, setSelectedCategory] = useState<CategoryId | 'all'>(
    initialCategory
  );
  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_COUNT);

  useEffect(() => {
    setVisibleCount(INITIAL_VISIBLE_COUNT);
  }, [selectedCategory, searchQuery, sortBy, inStockOnly]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((product) => {
      if (selectedCategory !== 'all' && product.category !== selectedCategory) {
        return false;
      }
      if (inStockOnly && !product.inStock) {
        return false;
      }
      if (q) {
        const hay = `${product.name} ${product.sku} ${product.categoryLabel} ${product.shortSpec}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'price-asc') {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'price-desc') {
      return [...list].sort((a, b) => b.price - a.price);
    }
    return [...list].sort((a, b) => Number(b.featured) - Number(a.featured));
  }, [products, selectedCategory, searchQuery, sortBy, inStockOnly]);

  const visibleProducts = useMemo(
    () => filteredProducts.slice(0, visibleCount),
    [filteredProducts, visibleCount]
  );

  const hasMoreProducts = visibleProducts.length < filteredProducts.length;
  const remainingCount = filteredProducts.length - visibleProducts.length;

  const handleResetFilters = () => {
    setSelectedCategory('all');
    setSearchQuery('');
    setSortBy('featured');
    setInStockOnly(false);
    setVisibleCount(INITIAL_VISIBLE_COUNT);
  };

  return (
    <div className="mx-auto max-w-[1200px] px-3 sm:px-6 py-5 sm:py-10 space-y-5 sm:space-y-8">
      {/* Header */}
      <div className="space-y-1.5 sm:space-y-2 border-b border-zinc-200 pb-4 sm:pb-6">
        <p className="text-[11px] sm:text-xs font-medium text-zinc-500">
          الرئيسية / المتجر الكامل
        </p>
        <div className="flex flex-col gap-1.5 sm:gap-3 sm:flex-row sm:items-end sm:justify-between">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-950">
            كتالوج الأدوات الكهربائية والإضاءة
          </h1>
          <p className="text-xs sm:text-sm text-zinc-600 tabular-nums">
            يعرض <strong className="text-zinc-950">{visibleProducts.length}</strong> من أصل{' '}
            {filteredProducts.length} منتج
          </p>
        </div>
      </div>

      {/* Category Segmented Tabs + Search & Sort Toolbar */}
      <div className="space-y-3 sm:space-y-4">
        <div className="flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap items-center gap-1.5 rounded-xl border border-zinc-200 bg-[#F2F1ED] p-1.5 snap-x">
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`min-h-[38px] rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              selectedCategory === 'all'
                ? 'bg-white text-zinc-950 shadow-xs'
                : 'text-zinc-600 hover:text-zinc-950'
            }`}
          >
            جميع الأقسام
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`min-h-[38px] rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === cat.id
                  ? 'bg-white text-zinc-950 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search
              className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ابحث بالاسم أو الكود (مثل HL-LT-101)..."
              aria-label="بحث في الكتالوج"
              className="h-11 w-full rounded-lg border border-zinc-300 bg-white pr-10 pl-4 text-base sm:text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-amber-700 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-3">
            <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="h-4 w-4 accent-amber-700"
              />
              <span>المتوفر حالياً فقط</span>
            </label>

            <div className="inline-flex items-center gap-2 rounded-lg border border-zinc-300 bg-white px-3 py-1.5">
              <SlidersHorizontal className="h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label="ترتيب المنتجات"
                className="bg-transparent text-xs font-semibold text-zinc-800 focus:outline-none py-1"
              >
                <option value="featured">الأكثر طلباً</option>
                <option value="price-asc">السعر: من الأقل للأعلى</option>
                <option value="price-desc">السعر: من الأعلى للأقل</option>
              </select>
            </div>

            {(selectedCategory !== 'all' || searchQuery || inStockOnly) && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 whitespace-nowrap shrink-0"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                <span>إعادة ضبط</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Product Grid or Empty State */}
      {filteredProducts.length === 0 ? (
        <div className="rounded-2xl border border-zinc-200 bg-white p-12 text-center space-y-4">
          <p className="font-display text-lg font-bold text-zinc-900">
            لم يتم العثور على منتجات مطابقة لبحثك
          </p>
          <p className="text-sm text-zinc-600">
            جرّب تغيير كلمات البحث أو اختيار قسم آخر لعرض باقي الأدوات والأجهزة.
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="inline-flex min-h-[40px] items-center rounded-lg bg-zinc-900 px-5 py-2 text-xs font-semibold text-white hover:bg-amber-700 transition-colors"
          >
            عرض جميع المنتجات
          </button>
        </div>
      ) : (
        <div className="space-y-8">
          <div className="grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3">
            {visibleProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                isWishlisted={wishlist.includes(product.id)}
                whatsappNumber={whatsappNumber}
                ratingSummary={ratingSummaries?.[product.id]}
                onToggleWishlist={onToggleWishlist}
                onSelectProduct={(id) => onNavigate('product', { productId: id })}
                onQuickAdd={onQuickAdd}
              />
            ))}
          </div>

          {hasMoreProducts && (
            <div className="flex flex-col items-center gap-2 pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((prev) => prev + LOAD_MORE_STEP)}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-zinc-300 bg-white px-8 py-2.5 text-sm font-semibold text-zinc-900 transition-colors hover:border-zinc-900 hover:bg-zinc-900 hover:text-white tabular-nums"
              >
                <span>
                  عرض المزيد ({Math.min(LOAD_MORE_STEP, remainingCount)} منتجات إضافية)
                </span>
                <ChevronDown className="h-4 w-4" aria-hidden="true" />
              </button>
              <p className="text-xs text-zinc-500 tabular-nums">
                تم عرض {visibleProducts.length} من {filteredProducts.length} منتج
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
