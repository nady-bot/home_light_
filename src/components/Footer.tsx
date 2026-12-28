import { MessageCircle } from 'lucide-react';
import {
  buildWhatsAppUrl,
  type CategoryInfo,
  type StoreSettings,
} from '../data/storeData';
import type { NavigateOptions, PageId } from '../types/navigation';
import { PWAInstallButton } from './PWAInstallButton';

interface FooterProps {
  categories: CategoryInfo[];
  storeSettings: StoreSettings;
  onNavigate: (page: PageId, options?: NavigateOptions) => void;
}

export function Footer({ categories, storeSettings, onNavigate }: FooterProps) {
  return (
    <footer className="border-t border-zinc-200 bg-[#F2F1ED] text-zinc-700">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-8 sm:py-12">
        <div className="grid grid-cols-2 gap-6 sm:gap-10 lg:grid-cols-4">
          <div className="col-span-2 sm:col-span-1 space-y-2.5 sm:space-y-3">
            <span className="font-display text-xl font-bold text-zinc-950">
              {storeSettings.storeName}
            </span>
            <p className="text-sm leading-relaxed text-zinc-600">
              {storeSettings.tagline ||
                'متجر متخصص في تجارة الإضاءة المعمارية، الأجهزة الكهربائية المنزلية، العدد والمعدات، ومستلزمات تأسيس الكهرباء بضمان معتمد.'}
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-zinc-950">أقسام المتجر</h3>
            <ul className="space-y-2 text-sm">
              {categories.map((cat) => (
                <li key={cat.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate('shop', { category: cat.id })}
                    className="text-zinc-600 hover:text-amber-700 transition-colors"
                  >
                    {cat.name}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-zinc-950">صفحات الموقع</h3>
            <ul className="space-y-2 text-sm">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('packages')}
                  className="text-zinc-600 hover:text-amber-700 transition-colors"
                >
                  باقات تجهيز البيت
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('calculator')}
                  className="text-zinc-600 hover:text-amber-700 transition-colors"
                >
                  احسب إضاءة غرفتك
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('services')}
                  className="text-zinc-600 hover:text-amber-700 transition-colors"
                >
                  خدمات التركيب والمعاينة
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('contact')}
                  className="text-zinc-600 hover:text-amber-700 transition-colors"
                >
                  تتبع الطلبات والفروع
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('checkout')}
                  className="text-zinc-600 hover:text-amber-700 transition-colors"
                >
                  إتمام الشراء
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('policies')}
                  className="text-zinc-600 hover:text-amber-700 transition-colors"
                >
                  الاسترجاع والضمان والخصوصية
                </button>
              </li>
            </ul>
          </div>

          <div className="col-span-2 sm:col-span-1 space-y-2.5 sm:space-y-3">
            <h3 className="text-sm font-semibold text-zinc-950">خدمة العملاء</h3>
            <div className="space-y-2 text-sm text-zinc-600">
              <p>
                الهاتف / واتساب:{' '}
                <a
                  href={`tel:${storeSettings.phonePrimary}`}
                  className="font-semibold text-zinc-900 tabular-nums hover:text-amber-700 transition-colors"
                >
                  {storeSettings.phonePrimary}
                </a>
                {storeSettings.phoneSecondary && (
                  <>
                    {' - '}
                    <a
                      href={`tel:${storeSettings.phoneSecondary}`}
                      className="font-semibold text-zinc-900 tabular-nums hover:text-amber-700 transition-colors"
                    >
                      {storeSettings.phoneSecondary}
                    </a>
                  </>
                )}
              </p>
              <p>العنوان: {storeSettings.address}</p>
              <p>ساعات العمل: {storeSettings.workingHours}</p>
              <div className="pt-1">
                <PWAInstallButton variant="compact" />
              </div>
            </div>
          </div>
        </div>

        <div className="mt-10 border-t border-zinc-300/70 pt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-xs text-zinc-500">
          <p>
            © {new Date().getFullYear()} {storeSettings.storeName} للأدوات
            الكهربائية والإضاءة. جميع الحقوق محفوظة.
          </p>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>تصميم وتطوير: مهندس نادي عباس</span>
            <a
              href={buildWhatsAppUrl(
                '201095468793',
                'مرحباً مهندس نادي عباس، تواصلت معك من خلال متجر هوم لايت.'
              )}
              target="_blank"
              rel="noopener noreferrer"
              dir="ltr"
              className="inline-flex items-center gap-1 font-semibold text-emerald-700 tabular-nums hover:text-emerald-800 hover:underline transition-colors"
            >
              <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>01095468793</span>
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
