import {
  ArrowLeft,
  Calculator,
  Check,
  Lightbulb,
  MessageCircle,
  ShoppingBag,
  Sparkles,
  Sun,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  buildWhatsAppUrl,
  formatEGP,
  type Product,
} from '../data/storeData';
import { trackStoreMetric } from '../lib/siteAnalytics';
import type { NavigateOptions, PageId } from '../types/navigation';
import { ProductVisual } from '../components/ProductVisual';

interface LightingCalculatorPageProps {
  products: Product[];
  whatsappNumber: string;
  onAddToCart: (product: Product, variant: string, quantity: number) => void;
  onNavigate: (page: PageId, options?: NavigateOptions) => void;
}

type RoomTypeId = 'living' | 'bedroom' | 'kitchen' | 'bathroom' | 'office' | 'reception';
type MoodId = 'warm' | 'neutral' | 'cool';
type SurfaceId = 'light' | 'medium' | 'dark';

const ROOM_TYPES: Array<{
  id: RoomTypeId;
  label: string;
  lux: number;
  defaultMood: MoodId;
  tip: string;
}> = [
  {
    id: 'living',
    label: 'غرفة معيشة',
    lux: 200,
    defaultMood: 'warm',
    tip: 'اجمع بين إضاءة سقف مريحة ومصدر مركّز لإبراز الأثاث والتلفاز.',
  },
  {
    id: 'reception',
    label: 'ريسبشن / صالة',
    lux: 250,
    defaultMood: 'neutral',
    tip: 'الإضاءة المحايدة مع ثريا أو تراك لايت تعطي اتساعاً وفخامة للمساحة.',
  },
  {
    id: 'bedroom',
    label: 'غرفة نوم',
    lux: 120,
    defaultMood: 'warm',
    tip: 'الضوء الدافئ يساعد على الاسترخاء ويقلل إجهاد العين ليلاً.',
  },
  {
    id: 'kitchen',
    label: 'مطبخ',
    lux: 300,
    defaultMood: 'cool',
    tip: 'الإضاءة القوية الواضحة فوق الرخامة والموقد تمنع الظلال أثناء العمل.',
  },
  {
    id: 'office',
    label: 'مكتب / مذاكرة',
    lux: 350,
    defaultMood: 'neutral',
    tip: 'تجنب الوهج المباشر على الشاشة ووزّع الضوء بشكل متجانس.',
  },
  {
    id: 'bathroom',
    label: 'حمام',
    lux: 200,
    defaultMood: 'neutral',
    tip: 'اختر وحدات مقاومة للرطوبة مع إضاءة واضحة عند المرآة.',
  },
];

const MOOD_OPTIONS: Array<{
  id: MoodId;
  label: string;
  kelvin: string;
  desc: string;
  swatch: string;
}> = [
  {
    id: 'warm',
    label: 'دافئة (أصفر هادئ)',
    kelvin: '3000K',
    desc: 'مريحة ودافئة للنوم والمعيشة',
    swatch: 'bg-amber-300',
  },
  {
    id: 'neutral',
    label: 'محايدة (أبيض طبيعي)',
    kelvin: '4000K',
    desc: 'توازن مثالي للألوان والريسبشن',
    swatch: 'bg-amber-100',
  },
  {
    id: 'cool',
    label: 'بيضاء (ساطعة)',
    kelvin: '6500K',
    desc: 'تركيز عالٍ للمطبخ والممرات',
    swatch: 'bg-sky-50 border border-sky-200',
  },
];

const SURFACE_FACTOR: Record<SurfaceId, { label: string; factor: number }> = {
  light: { label: 'فاتحة (أبيض / بيج)', factor: 1.0 },
  medium: { label: 'متوسطة (رمادي / خشبي)', factor: 1.15 },
  dark: { label: 'داكنة (أزرق / بني / أسود)', factor: 1.35 },
};

const LUMENS_PER_LED_WATT = 95;
const SPOT_WATT = 7;

