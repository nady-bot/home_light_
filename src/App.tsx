import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import {
  BRANCHES,
  CATEGORIES,
  DEFAULT_STORE_SETTINGS,
  PACKAGES,
  PRODUCTS,
  SAMPLE_ORDERS,
  SERVICES,
  SHIPPING_RATES,
  type BranchInfo,
  type CategoryId,
  type CategoryInfo,
  type HomePackage,
  type Product,
  type ServiceItem,
  type ShippingRate,
  type StoreSettings,
  type StoredOrder,
} from './data/storeData';
import type { CartItem, NavigateOptions, PageId } from './types/navigation';
import {
  auth,
  onAuthStateChanged,
  signInWithGoogle,
  signOutUser,
  testConnection,
  type User,
} from './lib/firebase';
import {
  checkIsUserAdmin,
  fetchApprovedReviewsSummary,
  fetchStoreBranches,
  fetchStoreCategories,
  fetchStorePackages,
  fetchStoreProducts,
  fetchStoreServices,
  fetchStoreSettings,
  fetchStoreShippingRates,
  subscribeToStoreBranches,
  subscribeToStoreCategories,
  subscribeToStorePackages,
  subscribeToStoreProducts,
  subscribeToStoreServices,
  subscribeToStoreSettings,
  subscribeToStoreShippingRates,
  upsertUserProfile,
} from './lib/firestoreStore';
import { injectAnalyticsScripts } from './lib/analytics';
import {
  trackDailyVisitAndPageView,
  trackStoreMetric,
  trackStoreMetrics,
} from './lib/siteAnalytics';
import {
  getRecentlyViewedIds,
  recordRecentlyViewed,
} from './lib/recentlyViewed';
import { TopBar } from './components/TopBar';
import { CartDrawer } from './components/CartDrawer';
import { WishlistDrawer } from './components/WishlistDrawer';
import { FloatingAiChat } from './components/FloatingAiChat';
import { MobileBottomNav } from './components/MobileBottomNav';
import { OfflineIndicator } from './components/OfflineIndicator';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';

const ShopPage = lazy(() =>
  import('./pages/ShopPage').then((m) => ({ default: m.ShopPage }))
);
const ProductDetailPage = lazy(() =>
  import('./pages/ProductDetailPage').then((m) => ({ default: m.ProductDetailPage }))
);
const PackagesPage = lazy(() =>
  import('./pages/PackagesPage').then((m) => ({ default: m.PackagesPage }))
);
const ServicesPage = lazy(() =>
  import('./pages/ServicesPage').then((m) => ({ default: m.ServicesPage }))
);
const ContactAndOrdersPage = lazy(() =>
  import('./pages/ContactAndOrdersPage').then((m) => ({ default: m.ContactAndOrdersPage }))
);
const CheckoutPage = lazy(() =>
  import('./pages/CheckoutPage').then((m) => ({ default: m.CheckoutPage }))
);
const PoliciesPage = lazy(() =>
  import('./pages/PoliciesPage').then((m) => ({ default: m.PoliciesPage }))
);
const LightingCalculatorPage = lazy(() =>
  import('./pages/LightingCalculatorPage').then((m) => ({
    default: m.LightingCalculatorPage,
  }))
);
const AdminPage = lazy(() =>
  import('./pages/AdminPage').then((m) => ({ default: m.AdminPage }))
);

function RouteLoadingFallback() {
  return (
    <div className="mx-auto max-w-[1200px] px-4 py-16 flex flex-col items-center justify-center gap-3 text-center">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-300 border-t-amber-700" />
      <p className="text-xs font-medium text-zinc-600">جارٍ تحميل الصفحة...</p>
    </div>
  );
}

const CART_STORAGE_KEY = 'homelite_cart_v1';
const WISHLIST_STORAGE_KEY = 'homelite_wishlist_v1';

