import { Check, CheckCircle2, Clock } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { formatEGP, type ServiceItem } from '../data/storeData';
import {
  submitBookingToFirestore,
  type ServiceBookingRecord,
} from '../lib/firestoreStore';

interface ServicesPageProps {
  services: ServiceItem[];
}

export function ServicesPage({ services }: ServicesPageProps) {
  const [selectedServiceId, setSelectedServiceId] = useState(
    services[0]?.id ?? ''
  );
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('البصراط');
  const [preferredDate, setPreferredDate] = useState('2026-12-20');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receipt, setReceipt] = useState<ServiceBookingRecord | null>(null);

  useEffect(() => {
    if (services.length > 0 && !services.some((s) => s.id === selectedServiceId)) {
      setSelectedServiceId(services[0].id);
    }
  }, [services, selectedServiceId]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2 || phone.trim().length < 8) {
      setFormError('يرجى كتابة الاسم ورقم هاتف صحيح للتواصل وتأكيد الموعد.');
      return;
    }
    setFormError('');
    setIsSubmitting(true);
    const service =
      services.find((s) => s.id === selectedServiceId) ?? services[0];
    if (!service) {
      setIsSubmitting(false);
      return;
    }
    try {
      const saved = await submitBookingToFirestore({
        name: name.trim(),
        phone: phone.trim(),
        city,
        serviceId: service.id,
        serviceTitle: service.title,
        preferredDate,
        notes: notes.trim(),
      });
      setReceipt(saved);
    } catch {
      setFormError('تعذر تسجيل الحجز في قاعدة البيانات، يرجى المحاولة مرة أخرى.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] px-4 sm:px-6 py-10 space-y-12">
      <div className="space-y-2 border-b border-zinc-200 pb-6">
        <p className="text-xs font-medium text-zinc-500">
          الرئيسية / الخدمات الهندسية والتركيب
        </p>
        <h1 className="font-display text-3xl font-bold text-zinc-950 [text-wrap:balance]">
          خدمات المعاينة، التركيب، وضمان الأجهزة
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-zinc-600">
          فريق فنيين ومهندسي إضاءة معتمدين لتنفيذ التوصيلات بأعلى معايير الأمان
          ومطابقة الأحمال الكهربائية في منزلك.
        </p>
      </div>

      {/* Services Grid */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {services.map((srv) => (
          <article
            key={srv.id}
            className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-6 space-y-5"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-4 text-xs text-zinc-500">
                <span className="font-semibold text-amber-800 tabular-nums">
                  {srv.number}. خدمة معتمدة
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{srv.duration}</span>
                </span>
              </div>

              <h2 className="font-display text-xl font-bold text-zinc-950">
                {srv.title}
              </h2>

              <p className="text-sm leading-relaxed text-zinc-600">
                {srv.summary}
              </p>

              <ul className="space-y-2 pt-2 text-xs text-zinc-700">
                {srv.deliverables.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Check
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="border-t border-zinc-100 pt-4 flex items-center justify-between gap-4">
              <div className="text-xs text-zinc-600">
                تبدأ من{' '}
                <strong className="text-base font-bold text-zinc-950 tabular-nums">
                  {formatEGP(srv.startingPrice)}
                </strong>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedServiceId(srv.id);
                  setReceipt(null);
                  document
                    .getElementById('service-booking-form')
                    ?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="inline-flex min-h-[40px] items-center rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700 transition-colors whitespace-nowrap shrink-0"
              >
                احجز هذه الخدمة
              </button>
            </div>
          </article>
        ))}
      </div>

      {/* Booking Form */}
      <section
        id="service-booking-form"
        className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-10"
      >
        {receipt ? (
          <div className="max-w-xl mx-auto text-center space-y-4 py-6">
            <CheckCircle2
              className="mx-auto h-12 w-12 text-emerald-700"
              aria-hidden="true"
            />
            <h2 className="font-display text-2xl font-bold text-zinc-950">
              تم تسجيل طلب الحجز بنجاح
            </h2>
            <p className="text-sm text-zinc-600 leading-relaxed">
              رقم الحجز{' '}
              <strong className="font-bold text-zinc-950 tabular-nums">
                {receipt.refNumber}
              </strong>{' '}
              لخدمة <strong>{receipt.serviceTitle}</strong> في منطقة{' '}
              <strong>{receipt.city}</strong> بتاريخ{' '}
              <span className="tabular-nums">{receipt.preferredDate}</span>.
              سيتواصل معك منسق المواعيد على الرقم{' '}
              <span className="tabular-nums font-semibold">{receipt.phone}</span>.
            </p>
            <button
              type="button"
              onClick={() => {
                setReceipt(null);
                setNotes('');
              }}
              className="inline-flex min-h-[40px] items-center rounded-lg bg-zinc-900 px-5 py-2 text-xs font-semibold text-white hover:bg-amber-700"
            >
              تقديم طلب آخر
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-1">
              <h2 className="font-display text-2xl font-bold text-zinc-950">
                حجز موعد معاينة أو تركيب
              </h2>
              <p className="text-sm text-zinc-600">
                أكمل البيانات التالية وسيتواصل معك فريق هوم لايت لتأكيد الموعد
                والتكلفة الدقيقة.
              </p>
            </div>

            {formError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800"
              >
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <label className="space-y-1.5 text-xs font-semibold text-zinc-800">
                <span>الاسم الكامل</span>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="مثال: أحمد علي"
                  className="h-11 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3.5 text-sm font-normal text-zinc-900 focus:border-amber-700 focus:outline-none"
                />
              </label>

              <label className="space-y-1.5 text-xs font-semibold text-zinc-800">
                <span>رقم الموبايل</span>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01000000000"
                  className="h-11 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3.5 text-sm font-normal text-zinc-900 tabular-nums focus:border-amber-700 focus:outline-none"
                />
              </label>

              <label className="space-y-1.5 text-xs font-semibold text-zinc-800">
                <span>نوع الخدمة</span>
                <select
                  value={selectedServiceId}
                  onChange={(e) => setSelectedServiceId(e.target.value)}
                  className="h-11 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3.5 text-sm font-normal text-zinc-900 focus:border-amber-700 focus:outline-none"
                >
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5 text-xs font-semibold text-zinc-800">
                <span>المنطقة / المحافظة</span>
                <select
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="h-11 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3.5 text-sm font-normal text-zinc-900 focus:border-amber-700 focus:outline-none"
                >
                  <option value="البصراط">البصراط</option>
                  <option value="الدقهلية">الدقهلية</option>
                  <option value="القاهرة الجديدة">القاهرة الجديدة</option>
                  <option value="مدينة نصر ومصر الجديدة">مدينة نصر ومصر الجديدة</option>
                  <option value="المهندسين والدقي">المهندسين والدقي</option>
                  <option value="الشيخ زايد وأكتوبر">الشيخ زايد وأكتوبر</option>
                  <option value="الإسكندرية">الإسكندرية</option>
                </select>
              </label>

              <label className="space-y-1.5 text-xs font-semibold text-zinc-800">
                <span>التاريخ المفضل</span>
                <input
                  type="date"
                  value={preferredDate}
                  onChange={(e) => setPreferredDate(e.target.value)}
                  className="h-11 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3.5 text-sm font-normal text-zinc-900 tabular-nums focus:border-amber-700 focus:outline-none"
                />
              </label>

              <label className="space-y-1.5 text-xs font-semibold text-zinc-800">
                <span>ملاحظات إضافية (اختياري)</span>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="مساحة الشقة أو عدد الوحدات"
                  className="h-11 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3.5 text-sm font-normal text-zinc-900 focus:border-amber-700 focus:outline-none"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-zinc-900 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-amber-700 disabled:opacity-60"
            >
              {isSubmitting ? 'جارٍ تسجيل الموعد...' : 'تأكيد طلب الموعد'}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
