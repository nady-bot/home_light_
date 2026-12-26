import { CheckCircle2, MapPin, MessageCircle, ShoppingBag, Tag, Trash2, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  buildWhatsAppUrl,
  formatEGP,
  type CouponCode,
  type Product,
  type ShippingRate,
  type StoredOrder,
} from '../data/storeData';
import {
  computeCouponDiscount,
  submitOrderToFirestore,
  validateCouponCode,
} from '../lib/firestoreStore';
import type { CartItem, PageId } from '../types/navigation';

const SAVED_ADDRESSES_KEY = 'homelite_addresses_v1';

interface SavedAddress {
  id: string;
  customerName: string;
  phone: string;
  governorate: string;
  address: string;
}

function loadSavedAddresses(): SavedAddress[] {
  try {
    const raw = window.localStorage.getItem(SAVED_ADDRESSES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedAddress[]) : [];
  } catch {
    return [];
  }
}

function persistSavedAddresses(list: SavedAddress[]) {
  try {
    window.localStorage.setItem(SAVED_ADDRESSES_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

interface CheckoutPageProps {
  items: CartItem[];
  products: Product[];
  shippingRates: ShippingRate[];
  whatsappNumber: string;
  onOrderConfirmed: (order: StoredOrder) => void;
  onRefreshCatalog: () => Promise<void>;
  onNavigate: (page: PageId) => void;
}

export function CheckoutPage({
  items,
  products,
  shippingRates,
  whatsappNumber,
  onOrderConfirmed,
  onRefreshCatalog,
  onNavigate,
}: CheckoutPageProps) {
  const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>(() =>
    loadSavedAddresses()
  );
  const [customerName, setCustomerName] = useState(
    () => loadSavedAddresses()[0]?.customerName ?? ''
  );
  const [phone, setPhone] = useState(
    () => loadSavedAddresses()[0]?.phone ?? ''
  );
  const [governorate, setGovernorate] = useState(
    () => loadSavedAddresses()[0]?.governorate ?? shippingRates[0]?.governorate ?? 'القاهرة'
  );
  const [address, setAddress] = useState(
    () => loadSavedAddresses()[0]?.address ?? ''
  );
  const [paymentMethod, setPaymentMethod] = useState<'cod' | 'card' | 'wallet'>('cod');

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<CouponCode | null>(null);
  const [couponStatus, setCouponStatus] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);

  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<StoredOrder | null>(null);

  useEffect(() => {
    if (
      shippingRates.length > 0 &&
      !shippingRates.some((r) => r.governorate === governorate)
    ) {
      setGovernorate(shippingRates[0].governorate);
    }
  }, [shippingRates, governorate]);

  const resolvedItems = items
    .map((item) => {
      const product = products.find((p) => p.id === item.productId);
      if (!product) return null;
      return {
        ...item,
        product,
        title: item.customTitle ?? product.name,
        unitPrice: item.customPrice ?? product.price,
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  const subtotal = resolvedItems.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );

  const discountAmount = appliedCoupon
    ? computeCouponDiscount(appliedCoupon, subtotal)
    : 0;

  const selectedRate =
    shippingRates.find((r) => r.governorate === governorate) ??
    shippingRates[shippingRates.length - 1];

  const shippingCost =
    !selectedRate ||
    subtotal === 0 ||
    (selectedRate.freeThreshold > 0 && subtotal >= selectedRate.freeThreshold)
      ? 0
      : selectedRate.fee;

  const total = Math.max(1, subtotal - discountAmount + shippingCost);

  const handleApplyCoupon = async () => {
    setCouponStatus(null);
    setValidatingCoupon(true);
    try {
      const res = await validateCouponCode(couponInput, subtotal);
      if (res.valid && res.coupon) {
        setAppliedCoupon(res.coupon);
        setCouponStatus({
          type: 'success',
          text: `تم تطبيق كود ${res.coupon.code} (خصم ${formatEGP(res.discountAmount)})`,
        });
      } else {
        setAppliedCoupon(null);
        setCouponStatus({
          type: 'error',
          text: res.error || 'تعذر تطبيق الكوبون.',
        });
      }
    } catch {
      setCouponStatus({
        type: 'error',
        text: 'حدث خطأ أثناء التحقق من الكود.',
      });
    } finally {
      setValidatingCoupon(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (
      customerName.trim().length < 2 ||
      phone.trim().length < 8 ||
      address.trim().length < 4
    ) {
      setError('يرجى إدخال الاسم ورقم الهاتف والعنوان بالتفصيل لإتمام الطلب.');
      return;
    }

    for (const entry of resolvedItems) {
      if (
        !entry.packageId &&
        typeof entry.product.stockQuantity === 'number' &&
        entry.quantity > entry.product.stockQuantity
      ) {
        setError(
          `الكمية المطلوبة من "${entry.title}" (${entry.quantity}) تتجاوز المتاح حالياً (${entry.product.stockQuantity}).`
        );
        return;
      }
    }

    setError('');
    setIsSubmitting(true);

    try {
      const newOrder = await submitOrderToFirestore({
        customerName: customerName.trim(),
        phone: phone.trim(),
        governorate,
        address: address.trim(),
        paymentMethod,
        couponCode: appliedCoupon?.code ?? null,
        shippingRates,
        items: resolvedItems.map((entry) => ({
          productId: entry.productId,
          packageId: entry.packageId,
          name: entry.title,
          variant: entry.variant,
          quantity: entry.quantity,
          price: entry.unitPrice,
        })),
      });

      const entry: SavedAddress = {
        id: `${Date.now()}`,
        customerName: customerName.trim(),
        phone: phone.trim(),
        governorate,
        address: address.trim(),
      };
      const updated = [
        entry,
        ...savedAddresses.filter(
          (a) =>
            !(
              a.phone === entry.phone &&
              a.address === entry.address &&
              a.governorate === entry.governorate
            )
        ),
      ].slice(0, 5);
      setSavedAddresses(updated);
      persistSavedAddresses(updated);

      onOrderConfirmed(newOrder);
      setConfirmedOrder(newOrder);
      await onRefreshCatalog();
    } catch (err) {
      if (
        err instanceof Error &&
        err.message.startsWith('INSUFFICIENT_STOCK:')
      ) {
        const [, prodName, available] = err.message.split(':');
        setError(
          `الكمية المتبقية في المخزون من "${prodName}" هي ${available} قطعة فقط. يرجى تعديل السلة.`
        );
      } else {
        setError('تعذر حفظ الطلب في قاعدة البيانات، يرجى المحاولة مرة أخرى.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (confirmedOrder) {
    const whatsappOrderText = [
      `مرحباً هوم لايت، تم تأكيد طلبي رقم #${confirmedOrder.orderNumber}`,
      `الاسم: ${confirmedOrder.customerName}`,
      `المحافظة: ${confirmedOrder.governorate}`,
      `الإجمالي: ${formatEGP(confirmedOrder.total)}`,
      `المنتجات:`,
      ...confirmedOrder.items.map(
        (i) => `- ${i.quantity} × ${i.name} (${i.variant})`
      ),
    ].join('\n');

    return (
      <div className="mx-auto max-w-[760px] px-4 sm:px-6 py-14">
        <div className="rounded-2xl border border-zinc-200 bg-white p-8 sm:p-10 text-center space-y-6">
          <CheckCircle2
            className="mx-auto h-14 w-14 text-emerald-700"
            aria-hidden="true"
          />
          <div className="space-y-2">
            <p className="text-xs font-semibold text-emerald-800">
              تم تأكيد الطلب بنجاح
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-950">
              شكراً لثقتك في هوم لايت · طلب #{confirmedOrder.orderNumber}
            </h1>
            <p className="text-sm text-zinc-600">
              تم حفظ طلبك برقم{' '}
              <strong className="tabular-nums text-zinc-950">
                {confirmedOrder.orderNumber}
              </strong>{' '}
              وجارٍ تجهيزه للشحن إلى {confirmedOrder.governorate}.
            </p>
          </div>

          <div className="rounded-xl border border-zinc-200 bg-[#FAFAF8] p-5 text-right space-y-2.5 text-sm">
            <div className="flex justify-between">
              <span className="text-zinc-500">العميل</span>
              <span className="font-semibold text-zinc-900">
                {confirmedOrder.customerName}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-zinc-500">طريقة الدفع</span>
              <span className="font-semibold text-zinc-900">
                {confirmedOrder.paymentMethod === 'cod'
                  ? 'الدفع عند الاستلام'
                  : confirmedOrder.paymentMethod === 'card'
                    ? 'بطاقة بنكية (تأكيد رابط الدفع قبل الشحن)'
                    : 'محفظة إلكترونية (تأكيد التحويل قبل الشحن)'}
              </span>
            </div>
            {confirmedOrder.subtotal !== undefined && (
              <div className="flex justify-between text-xs text-zinc-600">
                <span>المجموع الفرعي</span>
                <span className="tabular-nums">
                  {formatEGP(confirmedOrder.subtotal)}
                </span>
              </div>
            )}
            {confirmedOrder.discountAmount !== undefined &&
              confirmedOrder.discountAmount > 0 && (
                <div className="flex justify-between text-xs text-emerald-800">
                  <span>
                    خصم كوبون ({confirmedOrder.couponCode || 'مفعل'})
                  </span>
                  <span className="tabular-nums">
                    - {formatEGP(confirmedOrder.discountAmount)}
                  </span>
                </div>
              )}
            {confirmedOrder.shippingFee !== undefined && (
              <div className="flex justify-between text-xs text-zinc-600">
                <span>تكلفة الشحن</span>
                <span className="tabular-nums">
                  {confirmedOrder.shippingFee === 0
                    ? 'مجاني'
                    : formatEGP(confirmedOrder.shippingFee)}
                </span>
              </div>
            )}
            <div className="flex justify-between border-t border-zinc-200 pt-3">
              <span className="font-semibold text-zinc-900">الإجمالي النهائي</span>
              <span className="text-lg font-bold text-zinc-950 tabular-nums">
                {formatEGP(confirmedOrder.total)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <a
              href={buildWhatsAppUrl(whatsappNumber, whatsappOrderText)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-700 px-6 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              <span>إرسال تأكيد عبر واتساب</span>
            </a>
            <button
              type="button"
              onClick={() => onNavigate('contact')}
              className="inline-flex min-h-[44px] items-center rounded-lg bg-zinc-900 px-6 py-2.5 text-xs font-semibold text-white hover:bg-amber-700"
            >
              تتبع حالة الطلب
            </button>
            <button
              type="button"
              onClick={() => onNavigate('shop')}
              className="inline-flex min-h-[44px] items-center rounded-lg border border-zinc-300 bg-white px-6 py-2.5 text-xs font-semibold text-zinc-900 hover:bg-zinc-50"
            >
              العودة للمتجر
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (resolvedItems.length === 0) {
    return (
      <div className="mx-auto max-w-[760px] px-4 sm:px-6 py-16 text-center space-y-4">
        <ShoppingBag className="mx-auto h-12 w-12 text-zinc-400" aria-hidden="true" />
        <h1 className="font-display text-2xl font-bold text-zinc-950">
          لا توجد منتجات في السلة حالياً
        </h1>
        <p className="text-sm text-zinc-600">
          أضف المنتجات التي تحتاجها من المتجر أو الباقات قبل إتمام الطلب.
        </p>
        <button
          type="button"
          onClick={() => onNavigate('shop')}
          className="inline-flex min-h-[44px] items-center rounded-lg bg-zinc-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-amber-700"
        >
          تصفح المنتجات
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-10 space-y-8">
      <div className="space-y-2 border-b border-zinc-200 pb-6">
        <p className="text-xs font-medium text-zinc-500">
          الرئيسية / السلة / إتمام الطلب
        </p>
        <h1 className="font-display text-3xl font-bold text-zinc-950">
          إتمام الشراء وتأكيد عنوان التوصيل
        </h1>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 space-y-6"
        >
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
            >
              {error}
            </div>
          )}

          <div className="space-y-4">
            <h2 className="font-display text-lg font-bold text-zinc-950">
              بيانات التوصيل
            </h2>

            {savedAddresses.length > 0 && (
              <div className="space-y-2 rounded-xl border border-zinc-200 bg-[#FAFAF8] p-3.5">
                <p className="text-[11px] font-semibold text-zinc-600 flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
                  <span>عناوينك المحفوظة (اضغط للتعبئة السريعة):</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  {savedAddresses.map((saved) => {
                    const isSelected =
                      saved.phone === phone &&
                      saved.address === address &&
                      saved.governorate === governorate;
                    return (
                      <div
                        key={saved.id}
                        className={`inline-flex items-center gap-1 rounded-lg border text-[11px] transition-colors ${
                          isSelected
                            ? 'border-amber-700 bg-amber-50 text-amber-900'
                            : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setCustomerName(saved.customerName);
                            setPhone(saved.phone);
                            setGovernorate(saved.governorate);
                            setAddress(saved.address);
                          }}
                          className="px-2.5 py-1.5 text-right font-medium"
                        >
                          {saved.customerName} · {saved.governorate}
                          <span className="text-zinc-500">
                            {' '}
                            ({saved.address.slice(0, 24)}
                            {saved.address.length > 24 ? '…' : ''})
                          </span>
                        </button>
                        <button
                          type="button"
                          aria-label="حذف العنوان المحفوظ"
                          onClick={() => {
                            const next = savedAddresses.filter(
                              (a) => a.id !== saved.id
                            );
                            setSavedAddresses(next);
                            persistSavedAddresses(next);
                          }}
                          className="pl-2 pr-1 py-1.5 text-zinc-400 hover:text-red-600"
                        >
                          <Trash2 className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="space-y-1.5 text-xs font-semibold text-zinc-800">
                <span>الاسم الكامل</span>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="الاسم الثلاثي"
                  className="h-11 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3.5 text-sm font-normal text-zinc-900 focus:border-amber-700 focus:outline-none"
                />
              </label>

              <label className="space-y-1.5 text-xs font-semibold text-zinc-800">
                <span>رقم الموبايل للتواصل</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01000000000"
                  className="h-11 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3.5 text-sm font-normal text-zinc-900 tabular-nums focus:border-amber-700 focus:outline-none"
                />
              </label>
            </div>

            <label className="block space-y-1.5 text-xs font-semibold text-zinc-800">
              <span>المحافظة وتكلفة الشحن</span>
              <select
                value={governorate}
                onChange={(e) => setGovernorate(e.target.value)}
                className="h-11 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3.5 text-sm font-normal text-zinc-900 focus:border-amber-700 focus:outline-none"
              >
                {shippingRates.map((rate) => (
                  <option key={rate.id} value={rate.governorate}>
                    {rate.governorate} ({formatEGP(rate.fee)} · التوصيل خلال{' '}
                    {rate.estimatedDays})
                  </option>
                ))}
              </select>
              {selectedRate && (
                <p className="text-[11px] font-normal text-zinc-500 tabular-nums pt-0.5">
                  مدة التوصيل المتوقعة: {selectedRate.estimatedDays}
                  {selectedRate.freeThreshold > 0 &&
                    ` · شحن مجاني للطلبات فوق ${formatEGP(selectedRate.freeThreshold)}`}
                </p>
              )}
            </label>

            <label className="block space-y-1.5 text-xs font-semibold text-zinc-800">
              <span>العنوان بالتفصيل</span>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="الشارع، رقم العمارة، الدور، وعلامة مميزة"
                className="h-11 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3.5 text-sm font-normal text-zinc-900 focus:border-amber-700 focus:outline-none"
              />
            </label>
          </div>

          <div className="space-y-3 border-t border-zinc-200 pt-5">
            <h2 className="font-display text-lg font-bold text-zinc-950">
              طريقة الدفع
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                { id: 'cod', label: 'الدفع عند الاستلام' },
                { id: 'card', label: 'بطاقة بنكية' },
                { id: 'wallet', label: 'محفظة إلكترونية' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    setPaymentMethod(opt.id as 'cod' | 'card' | 'wallet')
                  }
                  className={`min-h-[44px] rounded-lg border px-4 py-2.5 text-xs font-semibold transition-colors ${
                    paymentMethod === opt.id
                      ? 'border-amber-700 bg-amber-50 text-amber-900'
                      : 'border-zinc-200 bg-white text-zinc-700 hover:border-zinc-400'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {paymentMethod !== 'cod' && (
              <p className="rounded-lg border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900 leading-relaxed">
                سيتم حجز المنتجات باسمك فوراً وإرسال رابط الدفع الآمن أو بيانات
                المحفظة عبر الهاتف أو واتساب قبل خروج الشحنة.
              </p>
            )}
          </div>

          <div className="space-y-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[48px] rounded-lg bg-zinc-900 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-amber-700 disabled:opacity-60"
            >
              {isSubmitting
                ? 'جارٍ تسجيل الطلب وتحديث المخزون...'
                : `تأكيد الطلب (${formatEGP(total)})`}
            </button>
            <p className="text-center text-[11px] text-zinc-500">
              بإتمام الطلب فإنك توافق على{' '}
              <button
                type="button"
                onClick={() => onNavigate('policies')}
                className="font-semibold text-amber-800 hover:underline"
              >
                سياسة الاستبدال والاسترجاع (14 يوم) والضمان
              </button>
            </p>
          </div>
        </form>

        <aside className="lg:col-span-5 rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 space-y-5">
          <h2 className="font-display text-lg font-bold text-zinc-950">
            ملخص الطلب ({resolvedItems.length})
          </h2>

          <ul className="divide-y divide-zinc-100">
            {resolvedItems.map((entry) => (
              <li
                key={`${entry.productId}-${entry.variant}`}
                className="flex items-start justify-between gap-4 py-3 text-xs"
              >
                <div>
                  <p className="font-semibold text-zinc-900">{entry.title}</p>
                  <p className="text-zinc-500 mt-0.5">
                    {entry.variant} · الكمية:{' '}
                    <span className="tabular-nums">{entry.quantity}</span>
                  </p>
                </div>
                <span className="font-bold text-zinc-950 tabular-nums shrink-0">
                  {formatEGP(entry.unitPrice * entry.quantity)}
                </span>
              </li>
            ))}
          </ul>

          {/* Coupon Code Box */}
          <div className="border-t border-zinc-200 pt-4 space-y-2.5">
            <label className="block text-xs font-semibold text-zinc-800">
              كود الخصم (اختياري)
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Tag
                  className="pointer-events-none absolute right-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  dir="ltr"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="مثال: HOMELITE10"
                  className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] pr-9 pl-3 text-xs font-semibold uppercase focus:border-amber-700 focus:outline-none"
                />
              </div>
              {appliedCoupon ? (
                <button
                  type="button"
                  onClick={() => {
                    setAppliedCoupon(null);
                    setCouponInput('');
                    setCouponStatus(null);
                  }}
                  aria-label="إزالة الكوبون"
                  className="inline-flex h-10 items-center gap-1 rounded-lg border border-zinc-300 bg-white px-3 text-xs font-semibold text-zinc-700 hover:bg-zinc-100"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>إزالة</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={validatingCoupon || couponInput.trim().length < 2}
                  onClick={handleApplyCoupon}
                  className="inline-flex h-10 items-center rounded-lg bg-zinc-900 px-4 text-xs font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  {validatingCoupon ? 'فحص...' : 'تطبيق'}
                </button>
              )}
            </div>

            {couponStatus && (
              <p
                className={`text-xs font-medium ${
                  couponStatus.type === 'success'
                    ? 'text-emerald-800'
                    : 'text-red-700'
                }`}
              >
                {couponStatus.text}
              </p>
            )}
          </div>

          <div className="border-t border-zinc-200 pt-4 space-y-2 text-sm">
            <div className="flex justify-between text-zinc-600">
              <span>المجموع الفرعي</span>
              <span className="tabular-nums font-medium">
                {formatEGP(subtotal)}
              </span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-emerald-800">
                <span>خصم الكوبون ({appliedCoupon?.code})</span>
                <span className="tabular-nums font-semibold">
                  - {formatEGP(discountAmount)}
                </span>
              </div>
            )}
            <div className="flex justify-between text-zinc-600">
              <span>تكلفة الشحن ({governorate})</span>
              <span className="tabular-nums font-medium">
                {shippingCost === 0 ? 'مجاني' : formatEGP(shippingCost)}
              </span>
            </div>
            <div className="flex justify-between border-t border-zinc-200 pt-3 text-base font-bold text-zinc-950">
              <span>الإجمالي</span>
              <span className="tabular-nums">{formatEGP(total)}</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
