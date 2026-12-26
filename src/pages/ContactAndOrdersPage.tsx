import {
  CheckCircle2,
  Clock,
  LogIn,
  LogOut,
  MapPin,
  PackageCheck,
  Phone,
  RotateCcw,
  Search,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  SAMPLE_ORDERS,
  formatEGP,
  type BranchInfo,
  type StoreSettings,
  type StoredOrder,
} from '../data/storeData';
import {
  signInWithGoogle,
  signOutUser,
  type User,
} from '../lib/firebase';
import {
  fetchMyOrders,
  lookupOrderTracking,
  submitInquiryToFirestore,
  type FirestoreOrder,
  type OrderTrackingSummary,
} from '../lib/firestoreStore';

interface ContactAndOrdersPageProps {
  recentOrders: StoredOrder[];
  branches: BranchInfo[];
  user: User | null;
  isAdmin?: boolean;
  storeSettings?: StoreSettings;
  onReorder: (order: StoredOrder) => void;
  onOpenAdmin?: () => void;
}

export function ContactAndOrdersPage({
  recentOrders,
  branches,
  user,
  isAdmin,
  storeSettings,
  onReorder,
  onOpenAdmin,
}: ContactAndOrdersPageProps) {
  const [trackingInput, setTrackingInput] = useState('HL-1042');
  const [trackingResult, setTrackingResult] = useState<
    OrderTrackingSummary | null | undefined
  >({
    orderNumber: SAMPLE_ORDERS[0].orderNumber,
    status: SAMPLE_ORDERS[0].status,
    governorate: SAMPLE_ORDERS[0].governorate,
    total: SAMPLE_ORDERS[0].total,
    itemCount: SAMPLE_ORDERS[0].items.reduce((s, i) => s + i.quantity, 0),
    createdAt: SAMPLE_ORDERS[0].createdAt,
  });
  const [isTracking, setIsTracking] = useState(false);

  const [myOrders, setMyOrders] = useState<FirestoreOrder[]>([]);
  const [loadingMyOrders, setLoadingMyOrders] = useState(false);
  const [customerAuthError, setCustomerAuthError] = useState('');

  const [msgName, setMsgName] = useState('');
  const [msgPhone, setMsgPhone] = useState('');
  const [msgText, setMsgText] = useState('');
  const [msgError, setMsgError] = useState('');
  const [isSendingMsg, setIsSendingMsg] = useState(false);
  const [msgSent, setMsgSent] = useState(false);

  useEffect(() => {
    if (!user || !user.emailVerified) {
      setMyOrders([]);
      return;
    }
    let cancelled = false;
    setLoadingMyOrders(true);
    fetchMyOrders(user.uid)
      .then((orders) => {
        if (!cancelled) setMyOrders(orders);
      })
      .catch(() => {
        if (!cancelled) setMyOrders([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingMyOrders(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleCustomerSignIn = async () => {
    setCustomerAuthError('');
    try {
      await signInWithGoogle();
    } catch {
      setCustomerAuthError(
        'تعذر إتمام تسجيل الدخول بحساب Google. تأكد من السماح بالنوافذ المنبثقة.'
      );
    }
  };

  const handleTrackOrder = async (e: FormEvent) => {
    e.preventDefault();
    const normalized = trackingInput.trim().toUpperCase().replace(/^#/, '');
    if (normalized.length < 3) {
      setTrackingResult(null);
      return;
    }

    const localMatch = recentOrders.find(
      (o) => o.orderNumber.toUpperCase() === normalized
    );
    setIsTracking(true);
    try {
      const firestoreSummary = await lookupOrderTracking(normalized);
      if (firestoreSummary) {
        setTrackingResult(firestoreSummary);
      } else if (localMatch) {
        setTrackingResult({
          orderNumber: localMatch.orderNumber,
          status: localMatch.status,
          governorate: localMatch.governorate,
          total: localMatch.total,
          itemCount: localMatch.items.reduce((s, i) => s + i.quantity, 0),
          createdAt: localMatch.createdAt,
        });
      } else {
        setTrackingResult(null);
      }
    } catch {
      if (localMatch) {
        setTrackingResult({
          orderNumber: localMatch.orderNumber,
          status: localMatch.status,
          governorate: localMatch.governorate,
          total: localMatch.total,
          itemCount: localMatch.items.reduce((s, i) => s + i.quantity, 0),
          createdAt: localMatch.createdAt,
        });
      } else {
        setTrackingResult(null);
      }
    } finally {
      setIsTracking(false);
    }
  };

  const handleContactSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (
      msgName.trim().length < 2 ||
      msgPhone.trim().length < 6 ||
      msgText.trim().length < 2
    ) {
      setMsgError('يرجى إدخال الاسم ورقم الهاتف ونص الاستفسار بشكل صحيح.');
      return;
    }
    setMsgError('');
    setIsSendingMsg(true);
    try {
      await submitInquiryToFirestore({
        name: msgName.trim(),
        phone: msgPhone.trim(),
        message: msgText.trim(),
      });
      setMsgSent(true);
      setMsgName('');
      setMsgPhone('');
      setMsgText('');
    } catch {
      setMsgError('تعذر إرسال الرسالة، يرجى المحاولة مرة أخرى.');
    } finally {
      setIsSendingMsg(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-10 space-y-12">
      <div className="space-y-2 border-b border-zinc-200 pb-6">
        <p className="text-xs font-medium text-zinc-500">
          الرئيسية / الفروع وتتبع الطلبات
        </p>
        <h1 className="font-display text-3xl font-bold text-zinc-950">
          تتبع طلبك، فروع {storeSettings?.storeName || 'هوم لايت'}، والتواصل
        </h1>
        <p className="max-w-2xl text-sm text-zinc-600">
          تحقق من حالة شحنتك فوراً باستخدام رقم الطلب، أو تواصل مع أقرب فرع
          لطلب عروض أسعار للشقق والمشاريع.
        </p>
      </div>

      {/* Order Tracking Module */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 space-y-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold text-zinc-950">
              تتبع حالة الطلب والضمان
            </h2>
            <p className="text-xs text-zinc-600">
              أدخل رقم الطلب مثل{' '}
              <span className="font-semibold tabular-nums">HL-1042</span> أو{' '}
              <span className="font-semibold tabular-nums">HL-1038</span> أو رقم
              طلبك الجديد للاستعلام الفوري من قاعدة البيانات.
            </p>
          </div>

          <form onSubmit={handleTrackOrder} className="flex gap-2 w-full lg:w-auto">
            <div className="relative flex-1 lg:w-64">
              <Search
                className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={trackingInput}
                onChange={(e) => setTrackingInput(e.target.value)}
                placeholder="رقم الطلب مثل HL-1042"
                aria-label="رقم الطلب"
                className="h-11 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] pr-9 pl-3 text-sm tabular-nums focus:border-amber-700 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={isTracking}
              className="inline-flex min-h-[44px] items-center rounded-lg bg-zinc-900 px-5 py-2 text-xs font-semibold text-white hover:bg-amber-700 whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              {isTracking ? 'جارٍ البحث...' : 'استعلام'}
            </button>
          </form>
        </div>

        {trackingResult === null && (
          <div className="rounded-xl border border-zinc-200 bg-[#FAFAF8] p-5 text-sm text-zinc-600">
            لم يتم العثور على طلب بهذا الرقم. تأكد من كتابة الرقم بشكل صحيح مثل
            HL-1042.
          </div>
        )}

        {trackingResult && (
          <div className="rounded-xl border border-zinc-200 bg-[#FAFAF8] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-200 pb-4">
              <div className="flex items-center gap-3">
                <PackageCheck
                  className="h-5 w-5 text-amber-700"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-bold text-zinc-950 tabular-nums">
                    طلب رقم #{trackingResult.orderNumber}
                  </p>
                  <p className="text-xs text-zinc-500">
                    محافظة {trackingResult.governorate} · عدد القطع:{' '}
                    <span className="tabular-nums">{trackingResult.itemCount}</span>
                  </p>
                </div>
              </div>
              <div className="text-left">
                <p className="text-sm font-bold text-emerald-800">
                  {trackingResult.status}
                </p>
                <p className="text-xs text-zinc-500 tabular-nums">
                  الإجمالي: {formatEGP(trackingResult.total)}
                </p>
              </div>
            </div>
            <p className="text-xs text-zinc-500 tabular-nums">
              تاريخ التسجيل: {trackingResult.createdAt} · حفاظاً على خصوصيتك لا يتم
              عرض العنوان أو الهاتف في التتبع العام.
            </p>
          </div>
        )}
      </section>

      {/* Signed-in Customer Order History */}
      <section className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold text-zinc-950">
              سجل طلباتي السابقة
            </h2>
            <p className="text-xs text-zinc-600">
              سجّل الدخول بحساب Google لعرض تفاصيل فواتيرك والمنتجات المطلوبة
              بأمان.
            </p>
          </div>

          {user ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-800">
                <UserCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                <span>{user.displayName || user.email}</span>
              </span>
              {isAdmin && onOpenAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                >
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>لوحة التحكم</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => signOutUser()}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>تسجيل الخروج</span>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleCustomerSignIn}
              className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg bg-zinc-900 px-5 py-2 text-xs font-semibold text-white hover:bg-amber-700 whitespace-nowrap shrink-0"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              <span>تسجيل الدخول بحساب Google</span>
            </button>
          )}
        </div>

        {customerAuthError && (
          <p className="text-xs font-medium text-red-700">{customerAuthError}</p>
        )}

        {user && (
          <>
            {loadingMyOrders ? (
              <p className="text-xs text-zinc-500">جارٍ تحميل سجل طلباتك...</p>
            ) : myOrders.length === 0 ? (
              <div className="rounded-xl border border-zinc-200 bg-[#FAFAF8] p-5 text-xs text-zinc-600">
                لا توجد طلبات مرتبطة بهذا الحساب حتى الآن. عند إتمام أي طلب جديد
                وأنت مسجل الدخول سيظهر هنا تلقائياً.
              </div>
            ) : (
              <div className="space-y-3">
                {myOrders.map((order) => (
                  <div
                    key={order.orderNumber}
                    className="rounded-xl border border-zinc-200 bg-[#FAFAF8] p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 pb-2.5">
                      <div className="flex items-center gap-2 text-xs">
                        <strong className="text-zinc-950 tabular-nums">
                          #{order.orderNumber}
                        </strong>
                        <span className="text-zinc-400">·</span>
                        <span className="text-zinc-600 tabular-nums">
                          {order.createdAt}
                        </span>
                        <span className="text-zinc-400">·</span>
                        <span className="font-semibold text-emerald-800">
                          {order.status}
                        </span>
                      </div>
                      <span className="text-sm font-bold text-zinc-950 tabular-nums">
                        {formatEGP(order.total)}
                      </span>
                    </div>
                    <ul className="space-y-1 text-xs text-zinc-700">
                      {order.items.map((item, idx) => (
                        <li
                          key={`${item.name}-${idx}`}
                          className="flex justify-between gap-4"
                        >
                          <span>
                            <strong className="tabular-nums">
                              {item.quantity} ×
                            </strong>{' '}
                            {item.name} ({item.variant})
                          </span>
                          <span className="tabular-nums font-medium">
                            {formatEGP(item.price * item.quantity)}
                          </span>
                        </li>
                      ))}
                    </ul>
                    <div className="flex justify-end border-t border-zinc-200 pt-2.5">
                      <button
                        type="button"
                        onClick={() => onReorder(order)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-1.5 text-[11px] font-semibold text-zinc-900 transition-colors hover:border-amber-700 hover:bg-amber-50 hover:text-amber-900"
                      >
                        <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>إعادة الطلب</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </section>

      {/* Branches + Contact Inquiry Form */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
        <section className="lg:col-span-6 space-y-4">
          <h2 className="font-display text-2xl font-bold text-zinc-950">
            صالات عرض وفروع {storeSettings?.storeName || 'هوم لايت'}
          </h2>
          <div className="space-y-4">
            {branches.map((branch) => (
              <article
                key={branch.id}
                className="rounded-xl border border-zinc-200 bg-white p-5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-bold text-zinc-950">
                    {branch.name}
                  </h3>
                  <span className="text-xs font-semibold text-amber-800">
                    {branch.city}
                  </span>
                </div>
                <p className="flex items-start gap-2 text-xs text-zinc-600">
                  <MapPin
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400"
                    aria-hidden="true"
                  />
                  <span>{branch.address}</span>
                </p>
                <div className="flex flex-wrap items-center gap-5 text-xs text-zinc-600 pt-1">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
                    <span>{branch.hours}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Phone className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
                    <span>{branch.phone}</span>
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="lg:col-span-6 rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8">
          {msgSent ? (
            <div className="flex h-full flex-col items-center justify-center text-center space-y-4 py-8">
              <CheckCircle2
                className="h-10 w-10 text-emerald-700"
                aria-hidden="true"
              />
              <h2 className="font-display text-xl font-bold text-zinc-950">
                تم استلام رسالتك وحفظها بنجاح
              </h2>
              <p className="text-sm text-zinc-600 max-w-sm">
                سيقوم أحد ممثلي المبيعات والدعم الفني بالتواصل معك خلال ساعات
                العمل.
              </p>
              <button
                type="button"
                onClick={() => setMsgSent(false)}
                className="inline-flex min-h-[40px] items-center rounded-lg bg-zinc-900 px-5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
              >
                إرسال استفسار جديد
              </button>
            </div>
          ) : (
            <form onSubmit={handleContactSubmit} className="space-y-4">
              <div className="space-y-1">
                <h2 className="font-display text-2xl font-bold text-zinc-950">
                  تواصل معنا أو اطلب عرض سعر
                </h2>
                <p className="text-xs text-zinc-600">
                  نرد على طلبات الكميات للمهندسين والمقاولين والاستفسارات الفنية.
                </p>
              </div>

              {msgError && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
                >
                  {msgError}
                </div>
              )}

              <label className="block space-y-1.5 text-xs font-semibold text-zinc-800">
                <span>الاسم</span>
                <input
                  type="text"
                  value={msgName}
                  onChange={(e) => setMsgName(e.target.value)}
                  placeholder="الاسم الكامل"
                  className="h-11 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3.5 text-sm font-normal text-zinc-900 focus:border-amber-700 focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5 text-xs font-semibold text-zinc-800">
                <span>رقم الهاتف</span>
                <input
                  type="tel"
                  value={msgPhone}
                  onChange={(e) => setMsgPhone(e.target.value)}
                  placeholder="01000000000"
                  className="h-11 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3.5 text-sm font-normal text-zinc-900 tabular-nums focus:border-amber-700 focus:outline-none"
                />
              </label>

              <label className="block space-y-1.5 text-xs font-semibold text-zinc-800">
                <span>تفاصيل الطلب أو الاستفسار</span>
                <textarea
                  rows={4}
                  value={msgText}
                  onChange={(e) => setMsgText(e.target.value)}
                  placeholder="اكتب استفسارك أو قائمة المنتجات المطلوبة..."
                  className="w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] p-3.5 text-sm font-normal text-zinc-900 focus:border-amber-700 focus:outline-none"
                />
              </label>

              <button
                type="submit"
                disabled={isSendingMsg}
                className="w-full min-h-[44px] rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-amber-700 disabled:opacity-60"
              >
                {isSendingMsg ? 'جارٍ الإرسال...' : 'إرسال الرسالة'}
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
