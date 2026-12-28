import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Box,
  Check,
  Copy,
  Database,
  Download,
  Edit3,
  FolderTree,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  MessageCircle,
  MessageSquare,
  Package,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Star,
  Tag,
  Trash2,
  Truck,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import {
  buildWhatsAppUrl,
  formatEGP,
  type BranchInfo,
  type CategoryId,
  type CategoryInfo,
  type CouponCode,
  type HomePackage,
  type Product,
  type ProductReview,
  type ServiceItem,
  type ShippingRate,
  type StoreSettings,
} from '../data/storeData';
import {
  signInWithGoogle,
  signOutUser,
  type User,
} from '../lib/firebase';
import {
  subscribeAllAiChats,
  type AiChatSession,
} from '../lib/aiChatStore';
import { AdminAiChatsPanel } from '../components/AdminAiChatsPanel';
import { FloatingAdminChat } from '../components/FloatingAdminChat';
import { AdminAnalyticsPanel } from '../components/AdminAnalyticsPanel';
import {
  AdminLiveActivityPanel,
  type LiveChannelKey,
  type LiveChannelStatus,
} from '../components/AdminLiveActivityPanel';
import {
  getBrowserNotificationPermission,
  loadAdminAlertPrefs,
  playAdminAlertChime,
  requestAdminNotificationPermission,
  saveAdminAlertPrefs,
  sendAdminBrowserNotification,
  type AdminAlertKind,
  type AdminAlertPrefs,
} from '../lib/adminAlerts';
import {
  subscribeDailyAnalytics,
  type DailyAnalyticsDoc,
} from '../lib/siteAnalytics';
import {
  addAdminEmailGrant,
  addAdminGrant,
  checkCatalogSeeded,
  deleteBookingFromFirestore,
  deleteBranchFromFirestore,
  deleteCategoryFromFirestore,
  deleteCouponFromFirestore,
  deleteInquiryFromFirestore,
  deleteOrderFromFirestore,
  deletePackageFromFirestore,
  deleteProductFromFirestore,
  deleteReviewFromFirestore,
  deleteServiceFromFirestore,
  deleteShippingRateFromFirestore,
  ensureDefaultBranchesInFirestore,
  ensureDefaultCategoriesInFirestore,
  ensureDefaultCouponsInFirestore,
  ensureDefaultServicesInFirestore,
  ensureDefaultShippingRatesInFirestore,
  fetchAdminEmailList,
  fetchAdminList,
  fetchAllBookings,
  fetchAllCoupons,
  fetchAllInquiries,
  fetchAllOrders,
  fetchAllReviews,
  getCategoryLabel,
  normalizeAdminEmail,
  removeAdminEmailGrant,
  removeAdminGrant,
  sanitizeDocId,
  saveBranchToFirestore,
  saveCategoryToFirestore,
  saveCouponToFirestore,
  savePackageToFirestore,
  saveProductToFirestore,
  saveServiceToFirestore,
  saveShippingRateToFirestore,
  saveStoreSettingsToFirestore,
  seedInitialCatalogToFirestore,
  subscribeToAllAdminEmails,
  subscribeToAllAdmins,
  subscribeToAllBookings,
  subscribeToAllCoupons,
  subscribeToAllInquiries,
  subscribeToAllOrders,
  subscribeToAllReviews,
  updateBookingInFirestore,
  updateInquiryStatusInFirestore,
  updateOrderStatusInFirestore,
  updateReviewApproval,
  type AdminEmailRecord,
  type AdminRecord,
  type BookingStatus,
  type ContactInquiryRecord,
  type FirestoreOrder,
  type InquiryStatus,
  type OrderStatus,
  type ServiceBookingRecord,
} from '../lib/firestoreStore';
import { uploadDeviceImage } from '../lib/imageUpload';
import type { PageId } from '../types/navigation';

interface AdminPageProps {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  checkingAdmin: boolean;
  categories: CategoryInfo[];
  categoriesFromFirestore: boolean;
  products: Product[];
  packages: HomePackage[];
  shippingRates: ShippingRate[];
  shippingFromFirestore: boolean;
  branches: BranchInfo[];
  branchesFromFirestore: boolean;
  services: ServiceItem[];
  servicesFromFirestore: boolean;
  storeSettings: StoreSettings;
  catalogFromFirestore: boolean;
  liveCatalogStatus?: {
    products: 'connecting' | 'live' | 'error';
    catalog: 'connecting' | 'live' | 'error';
    shipping: 'connecting' | 'live' | 'error';
    operations: 'connecting' | 'live' | 'error';
  };
  onRefreshCatalog: () => Promise<void>;
  onNavigate: (page: PageId) => void;
}

type AdminTab =
  | 'overview'
  | 'categories'
  | 'products'
  | 'packages'
  | 'orders'
  | 'bookings'
  | 'aiChats'
  | 'reviews'
  | 'shipping'
  | 'operations'
  | 'settings'
  | 'admins';

