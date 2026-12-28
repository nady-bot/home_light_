import {
  AlertTriangle,
  Bell,
  BellOff,
  Box,
  FolderTree,
  Mail,
  MapPin,
  MessageSquare,
  Radio,
  ShoppingBag,
  Star,
  Truck,
  Volume2,
  VolumeX,
  Wrench,
  Activity,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatEGP, type Product, type ProductReview } from '../data/storeData';
import type { AiChatSession } from '../lib/aiChatStore';
import type {
  ContactInquiryRecord,
  FirestoreOrder,
  ServiceBookingRecord,
} from '../lib/firestoreStore';
import type { AdminAlertPrefs } from '../lib/adminAlerts';

export type LiveChannelKey =
  | 'orders'
  | 'bookings'
  | 'inquiries'
  | 'aiChats'
  | 'reviews'
  | 'products'
  | 'catalog'
  | 'shipping'
  | 'coupons'
  | 'operations'
  | 'analytics';

export type LiveChannelStatus = 'connecting' | 'live' | 'error';

export type AdminMonitorTab =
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

interface AdminLiveActivityPanelProps {
  orders: FirestoreOrder[];
  bookings: ServiceBookingRecord[];
  inquiries: ContactInquiryRecord[];
  reviews: ProductReview[];
  aiChats: AiChatSession[];
  products: Product[];
  categoriesCount: number;
  packagesCount: number;
  couponsCount: number;
  shippingCount: number;
  branchesCount: number;
  servicesCount: number;
  analyticsDaysCount: number;
  channelStatus: Record<LiveChannelKey, LiveChannelStatus>;
  lastEventAt: number | null;
  alertPrefs: AdminAlertPrefs;
  notificationPermission: NotificationPermission | 'unsupported';
  onToggleSound: () => void;
  onTestSound: () => void;
  onToggleBrowserNotifications: () => void;
  onJumpToTab: (tab: AdminMonitorTab, subTab?: 'bookings' | 'inquiries') => void;
}

type EventFilter = 'all' | 'orders' | 'requests' | 'chats' | 'reviews' | 'stock';

interface LiveFeedItem {
  id: string;
  kind: 'order' | 'booking' | 'inquiry' | 'chat' | 'review' | 'stock';
  title: string;
  detail: string;
  badge: string;
  badgeTone: 'amber' | 'emerald' | 'blue' | 'violet' | 'red' | 'zinc';
  timestampMs: number;
  timeLabel: string;
  targetTab: AdminMonitorTab;
  targetSubTab?: 'bookings' | 'inquiries';
}

function formatTimeArabic(ms: number): string {
  if (!ms || Number.isNaN(ms)) return 'الآن';
  const diffSec = Math.max(0, Math.floor((Date.now() - ms) / 1000));
  if (diffSec < 45) return 'الآن';
  if (diffSec < 3600) return `منذ ${Math.floor(diffSec / 60)} د`;
  if (diffSec < 86400) return `منذ ${Math.floor(diffSec / 3600)} س`;
  try {
    return new Date(ms).toLocaleDateString('ar-EG', {
      month: 'short',
      day: 'numeric',
    });
  } catch {
    return '';
  }
}

function parseDateFallback(dateStr: string): number {
  if (!dateStr) return 0;
  const parsed = Date.parse(dateStr);
  return Number.isNaN(parsed) ? 0 : parsed;
}

const BADGE_CLASSES: Record<LiveFeedItem['badgeTone'], string> = {
  amber: 'bg-amber-50 text-amber-900 border-amber-200',
  emerald: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  blue: 'bg-blue-50 text-blue-800 border-blue-200',
  violet: 'bg-violet-50 text-violet-800 border-violet-200',
  red: 'bg-red-50 text-red-800 border-red-200',
  zinc: 'bg-zinc-100 text-zinc-700 border-zinc-200',
};

const ICON_BG_CLASSES: Record<LiveFeedItem['kind'], string> = {
  order: 'bg-amber-100 text-amber-800',
  booking: 'bg-blue-100 text-blue-800',
  inquiry: 'bg-sky-100 text-sky-800',
  chat: 'bg-violet-100 text-violet-800',
  review: 'bg-emerald-100 text-emerald-800',
  stock: 'bg-red-100 text-red-800',
};

