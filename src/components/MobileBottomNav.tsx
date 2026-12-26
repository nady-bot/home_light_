import { Home, LayoutGrid, Package, ReceiptText, ShoppingBag } from 'lucide-react';
import type { NavigateOptions, PageId } from '../types/navigation';

interface MobileBottomNavProps {
  currentPage: PageId;
  cartCount: number;
  onNavigate: (page: PageId, options?: NavigateOptions) => void;
  onOpenCart: () => void;
}

export function MobileBottomNav({
  currentPage,
  cartCount,
  onNavigate,
  onOpenCart,
}: MobileBottomNavProps) {
  const tabs: Array<{
    id: string;
    label: string;
    active: boolean;
    badge?: number;
    icon: typeof Home;
    onClick: () => void;
  }> = [
    {
      id: 'home',
      label: 'الرئيسية',
      active: currentPage === 'home',
      icon: Home,
      onClick: () => onNavigate('home'),
    },
    {
      id: 'shop',
      label: 'المتجر',
      active: currentPage === 'shop' || currentPage === 'product',
      icon: LayoutGrid,
      onClick: () => onNavigate('shop', { category: 'all' }),
    },
    {
      id: 'packages',
      label: 'الباقات',
      active: currentPage === 'packages',
      icon: Package,
      onClick: () => onNavigate('packages'),
    },
    {
      id: 'cart',
      label: 'السلة',
      active: false,
      badge: cartCount,
      icon: ShoppingBag,
      onClick: onOpenCart,
    },
    {
      id: 'orders',
      label: 'طلباتي',
      active: currentPage === 'contact',
      icon: ReceiptText,
      onClick: () => onNavigate('contact'),
    },
  ];

  return (
    <nav
      aria-label="التنقل السفلي للجوال"
      className="md:hidden fixed bottom-0 inset-x-0 z-30 border-t border-zinc-200/90 bg-[#FAFAF8]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid h-[58px] grid-cols-5 items-stretch">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={tab.onClick}
              aria-current={tab.active ? 'page' : undefined}
              className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] leading-tight transition-colors active:scale-95 ${
                tab.active
                  ? 'font-bold text-amber-800'
                  : 'font-medium text-zinc-600 hover:text-zinc-950'
              }`}
            >
              {tab.active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0 inset-x-4 h-0.5 rounded-b-full bg-amber-700"
                />
              )}
              <span className="relative inline-flex items-center justify-center">
                <Icon
                  className="h-[19px] w-[19px]"
                  strokeWidth={tab.active ? 2.3 : 1.9}
                  aria-hidden="true"
                />
                {typeof tab.badge === 'number' && tab.badge > 0 && (
                  <span className="absolute -top-1.5 -left-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-700 px-1 text-[9px] font-bold text-white tabular-nums leading-none">
                    {tab.badge > 99 ? '99+' : tab.badge}
                  </span>
                )}
              </span>
              <span className="whitespace-nowrap">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