function downloadCsvFile(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | undefined | null>>
) {
  const escapeCell = (val: string | number | undefined | null) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ].join('\r\n');
  const blob = new Blob([`\uFEFF${csvContent}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function parseArabicOrIsoDate(dateStr: string): Date | null {
  if (!dateStr) return null;
  const isoMatch = dateStr.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (isoMatch) {
    const d = new Date(
      Number(isoMatch[1]),
      Number(isoMatch[2]) - 1,
      Number(isoMatch[3])
    );
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const dmyMatch = dateStr.match(/(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (dmyMatch) {
    const d = new Date(
      Number(dmyMatch[3]),
      Number(dmyMatch[2]) - 1,
      Number(dmyMatch[1])
    );
    return Number.isNaN(d.getTime()) ? null : d;
  }
  const parsed = new Date(dateStr);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

const PRESET_PHOTOS = [
  {
    label: 'إضاءة معمارية وثريات',
    src: '/src/assets/images/homelite_cat_lighting_1797575638872.jpg',
  },
  {
    label: 'مسار إضاءة مغناطيسي ليد',
    src: '/src/assets/images/homelite_prod_track_light_1797664743640.jpg',
  },
  {
    label: 'بروفايل ألومنيوم ليد مخفي',
    src: '/src/assets/images/homelite_prod_led_profile_1797664742998.jpg',
  },
  {
    label: 'مجموعة أجهزة المطبخ الحديثة',
    src: '/src/assets/images/homelite_cat_appliances_1797575640749.jpg',
  },
  {
    label: 'مسطح طهي حثي رقمي',
    src: '/src/assets/images/homelite_prod_induction_hob_1797664743352.jpg',
  },
  {
    label: 'مروحة سقف DC صامتة بإضاءة',
    src: '/src/assets/images/homelite_prod_ceiling_fan_1797664743475.jpg',
  },
  {
    label: 'عدة الصيانة الكهربائية الاحترافية',
    src: '/src/assets/images/homelite_cat_tools_1797575640302.jpg',
  },
  {
    label: 'هيلتي ومثقاب خرسانة كهربائي',
    src: '/src/assets/images/homelite_prod_hammer_drill_1797664758934.jpg',
  },
  {
    label: 'منظم ومثبت جهد رقمي',
    src: '/src/assets/images/homelite_prod_stabilizer_1797664759973.jpg',
  },
  {
    label: 'مفاتيح ذكية ولوحة توزيع نحاسية',
    src: '/src/assets/images/homelite_cat_switches_1797575640831.jpg',
  },
  {
    label: 'قاطع حماية ذكي Wi-Fi',
    src: '/src/assets/images/homelite_prod_smart_breaker_1797664760130.jpg',
  },
  {
    label: 'بكرة تمديد وكابل حماية 15 متر',
    src: '/src/assets/images/homelite_prod_surge_reel_1797664762807.jpg',
  },
];

const MOTIF_TO_PHOTO_FALLBACK: Record<string, string> = {
  'track-light': '/src/assets/images/homelite_prod_track_light_1797664743640.jpg',
  'led-profile': '/src/assets/images/homelite_prod_led_profile_1797664742998.jpg',
  'induction-hob': '/src/assets/images/homelite_prod_induction_hob_1797664743352.jpg',
  'ceiling-fan': '/src/assets/images/homelite_prod_ceiling_fan_1797664743475.jpg',
  'hammer-drill': '/src/assets/images/homelite_prod_hammer_drill_1797664758934.jpg',
  stabilizer: '/src/assets/images/homelite_prod_stabilizer_1797664759973.jpg',
  'smart-breaker': '/src/assets/images/homelite_prod_smart_breaker_1797664760130.jpg',
  'surge-reel': '/src/assets/images/homelite_prod_surge_reel_1797664762807.jpg',
};

function resolvePhotoSrc(visual: Product['visual']): string {
  if (visual.type === 'photo') {
    return visual.src;
  }
  return MOTIF_TO_PHOTO_FALLBACK[visual.motif] ?? PRESET_PHOTOS[0].src;
}

export function AdminPage({
  user,
  authReady,
  isAdmin,
  checkingAdmin,
  categories,
  categoriesFromFirestore,
  products,
  packages,
  shippingRates,
  shippingFromFirestore,
  branches,
  branchesFromFirestore,
  services,
  servicesFromFirestore,
  storeSettings,
  catalogFromFirestore,
  liveCatalogStatus,
  onRefreshCatalog,
  onNavigate,
}: AdminPageProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [authError, setAuthError] = useState('');
  const [isSigningIn, setIsSigningIn] = useState(false);

  const [orders, setOrders] = useState<FirestoreOrder[]>([]);
  const [bookings, setBookings] = useState<ServiceBookingRecord[]>([]);
  const [inquiries, setInquiries] = useState<ContactInquiryRecord[]>([]);
  const [aiChats, setAiChats] = useState<AiChatSession[]>([]);
  const [dailyAnalytics, setDailyAnalytics] = useState<DailyAnalyticsDoc[]>([]);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [coupons, setCoupons] = useState<CouponCode[]>([]);
  const [adminsList, setAdminsList] = useState<AdminRecord[]>([]);
  const [adminEmailsList, setAdminEmailsList] = useState<AdminEmailRecord[]>([]);
  const [isSeeded, setIsSeeded] = useState(true);
  const [loadingAdminData, setLoadingAdminData] = useState(false);
  const [actionBanner, setActionBanner] = useState('');
  const [seeding, setSeeding] = useState(false);
  const [liveSyncActive, setLiveSyncActive] = useState(false);
  const [lastEventAt, setLastEventAt] = useState<number | null>(null);
  const [channelStatus, setChannelStatus] = useState<
    Record<LiveChannelKey, LiveChannelStatus>
  >({
    orders: 'connecting',
    bookings: 'connecting',
    inquiries: 'connecting',
    aiChats: 'connecting',
    reviews: 'connecting',
    products: 'connecting',
    catalog: 'connecting',
    shipping: 'connecting',
    coupons: 'connecting',
    operations: 'connecting',
    analytics: 'connecting',
  });
  const [alertPrefs, setAlertPrefs] = useState<AdminAlertPrefs>(() =>
    loadAdminAlertPrefs()
  );
  const [notificationPermission, setNotificationPermission] = useState<
    NotificationPermission | 'unsupported'
  >(() => getBrowserNotificationPermission());
  const alertPrefsRef = useRef<AdminAlertPrefs>(alertPrefs);
  useEffect(() => {
    alertPrefsRef.current = alertPrefs;
  }, [alertPrefs]);

  const initialOrdersSeenRef = useRef(false);
  const knownOrderNumbersRef = useRef<Set<string>>(new Set());
  const initialBookingsSeenRef = useRef(false);
  const knownBookingRefsRef = useRef<Set<string>>(new Set());
  const initialInquiriesSeenRef = useRef(false);
  const knownInquiryIdsRef = useRef<Set<string>>(new Set());
  const initialReviewsSeenRef = useRef(false);
  const knownReviewIdsRef = useRef<Set<string>>(new Set());
  const initialAiChatsSeenRef = useRef(false);
  const knownAiUnreadRef = useRef<number>(0);
  const initialLowStockSeenRef = useRef(false);
  const knownLowStockIdsRef = useRef<Set<string>>(new Set());

  // Store Settings draft
  const [settingsDraft, setSettingsDraft] = useState<StoreSettings>(storeSettings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [uploadingHeroImage, setUploadingHeroImage] = useState(false);
  const [settingsImageError, setSettingsImageError] = useState('');

  // Filters & search
  const [productSearch, setProductSearch] = useState('');
  const [productCategoryFilter, setProductCategoryFilter] = useState<
    CategoryId | 'all'
  >('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<
    OrderStatus | 'all'
  >('all');
  const [orderDateFilter, setOrderDateFilter] = useState<
    'all' | 'today' | 'week' | 'month'
  >('all');
  const [orderGovFilter, setOrderGovFilter] = useState<string>('all');
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<FirestoreOrder | null>(null);
  const [bookingsSubTab, setBookingsSubTab] = useState<'bookings' | 'inquiries'>(
    'bookings'
  );

  // Inline Quick Edit Product state
  const [quickEditProductId, setQuickEditProductId] = useState<string | null>(null);
  const [quickEditPrice, setQuickEditPrice] = useState('');
  const [quickEditStock, setQuickEditStock] = useState('');
  const [savingQuickEdit, setSavingQuickEdit] = useState(false);

  // Inline delete confirmations
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  // Category Editor Modal State
  const [editingCategory, setEditingCategory] = useState<CategoryInfo | null>(null);
  const [isNewCategory, setIsNewCategory] = useState(false);
  const [savingCategory, setSavingCategory] = useState(false);
  const [uploadingCategoryImage, setUploadingCategoryImage] = useState(false);
  const [categoryImageError, setCategoryImageError] = useState('');

  // Product Editor Modal State
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isNewProduct, setIsNewProduct] = useState(false);
  const [productVariantsText, setProductVariantsText] = useState('');
  const [productSpecsText, setProductSpecsText] = useState('');
  const [savingProduct, setSavingProduct] = useState(false);
  const [uploadingProductImage, setUploadingProductImage] = useState(false);
  const [productImageError, setProductImageError] = useState('');

  // Package Editor Modal State
  const [editingPackage, setEditingPackage] = useState<HomePackage | null>(null);
  const [isNewPackage, setIsNewPackage] = useState(false);
  const [packageItemsText, setPackageItemsText] = useState('');
  const [savingPackage, setSavingPackage] = useState(false);

  // Shipping Rate & Coupon Modals
  const [editingShipping, setEditingShipping] = useState<ShippingRate | null>(null);
  const [isNewShipping, setIsNewShipping] = useState(false);
  const [savingShipping, setSavingShipping] = useState(false);

  const [editingCoupon, setEditingCoupon] = useState<CouponCode | null>(null);
  const [isNewCoupon, setIsNewCoupon] = useState(false);
  const [savingCoupon, setSavingCoupon] = useState(false);

  // Branch & Service Modals
  const [editingBranch, setEditingBranch] = useState<BranchInfo | null>(null);
  const [isNewBranch, setIsNewBranch] = useState(false);
  const [savingBranch, setSavingBranch] = useState(false);

  const [editingService, setEditingService] = useState<ServiceItem | null>(null);
  const [isNewService, setIsNewService] = useState(false);
  const [serviceDeliverablesText, setServiceDeliverablesText] = useState('');
  const [savingService, setSavingService] = useState(false);

  // Admin grant forms (email-first + legacy UID)
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');
  const [newAdminNote, setNewAdminNote] = useState('');
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [savingAdminEmail, setSavingAdminEmail] = useState(false);
  const [newGrantEmail, setNewGrantEmail] = useState('');
  const [newGrantNote, setNewGrantNote] = useState('');

  useEffect(() => {
    setSettingsDraft(storeSettings);
  }, [storeSettings]);

  const showToast = useCallback((msg: string) => {
    setActionBanner(msg);
    window.setTimeout(() => setActionBanner(''), 4500);
  }, []);

  const triggerAdminAlert = useCallback(
    (kind: AdminAlertKind, title: string, body: string) => {
      showToast(`${title}: ${body}`);
      setLastEventAt(Date.now());
      if (alertPrefsRef.current.soundEnabled) {
        playAdminAlertChime(kind);
      }
      if (alertPrefsRef.current.browserNotifyEnabled) {
        sendAdminBrowserNotification(title, body);
      }
    },
    [showToast]
  );

  const handleToggleSound = useCallback(() => {
    setAlertPrefs((prev) => {
      const next = { ...prev, soundEnabled: !prev.soundEnabled };
      saveAdminAlertPrefs(next);
      if (next.soundEnabled) {
        playAdminAlertChime('chat');
      }
      return next;
    });
  }, []);

  const handleTestSound = useCallback(() => {
    playAdminAlertChime('order');
    showToast('تم تشغيل نغمة تنبيه الطلبات الجديدة.');
  }, [showToast]);

  const handleToggleBrowserNotifications = useCallback(async () => {
    const currentPerm = getBrowserNotificationPermission();
    setNotificationPermission(currentPerm);
    if (currentPerm === 'unsupported') {
      showToast('هذا المتصفح لا يدعم إشعارات سطح المكتب.');
      return;
    }
    if (alertPrefs.browserNotifyEnabled && currentPerm === 'granted') {
      const next = { ...alertPrefs, browserNotifyEnabled: false };
      setAlertPrefs(next);
      saveAdminAlertPrefs(next);
      showToast('تم إيقاف إشعارات المتصفح.');
      return;
    }
    const perm = await requestAdminNotificationPermission();
    setNotificationPermission(perm);
    if (perm === 'granted') {
      const next = { ...alertPrefs, browserNotifyEnabled: true };
      setAlertPrefs(next);
      saveAdminAlertPrefs(next);
      sendAdminBrowserNotification(
        'تم تفعيل الإشعارات المباشرة',
        'ستصلك تنبيهات فورية عند وصول طلبات أو حجوزات أو رسائل جديدة.'
      );
      showToast('تم تفعيل إشعارات المتصفح بنجاح.');
    } else {
      showToast('تم رفض إذن الإشعارات من المتصفح.');
    }
  }, [alertPrefs, showToast]);

  const loadAdminDashboardData = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingAdminData(true);
    try {
      const [
        ordersData,
        bookingsData,
        inquiriesData,
        reviewsData,
        couponsData,
        adminsData,
        adminEmailsData,
        seededFlag,
      ] = await Promise.all([
        fetchAllOrders(),
        fetchAllBookings(),
        fetchAllInquiries(),
        fetchAllReviews().catch(() => [] as ProductReview[]),
        fetchAllCoupons(),
        fetchAdminList(),
        fetchAdminEmailList().catch(() => [] as AdminEmailRecord[]),
        checkCatalogSeeded(),
        onRefreshCatalog(),
      ]);
      setOrders(ordersData);
      setBookings(bookingsData);
      setInquiries(inquiriesData);
      setReviews(reviewsData);
      setCoupons(couponsData);
      setAdminsList(adminsData);
      setAdminEmailsList(adminEmailsData);
      setIsSeeded(seededFlag);
      setLastEventAt(Date.now());
    } finally {
      setLoadingAdminData(false);
    }
  }, [isAdmin, onRefreshCatalog]);

  // Only check initial seed flag on mount — all collections hydrate live via onSnapshot
  useEffect(() => {
    if (!isAdmin) return;
    void checkCatalogSeeded()
      .then((seededFlag) => setIsSeeded(seededFlag))
      .catch(() => {});
  }, [isAdmin]);

  // Sync catalog/shipping/operations live channel statuses from App.tsx
  useEffect(() => {
    if (!liveCatalogStatus) return;
    setChannelStatus((prev) => ({
      ...prev,
      products: liveCatalogStatus.products,
      catalog: liveCatalogStatus.catalog,
      shipping: liveCatalogStatus.shipping,
      operations: liveCatalogStatus.operations,
    }));
  }, [liveCatalogStatus]);

  // Real-time listeners for ALL admin-monitored Firestore collections
  useEffect(() => {
    if (!isAdmin || !authReady) {
      setLiveSyncActive(false);
      initialOrdersSeenRef.current = false;
      knownOrderNumbersRef.current = new Set();
      initialBookingsSeenRef.current = false;
      knownBookingRefsRef.current = new Set();
      initialInquiriesSeenRef.current = false;
      knownInquiryIdsRef.current = new Set();
      initialReviewsSeenRef.current = false;
      knownReviewIdsRef.current = new Set();
      initialAiChatsSeenRef.current = false;
      knownAiUnreadRef.current = 0;
      initialLowStockSeenRef.current = false;
      knownLowStockIdsRef.current = new Set();
      return;
    }

    const markChannel = (key: LiveChannelKey, status: LiveChannelStatus) => {
      setChannelStatus((prev) =>
        prev[key] === status ? prev : { ...prev, [key]: status }
      );
      if (status === 'live') {
        setLiveSyncActive(true);
        setLastEventAt(Date.now());
      }
    };

    const unsubOrders = subscribeToAllOrders(
      (liveOrders) => {
        markChannel('orders', 'live');
        if (!initialOrdersSeenRef.current) {
          initialOrdersSeenRef.current = true;
          knownOrderNumbersRef.current = new Set(
            liveOrders.map((o) => o.orderNumber)
          );
        } else {
          const newcomers = liveOrders.filter(
            (o) => !knownOrderNumbersRef.current.has(o.orderNumber)
          );
          if (newcomers.length > 0) {
            triggerAdminAlert(
              'order',
              'طلب جديد وصل الآن',
              `#${newcomers[0].orderNumber} — ${newcomers[0].customerName} (${formatEGP(newcomers[0].total)})`
            );
          }
          knownOrderNumbersRef.current = new Set(
            liveOrders.map((o) => o.orderNumber)
          );
        }
        setOrders(liveOrders);
      },
      () => {
        markChannel('orders', 'error');
        setLiveSyncActive(false);
      }
    );

    const unsubBookings = subscribeToAllBookings(
      (liveBookings) => {
        markChannel('bookings', 'live');
        if (!initialBookingsSeenRef.current) {
          initialBookingsSeenRef.current = true;
          knownBookingRefsRef.current = new Set(
            liveBookings.map((b) => b.refNumber)
          );
        } else {
          const newcomers = liveBookings.filter(
            (b) => !knownBookingRefsRef.current.has(b.refNumber)
          );
          if (newcomers.length > 0) {
            triggerAdminAlert(
              'booking',
              'حجز معاينة/تركيب جديد',
              `${newcomers[0].name} — ${newcomers[0].serviceTitle}`
            );
          }
          knownBookingRefsRef.current = new Set(
            liveBookings.map((b) => b.refNumber)
          );
        }
        setBookings(liveBookings);
      },
      () => markChannel('bookings', 'error')
    );

    const unsubInquiries = subscribeToAllInquiries(
      (liveInquiries) => {
        markChannel('inquiries', 'live');
        if (!initialInquiriesSeenRef.current) {
          initialInquiriesSeenRef.current = true;
          knownInquiryIdsRef.current = new Set(liveInquiries.map((i) => i.id));
        } else {
          const newcomers = liveInquiries.filter(
            (i) => !knownInquiryIdsRef.current.has(i.id)
          );
          if (newcomers.length > 0) {
            triggerAdminAlert(
              'inquiry',
              'رسالة تواصل جديدة',
              `${newcomers[0].name}: ${newcomers[0].message.slice(0, 60)}`
            );
          }
          knownInquiryIdsRef.current = new Set(liveInquiries.map((i) => i.id));
        }
        setInquiries(liveInquiries);
      },
      () => markChannel('inquiries', 'error')
    );

    const unsubReviews = subscribeToAllReviews(
      (liveReviews) => {
        markChannel('reviews', 'live');
        if (!initialReviewsSeenRef.current) {
          initialReviewsSeenRef.current = true;
          knownReviewIdsRef.current = new Set(liveReviews.map((r) => r.id));
        } else {
          const newcomers = liveReviews.filter(
            (r) => !knownReviewIdsRef.current.has(r.id) && !r.approved
          );
          if (newcomers.length > 0) {
            triggerAdminAlert(
              'review',
              'تقييم جديد بانتظار المراجعة',
              `${newcomers[0].authorName} قيّم ${newcomers[0].productName} (${newcomers[0].rating}/5)`
            );
          }
          knownReviewIdsRef.current = new Set(liveReviews.map((r) => r.id));
        }
        setReviews(liveReviews);
      },
      () => markChannel('reviews', 'error')
    );

    const unsubCoupons = subscribeToAllCoupons(
      (liveCoupons) => {
        markChannel('coupons', 'live');
        setCoupons(liveCoupons);
      },
      () => markChannel('coupons', 'error')
    );

    const unsubAdmins = subscribeToAllAdmins(
      (liveAdmins) => {
        setAdminsList(liveAdmins);
      },
      () => {
        // Keep existing list on transient error
      }
    );

    const unsubAdminEmails = subscribeToAllAdminEmails(
      (liveEmails) => {
        setAdminEmailsList(liveEmails);
      },
      () => {
        // Keep existing list on transient error
      }
    );

    const unsubAiChats = subscribeAllAiChats(
      (liveChats) => {
        markChannel('aiChats', 'live');
        const unreadSum = liveChats.reduce((s, c) => s + c.unreadForAdmin, 0);
        if (!initialAiChatsSeenRef.current) {
          initialAiChatsSeenRef.current = true;
          knownAiUnreadRef.current = unreadSum;
        } else if (unreadSum > knownAiUnreadRef.current && liveChats[0]) {
          triggerAdminAlert(
            'chat',
            'رسالة شات جديدة',
            `${liveChats[0].visitorName}: ${(liveChats[0].lastMessage || '').slice(0, 60)}`
          );
          knownAiUnreadRef.current = unreadSum;
        } else {
          knownAiUnreadRef.current = unreadSum;
        }
        setAiChats(liveChats);
      },
      () => markChannel('aiChats', 'error')
    );

    const unsubAnalytics = subscribeDailyAnalytics(
      (days) => {
        markChannel('analytics', 'live');
        setDailyAnalytics(days);
      },
      () => markChannel('analytics', 'error')
    );

    return () => {
      unsubOrders();
      unsubBookings();
      unsubInquiries();
      unsubReviews();
      unsubCoupons();
      unsubAdmins();
      unsubAdminEmails();
      unsubAiChats();
      unsubAnalytics();
      setLiveSyncActive(false);
    };
  }, [isAdmin, authReady, triggerAdminAlert]);

  // Live low-stock alert when products drop to <= 5 or run out of stock
  useEffect(() => {
    if (!isAdmin || !authReady || !catalogFromFirestore) return;
    const currentLowIds = new Set(
      products
        .filter(
          (p) =>
            !p.inStock ||
            (typeof p.stockQuantity === 'number' && p.stockQuantity <= 5)
        )
        .map((p) => p.id)
    );
    if (!initialLowStockSeenRef.current) {
      initialLowStockSeenRef.current = true;
      knownLowStockIdsRef.current = currentLowIds;
      return;
    }
    const newlyLow = products.filter(
      (p) => currentLowIds.has(p.id) && !knownLowStockIdsRef.current.has(p.id)
    );
    if (newlyLow.length > 0) {
      const first = newlyLow[0];
      const out = !first.inStock || (first.stockQuantity ?? 0) === 0;
      triggerAdminAlert(
        'stock',
        out ? 'نفاد مخزون منتج' : 'تنبيه مخزون منخفض',
        `${first.name} (${out ? 'غير متوفر' : `متبقي ${first.stockQuantity}`})`
      );
    }
    knownLowStockIdsRef.current = currentLowIds;
  }, [products, isAdmin, authReady, catalogFromFirestore, triggerAdminAlert]);

  const handleGoogleSignIn = async () => {
    setAuthError('');
    setIsSigningIn(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const fbErr = err as { code?: string; message?: string };
      const code = fbErr?.code ?? '';
      const message = fbErr?.message ?? '';

      if (code === 'auth/popup-closed-by-user' || message.includes('popup-closed-by-user')) {
        setAuthError('تم إغلاق نافذة تسجيل الدخول قبل إكمال العملية.');
      } else if (code === 'auth/popup-blocked' || message.includes('popup-blocked')) {
        setAuthError(
          'المتصفح منع فتح نافذة تسجيل الدخول المنبثقة (auth/popup-blocked). اضغط على أيقونة حظر النوافذ في شريط العنوان واختر "السماح دائماً بالنوافذ المنبثقة"، أو افتح المعاينة في تبويب جديد ثم أعد المحاولة.'
        );
      } else if (code === 'auth/unauthorized-domain' || message.includes('unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        setAuthError(
          `النطاق الحالي (${host}) غير مصرح له في إعدادات Firebase Authentication (${code}). أضفه في Authorized domains داخل Firebase Console أو افتح التطبيق من الرابط الرئيسي.`
        );
      } else if (code === 'auth/operation-not-allowed') {
        setAuthError(
          'تسجيل الدخول عبر Google غير مفعّل في مشروع Firebase (auth/operation-not-allowed).'
        );
      } else if (code === 'auth/network-request-failed') {
        setAuthError(
          'تعذر الاتصال بخوادم Google بسبب الشبكة أو إضافة حظر الإعلانات (auth/network-request-failed).'
        );
      } else {
        setAuthError(
          `تعذر إتمام تسجيل الدخول بحساب Google (${code || 'unknown'}). تأكد من السماح بالنوافذ المنبثقة وإلغاء حظر الكوكيز لهذه الصفحة ثم حاول مرة أخرى.`
        );
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSeedDatabase = async () => {
    setSeeding(true);
    try {
      await seedInitialCatalogToFirestore();
      await onRefreshCatalog();
      await loadAdminDashboardData();
      setIsSeeded(true);
      showToast('تم ترحيل المنتجات والباقات والطلبات الافتراضية إلى قاعدة البيانات بنجاح.');
    } catch {
      showToast('تعذر ترحيل البيانات الافتراضية، تحقق من صلاحيات المدير.');
    } finally {
      setSeeding(false);
    }
  };

  // --- Category Editor Handlers ---
  const openNewCategoryModal = () => {
    setIsNewCategory(true);
    setCategoryImageError('');
    setEditingCategory({
      id: `cat-${Date.now()}`,
      name: '',
      subtitle: '',
      image: PRESET_PHOTOS[0].src,
      alt: '',
    });
  };

  const openEditCategoryModal = (cat: CategoryInfo) => {
    setIsNewCategory(false);
    setCategoryImageError('');
    setEditingCategory({ ...cat });
  };

  const handleCategoryDeviceImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editingCategory) return;
    setCategoryImageError('');
    setUploadingCategoryImage(true);
    try {
      const { url, source } = await uploadDeviceImage(file, 'categories');
      setEditingCategory((prev) => (prev ? { ...prev, image: url } : prev));
      showToast(
        source === 'storage'
          ? 'تم رفع الصورة على Firebase Storage بنجاح.'
          : 'تم ضغط الصورة وتجهيزها للحفظ.'
      );
    } catch (err) {
      setCategoryImageError(
        err instanceof Error ? err.message : 'تعذر تحميل الصورة المختارة.'
      );
    } finally {
      setUploadingCategoryImage(false);
    }
  };

  const handleSaveCategory = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingCategory) return;
    if (editingCategory.name.trim().length < 2) {
      showToast('يرجى إدخال اسم القسم (حرفان على الأقل).');
      return;
    }

    setSavingCategory(true);
    try {
      if (!categoriesFromFirestore) {
        await ensureDefaultCategoriesInFirestore();
      }
      await saveCategoryToFirestore(
        {
          ...editingCategory,
          alt: editingCategory.alt.trim() || editingCategory.name.trim(),
          subtitle: editingCategory.subtitle.trim() || 'تجهيزات كهربائية حديثة',
        },
        isNewCategory
      );
      setEditingCategory(null);
      await onRefreshCatalog();
      showToast(
        isNewCategory
          ? 'تمت إضافة القسم الجديد بنجاح.'
          : 'تم تحديث بيانات القسم بنجاح.'
      );
    } finally {
      setSavingCategory(false);
    }
  };

  const handleDeleteCategory = async (categoryId: string) => {
    if (categories.length <= 1) {
      showToast('يجب الإبقاء على قسم واحد على الأقل داخل المتجر.');
      setConfirmDeleteKey(null);
      return;
    }
    if (!categoriesFromFirestore) {
      await ensureDefaultCategoriesInFirestore();
    }
    await deleteCategoryFromFirestore(categoryId);
    setConfirmDeleteKey(null);
    await onRefreshCatalog();
    showToast('تم حذف القسم من قاعدة البيانات.');
  };

  // --- Product Editor Handlers ---
  const openNewProductModal = () => {
    const newId = `p-${Date.now()}`;
    const defaultCat = categories[0]?.id ?? 'lighting';
    setIsNewProduct(true);
    setProductImageError('');
    setEditingProduct({
      id: newId,
      sku: `HL-${Math.floor(500 + Math.random() * 400)}`,
      name: '',
      category: defaultCat,
      categoryLabel: getCategoryLabel(defaultCat, categories),
      price: 1200,
      oldPrice: undefined,
      shortSpec: '',
      description: '',
      warranty: 'ضمان سنتين',
      inStock: true,
      stockQuantity: 15,
      featured: false,
      variants: ['قياسي'],
      specs: [{ label: 'الجهد الكهربائي', value: '220–240 فولت' }],
      visual: {
        type: 'photo',
        src: PRESET_PHOTOS[0].src,
      },
      galleryImages: [],
    });
    setProductVariantsText('قياسي');
    setProductSpecsText('الجهد الكهربائي: 220–240 فولت');
  };

  const openEditProductModal = (product: Product) => {
    setIsNewProduct(false);
    setProductImageError('');
    setEditingProduct({
      ...product,
      stockQuantity:
        typeof product.stockQuantity === 'number'
          ? product.stockQuantity
          : product.inStock
            ? 15
            : 0,
      galleryImages: (product.galleryImages ?? []).slice(0, 5),
      visual: {
        type: 'photo',
        src: resolvePhotoSrc(product.visual),
      },
    });
    setProductVariantsText(product.variants.join('\n'));
    setProductSpecsText(
      product.specs.map((s) => `${s.label}: ${s.value}`).join('\n')
    );
  };

  const handleProductDeviceImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editingProduct) return;
    setProductImageError('');
    setUploadingProductImage(true);
    try {
      const { url, source } = await uploadDeviceImage(file, 'products');
      setEditingProduct((prev) =>
        prev ? { ...prev, visual: { type: 'photo', src: url } } : prev
      );
      showToast(
        source === 'storage'
          ? 'تم رفع صورة المنتج على Firebase Storage بنجاح.'
          : 'تم ضغط صورة المنتج وتجهيزها للحفظ.'
      );
    } catch (err) {
      setProductImageError(
        err instanceof Error ? err.message : 'تعذر تحميل الصورة المختارة.'
      );
    } finally {
      setUploadingProductImage(false);
    }
  };

  const handleProductGalleryImages = async (
    e: ChangeEvent<HTMLInputElement>
  ) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0 || !editingProduct) return;
    setProductImageError('');
    setUploadingProductImage(true);
    try {
      const current = editingProduct.galleryImages ?? [];
      const slotsLeft = Math.max(0, 5 - current.length);
      const uploadedUrls: string[] = [];
      for (const file of files.slice(0, slotsLeft)) {
        const { url } = await uploadDeviceImage(file, 'products');
        uploadedUrls.push(url);
      }
      setEditingProduct((prev) =>
        prev
          ? {
              ...prev,
              galleryImages: [...(prev.galleryImages ?? []), ...uploadedUrls].slice(
                0,
                5
              ),
            }
          : prev
      );
    } catch (err) {
      setProductImageError(
        err instanceof Error ? err.message : 'تعذر معالجة صور المعرض.'
      );
    } finally {
      setUploadingProductImage(false);
    }
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    if (editingProduct.name.trim().length < 2 || editingProduct.price <= 0) {
      showToast('يرجى إدخال اسم المنتج وسعر أكبر من صفر.');
      return;
    }

    const variants = productVariantsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const specs = productSpecsText
      .split('\n')
      .map((line) => {
        const idx = line.indexOf(':');
        if (idx === -1) return null;
        return {
          label: line.slice(0, idx).trim(),
          value: line.slice(idx + 1).trim(),
        };
      })
      .filter((s): s is { label: string; value: string } => Boolean(s && s.label && s.value));

    const safeStock = Math.max(
      0,
      Math.floor(Number(editingProduct.stockQuantity ?? 0))
    );

    setSavingProduct(true);
    try {
      await saveProductToFirestore(
        {
          ...editingProduct,
          categoryLabel: getCategoryLabel(editingProduct.category, categories),
          stockQuantity: safeStock,
          inStock: safeStock > 0 && editingProduct.inStock,
          variants: variants.length > 0 ? variants : ['قياسي'],
          specs,
          visual: {
            type: 'photo',
            src: resolvePhotoSrc(editingProduct.visual),
          },
          galleryImages: (editingProduct.galleryImages ?? []).slice(0, 5),
        },
        isNewProduct
      );
      setEditingProduct(null);
      await onRefreshCatalog();
      showToast(
        isNewProduct
          ? 'تمت إضافة المنتج الجديد إلى قاعدة البيانات.'
          : 'تم حفظ تعديلات المنتج بنجاح.'
      );
    } finally {
      setSavingProduct(false);
    }
  };

  const handleToggleProductStock = async (product: Product) => {
    const nextInStock = !product.inStock;
    const nextStock = nextInStock
      ? product.stockQuantity && product.stockQuantity > 0
        ? product.stockQuantity
        : 10
      : 0;
    await saveProductToFirestore(
      { ...product, inStock: nextInStock, stockQuantity: nextStock },
      false
    );
    await onRefreshCatalog();
    showToast(`تم تحديث مخزون المنتج "${product.name}".`);
  };

  const handleDeleteProduct = async (productId: string) => {
    await deleteProductFromFirestore(productId);
    setConfirmDeleteKey(null);
    await onRefreshCatalog();
    showToast('تم حذف المنتج من قاعدة البيانات.');
  };

  const handleDuplicateProduct = async (product: Product) => {
    const cloneId = `p-${Date.now()}`;
    const clone: Product = {
      ...product,
      id: cloneId,
      sku: `${product.sku}-COPY`,
      name: `${product.name} (نسخة)`,
      featured: false,
      visual: {
        type: 'photo',
        src: resolvePhotoSrc(product.visual),
      },
      galleryImages: (product.galleryImages ?? []).slice(0, 5),
    };
    await saveProductToFirestore(clone, true);
    await onRefreshCatalog();
    showToast(`تم نسخ المنتج "${product.name}".`);
  };

  const startQuickEdit = (product: Product) => {
    setQuickEditProductId(product.id);
    setQuickEditPrice(String(product.price));
    setQuickEditStock(
      String(
        typeof product.stockQuantity === 'number'
          ? product.stockQuantity
          : product.inStock
            ? 15
            : 0
      )
    );
  };

  const handleSaveQuickEdit = async (product: Product) => {
    const parsedPrice = Math.max(1, Math.round(Number(quickEditPrice) || product.price));
    const parsedStock = Math.max(0, Math.round(Number(quickEditStock) || 0));
    setSavingQuickEdit(true);
    try {
      await saveProductToFirestore(
        {
          ...product,
          price: parsedPrice,
          stockQuantity: parsedStock,
          inStock: parsedStock > 0,
        },
        false
      );
      setQuickEditProductId(null);
      await onRefreshCatalog();
      showToast(`تم تحديث سعر ومخزون "${product.name}" سريعاً.`);
    } finally {
      setSavingQuickEdit(false);
    }
  };

  // --- Reviews & Settings Handlers ---
  const handleToggleReviewApproval = async (
    review: ProductReview,
    approved: boolean
  ) => {
    await updateReviewApproval(review.id, approved);
    setReviews((prev) =>
      prev.map((r) => (r.id === review.id ? { ...r, approved } : r))
    );
    showToast(approved ? 'تمت الموافقة ونشر التقييم.' : 'تم إخفاء التقييم مؤقتاً.');
  };

  const handleDeleteReview = async (reviewId: string) => {
    await deleteReviewFromFirestore(reviewId);
    setConfirmDeleteKey(null);
    setReviews((prev) => prev.filter((r) => r.id !== reviewId));
    showToast('تم حذف التقييم نهائياً.');
  };

  const handleHeroDeviceImage = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSettingsImageError('');
    setUploadingHeroImage(true);
    try {
      const { url, source } = await uploadDeviceImage(file, 'settings');
      setSettingsDraft((prev) => ({ ...prev, heroImage: url }));
      showToast(
        source === 'storage'
          ? 'تم رفع صورة البانر الرئيسي على Firebase Storage.'
          : 'تم ضغط صورة البانر وتجهيزها للحفظ.'
      );
    } catch (err) {
      setSettingsImageError(
        err instanceof Error ? err.message : 'تعذر تحميل صورة البانر.'
      );
    } finally {
      setUploadingHeroImage(false);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await saveStoreSettingsToFirestore(settingsDraft);
      await onRefreshCatalog();
      showToast('تم حفظ إعدادات المتجر وتحديث الواجهة بنجاح.');
    } finally {
      setSavingSettings(false);
    }
  };

  // --- Package Editor Handlers ---
  const openNewPackageModal = () => {
    setIsNewPackage(true);
    setEditingPackage({
      id: `pkg-${Date.now()}`,
      name: '',
      areaLabel: 'تغطية شقة متكاملة',
      description: '',
      price: 8500,
      regularPrice: 9800,
      items: ['طقم إضاءة رئيسي'],
      warranty: 'ضمان سنتين شامل',
      productIdToAdd: products[0]?.id ?? 'p-brass-pendant',
    });
    setPackageItemsText('طقم إضاءة رئيسي');
  };

  const openEditPackageModal = (pkg: HomePackage) => {
    setIsNewPackage(false);
    setEditingPackage({ ...pkg });
    setPackageItemsText(pkg.items.join('\n'));
  };

  const handleSavePackage = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingPackage) return;
    if (editingPackage.name.trim().length < 2 || editingPackage.price <= 0) {
      showToast('يرجى إدخال اسم الباقة وسعر صحيح.');
      return;
    }
    const items = packageItemsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    setSavingPackage(true);
    try {
      await savePackageToFirestore(
        {
          ...editingPackage,
          items: items.length > 0 ? items : ['باقة تجهيز منزل'],
        },
        isNewPackage
      );
      setEditingPackage(null);
      await onRefreshCatalog();
      showToast(
        isNewPackage ? 'تمت إضافة الباقة الجديدة.' : 'تم تحديث بيانات الباقة.'
      );
    } finally {
      setSavingPackage(false);
    }
  };

  const handleDeletePackage = async (packageId: string) => {
    await deletePackageFromFirestore(packageId);
    setConfirmDeleteKey(null);
    await onRefreshCatalog();
    showToast('تم حذف الباقة بنجاح.');
  };

  // --- Orders, Bookings, Inquiries Handlers ---
  const handleOrderStatusChange = async (
    orderNumber: string,
    status: OrderStatus
  ) => {
    const { stockAdjusted } = await updateOrderStatusInFirestore(
      orderNumber,
      status
    );
    setOrders((prev) =>
      prev.map((o) => (o.orderNumber === orderNumber ? { ...o, status } : o))
    );
    if (stockAdjusted) {
      await onRefreshCatalog();
      showToast(
        status === 'ملغي'
          ? `تم إلغاء الطلب #${orderNumber} وإعادة الكميات إلى المخزون تلقائياً.`
          : `تم تحديث حالة الطلب #${orderNumber} إلى "${status}" وتحديث المخزون.`
      );
      return;
    }
    showToast(`تم تحديث حالة الطلب #${orderNumber} إلى "${status}".`);
  };

  const handleDeleteOrder = async (orderNumber: string) => {
    await deleteOrderFromFirestore(orderNumber);
    setConfirmDeleteKey(null);
    setOrders((prev) => prev.filter((o) => o.orderNumber !== orderNumber));
    showToast(`تم حذف الطلب #${orderNumber}.`);
  };

  const handleBookingStatusChange = async (
    booking: ServiceBookingRecord,
    status: BookingStatus
  ) => {
    await updateBookingInFirestore(booking.refNumber, status, booking.notes);
    setBookings((prev) =>
      prev.map((b) =>
        b.refNumber === booking.refNumber ? { ...b, status } : b
      )
    );
    showToast(`تم تحديث حالة الحجز #${booking.refNumber}.`);
  };

  const handleDeleteBooking = async (refNumber: string) => {
    await deleteBookingFromFirestore(refNumber);
    setConfirmDeleteKey(null);
    setBookings((prev) => prev.filter((b) => b.refNumber !== refNumber));
    showToast(`تم حذف الحجز #${refNumber}.`);
  };

  const handleInquiryStatusChange = async (
    inquiryId: string,
    status: InquiryStatus
  ) => {
    await updateInquiryStatusInFirestore(inquiryId, status);
    setInquiries((prev) =>
      prev.map((inq) => (inq.id === inquiryId ? { ...inq, status } : inq))
    );
    showToast('تم تحديث حالة الاستفسار.');
  };

  const handleDeleteInquiry = async (inquiryId: string) => {
    await deleteInquiryFromFirestore(inquiryId);
    setConfirmDeleteKey(null);
    setInquiries((prev) => prev.filter((inq) => inq.id !== inquiryId));
    showToast('تم حذف الرسالة.');
  };

  const handleAddAdminEmail = async (e: FormEvent) => {
    e.preventDefault();
    const normalized = normalizeAdminEmail(newGrantEmail);
    if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(normalized)) {
      showToast('يرجى إدخال بريد إلكتروني صحيح (مثال: name@gmail.com).');
      return;
    }
    if (normalized === 'nadymhmwdbas@gmail.com') {
      showToast('هذا البريد هو الحساب الرئيسي للمتجر ومفعّل دائماً.');
      return;
    }
    setSavingAdminEmail(true);
    try {
      await addAdminEmailGrant(
        normalized,
        newGrantNote.trim() || 'مدير متجر',
        user?.email ?? ''
      );
      setNewGrantEmail('');
      setNewGrantNote('');
      const updated = await fetchAdminEmailList();
      setAdminEmailsList(updated);
      showToast(
        `تم منح صلاحية الأدمن للبريد ${normalized}. سيظهر له زر «لوحة التحكم» تلقائياً عند تسجيل الدخول بحساب Google.`
      );
    } catch {
      showToast('تعذر حفظ البريد الإلكتروني، تأكد من صحة الصيغة وصلاحيات الحساب.');
    } finally {
      setSavingAdminEmail(false);
    }
  };

  const handleRemoveAdminEmail = async (email: string) => {
    await removeAdminEmailGrant(email);
    setConfirmDeleteKey(null);
    setAdminEmailsList((prev) => prev.filter((item) => item.email !== email));
    showToast(`تم سحب صلاحية الإدارة من ${email}.`);
  };

  const handleAddAdmin = async (e: FormEvent) => {
    e.preventDefault();
    if (newAdminUid.trim().length < 5 || !newAdminEmail.includes('@')) {
      showToast('يرجى إدخال معرف UID والبريد الإلكتروني بشكل صحيح.');
      return;
    }
    setSavingAdmin(true);
    try {
      await addAdminGrant(
        sanitizeDocId(newAdminUid.trim(), 'uid'),
        newAdminEmail.trim(),
        newAdminNote.trim()
      );
      setNewAdminUid('');
      setNewAdminEmail('');
      setNewAdminNote('');
      const updated = await fetchAdminList();
      setAdminsList(updated);
      showToast('تمت إضافة صلاحية المدير بنجاح.');
    } finally {
      setSavingAdmin(false);
    }
  };

  // --- Shipping Rates & Coupons Handlers ---
  const openNewShippingModal = () => {
    setIsNewShipping(true);
    setEditingShipping({
      id: `ship-${Date.now()}`,
      governorate: '',
      fee: 80,
      freeThreshold: 3000,
      estimatedDays: '48 ساعة عمل',
    });
  };

  const handleSaveShipping = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingShipping || editingShipping.governorate.trim().length < 2) {
      showToast('يرجى إدخال اسم المحافظة.');
      return;
    }
    setSavingShipping(true);
    try {
      if (!shippingFromFirestore) {
        await ensureDefaultShippingRatesInFirestore();
      }
      await saveShippingRateToFirestore(editingShipping, isNewShipping);
      setEditingShipping(null);
      await onRefreshCatalog();
      showToast(
        isNewShipping ? 'تمت إضافة محافظة الشحن.' : 'تم تحديث سعر الشحن.'
      );
    } finally {
      setSavingShipping(false);
    }
  };

  const handleDeleteShipping = async (rateId: string) => {
    if (!shippingFromFirestore) {
      await ensureDefaultShippingRatesInFirestore();
    }
    await deleteShippingRateFromFirestore(rateId);
    setConfirmDeleteKey(null);
    await onRefreshCatalog();
    showToast('تم حذف محافظة الشحن.');
  };

  const openNewCouponModal = () => {
    setIsNewCoupon(true);
    setEditingCoupon({
      code: '',
      type: 'percent',
      value: 10,
      minOrder: 1000,
      active: true,
      description: '',
      expiresAt: '',
      usageLimit: undefined,
      usedCount: 0,
    });
  };

  const handleSaveCoupon = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingCoupon || editingCoupon.code.trim().length < 2) {
      showToast('يرجى إدخال كود الكوبون.');
      return;
    }
    setSavingCoupon(true);
    try {
      if (coupons.length === 0) {
        await ensureDefaultCouponsInFirestore();
      }
      await saveCouponToFirestore(editingCoupon, isNewCoupon);
      setEditingCoupon(null);
      const updated = await fetchAllCoupons();
      setCoupons(updated);
      showToast(isNewCoupon ? 'تم إنشاء كوبون الخصم.' : 'تم تحديث الكوبون.');
    } finally {
      setSavingCoupon(false);
    }
  };

  const handleToggleCouponActive = async (coupon: CouponCode) => {
    await saveCouponToFirestore({ ...coupon, active: !coupon.active }, false);
    setCoupons((prev) =>
      prev.map((c) => (c.code === coupon.code ? { ...c, active: !c.active } : c))
    );
    showToast(`تم تحديث حالة الكوبون ${coupon.code}.`);
  };

  const handleDeleteCoupon = async (code: string) => {
    await deleteCouponFromFirestore(code);
    setConfirmDeleteKey(null);
    setCoupons((prev) => prev.filter((c) => c.code !== code));
    showToast('تم حذف الكوبون.');
  };

  // --- Branches & Services Handlers ---
  const openNewBranchModal = () => {
    setIsNewBranch(true);
    setEditingBranch({
      id: `br-${Date.now()}`,
      city: '',
      name: '',
      address: '',
      hours: 'يومياً 10:00 صباحاً – 10:30 مساءً',
      phone: '01104968989',
    });
  };

  const handleSaveBranch = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingBranch || editingBranch.name.trim().length < 2) {
      showToast('يرجى إدخال اسم الفرع وعنوانه.');
      return;
    }
    setSavingBranch(true);
    try {
      if (!branchesFromFirestore) {
        await ensureDefaultBranchesInFirestore();
      }
      await saveBranchToFirestore(editingBranch, isNewBranch);
      setEditingBranch(null);
      await onRefreshCatalog();
      showToast(isNewBranch ? 'تمت إضافة الفرع الجديد.' : 'تم تحديث بيانات الفرع.');
    } finally {
      setSavingBranch(false);
    }
  };

  const handleDeleteBranch = async (branchId: string) => {
    if (!branchesFromFirestore) {
      await ensureDefaultBranchesInFirestore();
    }
    await deleteBranchFromFirestore(branchId);
    setConfirmDeleteKey(null);
    await onRefreshCatalog();
    showToast('تم حذف الفرع.');
  };

  const openNewServiceModal = () => {
    setIsNewService(true);
    const nextNum = String(services.length + 1).padStart(2, '0');
    setEditingService({
      id: `srv-${Date.now()}`,
      number: nextNum,
      title: '',
      summary: '',
      duration: 'خلال 24 ساعة',
      startingPrice: 350,
      deliverables: ['معاينة فنية شاملة واختبار أمان'],
    });
    setServiceDeliverablesText('معاينة فنية شاملة واختبار أمان');
  };

  const openEditServiceModal = (srv: ServiceItem) => {
    setIsNewService(false);
    setEditingService({ ...srv });
    setServiceDeliverablesText(srv.deliverables.join('\n'));
  };

  const handleSaveService = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingService || editingService.title.trim().length < 2) {
      showToast('يرجى إدخال اسم الخدمة ووصفها.');
      return;
    }
    const deliverables = serviceDeliverablesText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    setSavingService(true);
    try {
      if (!servicesFromFirestore) {
        await ensureDefaultServicesInFirestore();
      }
      await saveServiceToFirestore(
        {
          ...editingService,
          deliverables:
            deliverables.length > 0
              ? deliverables
              : ['تنفيذ معتمد وفق معايير الأمان'],
        },
        isNewService
      );
      setEditingService(null);
      await onRefreshCatalog();
      showToast(isNewService ? 'تمت إضافة الخدمة الجديدة.' : 'تم تحديث الخدمة.');
    } finally {
      setSavingService(false);
    }
  };

  const handleDeleteService = async (serviceId: string) => {
    if (!servicesFromFirestore) {
      await ensureDefaultServicesInFirestore();
    }
    await deleteServiceFromFirestore(serviceId);
    setConfirmDeleteKey(null);
    await onRefreshCatalog();
    showToast('تم حذف الخدمة.');
  };

  const handleRemoveAdmin = async (uid: string) => {
    await removeAdminGrant(uid);
    setConfirmDeleteKey(null);
    setAdminsList((prev) => prev.filter((a) => a.uid !== uid));
    showToast('تمت إزالة صلاحية المدير.');
  };

  // Computed metrics & filtered lists
  const totalSales = useMemo(
    () =>
      orders
        .filter((o) => o.status !== 'ملغي')
        .reduce((sum, o) => sum + o.total, 0),
    [orders]
  );
  const cancelledOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'ملغي').length,
    [orders]
  );
  const activeOrdersCount = useMemo(
    () =>
      orders.filter(
        (o) => o.status === 'قيد التجهيز' || o.status === 'خرج للشحن'
      ).length,
    [orders]
  );
  const inStockCount = useMemo(
    () =>
      products.filter(
        (p) =>
          p.inStock && (p.stockQuantity === undefined || p.stockQuantity > 0)
      ).length,
    [products]
  );
  const lowStockProducts = useMemo(
    () =>
      products
        .filter(
          (p) =>
            !p.inStock ||
            (typeof p.stockQuantity === 'number' && p.stockQuantity <= 5)
        )
        .sort((a, b) => (a.stockQuantity ?? 0) - (b.stockQuantity ?? 0)),
    [products]
  );
  const pendingRequestsCount = useMemo(
    () =>
      bookings.filter((b) => b.status === 'جديد').length +
      inquiries.filter((i) => i.status === 'جديد').length,
    [bookings, inquiries]
  );
  const pendingReviewsCount = useMemo(
    () => reviews.filter((r) => !r.approved).length,
    [reviews]
  );
  const unreadAiChatsCount = useMemo(
    () => aiChats.reduce((s, c) => s + c.unreadForAdmin, 0),
    [aiChats]
  );
  const totalAttentionCount = useMemo(
    () =>
      activeOrdersCount +
      pendingRequestsCount +
      pendingReviewsCount +
      unreadAiChatsCount,
    [activeOrdersCount, pendingRequestsCount, pendingReviewsCount, unreadAiChatsCount]
  );

  useEffect(() => {
    if (!isAdmin || typeof document === 'undefined') return;
    document.title =
      totalAttentionCount > 0
        ? `(${totalAttentionCount}) لوحة إدارة المتجر | هوم لايت`
        : 'لوحة إدارة المتجر | هوم لايت';
  }, [isAdmin, totalAttentionCount]);

  // Mini Analytics
  const topSellingProducts = useMemo(() => {
    const map = new Map<string, { name: string; qty: number; revenue: number }>();
    for (const order of orders) {
      if (order.status === 'ملغي') continue;
      for (const item of order.items) {
        const key = item.name;
        const prev = map.get(key) ?? { name: key, qty: 0, revenue: 0 };
        prev.qty += Number(item.quantity) || 0;
        prev.revenue += (Number(item.price) || 0) * (Number(item.quantity) || 0);
        map.set(key, prev);
      }
    }
    return Array.from(map.values())
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5);
  }, [orders]);

  const ordersByGovernorate = useMemo(() => {
    const map = new Map<string, { gov: string; count: number; revenue: number }>();
    for (const order of orders) {
      if (order.status === 'ملغي') continue;
      const gov = order.governorate || 'غير محدد';
      const prev = map.get(gov) ?? { gov, count: 0, revenue: 0 };
      prev.count += 1;
      prev.revenue += order.total;
      map.set(gov, prev);
    }
    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 6);
  }, [orders]);

  const revenueTrendBars = useMemo(() => {
    const map = new Map<string, number>();
    const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
    for (const order of orders) {
      if (order.status === 'ملغي') continue;
      const parsed = parseArabicOrIsoDate(order.createdAt);
      if (parsed && parsed.getTime() < cutoff) continue;
      const label = parsed
        ? `${parsed.getMonth() + 1}/${parsed.getDate()}`
        : order.createdAt.slice(0, 10);
      map.set(label, (map.get(label) ?? 0) + order.total);
    }
    return Array.from(map.entries())
      .map(([label, total]) => ({ label, total }))
      .slice(-10);
  }, [orders]);

  const availableOrderGovernorates = useMemo(() => {
    const set = new Set<string>();
    for (const o of orders) {
      if (o.governorate) set.add(o.governorate);
    }
    return Array.from(set);
  }, [orders]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products.filter((p) => {
      if (productCategoryFilter !== 'all' && p.category !== productCategoryFilter) {
        return false;
      }
      if (!q) return true;
      return `${p.name} ${p.sku} ${p.categoryLabel}`.toLowerCase().includes(q);
    });
  }, [products, productSearch, productCategoryFilter]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    const now = Date.now();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    return orders.filter((o) => {
      if (orderStatusFilter !== 'all' && o.status !== orderStatusFilter) {
        return false;
      }
      if (orderGovFilter !== 'all' && o.governorate !== orderGovFilter) {
        return false;
      }
      if (orderDateFilter !== 'all') {
        const parsed = parseArabicOrIsoDate(o.createdAt);
        if (parsed) {
          if (orderDateFilter === 'today' && parsed.getTime() < startOfToday.getTime()) {
            return false;
          }
          if (
            orderDateFilter === 'week' &&
            now - parsed.getTime() > 7 * 24 * 60 * 60 * 1000
          ) {
            return false;
          }
          if (
            orderDateFilter === 'month' &&
            now - parsed.getTime() > 30 * 24 * 60 * 60 * 1000
          ) {
            return false;
          }
        }
      }
      if (!q) return true;
      return `${o.orderNumber} ${o.customerName} ${o.phone} ${o.governorate}`
        .toLowerCase()
        .includes(q);
    });
  }, [orders, orderSearch, orderStatusFilter, orderGovFilter, orderDateFilter]);

  const handleExportProductsCsv = () => {
    downloadCsvFile(
      `homelite-products-${new Date().toISOString().slice(0, 10)}.csv`,
      ['الكود SKU', 'الاسم', 'القسم', 'السعر', 'السعر القديم', 'المخزون', 'متوفر', 'الضمان'],
      filteredProducts.map((p) => [
        p.sku,
        p.name,
        p.categoryLabel,
        p.price,
        p.oldPrice ?? '',
        p.stockQuantity ?? '',
        p.inStock ? 'نعم' : 'لا',
        p.warranty,
      ])
    );
    showToast(`تم تصدير ${filteredProducts.length} منتج بصيغة CSV.`);
  };

  const handleExportOrdersCsv = () => {
    downloadCsvFile(
      `homelite-orders-${new Date().toISOString().slice(0, 10)}.csv`,
      ['رقم الطلب', 'التاريخ', 'العميل', 'الهاتف', 'المحافظة', 'العنوان', 'طريقة الدفع', 'الحالة', 'الفرعي', 'الخصم', 'الشحن', 'الإجمالي', 'المنتجات'],
      filteredOrders.map((o) => [
        o.orderNumber,
        o.createdAt,
        o.customerName,
        o.phone,
        o.governorate,
        o.address,
        o.paymentMethod === 'cod' ? 'عند الاستلام' : o.paymentMethod === 'card' ? 'بطاقة' : 'محفظة',
        o.status,
        o.subtotal ?? '',
        o.discountAmount ?? 0,
        o.shippingFee ?? '',
        o.total,
        o.items.map((i) => `${i.quantity}x ${i.name}`).join(' | '),
      ])
    );
    showToast(`تم تصدير ${filteredOrders.length} طلب بصيغة CSV.`);
  };

  // --- Gate 1: Auth Loading ---
  if (!authReady || checkingAdmin) {
    return (
      <div className="mx-auto max-w-[540px] px-4 py-20 text-center space-y-3">
        <RefreshCw className="mx-auto h-7 w-7 animate-spin text-amber-700" aria-hidden="true" />
        <p className="text-sm font-medium text-zinc-600">
          جارٍ التحقق من جلسة المدير وصلاحيات قاعدة البيانات...
        </p>
      </div>
    );
  }

  // --- Gate 2: Not Signed In (Admin Login Screen) ---
  if (!user) {
    return (
      <div className="mx-auto max-w-[520px] px-4 py-14 sm:py-20">
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 sm:p-10 space-y-6">
          <div className="space-y-2">
            <div className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-amber-50 border border-amber-200 text-amber-800">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="font-display text-2xl font-bold text-zinc-950 pt-1">
              تسجيل دخول مدير المتجر
            </h1>
            <p className="text-sm leading-relaxed text-zinc-600">
              سجّل الدخول بحساب Google المعتمد للوصول إلى لوحة تحكم هوم لايت
              وإدارة المنتجات، الباقات، الطلبات، وحجوزات الصيانة والمعاينة.
            </p>
          </div>

          {authError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
            >
              {authError}
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              disabled={isSigningIn}
              onClick={handleGoogleSignIn}
              className="flex w-full min-h-[48px] items-center justify-center gap-2.5 rounded-lg bg-zinc-900 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-amber-700 disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              <span>
                {isSigningIn
                  ? 'جارٍ فتح نافذة تسجيل الدخول...'
                  : 'تسجيل الدخول بحساب Google'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-lg border border-zinc-300 bg-white px-5 py-2.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
              <span>العودة إلى المتجر</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --- Gate 3: Signed In But Not Admin ---
  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-[540px] px-4 py-14 sm:py-20">
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 sm:p-10 space-y-6">
          <div className="space-y-2">
            <h1 className="font-display text-2xl font-bold text-zinc-950">
              وصول مقيّد للإدارة
            </h1>
            <p className="text-sm leading-relaxed text-zinc-600">
              الحساب المسجل حالياً غير مخوّل للوصول إلى لوحة تحكم المتجر.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => signOutUser()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-zinc-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-amber-700"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>تسجيل الخروج وتبديل الحساب</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-zinc-300 bg-white px-5 py-2.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
            >
              <span>العودة للمتجر</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navTabs: Array<{
    id: AdminTab;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
    badgeTone?: 'amber' | 'red' | 'violet';
  }> = [
    { id: 'overview', label: 'نظرة عامة', icon: LayoutDashboard },
    { id: 'categories', label: `الأقسام (${categories.length})`, icon: FolderTree },
    {
      id: 'products',
      label: `المنتجات (${products.length})`,
      icon: Box,
      badge: lowStockProducts.length > 0 ? lowStockProducts.length : undefined,
      badgeTone: 'red',
    },
    { id: 'packages', label: `الباقات (${packages.length})`, icon: Package },
    {
      id: 'orders',
      label: `الطلبات (${orders.length})`,
      icon: ShoppingBag,
      badge: activeOrdersCount > 0 ? activeOrdersCount : undefined,
      badgeTone: 'amber',
    },
    {
      id: 'bookings',
      label: `الحجوزات والرسائل (${bookings.length + inquiries.length})`,
      icon: Wrench,
      badge: pendingRequestsCount > 0 ? pendingRequestsCount : undefined,
      badgeTone: 'amber',
    },
    {
      id: 'aiChats',
      label: (() => {
        const errs = aiChats.filter((c) => Boolean(c.aiError)).length;
        return `المساعد والشات (${aiChats.length}${errs > 0 ? ` · ${errs} خطأ` : ''})`;
      })(),
      icon: MessageSquare,
      badge: unreadAiChatsCount > 0 ? unreadAiChatsCount : undefined,
      badgeTone: 'violet',
    },
    {
      id: 'reviews',
      label: `التقييمات (${reviews.length})`,
      icon: Star,
      badge: pendingReviewsCount > 0 ? pendingReviewsCount : undefined,
      badgeTone: 'amber',
    },
    { id: 'shipping', label: 'الشحن والكوبونات', icon: Truck },
    { id: 'operations', label: 'الفروع والخدمات', icon: MapPin },
    { id: 'settings', label: 'إعدادات المتجر', icon: Settings },
    { id: 'admins', label: 'صلاحيات الإدارة', icon: ShieldCheck },
  ];

  return (
    <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-8">
      <div className={`flex flex-col gap-6 lg:flex-row lg:items-start ${invoiceOrder ? 'print:hidden' : ''}`}>
        {/* Desktop Sidebar / Mobile Tab Bar */}
        <aside className="w-full lg:w-64 shrink-0 rounded-2xl border border-zinc-200 bg-white p-4 space-y-4">
          <div className="border-b border-zinc-100 pb-4 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-amber-800">
                لوحة تحكم {storeSettings.storeName}
              </p>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  liveSyncActive
                    ? 'bg-emerald-50 text-emerald-800'
                    : 'bg-amber-50 text-amber-800'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    liveSyncActive ? 'bg-emerald-600 animate-pulse' : 'bg-amber-500'
                  }`}
                />
                {liveSyncActive ? 'مباشر' : 'اتصال...'}
              </span>
            </div>
            <p className="text-sm font-bold text-zinc-950 truncate">
              {user.displayName || 'مدير المتجر'}
            </p>
            <p className="text-xs text-zinc-500 truncate" dir="ltr">
              {user.email}
            </p>
          </div>

          <nav
            aria-label="أقسام لوحة التحكم"
            className="flex lg:flex-col gap-1.5 overflow-x-auto pb-1 lg:pb-0"
          >
            {navTabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              const badgeClasses =
                tab.badgeTone === 'red'
                  ? 'bg-red-600 text-white'
                  : tab.badgeTone === 'violet'
                    ? 'bg-violet-600 text-white'
                    : 'bg-amber-600 text-white';
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center justify-between gap-2 rounded-lg px-3.5 py-2.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 text-right ${
                    active
                      ? 'bg-zinc-900 text-white'
                      : 'text-zinc-700 hover:bg-zinc-100'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 shrink-0 ${
                        active ? 'text-amber-400' : 'text-zinc-500'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="tabular-nums">{tab.label}</span>
                  </span>
                  {tab.badge ? (
                    <span
                      className={`inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${badgeClasses}`}
                    >
                      {tab.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>

          <div className="border-t border-zinc-100 pt-3 flex lg:flex-col gap-2">
            <button
              type="button"
              onClick={() => loadAdminDashboardData()}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loadingAdminData ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>تحديث البيانات</span>
            </button>
            <button
              type="button"
              onClick={() => signOutUser()}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-zinc-200 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>تسجيل الخروج</span>
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex-1 min-w-0 space-y-6">
          {actionBanner && (
            <div
              role="status"
              className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900"
            >
              <span className="flex items-center gap-2">
                <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{actionBanner}</span>
              </span>
              <button
                type="button"
                onClick={() => setActionBanner('')}
                aria-label="إغلاق التنبيه"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* Database Initialization Callout when Firestore catalog is not seeded yet */}
          {(!catalogFromFirestore || !isSeeded) && (
            <div className="rounded-2xl border border-amber-300 bg-amber-50/70 p-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-bold text-zinc-950">
                  <Database className="h-4 w-4 text-amber-700" aria-hidden="true" />
                  <span>تهيئة الكتالوج في قاعدة بيانات Firestore</span>
                </div>
                <p className="text-xs text-zinc-700 leading-relaxed">
                  المتجر يعرض حالياً المنتجات الافتراضية. اضغط على الزر لترحيل الـ 12
                  منتجاً والـ 4 باقات وطلبات التجربة إلى قاعدة البيانات حتى تتمكن من
                  تعديلها وحفظها مباشرة.
                </p>
              </div>
              <button
                type="button"
                disabled={seeding}
                onClick={handleSeedDatabase}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-zinc-900 px-5 py-2 text-xs font-semibold text-white hover:bg-amber-700 whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <Database className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {seeding ? 'جارٍ الترحيل...' : 'تهيئة الكتالوج الافتراضي'}
                </span>
              </button>
            </div>
          )}

          {/* TAB 1: OVERVIEW */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold text-zinc-950">
                  ملخص أداء المتجر وقاعدة البيانات
                </h1>
                <p className="text-xs text-zinc-500 mt-1">
                  مؤشرات فورية مباشرة من Firestore لجميع الطلبات والمخزون والحجوزات.
                </p>
              </div>

              <AdminLiveActivityPanel
                orders={orders}
                bookings={bookings}
                inquiries={inquiries}
                reviews={reviews}
                aiChats={aiChats}
                products={products}
                categoriesCount={categories.length}
                packagesCount={packages.length}
                couponsCount={coupons.length}
                shippingCount={shippingRates.length}
                branchesCount={branches.length}
                servicesCount={services.length}
                analyticsDaysCount={dailyAnalytics.length}
                channelStatus={channelStatus}
                lastEventAt={lastEventAt}
                alertPrefs={alertPrefs}
                notificationPermission={notificationPermission}
                onToggleSound={handleToggleSound}
                onTestSound={handleTestSound}
                onToggleBrowserNotifications={() => {
                  void handleToggleBrowserNotifications();
                }}
                onJumpToTab={(tab, subTab) => {
                  setActiveTab(tab);
                  if (tab === 'bookings' && subTab) {
                    setBookingsSubTab(subTab);
                  }
                }}
              />

              <AdminAnalyticsPanel dailyDocs={dailyAnalytics} />

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-xl border border-zinc-200 bg-white p-5 space-y-1.5">
                  <p className="text-xs text-zinc-500">صافي قيمة المبيعات</p>
                  <p className="font-display text-2xl font-bold text-zinc-950 tabular-nums">
                    {formatEGP(totalSales)}
                  </p>
                  <p className="text-xs text-zinc-500 tabular-nums">
                    باستثناء {cancelledOrdersCount} طلب ملغي · إجمالي {orders.length}
                  </p>
                </div>

                <div className="rounded-xl border border-zinc-200 bg-white p-5 space-y-1.5">
                  <p className="text-xs text-zinc-500">طلبات قيد التجهيز والشحن</p>
                  <p className="font-display text-2xl font-bold text-amber-800 tabular-nums">
                    {activeOrdersCount}
                  </p>
                  <p className="text-xs text-zinc-500">تحتاج متابعة وتحديث حالة</p>
                </div>

                <div className="rounded-xl border border-zinc-200 bg-white p-5 space-y-1.5">
                  <p className="text-xs text-zinc-500">المنتجات المتوفرة</p>
                  <p className="font-display text-2xl font-bold text-zinc-950 tabular-nums">
                    {inStockCount} / {products.length}
                  </p>
                  <p className="text-xs text-zinc-500 tabular-nums">
                    {lowStockProducts.length > 0 ? (
                      <span className="font-semibold text-red-700">
                        {lowStockProducts.length} منتج منخفض/نفد
                      </span>
                    ) : (
                      `${packages.length} باقات تجهيز نشطة`
                    )}
                  </p>
                </div>

                <div className="rounded-xl border border-zinc-200 bg-white p-5 space-y-1.5">
                  <p className="text-xs text-zinc-500">حجوزات ورسائل جديدة</p>
                  <p className="font-display text-2xl font-bold text-zinc-950 tabular-nums">
                    {pendingRequestsCount}
                  </p>
                  <p className="text-xs text-zinc-500 tabular-nums">
                    {bookings.length} حجز · {inquiries.length} رسالة · {pendingReviewsCount} تقييم معلق
                  </p>
                </div>
              </div>

              {lowStockProducts.length > 0 && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-amber-950">
                      <AlertTriangle className="h-4 w-4 text-amber-700" aria-hidden="true" />
                      <h2 className="font-display text-sm font-bold">
                        تنبيهات المخزون المنخفض ({lowStockProducts.length})
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('products')}
                      className="text-xs font-semibold text-amber-900 underline"
                    >
                      تحديث الكميات في المنتجات
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {lowStockProducts.slice(0, 8).map((prod) => (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => {
                          setActiveTab('products');
                          startQuickEdit(prod);
                        }}
                        className="inline-flex items-center gap-2 rounded-lg border border-amber-200 bg-white px-3 py-1.5 text-[11px] font-semibold text-zinc-900 hover:border-amber-700"
                      >
                        <span className="truncate max-w-[160px]">{prod.name}</span>
                        <span
                          className={`rounded px-1.5 py-0.5 tabular-nums ${
                            !prod.inStock || (prod.stockQuantity ?? 0) === 0
                              ? 'bg-red-100 text-red-800'
                              : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {!prod.inStock || (prod.stockQuantity ?? 0) === 0
                            ? 'نفد'
                            : `${prod.stockQuantity} متبقي`}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Mini Analytics Section */}
              {orders.length > 0 && (
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                  <div className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-3">
                    <div className="flex items-center gap-2 text-zinc-950">
                      <BarChart3 className="h-4 w-4 text-amber-700" aria-hidden="true" />
                      <h2 className="font-display text-sm font-bold">
                        الأكثر مبيعاً
                      </h2>
                    </div>
                    {topSellingProducts.length === 0 ? (
                      <p className="text-xs text-zinc-500">لا توجد بيانات بعد.</p>
                    ) : (
                      <div className="space-y-2.5">
                        {topSellingProducts.map((item) => {
                          const maxQty = topSellingProducts[0].qty || 1;
                          const pct = Math.max(8, Math.round((item.qty / maxQty) * 100));
                          return (
                            <div key={item.name} className="space-y-1 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <span className="truncate font-medium text-zinc-800">
                                  {item.name}
                                </span>
                                <span className="shrink-0 font-bold text-zinc-950 tabular-nums">
                                  {item.qty} قطعة
                                </span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-amber-600"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-3">
                    <div className="flex items-center gap-2 text-zinc-950">
                      <MapPin className="h-4 w-4 text-amber-700" aria-hidden="true" />
                      <h2 className="font-display text-sm font-bold">
                        المبيعات حسب المحافظة
                      </h2>
                    </div>
                    {ordersByGovernorate.length === 0 ? (
                      <p className="text-xs text-zinc-500">لا توجد بيانات بعد.</p>
                    ) : (
                      <div className="space-y-2.5">
                        {ordersByGovernorate.map((entry) => {
                          const maxRev = ordersByGovernorate[0].revenue || 1;
                          const pct = Math.max(
                            8,
                            Math.round((entry.revenue / maxRev) * 100)
                          );
                          return (
                            <div key={entry.gov} className="space-y-1 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-medium text-zinc-800">
                                  {entry.gov} ({entry.count})
                                </span>
                                <span className="font-bold text-zinc-950 tabular-nums">
                                  {formatEGP(entry.revenue)}
                                </span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-zinc-100 overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-zinc-900"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-3">
                    <div className="flex items-center gap-2 text-zinc-950">
                      <ShoppingBag className="h-4 w-4 text-amber-700" aria-hidden="true" />
                      <h2 className="font-display text-sm font-bold">
                        اتجاه الإيرادات (آخر 30 يوم)
                      </h2>
                    </div>
                    {revenueTrendBars.length === 0 ? (
                      <p className="text-xs text-zinc-500">لا توجد مبيعات في آخر 30 يوماً.</p>
                    ) : (
                      <div className="flex h-36 items-end gap-1.5 pt-4">
                        {revenueTrendBars.map((bar) => {
                          const maxVal = Math.max(
                            ...revenueTrendBars.map((b) => b.total),
                            1
                          );
                          const heightPct = Math.max(
                            12,
                            Math.round((bar.total / maxVal) * 100)
                          );
                          return (
                            <div
                              key={bar.label}
                              className="flex flex-1 flex-col items-center gap-1 h-full justify-end"
                              title={`${bar.label}: ${formatEGP(bar.total)}`}
                            >
                              <div
                                className="w-full rounded-t bg-emerald-700/90 hover:bg-amber-600 transition-colors"
                                style={{ height: `${heightPct}%` }}
                              />
                              <span className="text-[9px] text-zinc-500 tabular-nums whitespace-nowrap">
                                {bar.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="font-display text-lg font-bold text-zinc-950">
                    أحدث الطلبات الواردة
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('orders')}
                    className="text-xs font-semibold text-amber-800 hover:underline"
                  >
                    إدارة كل الطلبات
                  </button>
                </div>

                {orders.length === 0 ? (
                  <p className="text-sm text-zinc-500 py-4">
                    لا توجد طلبات مسجلة في قاعدة البيانات بعد.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs">
                      <thead className="border-b border-zinc-200 text-zinc-500">
                        <tr>
                          <th className="py-2.5 pl-4 font-semibold">رقم الطلب</th>
                          <th className="py-2.5 pl-4 font-semibold">العميل</th>
                          <th className="py-2.5 pl-4 font-semibold">المحافظة</th>
                          <th className="py-2.5 pl-4 font-semibold">الإجمالي</th>
                          <th className="py-2.5 font-semibold">الحالة</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {orders.slice(0, 5).map((order) => (
                          <tr key={order.orderNumber}>
                            <td className="py-3 pl-4 font-bold text-zinc-900 tabular-nums">
                              #{order.orderNumber}
                            </td>
                            <td className="py-3 pl-4 text-zinc-800">
                              {order.customerName}
                            </td>
                            <td className="py-3 pl-4 text-zinc-600">
                              {order.governorate}
                            </td>
                            <td className="py-3 pl-4 font-semibold text-zinc-950 tabular-nums">
                              {formatEGP(order.total)}
                            </td>
                            <td className="py-3">
                              <select
                                value={order.status}
                                onChange={(e) =>
                                  handleOrderStatusChange(
                                    order.orderNumber,
                                    e.target.value as OrderStatus
                                  )
                                }
                                aria-label={`تحديث حالة الطلب ${order.orderNumber}`}
                                className="rounded-md border border-zinc-300 bg-[#FAFAF8] px-2.5 py-1 text-xs font-semibold text-zinc-800"
                              >
                                <option value="قيد التجهيز">قيد التجهيز</option>
                                <option value="خرج للشحن">خرج للشحن</option>
                                <option value="تم التسليم">تم التسليم</option>
                                <option value="ملغي">ملغي</option>
                              </select>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: CATEGORIES CRUD */}
          {activeTab === 'categories' && (
            <div className="space-y-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h1 className="font-display text-2xl font-bold text-zinc-950">
                    إدارة أقسام المتجر
                  </h1>
                  <p className="text-xs text-zinc-500 mt-1">
                    إضافة أقسام جديدة أو تعديل أسماء وصور الأقسام الظاهرة في الصفحة الرئيسية والمتجر.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openNewCategoryModal}
                  className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-zinc-900 px-5 py-2 text-xs font-semibold text-white hover:bg-amber-700 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>إضافة قسم جديد</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {categories.map((cat) => {
                  const catProductsCount = products.filter(
                    (p) => p.category === cat.id
                  ).length;
                  return (
                    <article
                      key={cat.id}
                      className="rounded-2xl border border-zinc-200 bg-white overflow-hidden flex flex-col justify-between"
                    >
                      <div className="flex gap-4 p-4">
                        <div className="h-20 w-24 shrink-0 overflow-hidden rounded-xl border border-zinc-200 bg-[#F2F1ED]">
                          <img
                            src={cat.image}
                            alt={cat.alt || cat.name}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <h2 className="font-display text-base font-bold text-zinc-950 truncate">
                            {cat.name}
                          </h2>
                          <p className="text-xs text-zinc-600 line-clamp-2">
                            {cat.subtitle}
                          </p>
                          <p className="text-[11px] text-zinc-500 tabular-nums">
                            {catProductsCount} منتج مرتبط بهذا القسم
                          </p>
                        </div>
                      </div>

                      <div className="border-t border-zinc-100 bg-[#FAFAF8] px-4 py-2.5 flex items-center justify-between gap-2">
                        <span className="font-mono text-[11px] text-zinc-400" dir="ltr">
                          {cat.id}
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditCategoryModal(cat)}
                            className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100"
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>تعديل</span>
                          </button>
                          {confirmDeleteKey === `cat-${cat.id}` ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteCategory(cat.id)}
                                className="rounded-md bg-red-700 px-2.5 py-1.5 text-xs font-semibold text-white"
                              >
                                تأكيد
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(null)}
                                className="rounded-md border border-zinc-300 bg-white px-2 py-1.5 text-xs text-zinc-700"
                              >
                                إلغاء
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteKey(`cat-${cat.id}`)}
                              aria-label={`حذف قسم ${cat.name}`}
                              className="inline-flex items-center justify-center rounded-md border border-zinc-200 bg-white p-1.5 text-zinc-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: PRODUCTS CRUD */}
          {activeTab === 'products' && (
            <div className="space-y-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h1 className="font-display text-2xl font-bold text-zinc-950">
                    إدارة المنتجات والمخزون
                  </h1>
                  <p className="text-xs text-zinc-500 mt-1">
                    إضافة منتجات جديدة، تعديل الأسعار والمواصفات، أو إيقاف التوفر.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleExportProductsCsv}
                    className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 whitespace-nowrap"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>تصدير CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={openNewProductModal}
                    className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-zinc-900 px-5 py-2 text-xs font-semibold text-white hover:bg-amber-700 whitespace-nowrap"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>إضافة منتج جديد</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                    placeholder="ابحث باسم المنتج أو الكود..."
                    className="h-10 w-full rounded-lg border border-zinc-300 bg-white pr-9 pl-3 text-xs text-zinc-900 focus:border-amber-700 focus:outline-none"
                  />
                </div>
                <select
                  value={productCategoryFilter}
                  onChange={(e) =>
                    setProductCategoryFilter(e.target.value as CategoryId | 'all')
                  }
                  aria-label="تصفية حسب القسم"
                  className="h-10 rounded-lg border border-zinc-300 bg-white px-3 text-xs font-semibold text-zinc-800"
                >
                  <option value="all">جميع الأقسام</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rounded-2xl border border-zinc-200 bg-white overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-right text-xs">
                    <thead className="border-b border-zinc-200 bg-[#FAFAF8] text-zinc-600">
                      <tr>
                        <th className="py-3 px-4 font-semibold">الكود</th>
                        <th className="py-3 px-4 font-semibold">المنتج</th>
                        <th className="py-3 px-4 font-semibold">القسم</th>
                        <th className="py-3 px-4 font-semibold">السعر</th>
                        <th className="py-3 px-4 font-semibold">الحالة والمخزون</th>
                        <th className="py-3 px-4 font-semibold">الإجراءات</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100">
                      {filteredProducts.map((product) => {
                        const isQuickEditing = quickEditProductId === product.id;
                        return (
                          <tr key={product.id} className="hover:bg-zinc-50/70">
                            <td className="py-3 px-4 font-mono text-zinc-600 tabular-nums whitespace-nowrap">
                              {product.sku}
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-semibold text-zinc-950 line-clamp-1">
                                {product.name}
                              </p>
                              <p className="text-[11px] text-zinc-500">
                                {product.shortSpec}
                              </p>
                            </td>
                            <td className="py-3 px-4 text-zinc-700 whitespace-nowrap">
                              {product.categoryLabel}
                            </td>
                            <td className="py-3 px-4 font-bold text-zinc-950 tabular-nums whitespace-nowrap">
                              {isQuickEditing ? (
                                <input
                                  type="number"
                                  min={1}
                                  value={quickEditPrice}
                                  onChange={(e) => setQuickEditPrice(e.target.value)}
                                  aria-label="السعر السريع"
                                  className="h-8 w-24 rounded-md border border-amber-600 bg-amber-50/40 px-2 text-xs font-bold tabular-nums"
                                />
                              ) : (
                                formatEGP(product.price)
                              )}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              {isQuickEditing ? (
                                <input
                                  type="number"
                                  min={0}
                                  value={quickEditStock}
                                  onChange={(e) => setQuickEditStock(e.target.value)}
                                  aria-label="الكمية المتوفرة"
                                  className="h-8 w-20 rounded-md border border-amber-600 bg-amber-50/40 px-2 text-xs font-bold tabular-nums"
                                />
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleToggleProductStock(product)}
                                  className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors tabular-nums ${
                                    product.inStock &&
                                    (product.stockQuantity === undefined ||
                                      product.stockQuantity > 0)
                                      ? typeof product.stockQuantity === 'number' &&
                                        product.stockQuantity <= 5
                                        ? 'border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-100'
                                        : 'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                                      : 'border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                                  }`}
                                >
                                  {product.inStock &&
                                  (product.stockQuantity === undefined ||
                                    product.stockQuantity > 0)
                                    ? product.stockQuantity !== undefined
                                      ? `متوفر (${product.stockQuantity})`
                                      : 'متوفر'
                                    : 'نفدت الكمية'}
                                </button>
                              )}
                            </td>
                            <td className="py-3 px-4 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                {isQuickEditing ? (
                                  <>
                                    <button
                                      type="button"
                                      disabled={savingQuickEdit}
                                      onClick={() => handleSaveQuickEdit(product)}
                                      className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                                    >
                                      <Check className="h-3 w-3" aria-hidden="true" />
                                      <span>حفظ</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setQuickEditProductId(null)}
                                      className="rounded-md border border-zinc-300 px-2 py-1 text-[11px] text-zinc-700"
                                    >
                                      إلغاء
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => startQuickEdit(product)}
                                      className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] font-semibold text-amber-900 hover:bg-amber-100"
                                      title="تعديل سريع للسعر والمخزون"
                                    >
                                      <span>سريع</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => openEditProductModal(product)}
                                      className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-zinc-800 hover:bg-zinc-100"
                                    >
                                      <Edit3 className="h-3 w-3" aria-hidden="true" />
                                      <span>تعديل</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDuplicateProduct(product)}
                                      aria-label={`نسخ ${product.name}`}
                                      title="نسخ المنتج"
                                      className="inline-flex items-center justify-center rounded-md border border-zinc-200 bg-white p-1.5 text-zinc-600 hover:bg-zinc-100"
                                    >
                                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                                    </button>
                                    {confirmDeleteKey === `prod-${product.id}` ? (
                                      <div className="flex items-center gap-1">
                                        <button
                                          type="button"
                                          onClick={() => handleDeleteProduct(product.id)}
                                          className="rounded-md bg-red-700 px-2.5 py-1 text-[11px] font-semibold text-white"
                                        >
                                          تأكيد
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() => setConfirmDeleteKey(null)}
                                          className="rounded-md border border-zinc-300 px-2 py-1 text-[11px] text-zinc-700"
                                        >
                                          إلغاء
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setConfirmDeleteKey(`prod-${product.id}`)
                                        }
                                        aria-label={`حذف ${product.name}`}
                                        className="inline-flex items-center justify-center rounded-md border border-zinc-200 p-1.5 text-zinc-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                                      >
                                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                      </button>
                                    )}
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PACKAGES CRUD */}
          {activeTab === 'packages' && (
            <div className="space-y-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h1 className="font-display text-2xl font-bold text-zinc-950">
                    إدارة باقات تجهيز البيت
                  </h1>
                  <p className="text-xs text-zinc-500 mt-1">
                    إضافة أو تعديل عروض الباقات المجمعة وأسعارها التوفيرية.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openNewPackageModal}
                  className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-zinc-900 px-5 py-2 text-xs font-semibold text-white hover:bg-amber-700 whitespace-nowrap shrink-0"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>إضافة باقة جديدة</span>
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {packages.map((pkg) => (
                  <article
                    key={pkg.id}
                    className="rounded-2xl border border-zinc-200 bg-white p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-amber-800">
                        {pkg.areaLabel}
                      </p>
                      <h2 className="font-display text-lg font-bold text-zinc-950">
                        {pkg.name}
                      </h2>
                      <p className="text-xs text-zinc-600 line-clamp-2">
                        {pkg.description}
                      </p>
                      <p className="text-xs text-zinc-500 tabular-nums">
                        {pkg.items.length} مكونات · {pkg.warranty}
                      </p>
                    </div>

                    <div className="border-t border-zinc-100 pt-3 flex items-center justify-between gap-3">
                      <div className="flex items-baseline gap-2">
                        <span className="text-base font-bold text-zinc-950 tabular-nums">
                          {formatEGP(pkg.price)}
                        </span>
                        <span className="text-xs text-zinc-400 line-through tabular-nums">
                          {formatEGP(pkg.regularPrice)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditPackageModal(pkg)}
                          className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-100"
                        >
                          <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>تعديل</span>
                        </button>
                        {confirmDeleteKey === `pkg-${pkg.id}` ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDeletePackage(pkg.id)}
                              className="rounded-md bg-red-700 px-2.5 py-1.5 text-xs font-semibold text-white"
                            >
                              تأكيد
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteKey(null)}
                              className="rounded-md border border-zinc-300 px-2 py-1.5 text-xs text-zinc-700"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(`pkg-${pkg.id}`)}
                            aria-label={`حذف ${pkg.name}`}
                            className="inline-flex items-center justify-center rounded-md border border-zinc-200 p-1.5 text-zinc-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: ORDERS MANAGEMENT */}
          {activeTab === 'orders' && (
            <div className="space-y-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h1 className="font-display text-2xl font-bold text-zinc-950">
                    إدارة الطلبات والشحن
                  </h1>
                  <p className="text-xs text-zinc-500 mt-1">
                    مراجعة طلبات العملاء الفورية وتحديث حالة الشحن وطباعة الفواتير.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportOrdersCsv}
                  className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 whitespace-nowrap shrink-0"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>تصدير CSV ({filteredOrders.length})</span>
                </button>
              </div>

              <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
                <div className="relative flex-1">
                  <Search
                    className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="ابحث برقم الطلب أو اسم العميل أو الهاتف..."
                    className="h-10 w-full rounded-lg border border-zinc-300 bg-white pr-9 pl-3 text-xs text-zinc-900 focus:border-amber-700 focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <select
                    value={orderStatusFilter}
                    onChange={(e) =>
                      setOrderStatusFilter(e.target.value as OrderStatus | 'all')
                    }
                    aria-label="تصفية بحالة الطلب"
                    className="h-10 rounded-lg border border-zinc-300 bg-white px-3 text-xs font-semibold text-zinc-800"
                  >
                    <option value="all">كل الحالات</option>
                    <option value="قيد التجهيز">قيد التجهيز</option>
                    <option value="خرج للشحن">خرج للشحن</option>
                    <option value="تم التسليم">تم التسليم</option>
                    <option value="ملغي">ملغي</option>
                  </select>
                  <select
                    value={orderDateFilter}
                    onChange={(e) =>
                      setOrderDateFilter(
                        e.target.value as 'all' | 'today' | 'week' | 'month'
                      )
                    }
                    aria-label="تصفية بالتاريخ"
                    className="h-10 rounded-lg border border-zinc-300 bg-white px-3 text-xs font-semibold text-zinc-800"
                  >
                    <option value="all">كل الفترات</option>
                    <option value="today">اليوم</option>
                    <option value="week">آخر 7 أيام</option>
                    <option value="month">آخر 30 يوماً</option>
                  </select>
                  {availableOrderGovernorates.length > 0 && (
                    <select
                      value={orderGovFilter}
                      onChange={(e) => setOrderGovFilter(e.target.value)}
                      aria-label="تصفية بالمحافظة"
                      className="h-10 rounded-lg border border-zinc-300 bg-white px-3 text-xs font-semibold text-zinc-800"
                    >
                      <option value="all">كل المحافظات</option>
                      {availableOrderGovernorates.map((gov) => (
                        <option key={gov} value={gov}>
                          {gov}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {filteredOrders.length === 0 ? (
                <div className="rounded-2xl border border-zinc-200 bg-white p-10 text-center text-sm text-zinc-500">
                  لا توجد طلبات مطابقة للتصفية الحالية.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredOrders.map((order) => {
                    const isExpanded = expandedOrderId === order.orderNumber;
                    return (
                      <div
                        key={order.orderNumber}
                        className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-4">
                          <div className="space-y-0.5">
                            <div className="flex items-center gap-2.5">
                              <span className="font-bold text-sm text-zinc-950 tabular-nums">
                                #{order.orderNumber}
                              </span>
                              <span className="text-xs text-zinc-500 tabular-nums">
                                {order.createdAt}
                              </span>
                            </div>
                            <p className="text-xs text-zinc-700">
                              {order.customerName} ·{' '}
                              <span className="tabular-nums font-medium">
                                {order.phone}
                              </span>{' '}
                              · {order.governorate}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-3">
                            <span className="text-sm font-bold text-zinc-950 tabular-nums">
                              {formatEGP(order.total)}
                            </span>

                            <select
                              value={order.status}
                              onChange={(e) =>
                                handleOrderStatusChange(
                                  order.orderNumber,
                                  e.target.value as OrderStatus
                                )
                              }
                              aria-label={`تغيير حالة الطلب ${order.orderNumber}`}
                              className="h-9 rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-xs font-semibold text-zinc-900"
                            >
                              <option value="قيد التجهيز">قيد التجهيز</option>
                              <option value="خرج للشحن">خرج للشحن</option>
                              <option value="تم التسليم">تم التسليم</option>
                              <option value="ملغي">ملغي</option>
                            </select>

                            <button
                              type="button"
                              onClick={() =>
                                setExpandedOrderId(
                                  isExpanded ? null : order.orderNumber
                                )
                              }
                              className="h-9 rounded-lg border border-zinc-200 px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                            >
                              {isExpanded ? 'إخفاء التفاصيل' : 'التفاصيل'}
                            </button>

                            <button
                              type="button"
                              onClick={() => setInvoiceOrder(order)}
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 text-xs font-semibold text-zinc-800 hover:bg-zinc-100"
                            >
                              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>فاتورة</span>
                            </button>

                            <a
                              href={buildWhatsAppUrl(
                                order.phone,
                                (() => {
                                  const header = `مرحباً ${order.customerName}،`;
                                  const orderMeta = `رقم الطلب: #${order.orderNumber}\nالمحافظة: ${order.governorate}\nالإجمالي: ${formatEGP(order.total)}`;
                                  if (order.status === 'خرج للشحن') {
                                    return `${header}\nنود إبلاغك أن طلبك من متجر ${storeSettings.storeName} *خرج للشحن* وهو الآن في طريقه إليك.\n${orderMeta}\nشكراً لاختيارك ${storeSettings.storeName}!`;
                                  }
                                  if (order.status === 'تم التسليم') {
                                    return `${header}\nتم تسليم طلبك بنجاح من متجر ${storeSettings.storeName}.\n${orderMeta}\nنتمنى أن تنال المنتجات إعجابك، ويسعدنا دائماً خدمتك!`;
                                  }
                                  if (order.status === 'ملغي') {
                                    return `${header}\nنأسف لإبلاغك بأنه تم إلغاء طلبك من متجر ${storeSettings.storeName}.\n${orderMeta}\nلأي استفسار أو إعادة تفعيل الطلب يرجى الرد على هذه الرسالة.`;
                                  }
                                  return `${header}\nتم استلام وتأكيد طلبك من متجر ${storeSettings.storeName} وهو الآن *قيد التجهيز*.\n${orderMeta}\nسنوافيك فور خروج الشحنة للتوصيل.`;
                                })()
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                            >
                              <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>إشعار واتساب</span>
                            </a>

                            {confirmDeleteKey === `ord-${order.orderNumber}` ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleDeleteOrder(order.orderNumber)
                                  }
                                  className="rounded-md bg-red-700 px-2.5 py-1.5 text-xs font-semibold text-white"
                                >
                                  تأكيد
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteKey(null)}
                                  className="rounded-md border border-zinc-300 px-2 py-1.5 text-xs text-zinc-700"
                                >
                                  إلغاء
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmDeleteKey(`ord-${order.orderNumber}`)
                                }
                                aria-label={`حذف الطلب ${order.orderNumber}`}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                              >
                                <Trash2 className="h-4 w-4" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="border-t border-zinc-100 pt-3 space-y-2 text-xs text-zinc-700">
                            <p>
                              <strong>العنوان:</strong> {order.address}
                            </p>
                            <p>
                              <strong>طريقة الدفع:</strong>{' '}
                              {order.paymentMethod === 'cod'
                                ? 'الدفع عند الاستلام'
                                : order.paymentMethod === 'card'
                                  ? 'بطاقة بنكية'
                                  : 'محفظة إلكترونية'}
                            </p>
                            {(order.subtotal !== undefined ||
                              order.shippingFee !== undefined ||
                              (order.discountAmount ?? 0) > 0) && (
                              <div className="flex flex-wrap gap-4 text-[11px] text-zinc-600 tabular-nums">
                                {order.subtotal !== undefined && (
                                  <span>
                                    الفرعي: {formatEGP(order.subtotal)}
                                  </span>
                                )}
                                {order.discountAmount !== undefined &&
                                  order.discountAmount > 0 && (
                                    <span className="text-emerald-800">
                                      خصم ({order.couponCode}): -
                                      {formatEGP(order.discountAmount)}
                                    </span>
                                  )}
                                {order.shippingFee !== undefined && (
                                  <span>
                                    الشحن:{' '}
                                    {order.shippingFee === 0
                                      ? 'مجاني'
                                      : formatEGP(order.shippingFee)}
                                  </span>
                                )}
                              </div>
                            )}
                            <div className="rounded-lg bg-[#FAFAF8] p-3 space-y-1.5">
                              {order.items.map((item, idx) => (
                                <div
                                  key={`${item.name}-${idx}`}
                                  className="flex justify-between gap-4"
                                >
                                  <span>
                                    <strong className="tabular-nums">
                                      {item.quantity} ×
                                    </strong>{' '}
                                    {item.name} ({item.variant})
                                  </span>
                                  <span className="font-semibold tabular-nums">
                                    {formatEGP(item.price * item.quantity)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: BOOKINGS & INQUIRIES */}
          {activeTab === 'bookings' && (
            <div className="space-y-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h1 className="font-display text-2xl font-bold text-zinc-950">
                    حجوزات الخدمات ورسائل العملاء
                  </h1>
                  <p className="text-xs text-zinc-500 mt-1">
                    متابعة طلبات المعاينة والتركيب واستفسارات المقاولين والعملاء.
                  </p>
                </div>

                <div className="inline-flex rounded-xl border border-zinc-200 bg-[#F2F1ED] p-1">
                  <button
                    type="button"
                    onClick={() => setBookingsSubTab('bookings')}
                    className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
                      bookingsSubTab === 'bookings'
                        ? 'bg-white text-zinc-950 shadow-xs'
                        : 'text-zinc-600'
                    }`}
                  >
                    حجوزات الصيانة والتركيب ({bookings.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setBookingsSubTab('inquiries')}
                    className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors ${
                      bookingsSubTab === 'inquiries'
                        ? 'bg-white text-zinc-950 shadow-xs'
                        : 'text-zinc-600'
                    }`}
                  >
                    رسائل التواصل ({inquiries.length})
                  </button>
                </div>
              </div>

              {bookingsSubTab === 'bookings' ? (
                bookings.length === 0 ? (
                  <div className="rounded-2xl border border-zinc-200 bg-white p-10 text-center text-sm text-zinc-500">
                    لا توجد حجوزات خدمات مسجلة حتى الآن.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {bookings.map((b) => (
                      <div
                        key={b.refNumber}
                        className="rounded-2xl border border-zinc-200 bg-white p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-bold text-amber-800 tabular-nums">
                              #{b.refNumber}
                            </span>
                            <span className="text-zinc-400">·</span>
                            <span className="text-zinc-600 tabular-nums">
                              الموعد المفضل: {b.preferredDate}
                            </span>
                          </div>
                          <h3 className="text-sm font-bold text-zinc-950">
                            {b.serviceTitle}
                          </h3>
                          <p className="text-xs text-zinc-600">
                            {b.name} ·{' '}
                            <span className="tabular-nums font-medium">
                              {b.phone}
                            </span>{' '}
                            · {b.city}
                          </p>
                          {b.notes && (
                            <p className="text-xs text-zinc-500">
                              ملاحظات: {b.notes}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <a
                            href={buildWhatsAppUrl(
                              b.phone,
                              `مرحباً ${b.name}، بخصوص حجز خدمة "${b.serviceTitle}" رقم #${b.refNumber} بتاريخ ${b.preferredDate}:\nالحالة: ${b.status}`
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                          >
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>واتساب</span>
                          </a>
                          <select
                            value={b.status}
                            onChange={(e) =>
                              handleBookingStatusChange(
                                b,
                                e.target.value as BookingStatus
                              )
                            }
                            aria-label={`تحديث حالة الحجز ${b.refNumber}`}
                            className="h-9 rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-xs font-semibold text-zinc-900"
                          >
                            <option value="جديد">جديد</option>
                            <option value="مؤكد">مؤكد</option>
                            <option value="مكتمل">مكتمل</option>
                            <option value="ملغي">ملغي</option>
                          </select>
                          {confirmDeleteKey === `bk-${b.refNumber}` ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteBooking(b.refNumber)}
                                className="rounded-md bg-red-700 px-2.5 py-1.5 text-xs font-semibold text-white"
                              >
                                تأكيد
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(null)}
                                className="rounded-md border border-zinc-300 px-2 py-1.5 text-xs text-zinc-700"
                              >
                                إلغاء
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDeleteKey(`bk-${b.refNumber}`)
                              }
                              aria-label={`حذف الحجز ${b.refNumber}`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )
              ) : inquiries.length === 0 ? (
                <div className="rounded-2xl border border-zinc-200 bg-white p-10 text-center text-sm text-zinc-500">
                  لا توجد رسائل تواصل واردة حتى الآن.
                </div>
              ) : (
                <div className="space-y-3">
                  {inquiries.map((inq) => (
                    <div
                      key={inq.id}
                      className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          <MessageSquare
                            className="h-4 w-4 text-amber-700"
                            aria-hidden="true"
                          />
                          <span className="text-sm font-bold text-zinc-950">
                            {inq.name}
                          </span>
                          <span className="text-xs text-zinc-500 tabular-nums">
                            ({inq.phone})
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <select
                            value={inq.status}
                            onChange={(e) =>
                              handleInquiryStatusChange(
                                inq.id,
                                e.target.value as InquiryStatus
                              )
                            }
                            aria-label="حالة الرسالة"
                            className="h-9 rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-xs font-semibold text-zinc-900"
                          >
                            <option value="جديد">جديد</option>
                            <option value="تم الرد">تم الرد</option>
                            <option value="مغلق">مغلق</option>
                          </select>
                          {confirmDeleteKey === `inq-${inq.id}` ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteInquiry(inq.id)}
                                className="rounded-md bg-red-700 px-2.5 py-1.5 text-xs font-semibold text-white"
                              >
                                تأكيد
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(null)}
                                className="rounded-md border border-zinc-300 px-2 py-1.5 text-xs text-zinc-700"
                              >
                                إلغاء
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDeleteKey(`inq-${inq.id}`)
                              }
                              aria-label="حذف الرسالة"
                              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="h-4 w-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-xs leading-relaxed text-zinc-700 bg-[#FAFAF8] rounded-lg p-3">
                        {inq.message}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 6: ADMIN ACCESS MANAGEMENT */}
          {activeTab === 'admins' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-2xl font-bold text-zinc-950">
                  إدارة صلاحيات المدراء
                </h1>
                <p className="text-xs text-zinc-500 mt-1">
                  أضف أي بريد إلكتروني (Google) لمنحه صلاحية كاملة على لوحة التحكم فوراً عند تسجيل الدخول.
                </p>
              </div>

              <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5 space-y-1.5 text-xs">
                <p className="font-bold text-amber-950">
                  كيف يدخل المدير الجديد؟
                </p>
                <p className="text-amber-900 leading-relaxed">
                  بمجرد إضافة بريده الإلكتروني هنا، يدخل من زر <strong>«دخول»</strong> العادي في أعلى المتجر بحساب Google، وسيظهر له زر <strong>«لوحة التحكم»</strong> تلقائياً (بينما لا يظهر لأي عميل عادي).
                </p>
                <p className="text-zinc-600 pt-1">
                  الحساب الرئيسي:{' '}
                  <span className="font-semibold text-zinc-950" dir="ltr">
                    nadymhmwdbas@gmail.com
                  </span>{' '}
                  · حسابك الحالي:{' '}
                  <span className="font-semibold text-zinc-900" dir="ltr">
                    {user.email}
                  </span>
                </p>
              </div>

              {/* Primary Form: Add Admin by Email */}
              <form
                onSubmit={handleAddAdminEmail}
                className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-4"
              >
                <h2 className="font-display text-base font-bold text-zinc-950">
                  إضافة مدير جديد بالبريد الإلكتروني
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="space-y-1 text-xs font-semibold text-zinc-800">
                    <span>البريد الإلكتروني لحساب Google</span>
                    <input
                      type="email"
                      required
                      value={newGrantEmail}
                      onChange={(e) => setNewGrantEmail(e.target.value)}
                      placeholder="name@gmail.com"
                      dir="ltr"
                      className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal focus:border-amber-700 focus:outline-none"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-zinc-800">
                    <span>الدور أو الملاحظة (اختياري)</span>
                    <input
                      type="text"
                      value={newGrantNote}
                      onChange={(e) => setNewGrantNote(e.target.value)}
                      placeholder="مثال: مسؤول المبيعات والطلبات"
                      className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal focus:border-amber-700 focus:outline-none"
                    />
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={savingAdminEmail}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-zinc-900 px-5 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
                >
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {savingAdminEmail
                      ? 'جارٍ منح الصلاحية...'
                      : 'منح صلاحية أدمن لهذا البريد'}
                  </span>
                </button>
              </form>

              {/* Email-based Admins List */}
              <div className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-3">
                <h2 className="font-display text-base font-bold text-zinc-950">
                  الحسابات المصرح لها بالإدارة ({adminEmailsList.length + 1})
                </h2>
                <div className="divide-y divide-zinc-100">
                  <div className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-zinc-950" dir="ltr">
                        nadymhmwdbas@gmail.com
                      </p>
                      <p className="text-zinc-500">مالك المتجر الرئيسي</p>
                    </div>
                    <span className="rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-[11px] font-semibold text-amber-900">
                      حساب رئيسي محمي
                    </span>
                  </div>

                  {adminEmailsList.map((adm) => (
                    <div
                      key={adm.email}
                      className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <p className="font-semibold text-zinc-950" dir="ltr">
                          {adm.email}
                        </p>
                        <p className="text-zinc-500">
                          {adm.note || 'مدير متجر'}
                          {adm.createdAt ? ` · أُضيف في ${adm.createdAt}` : ''}
                        </p>
                      </div>
                      {confirmDeleteKey === `adm-email-${adm.email}` ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleRemoveAdminEmail(adm.email)}
                            className="rounded-md bg-red-700 px-2.5 py-1 text-[11px] font-semibold text-white"
                          >
                            تأكيد السحب
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(null)}
                            className="rounded-md border border-zinc-300 px-2 py-1 text-[11px] text-zinc-700"
                          >
                            إلغاء
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDeleteKey(`adm-email-${adm.email}`)
                          }
                          className="rounded-md border border-red-200 px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                        >
                          سحب الصلاحية
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Legacy UID Grants Section */}
              {adminsList.length > 0 && (
                <div className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-3">
                  <h2 className="font-display text-sm font-bold text-zinc-900">
                    مدراء مضافون سابقاً عبر UID ({adminsList.length})
                  </h2>
                  <div className="divide-y divide-zinc-100">
                    {adminsList.map((adm) => (
                      <div
                        key={adm.uid}
                        className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-zinc-950" dir="ltr">
                            {adm.email}
                          </p>
                          <p className="text-zinc-500">
                            {adm.note || 'مدير مساعد'} ·{' '}
                            <span className="font-mono" dir="ltr">
                              {adm.uid}
                            </span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveAdmin(adm.uid)}
                          className="rounded-md border border-red-200 px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                        >
                          سحب الصلاحية
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Optional collapsed UID form for advanced use */}
              <details className="rounded-2xl border border-zinc-200 bg-white p-5 text-xs">
                <summary className="cursor-pointer font-semibold text-zinc-700">
                  خيار متقدم: إضافة مدير عبر معرف Firebase UID
                </summary>
                <form onSubmit={handleAddAdmin} className="mt-4 space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <label className="space-y-1 text-xs font-semibold text-zinc-800">
                      <span>معرف المستخدم (UID)</span>
                      <input
                        type="text"
                        value={newAdminUid}
                        onChange={(e) => setNewAdminUid(e.target.value)}
                        placeholder="Firebase User UID"
                        dir="ltr"
                        className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-xs font-normal"
                      />
                    </label>
                    <label className="space-y-1 text-xs font-semibold text-zinc-800">
                      <span>البريد الإلكتروني</span>
                      <input
                        type="email"
                        value={newAdminEmail}
                        onChange={(e) => setNewAdminEmail(e.target.value)}
                        placeholder="manager@homelite-eg.com"
                        dir="ltr"
                        className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-xs font-normal"
                      />
                    </label>
                    <label className="space-y-1 text-xs font-semibold text-zinc-800">
                      <span>الدور أو الملاحظة</span>
                      <input
                        type="text"
                        value={newAdminNote}
                        onChange={(e) => setNewAdminNote(e.target.value)}
                        placeholder="مسؤول المبيعات والشحن"
                        className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-xs font-normal"
                      />
                    </label>
                  </div>
                  <button
                    type="submit"
                    disabled={savingAdmin}
                    className="inline-flex min-h-[38px] items-center rounded-lg border border-zinc-300 bg-white px-4 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 disabled:opacity-60"
                  >
                    {savingAdmin ? 'جارٍ الحفظ...' : 'إضافة عبر UID'}
                  </button>
                </form>
              </details>
            </div>
          )}

          {/* TAB 7: SHIPPING & COUPONS */}
          {activeTab === 'shipping' && (
            <div className="space-y-8">
              <div className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h1 className="font-display text-2xl font-bold text-zinc-950">
                      أسعار الشحن حسب المحافظة
                    </h1>
                    <p className="text-xs text-zinc-500 mt-1">
                      تحديد تكلفة الشحن ومدة التوصيل وحد الشحن المجاني لكل محافظة.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openNewShippingModal}
                    className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>إضافة محافظة</span>
                  </button>
                </div>

                <div className="rounded-2xl border border-zinc-200 bg-white overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-right text-xs">
                      <thead className="border-b border-zinc-200 bg-[#FAFAF8] text-zinc-600">
                        <tr>
                          <th className="py-3 px-4 font-semibold">المحافظة</th>
                          <th className="py-3 px-4 font-semibold">سعر الشحن</th>
                          <th className="py-3 px-4 font-semibold">الشحن المجاني فوق</th>
                          <th className="py-3 px-4 font-semibold">مدة التوصيل</th>
                          <th className="py-3 px-4 font-semibold">الإجراءات</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-100">
                        {shippingRates.map((rate) => (
                          <tr key={rate.id} className="hover:bg-zinc-50/70">
                            <td className="py-3 px-4 font-semibold text-zinc-950">
                              {rate.governorate}
                            </td>
                            <td className="py-3 px-4 font-bold tabular-nums">
                              {formatEGP(rate.fee)}
                            </td>
                            <td className="py-3 px-4 text-zinc-700 tabular-nums">
                              {rate.freeThreshold > 0
                                ? formatEGP(rate.freeThreshold)
                                : 'غير مفعل'}
                            </td>
                            <td className="py-3 px-4 text-zinc-600">
                              {rate.estimatedDays}
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setIsNewShipping(false);
                                    setEditingShipping({ ...rate });
                                  }}
                                  className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2.5 py-1 text-[11px] font-semibold text-zinc-800 hover:bg-zinc-100"
                                >
                                  <Edit3 className="h-3 w-3" aria-hidden="true" />
                                  <span>تعديل</span>
                                </button>
                                {confirmDeleteKey === `ship-${rate.id}` ? (
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteShipping(rate.id)}
                                      className="rounded-md bg-red-700 px-2 py-1 text-[11px] font-semibold text-white"
                                    >
                                      تأكيد
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteKey(null)}
                                      className="rounded-md border border-zinc-300 px-2 py-1 text-[11px] text-zinc-700"
                                    >
                                      إلغاء
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setConfirmDeleteKey(`ship-${rate.id}`)
                                    }
                                    aria-label={`حذف ${rate.governorate}`}
                                    className="rounded-md border border-zinc-200 p-1.5 text-zinc-500 hover:bg-red-50 hover:text-red-700"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>

              <div className="space-y-4 border-t border-zinc-200 pt-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="font-display text-xl font-bold text-zinc-950">
                      أكواد وكوبونات الخصم
                    </h2>
                    <p className="text-xs text-zinc-500 mt-1">
                      إنشاء وإيقاف كوبونات الخصم النسبية أو الثابتة في صفحة الدفع.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openNewCouponModal}
                    className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 whitespace-nowrap shrink-0"
                  >
                    <Tag className="h-4 w-4" aria-hidden="true" />
                    <span>إضافة كوبون خصم</span>
                  </button>
                </div>

                {coupons.length === 0 ? (
                  <div className="rounded-2xl border border-zinc-200 bg-white p-6 text-xs text-zinc-600">
                    لا توجد كوبونات مخزنة بعد في قاعدة البيانات. اضغط «تهيئة
                    الكتالوج الافتراضي» بالأعلى أو أضف كوبوناً جديداً مباشرة.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    {coupons.map((cpn) => (
                      <div
                        key={cpn.code}
                        className="rounded-2xl border border-zinc-200 bg-white p-5 flex flex-col justify-between gap-3"
                      >
                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              dir="ltr"
                              className="font-mono text-sm font-bold text-zinc-950"
                            >
                              {cpn.code}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleToggleCouponActive(cpn)}
                              className={`rounded-md border px-2.5 py-0.5 text-[11px] font-semibold ${
                                cpn.active
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                  : 'border-zinc-200 bg-zinc-100 text-zinc-600'
                              }`}
                            >
                              {cpn.active ? 'مفعّل' : 'موقوف'}
                            </button>
                          </div>
                          <p className="text-xs font-semibold text-amber-800 tabular-nums">
                            {cpn.type === 'percent'
                              ? `خصم ${cpn.value}%`
                              : `خصم ${formatEGP(cpn.value)}`}{' '}
                            · حد أدنى {formatEGP(cpn.minOrder)}
                          </p>
                          <p className="text-xs text-zinc-600">{cpn.description}</p>
                          <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-zinc-500 tabular-nums">
                            {cpn.expiresAt ? (
                              <span
                                className={
                                  cpn.expiresAt < new Date().toISOString().slice(0, 10)
                                    ? 'font-semibold text-red-700'
                                    : 'text-zinc-600'
                                }
                              >
                                {cpn.expiresAt < new Date().toISOString().slice(0, 10)
                                  ? `منتهي (${cpn.expiresAt})`
                                  : `صالح حتى: ${cpn.expiresAt}`}
                              </span>
                            ) : (
                              <span>بدون تاريخ انتهاء</span>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>
                              الاستخدام: {cpn.usedCount ?? 0}
                              {cpn.usageLimit && cpn.usageLimit > 0
                                ? ` / ${cpn.usageLimit}`
                                : ' (مفتوح)'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-end gap-2 border-t border-zinc-100 pt-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              setIsNewCoupon(false);
                              setEditingCoupon({ ...cpn });
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2.5 py-1 text-[11px] font-semibold text-zinc-800 hover:bg-zinc-100"
                          >
                            <Edit3 className="h-3 w-3" aria-hidden="true" />
                            <span>تعديل</span>
                          </button>
                          {confirmDeleteKey === `cpn-${cpn.code}` ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDeleteCoupon(cpn.code)}
                                className="rounded-md bg-red-700 px-2 py-1 text-[11px] font-semibold text-white"
                              >
                                تأكيد
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteKey(null)}
                                className="rounded-md border border-zinc-300 px-2 py-1 text-[11px] text-zinc-700"
                              >
                                إلغاء
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDeleteKey(`cpn-${cpn.code}`)
                              }
                              aria-label={`حذف الكوبون ${cpn.code}`}
                              className="rounded-md border border-zinc-200 p-1.5 text-zinc-500 hover:bg-red-50 hover:text-red-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 8: BRANCHES & SERVICES */}
          {activeTab === 'operations' && (
            <div className="space-y-8">
              <div className="space-y-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h1 className="font-display text-2xl font-bold text-zinc-950">
                      إدارة الفروع وصالات العرض
                    </h1>
                    <p className="text-xs text-zinc-500 mt-1">
                      تعديل عناوين وأوقات عمل الفروع الظاهرة في صفحة تتبع الطلبات والتواصل.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openNewBranchModal}
                    className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>إضافة فرع جديد</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {branches.map((br) => (
                    <div
                      key={br.id}
                      className="rounded-2xl border border-zinc-200 bg-white p-5 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <h2 className="font-display text-base font-bold text-zinc-950">
                            {br.name}
                          </h2>
                          <span className="text-xs font-semibold text-amber-800">
                            {br.city}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-600">{br.address}</p>
                        <p className="text-xs text-zinc-500 tabular-nums">
                          {br.hours} · {br.phone}
                        </p>
                      </div>
                      <div className="flex items-center justify-end gap-2 border-t border-zinc-100 pt-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setIsNewBranch(false);
                            setEditingBranch({ ...br });
                          }}
                          className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2.5 py-1 text-[11px] font-semibold text-zinc-800 hover:bg-zinc-100"
                        >
                          <Edit3 className="h-3 w-3" aria-hidden="true" />
                          <span>تعديل</span>
                        </button>
                        {confirmDeleteKey === `br-${br.id}` ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDeleteBranch(br.id)}
                              className="rounded-md bg-red-700 px-2 py-1 text-[11px] font-semibold text-white"
                            >
                              تأكيد
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteKey(null)}
                              className="rounded-md border border-zinc-300 px-2 py-1 text-[11px] text-zinc-700"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(`br-${br.id}`)}
                            aria-label={`حذف ${br.name}`}
                            className="rounded-md border border-zinc-200 p-1.5 text-zinc-500 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-4 border-t border-zinc-200 pt-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <h2 className="font-display text-xl font-bold text-zinc-950">
                      إدارة الخدمات الهندسية والتركيب
                    </h2>
                    <p className="text-xs text-zinc-500 mt-1">
                      تعديل أسعار ومزايا خدمات المعاينة والتركيب والصيانة.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={openNewServiceModal}
                    className="inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>إضافة خدمة جديدة</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {services.map((srv) => (
                    <div
                      key={srv.id}
                      className="rounded-2xl border border-zinc-200 bg-white p-5 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-bold text-amber-800 tabular-nums">
                            #{srv.number}
                          </span>
                          <span className="font-bold text-zinc-950 tabular-nums">
                            تبدأ من {formatEGP(srv.startingPrice)}
                          </span>
                        </div>
                        <h3 className="font-display text-base font-bold text-zinc-950">
                          {srv.title}
                        </h3>
                        <p className="text-xs text-zinc-600 line-clamp-2">
                          {srv.summary}
                        </p>
                        <p className="text-[11px] text-zinc-500">
                          {srv.duration} · {srv.deliverables.length} بنود
                        </p>
                      </div>
                      <div className="flex items-center justify-end gap-2 border-t border-zinc-100 pt-2.5">
                        <button
                          type="button"
                          onClick={() => openEditServiceModal(srv)}
                          className="inline-flex items-center gap-1 rounded-md border border-zinc-200 px-2.5 py-1 text-[11px] font-semibold text-zinc-800 hover:bg-zinc-100"
                        >
                          <Edit3 className="h-3 w-3" aria-hidden="true" />
                          <span>تعديل</span>
                        </button>
                        {confirmDeleteKey === `srv-${srv.id}` ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDeleteService(srv.id)}
                              className="rounded-md bg-red-700 px-2 py-1 text-[11px] font-semibold text-white"
                            >
                              تأكيد
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteKey(null)}
                              className="rounded-md border border-zinc-300 px-2 py-1 text-[11px] text-zinc-700"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(`srv-${srv.id}`)}
                            aria-label={`حذف ${srv.title}`}
                            className="rounded-md border border-zinc-200 p-1.5 text-zinc-500 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
          {/* TAB: REVIEWS MODERATION */}
          {activeTab === 'reviews' && (
            <div className="space-y-5">
              <div>
                <h1 className="font-display text-2xl font-bold text-zinc-950">
                  مراجعة تقييمات العملاء
                </h1>
                <p className="text-xs text-zinc-500 mt-1">
                  وافق على التقييمات الحقيقية لتظهر في صفحة المنتج أو احذف التقييمات غير المناسبة.
                </p>
              </div>

              {reviews.length === 0 ? (
                <div className="rounded-2xl border border-zinc-200 bg-white p-10 text-center text-sm text-zinc-500">
                  لا توجد تقييمات مرسلة بعد.
                </div>
              ) : (
                <div className="space-y-3">
                  {reviews.map((review) => (
                    <div
                      key={review.id}
                      className="rounded-2xl border border-zinc-200 bg-white p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="space-y-1.5 flex-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-bold text-zinc-950">
                            {review.authorName}
                          </span>
                          <span className="text-zinc-400">·</span>
                          <span className="font-medium text-amber-800">
                            {review.productName}
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                              review.approved
                                ? 'bg-emerald-50 text-emerald-800'
                                : 'bg-amber-50 text-amber-900'
                            }`}
                          >
                            {review.approved ? 'منشور' : 'بانتظار الموافقة'}
                          </span>
                        </div>
                        <div className="flex items-center gap-0.5 text-amber-500">
                          {Array.from({ length: 5 }).map((_, i) => (
                            <Star
                              key={i}
                              className={`h-3.5 w-3.5 ${
                                i < review.rating ? 'fill-current' : 'text-zinc-200'
                              }`}
                              aria-hidden="true"
                            />
                          ))}
                          <span className="mr-2 text-[11px] text-zinc-400 tabular-nums">
                            {review.createdAt}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-700 leading-relaxed">
                          {review.comment}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            handleToggleReviewApproval(review, !review.approved)
                          }
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                            review.approved
                              ? 'border border-zinc-300 bg-white text-zinc-700 hover:bg-zinc-50'
                              : 'bg-emerald-700 text-white hover:bg-emerald-800'
                          }`}
                        >
                          {review.approved ? 'إخفاء' : 'موافقة ونشر'}
                        </button>
                        {confirmDeleteKey === `rev-${review.id}` ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDeleteReview(review.id)}
                              className="rounded-md bg-red-700 px-2.5 py-1.5 text-xs font-semibold text-white"
                            >
                              تأكيد
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteKey(null)}
                              className="rounded-md border border-zinc-300 px-2 py-1.5 text-xs text-zinc-700"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(`rev-${review.id}`)}
                            aria-label="حذف التقييم"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 text-zinc-500 hover:border-red-200 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB: AI CHAT MONITORING & LIVE ADMIN TAKEOVER */}
          {activeTab === 'aiChats' && (
            <AdminAiChatsPanel
              sessions={aiChats}
              storeName={storeSettings.storeName}
              adminLabel={user?.displayName || `إدارة ${storeSettings.storeName}`}
            />
          )}

          {/* TAB: STORE SETTINGS */}
          {activeTab === 'settings' && (
            <form onSubmit={handleSaveSettings} className="space-y-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h1 className="font-display text-2xl font-bold text-zinc-950">
                    إعدادات المتجر المركزية
                  </h1>
                  <p className="text-xs text-zinc-500 mt-1">
                    تحكم كامل في الهوية، الهواتف، الشريط الإعلاني، البانر الرئيسي، وأكواد التتبع بدون تعديل الكود.
                  </p>
                </div>
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-zinc-900 px-6 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>{savingSettings ? 'جارٍ الحفظ...' : 'حفظ الإعدادات'}</span>
                </button>
              </div>

              <div className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-4">
                <h2 className="font-display text-base font-bold text-zinc-950">
                  بيانات المتجر والتواصل
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="space-y-1 text-xs font-semibold text-zinc-800">
                    <span>اسم المتجر</span>
                    <input
                      type="text"
                      value={settingsDraft.storeName}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, storeName: e.target.value })
                      }
                      className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-zinc-800">
                    <span>الوصف المختصر (Tagline)</span>
                    <input
                      type="text"
                      value={settingsDraft.tagline}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, tagline: e.target.value })
                      }
                      className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-zinc-800">
                    <span>رقم الهاتف الأساسي</span>
                    <input
                      type="text"
                      dir="ltr"
                      value={settingsDraft.phonePrimary}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, phonePrimary: e.target.value })
                      }
                      className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal tabular-nums"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-zinc-800">
                    <span>رقم الهاتف الثاني</span>
                    <input
                      type="text"
                      dir="ltr"
                      value={settingsDraft.phoneSecondary}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, phoneSecondary: e.target.value })
                      }
                      className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal tabular-nums"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-zinc-800">
                    <span>رقم واتساب (بالصيغة الدولية مثل 201104968989)</span>
                    <input
                      type="text"
                      dir="ltr"
                      value={settingsDraft.whatsappNumber}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, whatsappNumber: e.target.value })
                      }
                      className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal tabular-nums"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-zinc-800">
                    <span>الحد الأدنى للشحن المجاني (ج.م)</span>
                    <input
                      type="number"
                      min={0}
                      value={settingsDraft.freeShippingThreshold}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          freeShippingThreshold: Number(e.target.value) || 0,
                        })
                      }
                      className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal tabular-nums"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-zinc-800">
                    <span>العنوان</span>
                    <input
                      type="text"
                      value={settingsDraft.address}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, address: e.target.value })
                      }
                      className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-zinc-800">
                    <span>مواعيد العمل</span>
                    <input
                      type="text"
                      value={settingsDraft.workingHours}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, workingHours: e.target.value })
                      }
                      className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal"
                    />
                  </label>
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <h2 className="font-display text-base font-bold text-zinc-950">
                    الشريط الإعلاني العلوي
                  </h2>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-800">
                    <input
                      type="checkbox"
                      checked={settingsDraft.announcementEnabled}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          announcementEnabled: e.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-amber-700"
                    />
                    <span>تفعيل الشريط</span>
                  </label>
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="space-y-1 text-xs font-semibold text-zinc-800 sm:col-span-2">
                    <span>نص الإعلان</span>
                    <input
                      type="text"
                      value={settingsDraft.announcementText}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          announcementText: e.target.value,
                        })
                      }
                      className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal"
                    />
                  </label>
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-4">
                <h2 className="font-display text-base font-bold text-zinc-950">
                  البانر الرئيسي (Hero)
                </h2>
                <div className="grid grid-cols-1 gap-4">
                  <label className="space-y-1 text-xs font-semibold text-zinc-800">
                    <span>العنوان الرئيسي</span>
                    <input
                      type="text"
                      value={settingsDraft.heroTitle}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, heroTitle: e.target.value })
                      }
                      className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-zinc-800">
                    <span>الوصف التعريفي</span>
                    <textarea
                      rows={2}
                      value={settingsDraft.heroSubtitle}
                      onChange={(e) =>
                        setSettingsDraft({ ...settingsDraft, heroSubtitle: e.target.value })
                      }
                      className="w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] p-3 text-sm font-normal"
                    />
                  </label>
                  <div className="space-y-2">
                    <span className="text-xs font-semibold text-zinc-800">
                      صورة البانر الرئيسي
                    </span>
                    <div className="flex flex-wrap items-center gap-3">
                      <img
                        src={settingsDraft.heroImage}
                        alt="معاينة البانر الرئيسي"
                        className="h-20 w-36 rounded-lg border border-zinc-200 object-cover"
                      />
                      <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg border border-zinc-300 bg-white px-4 py-2 text-xs font-semibold text-zinc-800 hover:bg-zinc-50">
                        <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {uploadingHeroImage ? 'جارٍ الرفع...' : 'تغيير الصورة من الجهاز'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleHeroDeviceImage}
                          disabled={uploadingHeroImage}
                          className="sr-only"
                        />
                      </label>
                    </div>
                    {settingsImageError && (
                      <p className="text-xs text-red-700">{settingsImageError}</p>
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-zinc-200 bg-white p-6 space-y-4">
                <h2 className="font-display text-base font-bold text-zinc-950">
                  أكواد القياس والإعلانات (اختياري)
                </h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="space-y-1 text-xs font-semibold text-zinc-800">
                    <span>معرف Google Analytics 4 (مثل G-XXXXXXXXXX)</span>
                    <input
                      type="text"
                      dir="ltr"
                      value={settingsDraft.gaMeasurementId}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          gaMeasurementId: e.target.value.trim(),
                        })
                      }
                      placeholder="G-XXXXXXXXXX"
                      className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal tabular-nums"
                    />
                  </label>
                  <label className="space-y-1 text-xs font-semibold text-zinc-800">
                    <span>معرف Meta Pixel (أرقام فقط)</span>
                    <input
                      type="text"
                      dir="ltr"
                      value={settingsDraft.metaPixelId}
                      onChange={(e) =>
                        setSettingsDraft({
                          ...settingsDraft,
                          metaPixelId: e.target.value.trim(),
                        })
                      }
                      placeholder="123456789012345"
                      className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal tabular-nums"
                    />
                  </label>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Printable Invoice / Shipping Slip Modal */}
      {invoiceOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto print:static print:bg-white print:p-0"
          onClick={() => setInvoiceOrder(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`فاتورة طلب ${invoiceOrder.orderNumber}`}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl bg-white border border-zinc-200 p-6 sm:p-8 space-y-6 shadow-2xl print:max-w-none print:rounded-none print:border-0 print:shadow-none"
          >
            <div className="flex items-start justify-between gap-4 border-b border-zinc-200 pb-4">
              <div className="space-y-1">
                <h2 className="font-display text-2xl font-bold text-zinc-950">
                  {storeSettings.storeName}
                </h2>
                <p className="text-xs text-zinc-600">{storeSettings.address}</p>
                <p className="text-xs text-zinc-600 tabular-nums" dir="ltr">
                  {storeSettings.phonePrimary}
                  {storeSettings.phoneSecondary ? ` · ${storeSettings.phoneSecondary}` : ''}
                </p>
              </div>
              <div className="text-left space-y-1">
                <p className="text-xs font-semibold text-amber-800">
                  فاتورة / بوليصة شحن
                </p>
                <p className="text-base font-bold text-zinc-950 tabular-nums">
                  #{invoiceOrder.orderNumber}
                </p>
                <p className="text-xs text-zinc-500 tabular-nums">
                  {invoiceOrder.createdAt}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 rounded-xl border border-zinc-200 bg-[#FAFAF8] p-4 text-xs">
              <div className="space-y-1">
                <p className="text-zinc-500">بيانات العميل</p>
                <p className="font-bold text-zinc-950">{invoiceOrder.customerName}</p>
                <p className="tabular-nums text-zinc-700">{invoiceOrder.phone}</p>
              </div>
              <div className="space-y-1">
                <p className="text-zinc-500">عنوان التوصيل</p>
                <p className="font-semibold text-zinc-900">{invoiceOrder.governorate}</p>
                <p className="text-zinc-700">{invoiceOrder.address}</p>
              </div>
            </div>

            <table className="w-full text-right text-xs border-collapse">
              <thead>
                <tr className="border-b border-zinc-300 text-zinc-600">
                  <th className="py-2 pl-3 font-semibold">المنتج</th>
                  <th className="py-2 px-3 font-semibold">المواصفة</th>
                  <th className="py-2 px-3 font-semibold">الكمية</th>
                  <th className="py-2 px-3 font-semibold">السعر</th>
                  <th className="py-2 pr-3 font-semibold text-left">الإجمالي</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {invoiceOrder.items.map((item, idx) => (
                  <tr key={`${item.name}-${idx}`}>
                    <td className="py-2.5 pl-3 font-semibold text-zinc-900">
                      {item.name}
                    </td>
                    <td className="py-2.5 px-3 text-zinc-600">{item.variant}</td>
                    <td className="py-2.5 px-3 tabular-nums">{item.quantity}</td>
                    <td className="py-2.5 px-3 tabular-nums">
                      {formatEGP(item.price)}
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums font-semibold text-left">
                      {formatEGP(item.price * item.quantity)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="border-t border-zinc-200 pt-4 space-y-1.5 text-xs">
              {invoiceOrder.subtotal !== undefined && (
                <div className="flex justify-between">
                  <span className="text-zinc-600">المجموع الفرعي</span>
                  <span className="tabular-nums">{formatEGP(invoiceOrder.subtotal)}</span>
                </div>
              )}
              {(invoiceOrder.discountAmount ?? 0) > 0 && (
                <div className="flex justify-between text-emerald-800">
                  <span>خصم الكوبون ({invoiceOrder.couponCode})</span>
                  <span className="tabular-nums">
                    - {formatEGP(invoiceOrder.discountAmount ?? 0)}
                  </span>
                </div>
              )}
              {invoiceOrder.shippingFee !== undefined && (
                <div className="flex justify-between">
                  <span className="text-zinc-600">تكلفة الشحن</span>
                  <span className="tabular-nums">
                    {invoiceOrder.shippingFee === 0
                      ? 'مجاني'
                      : formatEGP(invoiceOrder.shippingFee)}
                  </span>
                </div>
              )}
              <div className="flex justify-between border-t border-zinc-300 pt-2.5 text-base font-bold text-zinc-950">
                <span>المطلوب تحصيله ({invoiceOrder.paymentMethod === 'cod' ? 'عند الاستلام' : invoiceOrder.paymentMethod === 'card' ? 'بطاقة' : 'محفظة'})</span>
                <span className="tabular-nums">{formatEGP(invoiceOrder.total)}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 print:hidden">
              <button
                type="button"
                onClick={() => setInvoiceOrder(null)}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
              >
                إغلاق
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-900 px-5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
              >
                <Printer className="h-4 w-4" aria-hidden="true" />
                <span>طباعة الفاتورة</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Product Create/Edit Modal */}
      {editingProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto"
          onClick={() => setEditingProduct(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={isNewProduct ? 'إضافة منتج جديد' : 'تعديل المنتج'}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-2xl bg-white border border-zinc-200 p-6 sm:p-8 space-y-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
              <h2 className="font-display text-xl font-bold text-zinc-950">
                {isNewProduct ? 'إضافة منتج جديد' : 'تعديل بيانات المنتج'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                aria-label="إغلاق"
                className="rounded-lg border border-zinc-200 p-2 text-zinc-600 hover:bg-zinc-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="space-y-1 text-xs font-semibold text-zinc-800 sm:col-span-2">
                  <span>اسم المنتج</span>
                  <input
                    type="text"
                    required
                    value={editingProduct.name}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, name: e.target.value })
                    }
                    className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal"
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-zinc-800">
                  <span>كود المنتج (SKU)</span>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={editingProduct.sku}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, sku: e.target.value })
                    }
                    className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal"
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-zinc-800">
                  <span>القسم</span>
                  <select
                    value={editingProduct.category}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        category: e.target.value as CategoryId,
                      })
                    }
                    className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 text-xs font-semibold text-zinc-800">
                  <span>السعر (ج.م)</span>
                  <input
                    type="number"
                    min={1}
                    required
                    value={editingProduct.price}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        price: Number(e.target.value),
                      })
                    }
                    className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal tabular-nums"
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-zinc-800">
                  <span>السعر قبل الخصم (اختياري)</span>
                  <input
                    type="number"
                    min={0}
                    value={editingProduct.oldPrice ?? ''}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        oldPrice: e.target.value ? Number(e.target.value) : undefined,
                      })
                    }
                    className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal tabular-nums"
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-zinc-800">
                  <span>مواصفة مختصرة (تظهر بالبطاقة)</span>
                  <input
                    type="text"
                    required
                    value={editingProduct.shortSpec}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        shortSpec: e.target.value,
                      })
                    }
                    placeholder="مثال: 36 واط · CRI 95"
                    className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal"
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-zinc-800">
                  <span>الضمان</span>
                  <input
                    type="text"
                    required
                    value={editingProduct.warranty}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        warranty: e.target.value,
                      })
                    }
                    className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal"
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-zinc-800">
                  <span>الكمية المتاحة بالمخزون</span>
                  <input
                    type="number"
                    min={0}
                    max={100000}
                    required
                    value={editingProduct.stockQuantity ?? 0}
                    onChange={(e) => {
                      const qty = Math.max(0, Math.floor(Number(e.target.value)));
                      setEditingProduct({
                        ...editingProduct,
                        stockQuantity: qty,
                        inStock: qty > 0,
                      });
                    }}
                    className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal tabular-nums"
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-zinc-800 sm:col-span-2">
                  <span>الوصف التفصيلي</span>
                  <textarea
                    rows={3}
                    required
                    value={editingProduct.description}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        description: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] p-3 text-sm font-normal"
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-zinc-800">
                  <span>الخيارات المتاحة (خيار في كل سطر)</span>
                  <textarea
                    rows={3}
                    value={productVariantsText}
                    onChange={(e) => setProductVariantsText(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] p-3 text-xs font-normal"
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-zinc-800">
                  <span>المواصفات الفنية (الخاصية: القيمة في كل سطر)</span>
                  <textarea
                    rows={3}
                    value={productSpecsText}
                    onChange={(e) => setProductSpecsText(e.target.value)}
                    placeholder="القدرة: 36 واط"
                    className="w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] p-3 text-xs font-normal"
                  />
                </label>

                <div className="space-y-3 sm:col-span-2 rounded-xl border border-zinc-200 bg-[#FAFAF8] p-4">
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                    <div className="h-24 w-28 shrink-0 overflow-hidden rounded-xl border border-zinc-200 bg-white">
                      <img
                        src={resolvePhotoSrc(editingProduct.visual)}
                        alt={editingProduct.name || 'معاينة صورة المنتج'}
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </div>

                    <div className="flex-1 space-y-2.5">
                      <p className="text-xs font-semibold text-zinc-900">
                        صورة المنتج الرئيسية
                      </p>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-700">
                          <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>
                            {uploadingProductImage
                              ? 'جارٍ معالجة الصورة...'
                              : 'رفع صورة من الجهاز'}
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            disabled={uploadingProductImage}
                            onChange={handleProductDeviceImage}
                            className="sr-only"
                          />
                        </label>
                        <span className="text-[11px] text-zinc-500">
                          أو اختر من صور الاستوديو الجاهزة أدناه
                        </span>
                      </div>

                      {productImageError && (
                        <p className="text-xs font-medium text-red-700">
                          {productImageError}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="space-y-1 text-xs font-semibold text-zinc-700">
                      <span>اختيار من صور الاستوديو</span>
                      <select
                        value={
                          PRESET_PHOTOS.some(
                            (p) => p.src === resolvePhotoSrc(editingProduct.visual)
                          )
                            ? resolvePhotoSrc(editingProduct.visual)
                            : ''
                        }
                        onChange={(e) => {
                          if (!e.target.value) return;
                          setEditingProduct({
                            ...editingProduct,
                            visual: { type: 'photo', src: e.target.value },
                          });
                        }}
                        className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-xs font-normal"
                      >
                        <option value="">-- صورة مرفوعة من الجهاز / مخصصة --</option>
                        {PRESET_PHOTOS.map((p) => (
                          <option key={p.src} value={p.src}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="space-y-1 text-xs font-semibold text-zinc-700">
                      <span>أو رابط صورة مباشر (URL)</span>
                      <input
                        type="text"
                        dir="ltr"
                        value={
                          resolvePhotoSrc(editingProduct.visual).startsWith('data:')
                            ? ''
                            : resolvePhotoSrc(editingProduct.visual)
                        }
                        placeholder={
                          resolvePhotoSrc(editingProduct.visual).startsWith('data:')
                            ? 'تم اختيار صورة من الجهاز بنجاح'
                            : 'https://...'
                        }
                        onChange={(e) =>
                          setEditingProduct({
                            ...editingProduct,
                            visual: { type: 'photo', src: e.target.value },
                          })
                        }
                        className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-xs font-normal"
                      />
                    </label>
                  </div>

                  {/* Multi-Image Gallery Manager (up to 5 additional photos) */}
                  <div className="border-t border-zinc-200 pt-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-zinc-800">
                        صور إضافية لمعرض المنتج ({(editingProduct.galleryImages ?? []).length}/5)
                      </span>
                      {(editingProduct.galleryImages ?? []).length < 5 && (
                        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-[11px] font-semibold text-zinc-800 hover:bg-zinc-100">
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>إضافة صور للمعرض</span>
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            disabled={uploadingProductImage}
                            onChange={handleProductGalleryImages}
                            className="sr-only"
                          />
                        </label>
                      )}
                    </div>

                    {(editingProduct.galleryImages ?? []).length > 0 && (
                      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                        {(editingProduct.galleryImages ?? []).map((imgSrc, idx) => (
                          <div
                            key={`${idx}-${imgSrc.slice(0, 24)}`}
                            className="relative aspect-[4/3] overflow-hidden rounded-lg border border-zinc-200 bg-white"
                          >
                            <img
                              src={imgSrc}
                              alt={`صورة معرض ${idx + 1}`}
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                            <button
                              type="button"
                              aria-label="حذف الصورة من المعرض"
                              onClick={() =>
                                setEditingProduct({
                                  ...editingProduct,
                                  galleryImages: (
                                    editingProduct.galleryImages ?? []
                                  ).filter((_, i) => i !== idx),
                                })
                              }
                              className="absolute top-1 left-1 rounded bg-black/70 p-1 text-white hover:bg-red-700"
                            >
                              <X className="h-3 w-3" aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-6 sm:col-span-2 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingProduct.inStock}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          inStock: e.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-amber-700"
                    />
                    <span>متوفر في المخزون</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingProduct.featured}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          featured: e.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-amber-700"
                    />
                    <span>عرض في مختارات الصفحة الرئيسية</span>
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-3 border-t border-zinc-200 pt-4">
                <button
                  type="button"
                  onClick={() => setEditingProduct(null)}
                  className="min-h-[42px] rounded-lg border border-zinc-300 px-5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={savingProduct || uploadingProductImage}
                  className="min-h-[42px] rounded-lg bg-zinc-900 px-6 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
                >
                  {savingProduct ? 'جارٍ الحفظ...' : 'حفظ المنتج'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Category Create/Edit Modal */}
      {editingCategory && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto"
          onClick={() => setEditingCategory(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={isNewCategory ? 'إضافة قسم جديد' : 'تعديل القسم'}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white border border-zinc-200 p-6 sm:p-8 space-y-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
              <h2 className="font-display text-xl font-bold text-zinc-950">
                {isNewCategory ? 'إضافة قسم جديد للمتجر' : 'تعديل بيانات القسم'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingCategory(null)}
                aria-label="إغلاق"
                className="rounded-lg border border-zinc-200 p-2 text-zinc-600 hover:bg-zinc-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="space-y-4">
              <label className="block space-y-1 text-xs font-semibold text-zinc-800">
                <span>اسم القسم</span>
                <input
                  type="text"
                  required
                  value={editingCategory.name}
                  onChange={(e) =>
                    setEditingCategory({
                      ...editingCategory,
                      name: e.target.value,
                    })
                  }
                  placeholder="مثال: الكابلات والأسلاك"
                  className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal"
                />
              </label>

              <label className="block space-y-1 text-xs font-semibold text-zinc-800">
                <span>وصف مختصر للقسم</span>
                <input
                  type="text"
                  required
                  value={editingCategory.subtitle}
                  onChange={(e) =>
                    setEditingCategory({
                      ...editingCategory,
                      subtitle: e.target.value,
                    })
                  }
                  placeholder="مثال: أسلاك نحاس معتمدة ومجاري كابلات منزلية"
                  className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal"
                />
              </label>

              <div className="space-y-3 rounded-xl border border-zinc-200 bg-[#FAFAF8] p-4">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <div className="h-20 w-24 shrink-0 overflow-hidden rounded-xl border border-zinc-200 bg-white">
                    <img
                      src={editingCategory.image}
                      alt={editingCategory.name || 'معاينة صورة القسم'}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex-1 space-y-2">
                    <p className="text-xs font-semibold text-zinc-900">
                      صورة القسم
                    </p>
                    <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-2 rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-amber-700">
                      <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {uploadingCategoryImage
                          ? 'جارٍ معالجة الصورة...'
                          : 'رفع صورة من الجهاز'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingCategoryImage}
                        onChange={handleCategoryDeviceImage}
                        className="sr-only"
                      />
                    </label>
                    {categoryImageError && (
                      <p className="text-xs font-medium text-red-700">
                        {categoryImageError}
                      </p>
                    )}
                  </div>
                </div>

                <label className="block space-y-1 text-xs font-semibold text-zinc-700">
                  <span>أو اختيار صورة جاهزة من الاستوديو</span>
                  <select
                    value={
                      PRESET_PHOTOS.some((p) => p.src === editingCategory.image)
                        ? editingCategory.image
                        : ''
                    }
                    onChange={(e) => {
                      if (!e.target.value) return;
                      setEditingCategory({
                        ...editingCategory,
                        image: e.target.value,
                      });
                    }}
                    className="h-10 w-full rounded-lg border border-zinc-300 bg-white px-3 text-xs font-normal"
                  >
                    <option value="">-- صورة مرفوعة من الجهاز --</option>
                    {PRESET_PHOTOS.map((p) => (
                      <option key={p.src} value={p.src}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex justify-end gap-3 border-t border-zinc-200 pt-4">
                <button
                  type="button"
                  onClick={() => setEditingCategory(null)}
                  className="min-h-[42px] rounded-lg border border-zinc-300 px-5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={savingCategory || uploadingCategoryImage}
                  className="min-h-[42px] rounded-lg bg-zinc-900 px-6 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
                >
                  {savingCategory ? 'جارٍ الحفظ...' : 'حفظ القسم'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Package Create/Edit Modal */}
      {editingPackage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto"
          onClick={() => setEditingPackage(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={isNewPackage ? 'إضافة باقة جديدة' : 'تعديل الباقة'}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-2xl bg-white border border-zinc-200 p-6 sm:p-8 space-y-5 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 pb-4">
              <h2 className="font-display text-xl font-bold text-zinc-950">
                {isNewPackage ? 'إضافة باقة جديدة' : 'تعديل بيانات الباقة'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingPackage(null)}
                aria-label="إغلاق"
                className="rounded-lg border border-zinc-200 p-2 text-zinc-600 hover:bg-zinc-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSavePackage} className="space-y-4">
              <label className="block space-y-1 text-xs font-semibold text-zinc-800">
                <span>اسم الباقة</span>
                <input
                  type="text"
                  required
                  value={editingPackage.name}
                  onChange={(e) =>
                    setEditingPackage({ ...editingPackage, name: e.target.value })
                  }
                  className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal"
                />
              </label>

              <label className="block space-y-1 text-xs font-semibold text-zinc-800">
                <span>وصف التغطية والمساحة</span>
                <input
                  type="text"
                  required
                  value={editingPackage.areaLabel}
                  onChange={(e) =>
                    setEditingPackage({
                      ...editingPackage,
                      areaLabel: e.target.value,
                    })
                  }
                  className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal"
                />
              </label>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="space-y-1 text-xs font-semibold text-zinc-800">
                  <span>سعر الباقة (ج.م)</span>
                  <input
                    type="number"
                    min={1}
                    required
                    value={editingPackage.price}
                    onChange={(e) =>
                      setEditingPackage({
                        ...editingPackage,
                        price: Number(e.target.value),
                      })
                    }
                    className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal tabular-nums"
                  />
                </label>

                <label className="space-y-1 text-xs font-semibold text-zinc-800">
                  <span>السعر الأصلي قبل الخصم (ج.م)</span>
                  <input
                    type="number"
                    min={1}
                    required
                    value={editingPackage.regularPrice}
                    onChange={(e) =>
                      setEditingPackage({
                        ...editingPackage,
                        regularPrice: Number(e.target.value),
                      })
                    }
                    className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal tabular-nums"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-xs font-semibold text-zinc-800">
                <span>الضمان</span>
                <input
                  type="text"
                  required
                  value={editingPackage.warranty}
                  onChange={(e) =>
                    setEditingPackage({
                      ...editingPackage,
                      warranty: e.target.value,
                    })
                  }
                  className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal"
                />
              </label>

              <label className="block space-y-1 text-xs font-semibold text-zinc-800">
                <span>الوصف</span>
                <textarea
                  rows={2}
                  required
                  value={editingPackage.description}
                  onChange={(e) =>
                    setEditingPackage({
                      ...editingPackage,
                      description: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] p-3 text-sm font-normal"
                />
              </label>

              <label className="block space-y-1 text-xs font-semibold text-zinc-800">
                <span>مكونات الباقة (مكون في كل سطر)</span>
                <textarea
                  rows={4}
                  value={packageItemsText}
                  onChange={(e) => setPackageItemsText(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] p-3 text-xs font-normal"
                />
              </label>

              <div className="flex justify-end gap-3 border-t border-zinc-200 pt-4">
                <button
                  type="button"
                  onClick={() => setEditingPackage(null)}
                  className="min-h-[42px] rounded-lg border border-zinc-300 px-5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={savingPackage}
                  className="min-h-[42px] rounded-lg bg-zinc-900 px-6 py-2 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
                >
                  {savingPackage ? 'جارٍ الحفظ...' : 'حفظ الباقة'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Shipping Rate Modal */}
      {editingShipping && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto"
          onClick={() => setEditingShipping(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="تعديل سعر الشحن"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white border border-zinc-200 p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
              <h2 className="font-display text-lg font-bold text-zinc-950">
                {isNewShipping ? 'إضافة محافظة شحن' : 'تعديل سعر الشحن'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingShipping(null)}
                aria-label="إغلاق"
                className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleSaveShipping} className="space-y-3">
              <label className="block space-y-1 text-xs font-semibold text-zinc-800">
                <span>المحافظة أو المنطقة</span>
                <input
                  type="text"
                  required
                  value={editingShipping.governorate}
                  onChange={(e) =>
                    setEditingShipping({
                      ...editingShipping,
                      governorate: e.target.value,
                    })
                  }
                  className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-semibold text-zinc-800">
                  <span>تكلفة الشحن (ج.م)</span>
                  <input
                    type="number"
                    min={0}
                    required
                    value={editingShipping.fee}
                    onChange={(e) =>
                      setEditingShipping({
                        ...editingShipping,
                        fee: Number(e.target.value),
                      })
                    }
                    className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal tabular-nums"
                  />
                </label>
                <label className="space-y-1 text-xs font-semibold text-zinc-800">
                  <span>شحن مجاني فوق</span>
                  <input
                    type="number"
                    min={0}
                    required
                    value={editingShipping.freeThreshold}
                    onChange={(e) =>
                      setEditingShipping({
                        ...editingShipping,
                        freeThreshold: Number(e.target.value),
                      })
                    }
                    className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal tabular-nums"
                  />
                </label>
              </div>
              <label className="block space-y-1 text-xs font-semibold text-zinc-800">
                <span>مدة التوصيل المتوقعة</span>
                <input
                  type="text"
                  required
                  value={editingShipping.estimatedDays}
                  onChange={(e) =>
                    setEditingShipping({
                      ...editingShipping,
                      estimatedDays: e.target.value,
                    })
                  }
                  className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingShipping(null)}
                  className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-semibold text-zinc-700"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={savingShipping}
                  className="rounded-lg bg-zinc-900 px-5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  {savingShipping ? 'جارٍ الحفظ...' : 'حفظ'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Coupon Modal */}
      {editingCoupon && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto"
          onClick={() => setEditingCoupon(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="إدارة كوبون الخصم"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white border border-zinc-200 p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
              <h2 className="font-display text-lg font-bold text-zinc-950">
                {isNewCoupon ? 'إضافة كوبون خصم جديد' : 'تعديل كوبون الخصم'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingCoupon(null)}
                aria-label="إغلاق"
                className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleSaveCoupon} className="space-y-3">
              <label className="block space-y-1 text-xs font-semibold text-zinc-800">
                <span>كود الكوبون (حروف إنجليزية وأرقام)</span>
                <input
                  type="text"
                  dir="ltr"
                  required
                  disabled={!isNewCoupon}
                  value={editingCoupon.code}
                  onChange={(e) =>
                    setEditingCoupon({
                      ...editingCoupon,
                      code: e.target.value.toUpperCase(),
                    })
                  }
                  placeholder="HOMELITE15"
                  className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal uppercase disabled:opacity-60"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-semibold text-zinc-800">
                  <span>نوع الخصم</span>
                  <select
                    value={editingCoupon.type}
                    onChange={(e) =>
                      setEditingCoupon({
                        ...editingCoupon,
                        type: e.target.value as CouponCode['type'],
                      })
                    }
                    className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-xs font-normal"
                  >
                    <option value="percent">نسبة مئوية (%)</option>
                    <option value="fixed">مبلغ ثابت (ج.م)</option>
                  </select>
                </label>
                <label className="space-y-1 text-xs font-semibold text-zinc-800">
                  <span>قيمة الخصم</span>
                  <input
                    type="number"
                    min={1}
                    max={editingCoupon.type === 'percent' ? 90 : 100000}
                    required
                    value={editingCoupon.value}
                    onChange={(e) =>
                      setEditingCoupon({
                        ...editingCoupon,
                        value: Number(e.target.value),
                      })
                    }
                    className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal tabular-nums"
                  />
                </label>
              </div>
              <label className="block space-y-1 text-xs font-semibold text-zinc-800">
                <span>الحد الأدنى للطلب (ج.م)</span>
                <input
                  type="number"
                  min={0}
                  required
                  value={editingCoupon.minOrder}
                  onChange={(e) =>
                    setEditingCoupon({
                      ...editingCoupon,
                      minOrder: Number(e.target.value),
                    })
                  }
                  className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal tabular-nums"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-semibold text-zinc-800">
                  <span>تاريخ الانتهاء (اختياري)</span>
                  <input
                    type="date"
                    dir="ltr"
                    value={editingCoupon.expiresAt ?? ''}
                    onChange={(e) =>
                      setEditingCoupon({
                        ...editingCoupon,
                        expiresAt: e.target.value,
                      })
                    }
                    className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-xs font-normal"
                  />
                </label>
                <label className="space-y-1 text-xs font-semibold text-zinc-800">
                  <span>الحد الأقصى للاستخدام (0 = مفتوح)</span>
                  <input
                    type="number"
                    min={0}
                    max={100000}
                    value={editingCoupon.usageLimit ?? 0}
                    onChange={(e) => {
                      const val = Math.max(0, Math.floor(Number(e.target.value) || 0));
                      setEditingCoupon({
                        ...editingCoupon,
                        usageLimit: val > 0 ? val : undefined,
                      });
                    }}
                    className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal tabular-nums"
                  />
                </label>
              </div>
              <label className="block space-y-1 text-xs font-semibold text-zinc-800">
                <span>وصف الكوبون</span>
                <input
                  type="text"
                  required
                  value={editingCoupon.description}
                  onChange={(e) =>
                    setEditingCoupon({
                      ...editingCoupon,
                      description: e.target.value,
                    })
                  }
                  className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal"
                />
              </label>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-zinc-800">
                <input
                  type="checkbox"
                  checked={editingCoupon.active}
                  onChange={(e) =>
                    setEditingCoupon({
                      ...editingCoupon,
                      active: e.target.checked,
                    })
                  }
                  className="h-4 w-4 accent-amber-700"
                />
                <span>تفعيل الكوبون فوراً</span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCoupon(null)}
                  className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-semibold text-zinc-700"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={savingCoupon}
                  className="rounded-lg bg-zinc-900 px-5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  {savingCoupon ? 'جارٍ الحفظ...' : 'حفظ الكوبون'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Branch Modal */}
      {editingBranch && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto"
          onClick={() => setEditingBranch(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="إدارة بيانات الفرع"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white border border-zinc-200 p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
              <h2 className="font-display text-lg font-bold text-zinc-950">
                {isNewBranch ? 'إضافة فرع جديد' : 'تعديل بيانات الفرع'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingBranch(null)}
                aria-label="إغلاق"
                className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleSaveBranch} className="space-y-3">
              <label className="block space-y-1 text-xs font-semibold text-zinc-800">
                <span>اسم الفرع أو صالة العرض</span>
                <input
                  type="text"
                  required
                  value={editingBranch.name}
                  onChange={(e) =>
                    setEditingBranch({ ...editingBranch, name: e.target.value })
                  }
                  className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal"
                />
              </label>
              <label className="block space-y-1 text-xs font-semibold text-zinc-800">
                <span>المدينة / المحافظة</span>
                <input
                  type="text"
                  required
                  value={editingBranch.city}
                  onChange={(e) =>
                    setEditingBranch({ ...editingBranch, city: e.target.value })
                  }
                  className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal"
                />
              </label>
              <label className="block space-y-1 text-xs font-semibold text-zinc-800">
                <span>العنوان</span>
                <input
                  type="text"
                  required
                  value={editingBranch.address}
                  onChange={(e) =>
                    setEditingBranch({ ...editingBranch, address: e.target.value })
                  }
                  className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal"
                />
              </label>
              <label className="block space-y-1 text-xs font-semibold text-zinc-800">
                <span>ساعات العمل</span>
                <input
                  type="text"
                  required
                  value={editingBranch.hours}
                  onChange={(e) =>
                    setEditingBranch({ ...editingBranch, hours: e.target.value })
                  }
                  className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal"
                />
              </label>
              <label className="block space-y-1 text-xs font-semibold text-zinc-800">
                <span>رقم الهاتف</span>
                <input
                  type="text"
                  required
                  value={editingBranch.phone}
                  onChange={(e) =>
                    setEditingBranch({ ...editingBranch, phone: e.target.value })
                  }
                  className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal tabular-nums"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingBranch(null)}
                  className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-semibold text-zinc-700"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={savingBranch}
                  className="rounded-lg bg-zinc-900 px-5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  {savingBranch ? 'جارٍ الحفظ...' : 'حفظ الفرع'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Service Modal */}
      {editingService && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto"
          onClick={() => setEditingService(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="إدارة الخدمة الهندسية"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl bg-white border border-zinc-200 p-6 space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-zinc-200 pb-3">
              <h2 className="font-display text-lg font-bold text-zinc-950">
                {isNewService ? 'إضافة خدمة جديدة' : 'تعديل بيانات الخدمة'}
              </h2>
              <button
                type="button"
                onClick={() => setEditingService(null)}
                aria-label="إغلاق"
                className="rounded-lg border border-zinc-200 p-1.5 text-zinc-600"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <form onSubmit={handleSaveService} className="space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <label className="space-y-1 text-xs font-semibold text-zinc-800">
                  <span>الترتيب</span>
                  <input
                    type="text"
                    required
                    value={editingService.number}
                    onChange={(e) =>
                      setEditingService({ ...editingService, number: e.target.value })
                    }
                    className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal tabular-nums"
                  />
                </label>
                <label className="col-span-2 space-y-1 text-xs font-semibold text-zinc-800">
                  <span>عنوان الخدمة</span>
                  <input
                    type="text"
                    required
                    value={editingService.title}
                    onChange={(e) =>
                      setEditingService({ ...editingService, title: e.target.value })
                    }
                    className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1 text-xs font-semibold text-zinc-800">
                  <span>السعر يبدأ من (ج.م)</span>
                  <input
                    type="number"
                    min={0}
                    required
                    value={editingService.startingPrice}
                    onChange={(e) =>
                      setEditingService({
                        ...editingService,
                        startingPrice: Number(e.target.value),
                      })
                    }
                    className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal tabular-nums"
                  />
                </label>
                <label className="space-y-1 text-xs font-semibold text-zinc-800">
                  <span>المدة الزمنية</span>
                  <input
                    type="text"
                    required
                    value={editingService.duration}
                    onChange={(e) =>
                      setEditingService({
                        ...editingService,
                        duration: e.target.value,
                      })
                    }
                    className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-sm font-normal"
                  />
                </label>
              </div>
              <label className="block space-y-1 text-xs font-semibold text-zinc-800">
                <span>الوصف المختصر</span>
                <textarea
                  rows={2}
                  required
                  value={editingService.summary}
                  onChange={(e) =>
                    setEditingService({ ...editingService, summary: e.target.value })
                  }
                  className="w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] p-3 text-sm font-normal"
                />
              </label>
              <label className="block space-y-1 text-xs font-semibold text-zinc-800">
                <span>مشمولات الخدمة (بند في كل سطر)</span>
                <textarea
                  rows={3}
                  value={serviceDeliverablesText}
                  onChange={(e) => setServiceDeliverablesText(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] p-3 text-xs font-normal"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingService(null)}
                  className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-semibold text-zinc-700"
                >
                  إلغاء
                </button>
                <button
                  type="submit"
                  disabled={savingService}
                  className="rounded-lg bg-zinc-900 px-5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  {savingService ? 'جارٍ الحفظ...' : 'حفظ الخدمة'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Floating Mobile-First Admin Chat Inbox (accessible from any tab in /adminEsaf) */}
      <FloatingAdminChat
        sessions={aiChats}
        storeName={storeSettings.storeName}
        adminLabel={user?.displayName || `إدارة ${storeSettings.storeName}`}
      />
    </div>
  );
}