function statusDotClass(status: LiveChannelStatus): string {
  if (status === 'live') return 'bg-emerald-500 animate-pulse';
  if (status === 'error') return 'bg-red-500';
  return 'bg-amber-400 animate-pulse';
}

export function AdminLiveActivityPanel({
  orders,
  bookings,
  inquiries,
  reviews,
  aiChats,
  products,
  categoriesCount,
  packagesCount,
  couponsCount,
  shippingCount,
  branchesCount,
  servicesCount,
  analyticsDaysCount,
  channelStatus,
  lastEventAt,
  alertPrefs,
  notificationPermission,
  onToggleSound,
  onTestSound,
  onToggleBrowserNotifications,
  onJumpToTab,
}: AdminLiveActivityPanelProps) {
  const [filter, setFilter] = useState<EventFilter>('all');

  const channels = useMemo(() => {
    const activeOrders = orders.filter(
      (o) => o.status === 'قيد التجهيز' || o.status === 'خرج للشحن'
    ).length;
    const newBookings = bookings.filter((b) => b.status === 'جديد').length;
    const newInquiries = inquiries.filter((i) => i.status === 'جديد').length;
    const unreadChats = aiChats.reduce((s, c) => s + c.unreadForAdmin, 0);
    const pendingReviews = reviews.filter((r) => !r.approved).length;
    const lowStock = products.filter(
      (p) => !p.inStock || (typeof p.stockQuantity === 'number' && p.stockQuantity <= 5)
    ).length;

    return [
      {
        key: 'orders' as LiveChannelKey,
        label: 'الطلبات',
        value: `${orders.length}`,
        sub: activeOrders > 0 ? `${activeOrders} نشط` : 'مستقر',
        icon: ShoppingBag,
        tab: 'orders' as AdminMonitorTab,
      },
      {
        key: 'bookings' as LiveChannelKey,
        label: 'الحجوزات',
        value: `${bookings.length}`,
        sub: newBookings > 0 ? `${newBookings} جديد` : 'لا جديد',
        icon: Wrench,
        tab: 'bookings' as AdminMonitorTab,
        subTab: 'bookings' as const,
      },
      {
        key: 'inquiries' as LiveChannelKey,
        label: 'الرسائل',
        value: `${inquiries.length}`,
        sub: newInquiries > 0 ? `${newInquiries} جديد` : 'مقروءة',
        icon: Mail,
        tab: 'bookings' as AdminMonitorTab,
        subTab: 'inquiries' as const,
      },
      {
        key: 'aiChats' as LiveChannelKey,
        label: 'الشات المباشر',
        value: `${aiChats.length}`,
        sub: unreadChats > 0 ? `${unreadChats} غير مقروء` : 'متابع',
        icon: MessageSquare,
        tab: 'aiChats' as AdminMonitorTab,
      },
      {
        key: 'reviews' as LiveChannelKey,
        label: 'التقييمات',
        value: `${reviews.length}`,
        sub: pendingReviews > 0 ? `${pendingReviews} معلق` : 'معتمد',
        icon: Star,
        tab: 'reviews' as AdminMonitorTab,
      },
      {
        key: 'products' as LiveChannelKey,
        label: 'المخزون',
        value: `${products.length}`,
        sub: lowStock > 0 ? `${lowStock} منخفض` : 'كامل',
        icon: Box,
        tab: 'products' as AdminMonitorTab,
      },
      {
        key: 'catalog' as LiveChannelKey,
        label: 'الأقسام والباقات',
        value: `${categoriesCount + packagesCount}`,
        sub: `${categoriesCount} قسم · ${packagesCount} باقة`,
        icon: FolderTree,
        tab: 'categories' as AdminMonitorTab,
      },
      {
        key: 'coupons' as LiveChannelKey,
        label: 'الشحن والكوبونات',
        value: `${shippingCount + couponsCount}`,
        sub: `${couponsCount} كوبون`,
        icon: Truck,
        tab: 'shipping' as AdminMonitorTab,
      },
      {
        key: 'operations' as LiveChannelKey,
        label: 'الفروع والخدمات',
        value: `${branchesCount + servicesCount}`,
        sub: `${branchesCount} فرع · ${servicesCount} خدمة`,
        icon: MapPin,
        tab: 'operations' as AdminMonitorTab,
      },
      {
        key: 'analytics' as LiveChannelKey,
        label: 'الزوار والتفاعل',
        value: `${analyticsDaysCount} يوم`,
        sub: 'تحديث لحظي',
        icon: Activity,
        tab: 'overview' as AdminMonitorTab,
      },
    ];
  }, [
    orders,
    bookings,
    inquiries,
    aiChats,
    reviews,
    products,
    categoriesCount,
    packagesCount,
    couponsCount,
    shippingCount,
    branchesCount,
    servicesCount,
    analyticsDaysCount,
  ]);

  const feedItems = useMemo<LiveFeedItem[]>(() => {
    const items: LiveFeedItem[] = [];

    for (const o of orders.slice(0, 12)) {
      const ms = o.createdAtMs || parseDateFallback(o.createdAt);
      items.push({
        id: `order-${o.orderNumber}`,
        kind: 'order',
        title: `طلب #${o.orderNumber} — ${o.customerName}`,
        detail: `${o.governorate} · ${formatEGP(o.total)}`,
        badge: o.status,
        badgeTone:
          o.status === 'تم التسليم'
            ? 'emerald'
            : o.status === 'ملغي'
              ? 'red'
              : o.status === 'خرج للشحن'
                ? 'blue'
                : 'amber',
        timestampMs: ms,
        timeLabel: formatTimeArabic(ms),
        targetTab: 'orders',
      });
    }

    for (const b of bookings.slice(0, 8)) {
      const ms = b.createdAtMs || parseDateFallback(b.createdAt);
      items.push({
        id: `booking-${b.refNumber}`,
        kind: 'booking',
        title: `حجز معاينة — ${b.name}`,
        detail: `${b.serviceTitle} · ${b.city}`,
        badge: b.status,
        badgeTone: b.status === 'جديد' ? 'blue' : b.status === 'ملغي' ? 'red' : 'emerald',
        timestampMs: ms,
        timeLabel: formatTimeArabic(ms),
        targetTab: 'bookings',
        targetSubTab: 'bookings',
      });
    }

    for (const inq of inquiries.slice(0, 8)) {
      const ms = inq.createdAtMs || parseDateFallback(inq.createdAt);
      items.push({
        id: `inq-${inq.id}`,
        kind: 'inquiry',
        title: `رسالة تواصل — ${inq.name}`,
        detail: inq.message.slice(0, 75),
        badge: inq.status,
        badgeTone: inq.status === 'جديد' ? 'blue' : 'zinc',
        timestampMs: ms,
        timeLabel: formatTimeArabic(ms),
        targetTab: 'bookings',
        targetSubTab: 'inquiries',
      });
    }

    for (const c of aiChats.slice(0, 10)) {
      const ms = c.updatedAtMs || c.createdAtMs || 0;
      items.push({
        id: `chat-${c.id}`,
        kind: 'chat',
        title: `محادثة — ${c.visitorName}`,
        detail: c.aiError
          ? `تنبيه في المساعد: ${c.aiError}`
          : c.lastMessage.slice(0, 75) || 'رسالة جديدة',
        badge: c.aiError
          ? 'خطأ'
          : c.unreadForAdmin > 0
            ? `${c.unreadForAdmin} جديد`
            : c.mode === 'admin'
              ? 'تدخل الإدارة'
              : 'المساعد',
        badgeTone: c.aiError ? 'red' : c.unreadForAdmin > 0 ? 'violet' : 'zinc',
        timestampMs: ms,
        timeLabel: formatTimeArabic(ms),
        targetTab: 'aiChats',
      });
    }

    for (const r of reviews.slice(0, 8)) {
      const ms = r.createdAtMs || parseDateFallback(r.createdAt);
      items.push({
        id: `rev-${r.id}`,
        kind: 'review',
        title: `تقييم (${r.rating}/5) — ${r.productName}`,
        detail: `${r.authorName}: ${r.comment.slice(0, 65)}`,
        badge: r.approved ? 'منشور' : 'بانتظار المراجعة',
        badgeTone: r.approved ? 'emerald' : 'amber',
        timestampMs: ms,
        timeLabel: formatTimeArabic(ms),
        targetTab: 'reviews',
      });
    }

    const lowStock = products.filter(
      (p) => !p.inStock || (typeof p.stockQuantity === 'number' && p.stockQuantity <= 5)
    );
    for (const p of lowStock.slice(0, 6)) {
      const out = !p.inStock || (p.stockQuantity ?? 0) === 0;
      items.push({
        id: `stock-${p.id}`,
        kind: 'stock',
        title: out ? `نفد المخزون — ${p.name}` : `مخزون منخفض — ${p.name}`,
        detail: `SKU: ${p.sku} · ${out ? 'غير متوفر حالياً' : `متبقي ${p.stockQuantity} قطعة`}`,
        badge: out ? 'نفد' : 'منخفض',
        badgeTone: out ? 'red' : 'amber',
        timestampMs: Date.now() - 1000 * 60 * 60 * 24 * 365, // Keep below fresh live events unless filtered
        timeLabel: 'تنبيه مخزون',
        targetTab: 'products',
      });
    }

    const filtered = items.filter((item) => {
      if (filter === 'all') return true;
      if (filter === 'orders') return item.kind === 'order';
      if (filter === 'requests') return item.kind === 'booking' || item.kind === 'inquiry';
      if (filter === 'chats') return item.kind === 'chat';
      if (filter === 'reviews') return item.kind === 'review';
      if (filter === 'stock') return item.kind === 'stock';
      return true;
    });

    if (filter === 'stock') {
      return filtered.slice(0, 20);
    }
    return filtered.sort((a, b) => b.timestampMs - a.timestampMs).slice(0, 20);
  }, [orders, bookings, inquiries, aiChats, reviews, products, filter]);

  const liveCount = Object.values(channelStatus).filter((s) => s === 'live').length;
  const totalChannels = Object.keys(channelStatus).length;
  const errorCount = Object.values(channelStatus).filter((s) => s === 'error').length;

  const filterChips: Array<{ id: EventFilter; label: string }> = [
    { id: 'all', label: 'الكل' },
    { id: 'orders', label: 'طلبات' },
    { id: 'requests', label: 'حجوزات ورسائل' },
    { id: 'chats', label: 'شات' },
    { id: 'reviews', label: 'تقييمات' },
    { id: 'stock', label: 'مخزون' },
  ];

  const renderIcon = (kind: LiveFeedItem['kind']) => {
    switch (kind) {
      case 'order':
        return <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />;
      case 'booking':
        return <Wrench className="h-3.5 w-3.5" aria-hidden="true" />;
      case 'inquiry':
        return <Mail className="h-3.5 w-3.5" aria-hidden="true" />;
      case 'chat':
        return <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />;
      case 'review':
        return <Star className="h-3.5 w-3.5" aria-hidden="true" />;
      case 'stock':
        return <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />;
    }
  };

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5 space-y-4">
      {/* Header & Alert Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-zinc-100 pb-3.5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 flex-wrap">
            <Radio
              className={`h-4 w-4 ${errorCount > 0 ? 'text-red-600' : 'text-emerald-600 animate-pulse'}`}
              aria-hidden="true"
            />
            <h2 className="font-display text-sm sm:text-base font-bold text-zinc-950">
              المراقبة المباشرة لجميع أقسام المتجر
            </h2>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold border tabular-nums ${
                errorCount > 0
                  ? 'bg-red-50 text-red-800 border-red-200'
                  : 'bg-emerald-50 text-emerald-800 border-emerald-200'
              }`}
            >
              {liveCount}/{totalChannels} قناة متصلة
            </span>
          </div>
          <p className="text-[11px] text-zinc-500">
            أي طلب أو حجز أو رسالة أو تقييم أو تعديل مخزون يظهر هنا تلقائياً دون الحاجة لتحديث الصفحة.
            {lastEventAt ? (
              <span className="mr-1.5 font-medium text-zinc-700">
                · آخر تحديث:{' '}
                {new Date(lastEventAt).toLocaleTimeString('ar-EG', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}
              </span>
            ) : null}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleSound}
            className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
              alertPrefs.soundEnabled
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-zinc-200 bg-zinc-50 text-zinc-600'
            }`}
          >
            {alertPrefs.soundEnabled ? (
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{alertPrefs.soundEnabled ? 'الصوت مفعّل' : 'الصوت مكتوم'}</span>
          </button>

          {alertPrefs.soundEnabled && (
            <button
              type="button"
              onClick={onTestSound}
              className="inline-flex min-h-[34px] items-center rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-50"
            >
              تجربة
            </button>
          )}

          {notificationPermission !== 'unsupported' && (
            <button
              type="button"
              onClick={onToggleBrowserNotifications}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition-colors ${
                alertPrefs.browserNotifyEnabled && notificationPermission === 'granted'
                  ? 'border-amber-300 bg-amber-50 text-amber-900'
                  : 'border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100'
              }`}
            >
              {alertPrefs.browserNotifyEnabled && notificationPermission === 'granted' ? (
                <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <BellOff className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>
                {notificationPermission === 'denied'
                  ? 'إشعارات المتصفح محظورة'
                  : alertPrefs.browserNotifyEnabled && notificationPermission === 'granted'
                    ? 'إشعارات المتصفح مفعّلة'
                    : 'تفعيل إشعارات المتصفح'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Live Channels Grid */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
        {channels.map((ch) => {
          const Icon = ch.icon;
          const st = channelStatus[ch.key] ?? 'connecting';
          return (
            <button
              key={ch.key}
              type="button"
              onClick={() => onJumpToTab(ch.tab, ch.subTab)}
              className="group flex flex-col gap-1 rounded-xl border border-zinc-200 bg-zinc-50/70 p-2.5 text-right transition-colors hover:border-amber-400 hover:bg-amber-50/40"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-zinc-700">
                  <Icon className="h-3.5 w-3.5 text-zinc-500 group-hover:text-amber-700" aria-hidden="true" />
                  <span className="truncate">{ch.label}</span>
                </span>
                <span
                  className={`h-2 w-2 rounded-full shrink-0 ${statusDotClass(st)}`}
                  title={st === 'live' ? 'متصل مباشر' : st === 'error' ? 'تعذر الاتصال' : 'جارٍ الاتصال'}
                />
              </div>
              <div className="flex items-baseline justify-between gap-1">
                <span className="font-display text-sm font-bold text-zinc-950 tabular-nums">
                  {ch.value}
                </span>
                <span className="text-[10px] font-medium text-zinc-500 truncate">
                  {st === 'error' ? 'انقطاع' : ch.sub}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Unified Live Feed */}
      <div className="space-y-3 pt-1">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="text-xs font-bold text-zinc-900">سجل الأحداث المباشر</h3>
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {filterChips.map((chip) => {
              const active = filter === chip.id;
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setFilter(chip.id)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                    active
                      ? 'bg-zinc-900 text-white border-zinc-900'
                      : 'bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50'
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>
        </div>

        {feedItems.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50 py-8 text-center text-xs text-zinc-500">
            لا توجد أحداث مطابقة لهذا الفلتر حالياً.
          </div>
        ) : (
          <div className="max-h-[340px] overflow-y-auto divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white">
            {feedItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onJumpToTab(item.targetTab, item.targetSubTab)}
                className="flex w-full items-start gap-3 px-3.5 py-2.5 text-right transition-colors hover:bg-zinc-50"
              >
                <span
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${ICON_BG_CLASSES[item.kind]}`}
                >
                  {renderIcon(item.kind)}
                </span>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-zinc-900 truncate">
                      {item.title}
                    </p>
                    <span className="shrink-0 text-[10px] font-medium text-zinc-400 tabular-nums">
                      {item.timeLabel}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[11px] text-zinc-600 truncate">
                      {item.detail}
                    </p>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${BADGE_CLASSES[item.badgeTone]}`}
                    >
                      {item.badge}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
