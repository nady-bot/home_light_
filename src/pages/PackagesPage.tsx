import { Check, ShoppingBag } from 'lucide-react';
import { useState } from 'react';
import {
  formatEGP,
  type HomePackage,
  type Product,
} from '../data/storeData';
import type { NavigateOptions, PageId } from '../types/navigation';

interface PackagesPageProps {
  packages: HomePackage[];
  products: Product[];
  onAddToCart: (
    product: Product,
    variant: string,
    quantity: number,
    customTitle?: string,
    customPrice?: number,
    packageId?: string
  ) => void;
  onNavigate: (page: PageId, options?: NavigateOptions) => void;
}

export function PackagesPage({
  packages,
  products,
  onAddToCart,
  onNavigate,
}: PackagesPageProps) {
  const [addedPkgId, setAddedPkgId] = useState<string | null>(null);

  const handleAddPackage = (
    pkgId: string,
    productIdToAdd: string,
    pkgName: string,
    pkgArea: string,
    pkgPrice: number
  ) => {
    const product = products.find((p) => p.id === productIdToAdd) ?? products[0];
    if (!product) return;
    onAddToCart(product, pkgArea, 1, pkgName, pkgPrice, pkgId);
    setAddedPkgId(pkgId);
    window.setTimeout(() => setAddedPkgId(null), 1800);
  };

  return (
    <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-10 space-y-10">
      <div className="space-y-2 border-b border-zinc-200 pb-6">
        <p className="text-xs font-medium text-zinc-500">
          الرئيسية / باقات تجهيز البيت
        </p>
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div className="space-y-2 max-w-2xl">
            <h1 className="font-display text-3xl font-bold text-zinc-950 [text-wrap:balance]">
              باقات جاهزة لتأسيس وإضاءة منزلك بتكلفة أقل
            </h1>
            <p className="text-sm leading-relaxed text-zinc-600">
              اخترنا لك مجموعات متوافقة فنياً من حيث القدرة الكهربائية والألوان
              لتوفير الوقت والميزانية عند تشطيب شقتك أو تجديد الأجهزة.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('services')}
            className="inline-flex min-h-[40px] items-center justify-center rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-900 hover:bg-zinc-50 whitespace-nowrap shrink-0"
          >
            اطلب باقة مخصصة لمساحتك
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {packages.map((pkg) => {
          const savings = pkg.regularPrice - pkg.price;
          const isAdded = addedPkgId === pkg.id;

          return (
            <article
              key={pkg.id}
              className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 space-y-6"
            >
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
                  <span>{pkg.areaLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-amber-800 tabular-nums">
                    وفر {formatEGP(savings)}
                  </span>
                </div>

                <h2 className="font-display text-xl sm:text-2xl font-bold text-zinc-950">
                  {pkg.name}
                </h2>

                <p className="text-sm leading-relaxed text-zinc-600">
                  {pkg.description}
                </p>

                <div className="border-t border-zinc-100 pt-4 space-y-2.5">
                  <p className="text-xs font-semibold text-zinc-800">مكونات الباقة:</p>
                  <ul className="space-y-2 text-sm text-zinc-700">
                    {pkg.items.map((item) => (
                      <li key={item} className="flex items-start gap-2.5">
                        <Check
                          className="mt-0.5 h-4 w-4 shrink-0 text-amber-700"
                          aria-hidden="true"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="border-t border-zinc-200 pt-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex items-baseline gap-2.5">
                    <span className="text-2xl font-bold text-zinc-950 tabular-nums">
                      {formatEGP(pkg.price)}
                    </span>
                    <span className="text-xs text-zinc-400 line-through tabular-nums">
                      {formatEGP(pkg.regularPrice)}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-zinc-500">{pkg.warranty}</p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handleAddPackage(
                      pkg.id,
                      pkg.productIdToAdd,
                      pkg.name,
                      pkg.areaLabel,
                      pkg.price
                    )
                  }
                  className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    isAdded
                      ? 'bg-emerald-700 text-white'
                      : 'bg-zinc-900 text-white hover:bg-amber-700'
                  }`}
                >
                  {isAdded ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>تمت إضافة الباقة</span>
                    </>
                  ) : (
                    <>
                      <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                      <span>أضف الباقة للسلة</span>
                    </>
                  )}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
