import {
  Heart,
  LogIn,
  LogOut,
  Menu,
  Package,
  Search,
  ShieldCheck,
  ShoppingBag,
  User as UserIcon,
  UserCheck,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { StoreSettings } from '../data/storeData';
import type { User } from '../lib/firebase';
import type { NavigateOptions, PageId } from '../types/navigation';
import { PWAInstallButton } from './PWAInstallButton';

interface TopBarProps {
  currentPage: PageId;
  cartCount: number;
  wishlistCount: number;
  storeSettings: StoreSettings;
  user: User | null;
  isAdmin: boolean;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onNavigate: (page: PageId, options?: NavigateOptions) => void;
  onOpenCart: () => void;
  onOpenWishlist: () => void;
}

const NAV_ITEMS: Array<{ id: PageId; label: string }> = [
  { id: 'home', label: 'الرئيسية' },
  { id: 'shop', label: 'المتجر' },
  { id: 'packages', label: 'الباقات' },
  { id: 'calculator', label: 'حاسبة الإضاءة' },
  { id: 'services', label: 'الخدمات' },
  { id: 'contact', label: 'تواصل معنا' },
];

export function TopBar({
  currentPage,
  cartCount,
  wishlistCount,
  storeSettings,
  user,
  isAdmin,
  onSignIn,
  onSignOut,
  onNavigate,
  onOpenCart,
  onOpenWishlist,
}: TopBarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState('');
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(e.target as Node)
      ) {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [accountMenuOpen]);

  const handleLinkClick = (page: PageId) => {
    setMobileMenuOpen(false);
    setAccountMenuOpen(false);
    onNavigate(page, page === 'shop' ? { category: 'all' } : undefined);
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = quickQuery.trim();
    setSearchOpen(false);
    setMobileMenuOpen(false);
    onNavigate('shop', { category: 'all', searchQuery: trimmed });
  };

  const handleAnnouncementClick = () => {
    const link = storeSettings.announcementLink.trim();
    if (!link) return;
    if (link.startsWith('/packages')) {
      onNavigate('packages');
    } else if (link.startsWith('/services')) {
      onNavigate('services');
    } else if (link.startsWith('/orders') || link.startsWith('/contact')) {
      onNavigate('contact');
    } else if (link.startsWith('/policies')) {
      onNavigate('policies');
    } else if (link.startsWith('/shop/')) {
      onNavigate('shop', { category: link.slice('/shop/'.length) || 'all' });
    } else {
      onNavigate('shop', { category: 'all' });
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200 bg-[#FAFAF8]/95 backdrop-blur-md">
      {/* Editable Announcement Bar from /adminEsaf */}
      {storeSettings.announcementEnabled &&
        storeSettings.announcementText.trim() &&
        currentPage !== 'admin' && (
          <div className="bg-zinc-900 px-3 py-1.5 text-center text-[11px] sm:text-xs font-medium text-amber-100">
            <button
              type="button"
              onClick={handleAnnouncementClick}
              className="block w-full truncate hover:underline underline-offset-4"
            >
              {storeSettings.announcementText}
            </button>
          </div>
        )}

      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-2 sm:gap-6 px-3 sm:px-6 h-14 sm:h-16">
        {/* Brand Wordmark */}
        <button
          type="button"
          onClick={() => handleLinkClick('home')}
          className="font-display text-lg sm:text-xl font-bold tracking-tight text-zinc-900 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 rounded"
        >
          {storeSettings.storeName}
        </button>

        {/* Desktop Nav */}
        <nav
          aria-label="التنقل الرئيسي"
          className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-600"
        >
          {NAV_ITEMS.map((item) => {
            const isActive =
              currentPage === item.id ||
              (item.id === 'shop' && currentPage === 'product');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleLinkClick(item.id)}
                className={`py-1.5 transition-colors whitespace-nowrap shrink-0 border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 ${
                  isActive
                    ? 'border-amber-700 text-zinc-950 font-semibold'
                    : 'border-transparent hover:text-zinc-950 hover:border-zinc-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Right Actions: Quick Search + Wishlist + Cart + Mobile Menu */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setSearchOpen((prev) => !prev)}
            aria-label="بحث سريع في المتجر"
            className="inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
          >
            <Search className="h-4 w-4" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={onOpenWishlist}
            aria-label={`المفضلة (${wishlistCount})`}
            className="relative inline-flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
          >
            <Heart
              className={`h-4 w-4 ${wishlistCount > 0 ? 'fill-amber-700 text-amber-700' : ''}`}
              aria-hidden="true"
            />
            {wishlistCount > 0 && (
              <span className="absolute -top-1 -left-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-amber-700 px-1 text-[10px] font-bold text-white tabular-nums">
                {wishlistCount}
              </span>
            )}
          </button>

          {/* Smart Role-Based Account Menu */}
          <div className="relative hidden sm:block" ref={accountMenuRef}>
            {user ? (
              <button
                type="button"
                onClick={() => setAccountMenuOpen((prev) => !prev)}
                aria-label="حسابي"
                aria-expanded={accountMenuOpen}
                className={`inline-flex h-10 items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 ${
                  isAdmin
                    ? 'border-amber-300 bg-amber-50 text-amber-950 hover:bg-amber-100'
                    : 'border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-100'
                }`}
              >
                <UserCheck
                  className={`h-4 w-4 shrink-0 ${
                    isAdmin ? 'text-amber-700' : 'text-emerald-700'
                  }`}
                  aria-hidden="true"
                />
                <span className="max-w-[96px] truncate">
                  {user.displayName?.split(' ')[0] || 'حسابي'}
                </span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void onSignIn()}
                aria-label="تسجيل الدخول بحساب Google"
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 text-xs font-semibold text-zinc-700 transition-colors hover:bg-zinc-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
              >
                <UserIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>دخول</span>
              </button>
            )}

            {user && accountMenuOpen && (
              <div className="absolute left-0 top-12 z-50 w-56 rounded-xl border border-zinc-200 bg-white p-2 shadow-xl space-y-1">
                <div className="border-b border-zinc-100 px-3 py-2">
                  <p className="text-xs font-bold text-zinc-950 truncate">
                    {user.displayName || 'مستخدم'}
                  </p>
                  <p className="text-[11px] text-zinc-500 truncate" dir="ltr">
                    {user.email}
                  </p>
                </div>

                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleLinkClick('admin')}
                    className="flex w-full items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100 transition-colors"
                  >
                    <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>لوحة التحكم</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => handleLinkClick('contact')}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 transition-colors"
                >
                  <Package className="h-4 w-4 shrink-0 text-zinc-500" aria-hidden="true" />
                  <span>طلباتي السابقة</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAccountMenuOpen(false);
                    void onSignOut();
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 transition-colors"
                >
                  <LogOut className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>تسجيل الخروج</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`السلة (${cartCount})`}
            className="inline-flex h-9 sm:min-h-[40px] items-center gap-1.5 sm:gap-2 rounded-lg bg-zinc-900 px-2.5 sm:px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-zinc-800 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
          >
            <ShoppingBag className="h-4 w-4 text-amber-400" aria-hidden="true" />
            <span className="hidden sm:inline">السلة</span>
            <span className="tabular-nums">({cartCount})</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex md:hidden h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-800 transition-colors hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700"
          >
            {mobileMenuOpen ? (
              <X className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Menu className="h-5 w-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Expandable Quick Search Bar */}
      {searchOpen && (
        <div className="border-t border-zinc-200 bg-white px-4 py-3">
          <form
            onSubmit={handleSearchSubmit}
            className="mx-auto flex max-w-[720px] items-center gap-2"
          >
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                aria-hidden="true"
              />
              <input
                type="search"
                autoFocus
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                placeholder="ابحث باسم المنتج أو الكود أو القسم..."
                aria-label="بحث سريع في المتجر"
                className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] pr-9 pl-3 text-base sm:text-sm text-zinc-900 focus:border-amber-700 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="h-10 rounded-lg bg-zinc-900 px-4 text-xs font-semibold text-white hover:bg-amber-700"
            >
              بحث
            </button>
            <button
              type="button"
              onClick={() => setSearchOpen(false)}
              aria-label="إغلاق البحث"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 hover:bg-zinc-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>
        </div>
      )}

      {/* Responsive Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="قائمة الجوال"
          className="md:hidden border-t border-zinc-200 bg-white px-4 py-3 space-y-1"
        >
          {NAV_ITEMS.map((item) => {
            const isActive =
              currentPage === item.id ||
              (item.id === 'shop' && currentPage === 'product');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleLinkClick(item.id)}
                className={`flex w-full min-h-[44px] items-center justify-between rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-amber-50 text-amber-800 font-semibold'
                    : 'text-zinc-700 hover:bg-zinc-100'
                }`}
              >
                <span>{item.label}</span>
              </button>
            );
          })}

          <div className="pt-1">
            <PWAInstallButton variant="menu" />
          </div>

          <div className="border-t border-zinc-100 pt-2 mt-2 space-y-1">
            {user ? (
              <>
                <div className="px-3 py-1.5 text-xs text-zinc-500 truncate" dir="ltr">
                  {user.email}
                </div>
                {isAdmin && (
                  <button
                    type="button"
                    onClick={() => handleLinkClick('admin')}
                    className="flex w-full min-h-[44px] items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900"
                  >
                    <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                    <span>لوحة التحكم</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    void onSignOut();
                  }}
                  className="flex w-full min-h-[44px] items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  <span>تسجيل الخروج</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  void onSignIn();
                }}
                className="flex w-full min-h-[44px] items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-zinc-800 hover:bg-zinc-100"
              >
                <LogIn className="h-4 w-4" aria-hidden="true" />
                <span>تسجيل الدخول بحساب Google</span>
              </button>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