export function LightingCalculatorPage({
  products,
  whatsappNumber,
  onAddToCart,
  onNavigate,
}: LightingCalculatorPageProps) {
  const [roomType, setRoomType] = useState<RoomTypeId>('living');
  const [lengthM, setLengthM] = useState('4.5');
  const [widthM, setWidthM] = useState('4');
  const [ceilingM, setCeilingM] = useState('2.8');
  const [mood, setMood] = useState<MoodId>('warm');
  const [surface, setSurface] = useState<SurfaceId>('light');
  const [addedIds, setAddedIds] = useState<Record<string, boolean>>({});
  const [bundleAdded, setBundleAdded] = useState(false);

  const selectedRoom = ROOM_TYPES.find((r) => r.id === roomType) ?? ROOM_TYPES[0];
  const selectedMood = MOOD_OPTIONS.find((m) => m.id === mood) ?? MOOD_OPTIONS[0];

  const calc = useMemo(() => {
    const l = Math.max(1, Math.min(30, parseFloat(lengthM) || 4));
    const w = Math.max(1, Math.min(30, parseFloat(widthM) || 4));
    const h = Math.max(2.2, Math.min(7, parseFloat(ceilingM) || 2.8));
    const area = l * w;
    const heightFactor = h <= 2.9 ? 1.0 : h <= 3.5 ? 1.12 : h <= 4.5 ? 1.28 : 1.45;
    const surfaceFactor = SURFACE_FACTOR[surface].factor;
    const totalLumens = Math.round(
      (area * selectedRoom.lux * heightFactor * surfaceFactor) / 100
    ) * 100;
    const ledWatts = Math.max(10, Math.round(totalLumens / LUMENS_PER_LED_WATT));
    const spotCount = Math.max(2, Math.ceil(ledWatts / SPOT_WATT));
    const suggestedMainWatt = Math.round(ledWatts * 0.55);
    const suggestedAmbientWatt = Math.max(6, ledWatts - suggestedMainWatt);

    return {
      area: Number(area.toFixed(1)),
      totalLumens,
      ledWatts,
      spotCount,
      suggestedMainWatt,
      suggestedAmbientWatt,
    };
  }, [lengthM, widthM, ceilingM, surface, selectedRoom]);

  const recommendedProducts = useMemo(() => {
    const inStock = products.filter(
      (p) =>
        p.inStock && (p.stockQuantity === undefined || p.stockQuantity > 0)
    );
    const lightingMatches = inStock.filter(
      (p) =>
        p.category === 'lighting' ||
        /اضاءة|إضاءة|سبوت|ثريا|ليد|نجفة|تراك|اباجورة|أباجورة|كشاف|لمبة/i.test(
          `${p.name} ${p.categoryLabel} ${p.shortSpec}`
        )
    );
    const pool = lightingMatches.length > 0 ? lightingMatches : inStock;
    return pool.slice(0, 3);
  }, [products]);

  const handleRoomSelect = (nextRoom: RoomTypeId) => {
    setRoomType(nextRoom);
    const found = ROOM_TYPES.find((r) => r.id === nextRoom);
    if (found) setMood(found.defaultMood);
  };

  const handleAddSingle = (product: Product) => {
    onAddToCart(product, product.variants[0] ?? 'قياسي', 1);
    setAddedIds((prev) => ({ ...prev, [product.id]: true }));
    window.setTimeout(() => {
      setAddedIds((prev) => ({ ...prev, [product.id]: false }));
    }, 1800);
  };

  const handleAddAllRecommended = () => {
    if (recommendedProducts.length === 0) return;
    for (const prod of recommendedProducts) {
      onAddToCart(prod, prod.variants[0] ?? 'قياسي', 1);
    }
    setBundleAdded(true);
    window.setTimeout(() => setBundleAdded(false), 2000);
  };

  const consultationUrl = buildWhatsAppUrl(
    whatsappNumber,
    [
      'مرحباً هوم لايت، استخدمت حاسبة الإضاءة وأحتاج ترشيح مناسب:',
      `- نوع الغرفة: ${selectedRoom.label}`,
      `- المساحة: ${calc.area} م² (ارتفاع السقف ${ceilingM || '2.8'} م)`,
      `- درجة الإضاءة المفضلة: ${selectedMood.label} (${selectedMood.kelvin})`,
      `- الاحتياج المحسوب: ${calc.totalLumens.toLocaleString('en-US')} لومن (~${calc.ledWatts} وات LED / نحو ${calc.spotCount} سبوت 7W)`,
    ].join('\n')
  );

  return (
    <div className="mx-auto max-w-[1200px] px-3 sm:px-6 py-5 sm:py-10 space-y-6 sm:space-y-10">
      {/* Header */}
      <div className="space-y-2 border-b border-zinc-200 pb-4 sm:pb-6">
        <p className="text-[11px] sm:text-xs font-medium text-zinc-500">
          الرئيسية / حاسبة إضاءة الغرف
        </p>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-zinc-950 flex items-center gap-2.5">
              <Calculator className="h-6 w-6 text-amber-700 shrink-0" aria-hidden="true" />
              <span>احسب إضاءة غرفتك</span>
            </h1>
            <p className="text-xs sm:text-sm text-zinc-600 max-w-2xl">
              أدخل أبعاد الغرفة ولون الحوائط لتحصل فوراً على قوة الإضاءة المطلوبة باللومن والوات وعدد السبوتات المناسب مع منتجات جاهزة من المتجر.
            </p>
          </div>
        </div>
      </div>

      {/* Main Split: Inputs + Live Results */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Form Controls */}
        <div className="lg:col-span-7 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-6 space-y-6">
          {/* Room Type */}
          <div className="space-y-2.5">
            <label className="text-xs font-bold text-zinc-900">1. اختر نوع الغرفة</label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {ROOM_TYPES.map((room) => {
                const active = roomType === room.id;
                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => handleRoomSelect(room.id)}
                    className={`min-h-[42px] rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-amber-700 bg-amber-50 text-amber-900'
                        : 'border-zinc-200 bg-[#FAFAF8] text-zinc-700 hover:border-zinc-400'
                    }`}
                  >
                    {room.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dimensions */}
          <div className="space-y-2.5">
            <label className="text-xs font-bold text-zinc-900">2. أبعاد الغرفة (بالمتر)</label>
            <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
              <label className="space-y-1 text-[11px] sm:text-xs font-medium text-zinc-700">
                <span>الطول (م)</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={1}
                  max={30}
                  step={0.5}
                  value={lengthM}
                  onChange={(e) => setLengthM(e.target.value)}
                  className="h-11 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-base sm:text-sm font-semibold text-zinc-950 tabular-nums focus:border-amber-700 focus:outline-none"
                />
              </label>

              <label className="space-y-1 text-[11px] sm:text-xs font-medium text-zinc-700">
                <span>العرض (م)</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={1}
                  max={30}
                  step={0.5}
                  value={widthM}
                  onChange={(e) => setWidthM(e.target.value)}
                  className="h-11 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-base sm:text-sm font-semibold text-zinc-950 tabular-nums focus:border-amber-700 focus:outline-none"
                />
              </label>

              <label className="space-y-1 text-[11px] sm:text-xs font-medium text-zinc-700">
                <span>الارتفاع (م)</span>
                <input
                  type="number"
                  inputMode="decimal"
                  min={2.2}
                  max={7}
                  step={0.1}
                  value={ceilingM}
                  onChange={(e) => setCeilingM(e.target.value)}
                  className="h-11 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-base sm:text-sm font-semibold text-zinc-950 tabular-nums focus:border-amber-700 focus:outline-none"
                />
              </label>
            </div>
          </div>

          {/* Wall Color */}
          <div className="space-y-2.5">
            <label className="text-xs font-bold text-zinc-900">3. درجة لون الحوائط والسقف</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(Object.keys(SURFACE_FACTOR) as SurfaceId[]).map((key) => {
                const active = surface === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSurface(key)}
                    className={`min-h-[42px] rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                      active
                        ? 'border-amber-700 bg-amber-50 text-amber-900'
                        : 'border-zinc-200 bg-[#FAFAF8] text-zinc-700 hover:border-zinc-400'
                    }`}
                  >
                    {SURFACE_FACTOR[key].label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Mood / Kelvin */}
          <div className="space-y-2.5">
            <label className="text-xs font-bold text-zinc-900">4. لون الإضاءة المفضل</label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {MOOD_OPTIONS.map((opt) => {
                const active = mood === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setMood(opt.id)}
                    className={`rounded-xl border p-3 text-right transition-colors space-y-1 ${
                      active
                        ? 'border-amber-700 bg-amber-50'
                        : 'border-zinc-200 bg-[#FAFAF8] hover:border-zinc-400'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-zinc-950">{opt.label}</span>
                      <span className={`h-4 w-4 rounded-full shrink-0 ${opt.swatch}`} aria-hidden="true" />
                    </div>
                    <p className="text-[11px] font-semibold text-amber-800 tabular-nums" dir="ltr">
                      {opt.kelvin}
                    </p>
                    <p className="text-[11px] text-zinc-600 leading-snug">{opt.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Live Result Summary */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 rounded-2xl border border-zinc-900 bg-zinc-900 p-5 sm:p-6 text-white space-y-5">
          <div className="flex items-center justify-between border-b border-zinc-700/80 pb-4">
            <div>
              <p className="text-[11px] text-amber-300 font-medium">
                التوصية الهندسية لغرفة {selectedRoom.label}
              </p>
              <h2 className="font-display text-xl font-bold mt-0.5 tabular-nums">
                مساحة {calc.area} م²
              </h2>
            </div>
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-amber-700 text-white">
              <Sun className="h-5 w-5" aria-hidden="true" />
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-white/10 p-3.5 space-y-1">
              <p className="text-[11px] text-zinc-300">السطوع المطلوب</p>
              <p className="font-display text-xl font-bold text-amber-300 tabular-nums">
                {calc.totalLumens.toLocaleString('en-US')}
              </p>
              <p className="text-[10px] text-zinc-400">لومن (Lumen)</p>
            </div>

            <div className="rounded-xl bg-white/10 p-3.5 space-y-1">
              <p className="text-[11px] text-zinc-300">إجمالي قدرة LED</p>
              <p className="font-display text-xl font-bold text-white tabular-nums">
                ~{calc.ledWatts} W
              </p>
              <p className="text-[10px] text-zinc-400">وات إجمالي موفّر</p>
            </div>

            <div className="rounded-xl bg-white/10 p-3.5 space-y-1">
              <p className="text-[11px] text-zinc-300">عدد السبوتات التقديري</p>
              <p className="font-display text-xl font-bold text-white tabular-nums">
                {calc.spotCount} سبوت
              </p>
              <p className="text-[10px] text-zinc-400">بقدرة {SPOT_WATT}W للواحد</p>
            </div>

            <div className="rounded-xl bg-white/10 p-3.5 space-y-1">
              <p className="text-[11px] text-zinc-300">درجة اللون المثالية</p>
              <p className="font-display text-xl font-bold text-amber-300 tabular-nums" dir="ltr">
                {selectedMood.kelvin}
              </p>
              <p className="text-[10px] text-zinc-400">{selectedMood.label}</p>
            </div>
          </div>

          <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-1 text-xs text-amber-100 leading-relaxed">
            <p className="font-semibold flex items-center gap-1.5 text-amber-300">
              <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>توزيع مقترح احترافي</span>
            </p>
            <p className="tabular-nums">
              ننصح بتقسيم القدرة إلى إضاءة أساسية (~{calc.suggestedMainWatt}W) وإضاءة ديكورية/مخفية (~{calc.suggestedAmbientWatt}W). {selectedRoom.tip}
            </p>
          </div>

          <a
            href={consultationUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => trackStoreMetric('whatsappClicks')}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
          >
            <MessageCircle className="h-4 w-4" aria-hidden="true" />
            <span>أرسل الحساب لمهندس هوم لايت عبر واتساب</span>
          </a>
        </div>
      </div>

      {/* Matching Store Products */}
      {recommendedProducts.length > 0 && (
        <section className="space-y-4 sm:space-y-5 border-t border-zinc-200 pt-6 sm:pt-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[11px] sm:text-xs font-medium text-amber-800 flex items-center gap-1">
                <Lightbulb className="h-3.5 w-3.5" aria-hidden="true" />
                <span>اختيارات متوفرة الآن</span>
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-zinc-950">
                منتجات مناسبة لتحقيق هذه الإضاءة
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleAddAllRecommended}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                  bundleAdded
                    ? 'bg-emerald-700 text-white'
                    : 'bg-zinc-900 text-white hover:bg-amber-700'
                }`}
              >
                {bundleAdded ? (
                  <>
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>تمت إضافة التوصية للسلة</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                    <span>أضف التوصية كلها للسلة</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => onNavigate('shop', { category: 'lighting' })}
                className="inline-flex min-h-[40px] items-center gap-1 text-xs font-semibold text-amber-800 hover:text-amber-900 px-2"
              >
                <span>تصفح كل الإضاءة</span>
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {recommendedProducts.map((product) => {
              const added = Boolean(addedIds[product.id]);
              return (
                <article
                  key={product.id}
                  className="flex flex-col overflow-hidden rounded-xl border border-zinc-200 bg-white"
                >
                  <button
                    type="button"
                    onClick={() => onNavigate('product', { productId: product.id })}
                    className="aspect-[4/3] w-full overflow-hidden bg-[#F2F1ED]"
                  >
                    <ProductVisual visual={product.visual} alt={product.name} />
                  </button>
                  <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                    <div className="space-y-1">
                      <p className="text-[11px] text-zinc-500">{product.categoryLabel}</p>
                      <button
                        type="button"
                        onClick={() => onNavigate('product', { productId: product.id })}
                        className="text-right text-sm font-bold text-zinc-950 hover:text-amber-800 line-clamp-2"
                      >
                        {product.name}
                      </button>
                      <p className="text-xs text-zinc-600 line-clamp-1">{product.shortSpec}</p>
                    </div>
                    <div className="flex items-center justify-between gap-2 border-t border-zinc-100 pt-3">
                      <span className="text-sm font-bold text-zinc-950 tabular-nums">
                        {formatEGP(product.price)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAddSingle(product)}
                        className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                          added
                            ? 'bg-emerald-700 text-white'
                            : 'bg-zinc-900 text-white hover:bg-amber-700'
                        }`}
                      >
                        {added ? (
                          <>
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>أُضيف</span>
                          </>
                        ) : (
                          <span>أضف للسلة</span>
                        )}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