interface ParsedRouteState {
  page: PageId;
  category: CategoryId | 'all';
  searchQuery: string;
  productId: string;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function parseLocationState(): ParsedRouteState {
  if (typeof window === 'undefined') {
    return {
      page: 'home',
      category: 'all',
      searchQuery: '',
      productId: 'p-brass-pendant',
    };
  }
  const path = window.location.pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(window.location.search);
  const q = params.get('q') ?? '';

  if (path === '/adminEsaf') {
    return { page: 'admin', category: 'all', searchQuery: '', productId: 'p-brass-pendant' };
  }
  if (path === '/packages') {
    return { page: 'packages', category: 'all', searchQuery: '', productId: 'p-brass-pendant' };
  }
  if (path === '/services') {
    return { page: 'services', category: 'all', searchQuery: '', productId: 'p-brass-pendant' };
  }
  if (path === '/orders' || path === '/contact') {
    return { page: 'contact', category: 'all', searchQuery: '', productId: 'p-brass-pendant' };
  }
  if (path === '/checkout') {
    return { page: 'checkout', category: 'all', searchQuery: '', productId: 'p-brass-pendant' };
  }
  if (path === '/policies') {
    return { page: 'policies', category: 'all', searchQuery: '', productId: 'p-brass-pendant' };
  }
  if (path === '/calculator') {
    return { page: 'calculator', category: 'all', searchQuery: '', productId: 'p-brass-pendant' };
  }
  if (path === '/shop') {
    return { page: 'shop', category: 'all', searchQuery: q, productId: 'p-brass-pendant' };
  }
  if (path.startsWith('/shop/')) {
    const cat = safeDecode(path.slice('/shop/'.length));
    return { page: 'shop', category: cat || 'all', searchQuery: q, productId: 'p-brass-pendant' };
  }
  if (path.startsWith('/product/')) {
    const id = safeDecode(path.slice('/product/'.length));
    return {
      page: 'product',
      category: 'all',
      searchQuery: '',
      productId: id || 'p-brass-pendant',
    };
  }
  const productQueryId = params.get('product')?.trim();
  if (productQueryId) {
    return {
      page: 'product',
      category: 'all',
      searchQuery: '',
      productId: productQueryId,
    };
  }
  return { page: 'home', category: 'all', searchQuery: '', productId: 'p-brass-pendant' };
}

function buildPathForPage(
  page: PageId,
  category: CategoryId | 'all',
  searchQuery: string,
  productId: string
): string {
  switch (page) {
    case 'admin':
      return '/adminEsaf';
    case 'packages':
      return '/packages';
    case 'services':
      return '/services';
    case 'contact':
      return '/orders';
    case 'checkout':
      return '/checkout';
    case 'policies':
      return '/policies';
    case 'calculator':
      return '/calculator';
    case 'product':
      return `/product/${encodeURIComponent(productId)}`;
    case 'shop': {
      const base =
        category && category !== 'all'
          ? `/shop/${encodeURIComponent(category)}`
          : '/shop';
      const trimmed = searchQuery.trim();
      return trimmed ? `${base}?q=${encodeURIComponent(trimmed)}` : base;
    }
    case 'home':
    default:
      return '/';
  }
}

function setMetaTag(selector: string, content: string) {
  const el = document.querySelector(selector);
  if (el) {
    el.setAttribute('content', content);
  }
}

export default function App() {
  const [initialRoute] = useState<ParsedRouteState>(() => parseLocationState());
  const [currentPage, setCurrentPage] = useState<PageId>(initialRoute.page);
  const [shopCategory, setShopCategory] = useState<CategoryId | 'all'>(
    initialRoute.category
  );
  const [shopSearch, setShopSearch] = useState(initialRoute.searchQuery);
  const [selectedProductId, setSelectedProductId] = useState(
    initialRoute.productId
  );
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isWishlistOpen, setIsWishlistOpen] = useState(false);

  // Firebase Auth & Admin State
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [checkingAdmin, setCheckingAdmin] = useState(false);

  // Firestore-backed Catalog State (with seamless fallback to default catalog)
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(
    DEFAULT_STORE_SETTINGS
  );
  const [categories, setCategories] = useState<CategoryInfo[]>(CATEGORIES);
  const [categoriesFromFirestore, setCategoriesFromFirestore] = useState(false);
  const [products, setProducts] = useState<Product[]>(PRODUCTS);
  const [packages, setPackages] = useState<HomePackage[]>(PACKAGES);
  const [shippingRates, setShippingRates] = useState<ShippingRate[]>(SHIPPING_RATES);
  const [shippingFromFirestore, setShippingFromFirestore] = useState(false);
  const [branches, setBranches] = useState<BranchInfo[]>(BRANCHES);
  const [branchesFromFirestore, setBranchesFromFirestore] = useState(false);
  const [services, setServices] = useState<ServiceItem[]>(SERVICES);
  const [servicesFromFirestore, setServicesFromFirestore] = useState(false);
  const [catalogFromFirestore, setCatalogFromFirestore] = useState(false);
  const [liveCatalogStatus, setLiveCatalogStatus] = useState<{
    products: 'connecting' | 'live' | 'error';
    catalog: 'connecting' | 'live' | 'error';
    shipping: 'connecting' | 'live' | 'error';
    operations: 'connecting' | 'live' | 'error';
  }>({
    products: 'connecting',
    catalog: 'connecting',
    shipping: 'connecting',
    operations: 'connecting',
  });
  const [recentOrders, setRecentOrders] = useState<StoredOrder[]>(SAMPLE_ORDERS);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = window.localStorage.getItem(CART_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as CartItem[]) : [];
    } catch {
      return [];
    }
  });

  const [wishlist, setWishlist] = useState<string[]>(() => {
    try {
      const saved = window.localStorage.getItem(WISHLIST_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });
  const [recentlyViewedIds, setRecentlyViewedIds] = useState<string[]>(() =>
    getRecentlyViewedIds()
  );
  const [ratingSummaries, setRatingSummaries] = useState<
    Record<string, { avg: number; count: number }>
  >({});

  const refreshCatalog = useCallback(async () => {
    try {
      const [
        categoriesRes,
        productsRes,
        packagesRes,
        shippingRes,
        branchesRes,
        servicesRes,
        settingsRes,
      ] = await Promise.all([
        fetchStoreCategories(),
        fetchStoreProducts(),
        fetchStorePackages(),
        fetchStoreShippingRates(),
        fetchStoreBranches(),
        fetchStoreServices(),
        fetchStoreSettings(),
      ]);
      setCategories(categoriesRes.items);
      setCategoriesFromFirestore(categoriesRes.fromFirestore);
      setProducts(productsRes.items);
      setPackages(packagesRes.items);
      setShippingRates(shippingRes.items);
      setShippingFromFirestore(shippingRes.fromFirestore);
      setBranches(branchesRes.items);
      setBranchesFromFirestore(branchesRes.fromFirestore);
      setServices(servicesRes.items);
      setServicesFromFirestore(servicesRes.fromFirestore);
      setStoreSettings(settingsRes.settings);
      setCatalogFromFirestore(
        productsRes.fromFirestore || packagesRes.fromFirestore
      );
    } catch (error) {
      console.error('Catalog refresh warning:', error);
    }
  }, []);

  // Boot: Validate Firestore connectivity + load initial catalog & approved review summaries
  useEffect(() => {
    void testConnection();
    void refreshCatalog();
    fetchApprovedReviewsSummary()
      .then((summary) => setRatingSummaries(summary))
      .catch(() => {});
  }, [refreshCatalog]);

  // Admin-only real-time catalog & settings sync (zero extra listeners for regular shoppers)
  useEffect(() => {
    if (!authReady || !isAdmin) {
      setLiveCatalogStatus({
        products: 'connecting',
        catalog: 'connecting',
        shipping: 'connecting',
        operations: 'connecting',
      });
      return;
    }

    const mark = (
      key: 'products' | 'catalog' | 'shipping' | 'operations',
      status: 'live' | 'error'
    ) => {
      setLiveCatalogStatus((prev) =>
        prev[key] === status ? prev : { ...prev, [key]: status }
      );
    };

    const unsubProducts = subscribeToStoreProducts(
      ({ items, fromFirestore }) => {
        setProducts(items);
        if (fromFirestore) setCatalogFromFirestore(true);
        mark('products', 'live');
      },
      () => mark('products', 'error')
    );

    const unsubCategories = subscribeToStoreCategories(
      ({ items, fromFirestore }) => {
        setCategories(items);
        setCategoriesFromFirestore(fromFirestore);
        mark('catalog', 'live');
      },
      () => mark('catalog', 'error')
    );

    const unsubPackages = subscribeToStorePackages(
      ({ items, fromFirestore }) => {
        setPackages(items);
        if (fromFirestore) setCatalogFromFirestore(true);
        mark('catalog', 'live');
      },
      () => mark('catalog', 'error')
    );

    const unsubShipping = subscribeToStoreShippingRates(
      ({ items, fromFirestore }) => {
        setShippingRates(items);
        setShippingFromFirestore(fromFirestore);
        mark('shipping', 'live');
      },
      () => mark('shipping', 'error')
    );

    const unsubBranches = subscribeToStoreBranches(
      ({ items, fromFirestore }) => {
        setBranches(items);
        setBranchesFromFirestore(fromFirestore);
        mark('operations', 'live');
      },
      () => mark('operations', 'error')
    );

    const unsubServices = subscribeToStoreServices(
      ({ items, fromFirestore }) => {
        setServices(items);
        setServicesFromFirestore(fromFirestore);
        mark('operations', 'live');
      },
      () => mark('operations', 'error')
    );

    const unsubSettings = subscribeToStoreSettings(
      ({ settings }) => {
        setStoreSettings(settings);
      },
      () => {
        // Keep existing settings on transient listener error
      }
    );

    return () => {
      unsubProducts();
      unsubCategories();
      unsubPackages();
      unsubShipping();
      unsubBranches();
      unsubServices();
      unsubSettings();
    };
  }, [authReady, isAdmin]);

  // Inject optional GA4 / Meta Pixel scripts when configured in StoreSettings
  useEffect(() => {
    injectAnalyticsScripts(
      storeSettings.gaMeasurementId,
      storeSettings.metaPixelId
    );
  }, [storeSettings.gaMeasurementId, storeSettings.metaPixelId]);

  // Support browser Back/Forward across all storefront routes + /adminEsaf
  useEffect(() => {
    const handlePopState = () => {
      const next = parseLocationState();
      setCurrentPage(next.page);
      setShopCategory(next.category);
      setShopSearch(next.searchQuery);
      setSelectedProductId(next.productId);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Dynamic SEO Title, Meta Tags, Canonical URL, and JSON-LD Schema.org
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return;
    let title = 'هوم لايت | للأجهزة الكهربائية والإضاءة المنزلية';
    let description =
      'متجر هوم لايت لتجارة وبيع الأدوات الكهربائية، الإضاءة المعمارية، الأجهزة المنزلية، والعدد والمعدات في مصر مع خدمات التركيب والضمان.';

    const activeProduct = products.find((p) => p.id === selectedProductId);
    if (currentPage === 'product' && activeProduct) {
      title = `${activeProduct.name} | هوم لايت`;
      description = `${activeProduct.description.slice(0, 150)} - السعر ${activeProduct.price} ج.م`;
    } else if (currentPage === 'shop') {
      const catObj = categories.find((c) => c.id === shopCategory);
      title = catObj
        ? `${catObj.name} | متجر هوم لايت`
        : 'المتجر الكامل | هوم لايت للأدوات الكهربائية والإضاءة';
    } else if (currentPage === 'packages') {
      title = 'باقات تجهيز البيت | هوم لايت';
    } else if (currentPage === 'services') {
      title = 'خدمات المعاينة والتركيب والصيانة | هوم لايت';
    } else if (currentPage === 'contact') {
      title = 'تتبع الطلبات والفروع | هوم لايت';
    } else if (currentPage === 'checkout') {
      title = 'إتمام الشراء | هوم لايت';
    } else if (currentPage === 'policies') {
      title = 'سياسة الاستبدال والضمان والخصوصية | هوم لايت';
    } else if (currentPage === 'calculator') {
      title = 'احسب إضاءة غرفتك | هوم لايت';
    } else if (currentPage === 'admin') {
      title = 'لوحة إدارة المتجر | هوم لايت';
    }

    if (!(currentPage === 'admin' && /^\(\d+\)/.test(document.title))) {
      document.title = title;
    }
    setMetaTag('meta[name="description"]', description);
    setMetaTag('meta[property="og:title"]', title);
    setMetaTag('meta[property="og:description"]', description);

    const canonicalHref = window.location.href;
    let canonicalEl = document.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
    if (!canonicalEl) {
      canonicalEl = document.createElement('link');
      canonicalEl.rel = 'canonical';
      document.head.appendChild(canonicalEl);
    }
    canonicalEl.href = canonicalHref;

    let ldJson: Record<string, unknown>;
    if (currentPage === 'product' && activeProduct) {
      ldJson = {
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: activeProduct.name,
        sku: activeProduct.sku,
        description: activeProduct.description,
        image:
          activeProduct.visual.type === 'photo'
            ? activeProduct.visual.src
            : undefined,
        offers: {
          '@type': 'Offer',
          priceCurrency: 'EGP',
          price: activeProduct.price,
          availability: activeProduct.inStock
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
        },
      };
    } else {
      ldJson = {
        '@context': 'https://schema.org',
        '@type': 'Store',
        name: storeSettings.storeName,
        description,
        url: window.location.origin,
        telephone: `+2${storeSettings.phonePrimary.replace(/^0/, '0').replace(/[^0-9]/g, '')}`,
        address: {
          '@type': 'PostalAddress',
          addressCountry: 'EG',
          addressLocality: 'البصراط',
          streetAddress: storeSettings.address,
        },
      };
    }

    let scriptEl = document.getElementById(
      'homelite-jsonld'
    ) as HTMLScriptElement | null;
    if (!scriptEl) {
      scriptEl = document.createElement('script');
      scriptEl.id = 'homelite-jsonld';
      scriptEl.type = 'application/ld+json';
      document.head.appendChild(scriptEl);
    }
    scriptEl.textContent = JSON.stringify(ldJson);
  }, [currentPage, shopCategory, selectedProductId, products, categories, storeSettings]);

  // Auth Readiness Gate & Admin Role Resolution
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (!firebaseUser) {
        setIsAdmin(false);
        setCheckingAdmin(false);
        return;
      }

      setCheckingAdmin(true);
      try {
        const adminStatus = await checkIsUserAdmin(firebaseUser);
        setIsAdmin(adminStatus);
        if (firebaseUser.emailVerified) {
          await upsertUserProfile(firebaseUser, adminStatus);
        }
      } catch (error) {
        console.error('Auth verification error:', error);
        setIsAdmin(false);
      } finally {
        setCheckingAdmin(false);
      }
    });
    return unsubscribe;
  }, []);

  // Dedicated Admin-Only Experience: redirect straight to /adminEsaf on admin login,
  // and return to storefront (/) on sign out.
  const wasAdminRef = useRef(false);
  useEffect(() => {
    if (!authReady || checkingAdmin) return;
    if (isAdmin && !wasAdminRef.current) {
      wasAdminRef.current = true;
      setIsCartOpen(false);
      setIsWishlistOpen(false);
      setCurrentPage('admin');
      if (typeof window !== 'undefined' && window.location.pathname !== '/adminEsaf') {
        window.history.replaceState(null, '', '/adminEsaf');
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    } else if (!isAdmin && wasAdminRef.current) {
      wasAdminRef.current = false;
      setCurrentPage('home');
      if (typeof window !== 'undefined' && window.location.pathname === '/adminEsaf') {
        window.history.replaceState(null, '', '/');
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [authReady, checkingAdmin, isAdmin]);

  // Track real storefront visitors, page views, and product views (never track admins or /adminEsaf)
  const lastTrackedRouteRef = useRef<string>('');
  useEffect(() => {
    if (!authReady || checkingAdmin || isAdmin || currentPage === 'admin') return;
    const routeKey =
      currentPage === 'product'
        ? `product:${selectedProductId}`
        : currentPage === 'shop'
          ? `shop:${shopCategory}`
          : currentPage;
    if (lastTrackedRouteRef.current === routeKey) return;
    const isInitialLoad = lastTrackedRouteRef.current === '';
    lastTrackedRouteRef.current = routeKey;

    if (isInitialLoad) {
      trackDailyVisitAndPageView(
        currentPage === 'product' ? ['productViews'] : []
      );
    } else if (currentPage === 'product') {
      void trackStoreMetrics(['pageViews', 'productViews']);
    } else {
      trackStoreMetric('pageViews');
    }
    if (currentPage === 'product') {
      setRecentlyViewedIds(recordRecentlyViewed(selectedProductId));
    }
  }, [authReady, checkingAdmin, isAdmin, currentPage, selectedProductId, shopCategory]);

  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore storage errors
    }
  }, [cart]);

  useEffect(() => {
    try {
      window.localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(wishlist));
    } catch {
      // ignore storage errors
    }
  }, [wishlist]);

  const handleNavigate = (page: PageId, options?: NavigateOptions) => {
    const nextCategory =
      options?.category !== undefined ? options.category : shopCategory;
    const nextSearch =
      options?.searchQuery !== undefined
        ? options.searchQuery
        : page === 'shop' && options?.category !== undefined
          ? ''
          : shopSearch;
    const nextProductId = options?.productId ?? selectedProductId;

    if (options?.category !== undefined) {
      setShopCategory(options.category);
    }
    if (options?.searchQuery !== undefined) {
      setShopSearch(options.searchQuery);
    } else if (page === 'shop' && options?.category !== undefined) {
      setShopSearch('');
    }
    if (options?.productId) {
      setSelectedProductId(options.productId);
    }
    setCurrentPage(page);

    if (typeof window !== 'undefined') {
      const targetPath = buildPathForPage(
        page,
        nextCategory,
        nextSearch,
        nextProductId
      );
      if (`${window.location.pathname}${window.location.search}` !== targetPath) {
        window.history.pushState(null, '', targetPath);
      }
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddToCart = (
    product: Product,
    variant: string,
    quantity: number,
    customTitle?: string,
    customPrice?: number,
    packageId?: string
  ) => {
    const stockCap =
      !packageId && typeof product.stockQuantity === 'number'
        ? product.stockQuantity
        : undefined;

    setCart((prev) => {
      const idx = prev.findIndex(
        (item) =>
          item.productId === product.id &&
          item.variant === variant &&
          item.packageId === packageId
      );
      if (idx >= 0) {
        const next = [...prev];
        const rawQty = next[idx].quantity + quantity;
        next[idx] = {
          ...next[idx],
          quantity: stockCap !== undefined ? Math.min(stockCap, rawQty) : rawQty,
        };
        return next;
      }
      const initialQty =
        stockCap !== undefined ? Math.min(stockCap, quantity) : quantity;
      if (initialQty <= 0) return prev;
      return [
        ...prev,
        {
          productId: product.id,
          packageId,
          variant,
          quantity: initialQty,
          customTitle,
          customPrice,
        },
      ];
    });
    if (!isAdmin) {
      trackStoreMetric('cartAdds');
    }
  };

  const handleQuickAdd = (product: Product) => {
    const available =
      product.inStock &&
      (product.stockQuantity === undefined || product.stockQuantity > 0);
    if (!available) return;
    handleAddToCart(product, product.variants[0] ?? 'قياسي', 1);
    setIsCartOpen(true);
  };

  const handleUpdateQty = (productId: string, variant: string, delta: number) => {
    const product = products.find((p) => p.id === productId);
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId || item.variant !== variant) {
            return item;
          }
          const nextQty = item.quantity + delta;
          if (
            delta > 0 &&
            !item.packageId &&
            product &&
            typeof product.stockQuantity === 'number'
          ) {
            return { ...item, quantity: Math.min(product.stockQuantity, nextQty) };
          }
          return { ...item, quantity: nextQty };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const handleRemoveItem = (productId: string, variant: string) => {
    setCart((prev) =>
      prev.filter(
        (item) => !(item.productId === productId && item.variant === variant)
      )
    );
  };

  const handleToggleWishlist = (productId: string) => {
    setWishlist((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId]
    );
  };

  const handleClearWishlist = () => {
    setWishlist([]);
  };

  const handleReorder = (order: StoredOrder) => {
    let addedAny = false;
    for (const item of order.items) {
      const matched = products.find((p) => p.name === item.name);
      if (
        matched &&
        matched.inStock &&
        (matched.stockQuantity === undefined || matched.stockQuantity > 0)
      ) {
        handleAddToCart(
          matched,
          item.variant || matched.variants[0] || 'قياسي',
          item.quantity
        );
        addedAny = true;
      }
    }
    if (addedAny) {
      setIsCartOpen(true);
    } else {
      handleNavigate('shop');
    }
  };

  const handleOrderConfirmed = (order: StoredOrder) => {
    setRecentOrders((prev) => [order, ...prev]);
    setCart([]);
    if (!isAdmin) {
      trackStoreMetric('ordersCount');
    }
  };

  const handleTopBarSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch (error) {
      console.error('Sign in warning:', error);
    }
  };

  const handleTopBarSignOut = async () => {
    try {
      await signOutUser();
      if (currentPage === 'admin') {
        handleNavigate('home');
      }
    } catch (error) {
      console.error('Sign out warning:', error);
    }
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const isDedicatedAdminView = isAdmin;
  const showMobileBottomNav =
    !isDedicatedAdminView &&
    currentPage !== 'admin' &&
    currentPage !== 'checkout' &&
    currentPage !== 'product';

  return (
    <div
      dir="rtl"
      className={`min-h-screen flex flex-col bg-[#FAFAF8] text-zinc-900 ${
        showMobileBottomNav ? 'pb-[calc(58px+env(safe-area-inset-bottom))] md:pb-0' : ''
      }`}
    >
      <OfflineIndicator />
      {!isDedicatedAdminView && (
        <TopBar
          currentPage={currentPage}
          cartCount={cartCount}
          wishlistCount={wishlist.length}
          storeSettings={storeSettings}
          user={user}
          isAdmin={isAdmin}
          onSignIn={handleTopBarSignIn}
          onSignOut={handleTopBarSignOut}
          onNavigate={handleNavigate}
          onOpenCart={() => setIsCartOpen(true)}
          onOpenWishlist={() => setIsWishlistOpen(true)}
        />
      )}

      <main className="flex-1">
        <Suspense fallback={<RouteLoadingFallback />}>
          {isDedicatedAdminView ? (
            <AdminPage
              user={user}
              authReady={authReady}
              isAdmin={isAdmin}
              checkingAdmin={checkingAdmin}
              categories={categories}
              categoriesFromFirestore={categoriesFromFirestore}
              products={products}
              packages={packages}
              shippingRates={shippingRates}
              shippingFromFirestore={shippingFromFirestore}
              branches={branches}
              branchesFromFirestore={branchesFromFirestore}
              services={services}
              servicesFromFirestore={servicesFromFirestore}
              storeSettings={storeSettings}
              catalogFromFirestore={catalogFromFirestore}
              onRefreshCatalog={refreshCatalog}
              onNavigate={handleNavigate}
            />
          ) : (
            <>
              {currentPage === 'home' && (
                <HomePage
                  categories={categories}
                  products={products}
                  storeSettings={storeSettings}
                  wishlist={wishlist}
                  ratingSummaries={ratingSummaries}
                  recentlyViewedIds={recentlyViewedIds}
                  onToggleWishlist={handleToggleWishlist}
                  onNavigate={handleNavigate}
                  onQuickAdd={handleQuickAdd}
                />
              )}

              {currentPage === 'shop' && (
                <ShopPage
                  key={`${shopCategory}-${shopSearch}`}
                  categories={categories}
                  products={products}
                  initialCategory={shopCategory}
                  initialSearch={shopSearch}
                  wishlist={wishlist}
                  whatsappNumber={storeSettings.whatsappNumber}
                  ratingSummaries={ratingSummaries}
                  onToggleWishlist={handleToggleWishlist}
                  onNavigate={handleNavigate}
                  onQuickAdd={handleQuickAdd}
                />
              )}

              {currentPage === 'product' && (
                <ProductDetailPage
                  products={products}
                  productId={selectedProductId}
                  whatsappNumber={storeSettings.whatsappNumber}
                  wishlist={wishlist}
                  ratingSummaries={ratingSummaries}
                  recentlyViewedIds={recentlyViewedIds}
                  onToggleWishlist={handleToggleWishlist}
                  onAddToCart={handleAddToCart}
                  onNavigate={handleNavigate}
                  onQuickAdd={handleQuickAdd}
                />
              )}

              {currentPage === 'packages' && (
                <PackagesPage
                  packages={packages}
                  products={products}
                  onAddToCart={handleAddToCart}
                  onNavigate={handleNavigate}
                />
              )}

              {currentPage === 'services' && <ServicesPage services={services} />}

              {currentPage === 'calculator' && (
                <LightingCalculatorPage
                  products={products}
                  whatsappNumber={storeSettings.whatsappNumber}
                  onAddToCart={handleAddToCart}
                  onNavigate={handleNavigate}
                />
              )}

              {currentPage === 'contact' && (
                <ContactAndOrdersPage
                  recentOrders={recentOrders}
                  branches={branches}
                  user={user}
                  isAdmin={isAdmin}
                  storeSettings={storeSettings}
                  onReorder={handleReorder}
                  onOpenAdmin={() => handleNavigate('admin')}
                />
              )}

              {currentPage === 'checkout' && (
                <CheckoutPage
                  items={cart}
                  products={products}
                  shippingRates={shippingRates}
                  whatsappNumber={storeSettings.whatsappNumber}
                  onOrderConfirmed={handleOrderConfirmed}
                  onRefreshCatalog={refreshCatalog}
                  onNavigate={handleNavigate}
                />
              )}

              {currentPage === 'policies' && (
                <PoliciesPage onNavigate={handleNavigate} />
              )}

              {currentPage === 'admin' && (
                <AdminPage
                  user={user}
                  authReady={authReady}
                  isAdmin={isAdmin}
                  checkingAdmin={checkingAdmin}
                  categories={categories}
                  categoriesFromFirestore={categoriesFromFirestore}
                  products={products}
                  packages={packages}
                  shippingRates={shippingRates}
                  shippingFromFirestore={shippingFromFirestore}
                  branches={branches}
                  branchesFromFirestore={branchesFromFirestore}
                  services={services}
                  servicesFromFirestore={servicesFromFirestore}
                  storeSettings={storeSettings}
                  catalogFromFirestore={catalogFromFirestore}
                  liveCatalogStatus={liveCatalogStatus}
                  onRefreshCatalog={refreshCatalog}
                  onNavigate={handleNavigate}
                />
              )}
            </>
          )}
        </Suspense>
      </main>

      {!isDedicatedAdminView && (
        <>
          <Footer
            categories={categories}
            storeSettings={storeSettings}
            onNavigate={handleNavigate}
          />

          <CartDrawer
            isOpen={isCartOpen}
            items={cart}
            products={products}
            freeShippingThreshold={storeSettings.freeShippingThreshold}
            onClose={() => setIsCartOpen(false)}
            onUpdateQty={handleUpdateQty}
            onRemoveItem={handleRemoveItem}
            onCheckout={() => {
              setIsCartOpen(false);
              handleNavigate('checkout');
            }}
            onNavigate={(page) => handleNavigate(page)}
          />

          <WishlistDrawer
            isOpen={isWishlistOpen}
            wishlist={wishlist}
            products={products}
            onClose={() => setIsWishlistOpen(false)}
            onRemove={handleToggleWishlist}
            onClearAll={handleClearWishlist}
            onQuickAdd={(product) => {
              handleQuickAdd(product);
              setIsWishlistOpen(false);
            }}
            onNavigate={handleNavigate}
          />

          {currentPage !== 'admin' && currentPage !== 'checkout' && (
            <FloatingAiChat
              storeSettings={storeSettings}
              categories={categories}
              products={products}
              packages={packages}
              services={services}
              shippingRates={shippingRates}
              branches={branches}
              user={user}
              currentPage={currentPage}
              onNavigate={handleNavigate}
            />
          )}

          {showMobileBottomNav && (
            <MobileBottomNav
              currentPage={currentPage}
              cartCount={cartCount}
              onNavigate={handleNavigate}
              onOpenCart={() => setIsCartOpen(true)}
            />
          )}
        </>
      )}
    </div>
  );
}
