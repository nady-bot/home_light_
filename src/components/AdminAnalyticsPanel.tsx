import {
  Activity,
  ChevronDown,
  ChevronUp,
  Eye,
  MessageCircle,
  MessageSquareText,
  ShoppingCart,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  fillMissingDays,
  getCairoDateKey,
  type AnalyticsMetricKey,
  type DailyAnalyticsDoc,
} from '../lib/siteAnalytics';

interface AdminAnalyticsPanelProps {
  dailyDocs: DailyAnalyticsDoc[];
}

interface SeriesConfig {
  key: AnalyticsMetricKey;
  label: string;
  color: string;
  bgSoft: string;
  borderSoft: string;
  textColor: string;
}

const SERIES_LIST: SeriesConfig[] = [
  {
    key: 'visitors',
    label: 'الزوار',
    color: '#b45309',
    bgSoft: 'bg-amber-50',
    borderSoft: 'border-amber-300',
    textColor: 'text-amber-900',
  },
  {
    key: 'pageViews',
    label: 'مشاهدات الصفحات',
    color: '#18181b',
    bgSoft: 'bg-zinc-100',
    borderSoft: 'border-zinc-400',
    textColor: 'text-zinc-900',
  },
  {
    key: 'productViews',
    label: 'مشاهدات المنتجات',
    color: '#2563eb',
    bgSoft: 'bg-blue-50',
    borderSoft: 'border-blue-300',
    textColor: 'text-blue-900',
  },
  {
    key: 'cartAdds',
    label: 'إضافة للسلة',
    color: '#059669',
    bgSoft: 'bg-emerald-50',
    borderSoft: 'border-emerald-300',
    textColor: 'text-emerald-900',
  },
  {
    key: 'whatsappClicks',
    label: 'نقرات واتساب',
    color: '#16a34a',
    bgSoft: 'bg-green-50',
    borderSoft: 'border-green-300',
    textColor: 'text-green-900',
  },
  {
    key: 'aiChats',
    label: 'رسائل المساعد',
    color: '#7c3aed',
    bgSoft: 'bg-violet-50',
    borderSoft: 'border-violet-300',
    textColor: 'text-violet-900',
  },
  {
    key: 'ordersCount',
    label: 'الطلبات',
    color: '#dc2626',
    bgSoft: 'bg-red-50',
    borderSoft: 'border-red-300',
    textColor: 'text-red-900',
  },
];

function formatShortArabicDate(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  const dateObj = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return dateObj.toLocaleDateString('ar-EG', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
}

function buildPolylinePath(points: Array<{ x: number; y: number }>): string {
  if (points.length === 0) return '';
  return points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
}

function buildAreaPath(
  points: Array<{ x: number; y: number }>,
  baselineY: number
): string {
  if (points.length === 0) return '';
  const line = buildPolylinePath(points);
  const last = points[points.length - 1];
  const first = points[0];
  return `${line} L ${last.x.toFixed(1)} ${baselineY.toFixed(1)} L ${first.x.toFixed(1)} ${baselineY.toFixed(1)} Z`;
}

export function AdminAnalyticsPanel({ dailyDocs }: AdminAnalyticsPanelProps) {
  const [rangeDays, setRangeDays] = useState<7 | 14 | 30>(7);
  const [activeMetrics, setActiveMetrics] = useState<AnalyticsMetricKey[]>([
    'visitors',
    'pageViews',
    'cartAdds',
  ]);
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);

  const seriesData = useMemo(
    () => fillMissingDays(dailyDocs, rangeDays),
    [dailyDocs, rangeDays]
  );

  const todayKey = getCairoDateKey(0);
  const yesterdayKey = getCairoDateKey(-1);
  const todayDoc = seriesData.find((d) => d.date === todayKey) ?? {
    date: todayKey,
    visitors: 0,
    pageViews: 0,
    productViews: 0,
    cartAdds: 0,
    whatsappClicks: 0,
    aiChats: 0,
    ordersCount: 0,
  };
  const yesterdayDoc = dailyDocs.find((d) => d.date === yesterdayKey);

  const totals = useMemo(() => {
    return seriesData.reduce(
      (acc, d) => ({
        visitors: acc.visitors + d.visitors,
        pageViews: acc.pageViews + d.pageViews,
        productViews: acc.productViews + d.productViews,
        cartAdds: acc.cartAdds + d.cartAdds,
        whatsappClicks: acc.whatsappClicks + d.whatsappClicks,
        aiChats: acc.aiChats + d.aiChats,
        ordersCount: acc.ordersCount + d.ordersCount,
      }),
      {
        visitors: 0,
        pageViews: 0,
        productViews: 0,
        cartAdds: 0,
        whatsappClicks: 0,
        aiChats: 0,
        ordersCount: 0,
      }
    );
  }, [seriesData]);

  const conversionRate =
    totals.visitors > 0
      ? ((totals.ordersCount / totals.visitors) * 100).toFixed(1)
      : '0.0';

  const visitorDelta =
    yesterdayDoc && yesterdayDoc.visitors > 0
      ? Math.round(
          ((todayDoc.visitors - yesterdayDoc.visitors) / yesterdayDoc.visitors) * 100
        )
      : null;

  const toggleMetric = (key: AnalyticsMetricKey) => {
    setActiveMetrics((prev) => {
      if (prev.includes(key)) {
        return prev.length === 1 ? prev : prev.filter((k) => k !== key);
      }
      return [...prev, key];
    });
  };

  // SVG Chart Geometry
  const chartW = 720;
  const chartH = 240;
  const padTop = 18;
  const padBottom = 32;
  const padLeft = 40;
  const padRight = 18;
  const plotW = chartW - padLeft - padRight;
  const plotH = chartH - padTop - padBottom;
  const baselineY = padTop + plotH;

  const maxVal = useMemo(() => {
    let highest = 0;
    for (const day of seriesData) {
      for (const k of activeMetrics) {
        if (day[k] > highest) highest = day[k];
      }
    }
    if (highest <= 4) return 4;
    return Math.ceil(highest / 4) * 4;
  }, [seriesData, activeMetrics]);

  const getX = (idx: number) => {
    if (seriesData.length <= 1) return padLeft + plotW / 2;
    return padLeft + (idx / (seriesData.length - 1)) * plotW;
  };
  const getY = (val: number) => padTop + plotH - (val / maxVal) * plotH;

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(maxVal * t));
  const xLabelStep = rangeDays === 7 ? 1 : rangeDays === 14 ? 2 : 5;
  const focusedDay =
    hoveredIdx !== null && seriesData[hoveredIdx]
      ? seriesData[hoveredIdx]
      : seriesData[seriesData.length - 1];

  const primarySeries =
    SERIES_LIST.find((s) => s.key === activeMetrics[0]) ?? SERIES_LIST[0];

  const funnelBase = Math.max(
    1,
    totals.visitors,
    totals.productViews,
    totals.cartAdds,
    totals.ordersCount
  );

  return (
    <section className="space-y-5">
      {/* Header + Timeframe Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
            <Activity className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-lg font-bold text-zinc-950">
              الزوار ومؤشرات التفاعل المباشر
            </h2>
            <p className="text-[11px] text-zinc-500">
              متابعة حقيقية لحركة الزوار والمنتجات والسلة وواتساب والمساعد الذكي (بتوقيت القاهرة)
            </p>
          </div>
        </div>

        <div className="inline-flex items-center rounded-lg border border-zinc-200 bg-zinc-100 p-1">
          {([7, 14, 30] as const).map((days) => (
            <button
              key={days}
              type="button"
              onClick={() => {
                setRangeDays(days);
                setHoveredIdx(null);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                rangeDays === days
                  ? 'bg-white text-zinc-950 shadow-xs'
                  : 'text-zinc-600 hover:text-zinc-950'
              }`}
            >
              {days === 7 ? '7 أيام' : days === 14 ? '14 يوماً' : '30 يوماً'}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div className="rounded-xl border border-zinc-200 bg-white p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>زوار اليوم</span>
            <Users className="h-4 w-4 text-amber-700" aria-hidden="true" />
          </div>
          <p className="font-display text-2xl font-bold text-zinc-950 tabular-nums">
            {todayDoc.visitors.toLocaleString('en-US')}
          </p>
          <p className="text-[11px] text-zinc-500 tabular-nums">
            إجمالي الفترة: {totals.visitors.toLocaleString('en-US')}
            {visitorDelta !== null && (
              <span
                className={`mr-1.5 font-semibold ${
                  visitorDelta >= 0 ? 'text-emerald-700' : 'text-red-700'
                }`}
              >
                ({visitorDelta >= 0 ? `+${visitorDelta}%` : `${visitorDelta}%`} عن أمس)
              </span>
            )}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>مشاهدات الصفحات</span>
            <Eye className="h-4 w-4 text-zinc-700" aria-hidden="true" />
          </div>
          <p className="font-display text-2xl font-bold text-zinc-950 tabular-nums">
            {totals.pageViews.toLocaleString('en-US')}
          </p>
          <p className="text-[11px] text-zinc-500 tabular-nums">
            مشاهدات منتجات: {totals.productViews.toLocaleString('en-US')} · اليوم:{' '}
            {todayDoc.pageViews}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>إضافات للسلة</span>
            <ShoppingCart className="h-4 w-4 text-emerald-700" aria-hidden="true" />
          </div>
          <p className="font-display text-2xl font-bold text-emerald-800 tabular-nums">
            {totals.cartAdds.toLocaleString('en-US')}
          </p>
          <p className="text-[11px] text-zinc-500 tabular-nums">
            طلبات مؤكدة: {totals.ordersCount} · معدل التحويل: {conversionRate}%
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-zinc-500">
            <span>التواصل المباشر</span>
            <MessageCircle className="h-4 w-4 text-green-700" aria-hidden="true" />
          </div>
          <p className="font-display text-2xl font-bold text-zinc-950 tabular-nums">
            {(totals.whatsappClicks + totals.aiChats).toLocaleString('en-US')}
          </p>
          <p className="text-[11px] text-zinc-500 tabular-nums">
            واتساب: {totals.whatsappClicks} · مساعد: {totals.aiChats}
          </p>
        </div>
      </div>

      {/* Interactive Chart + Funnel */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Multi-series SVG Area/Line Graph */}
        <div className="lg:col-span-8 rounded-2xl border border-zinc-200 bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-zinc-950 flex items-center gap-1.5">
              <TrendingUp className="h-4 w-4 text-amber-700" aria-hidden="true" />
              <span>جراف حركة النشاط ({rangeDays} أيام)</span>
            </h3>
            {focusedDay && (
              <span className="text-[11px] font-medium text-zinc-600 tabular-nums">
                {formatShortArabicDate(focusedDay.date)}:{' '}
                <strong className="text-amber-800">{focusedDay.visitors} زائر</strong> ·{' '}
                <strong>{focusedDay.pageViews} مشاهدة</strong> ·{' '}
                <strong className="text-emerald-700">{focusedDay.cartAdds} سلة</strong>
              </span>
            )}
          </div>

          {/* Series Filter Chips */}
          <div className="flex flex-wrap gap-1.5">
            {SERIES_LIST.map((s) => {
              const active = activeMetrics.includes(s.key);
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => toggleMetric(s.key)}
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    active
                      ? `${s.bgSoft} ${s.borderSoft} ${s.textColor}`
                      : 'border-zinc-200 bg-white text-zinc-500 hover:bg-zinc-50'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: active ? s.color : '#a1a1aa' }}
                  />
                  <span>{s.label}</span>
                  <span className="tabular-nums opacity-75">({totals[s.key]})</span>
                </button>
              );
            })}
          </div>

          {/* Responsive SVG Chart */}
          <div className="w-full overflow-x-auto" dir="ltr">
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full min-w-[460px] h-auto select-none"
              role="img"
              aria-label="رسم بياني لعدد الزوار والتفاعل مع متجر هوم لايت"
            >
              <defs>
                <linearGradient id="homeliteAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={primarySeries.color} stopOpacity="0.22" />
                  <stop offset="100%" stopColor={primarySeries.color} stopOpacity="0.01" />
                </linearGradient>
              </defs>

              {/* Horizontal Grid + Y Axis Labels */}
              {yTicks.map((tick) => {
                const y = getY(tick);
                return (
                  <g key={tick}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={chartW - padRight}
                      y2={y}
                      stroke="#e4e4e7"
                      strokeDasharray={tick === 0 ? undefined : '4 4'}
                      strokeWidth="1"
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 3.5}
                      textAnchor="end"
                      fontSize="10"
                      fill="#71717a"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              {/* Primary Series Area Fill */}
              {activeMetrics.length > 0 && (
                <path
                  d={buildAreaPath(
                    seriesData.map((d, idx) => ({
                      x: getX(idx),
                      y: getY(d[primarySeries.key]),
                    })),
                    baselineY
                  )}
                  fill="url(#homeliteAreaGrad)"
                />
              )}

              {/* Active Lines */}
              {SERIES_LIST.filter((s) => activeMetrics.includes(s.key)).map((s) => {
                const pts = seriesData.map((d, idx) => ({
                  x: getX(idx),
                  y: getY(d[s.key]),
                }));
                return (
                  <g key={s.key}>
                    <path
                      d={buildPolylinePath(pts)}
                      fill="none"
                      stroke={s.color}
                      strokeWidth="2.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {pts.map((p, idx) => {
                      const isFocused =
                        hoveredIdx === idx ||
                        (hoveredIdx === null && idx === pts.length - 1);
                      return (
                        <circle
                          key={`${s.key}-${idx}`}
                          cx={p.x}
                          cy={p.y}
                          r={isFocused ? 4.5 : 2.5}
                          fill="#ffffff"
                          stroke={s.color}
                          strokeWidth={isFocused ? 2.5 : 1.8}
                        />
                      );
                    })}
                  </g>
                );
              })}

              {/* Hover Crosshair & Hit Areas */}
              {seriesData.map((d, idx) => {
                const x = getX(idx);
                const bandW = seriesData.length > 1 ? plotW / (seriesData.length - 1) : plotW;
                const isHovered = hoveredIdx === idx;
                return (
                  <g key={d.date}>
                    {isHovered && (
                      <line
                        x1={x}
                        y1={padTop}
                        x2={x}
                        y2={baselineY}
                        stroke="#a1a1aa"
                        strokeWidth="1"
                        strokeDasharray="3 3"
                      />
                    )}
                    <rect
                      x={Math.max(padLeft, x - bandW / 2)}
                      y={padTop}
                      width={bandW}
                      height={plotH + padBottom}
                      fill="transparent"
                      className="cursor-pointer"
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onClick={() => setHoveredIdx(idx)}
                    />
                    {(idx % xLabelStep === 0 || idx === seriesData.length - 1) && (
                      <text
                        x={x}
                        y={chartH - 10}
                        textAnchor="middle"
                        fontSize="10"
                        fill={isHovered ? '#18181b' : '#71717a'}
                        fontWeight={isHovered ? '700' : '400'}
                      >
                        {formatShortArabicDate(d.date)}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Interaction Funnel Card */}
        <div className="lg:col-span-4 rounded-2xl border border-zinc-200 bg-white p-5 space-y-4 flex flex-col justify-between">
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-zinc-950">
              قمع التفاعل والتحويل
            </h3>

            <div className="space-y-3 text-xs">
              {[
                { label: 'الزوار', value: totals.visitors, color: 'bg-amber-700' },
                {
                  label: 'مشاهدة المنتجات',
                  value: totals.productViews,
                  color: 'bg-blue-600',
                },
                {
                  label: 'إضافة للسلة',
                  value: totals.cartAdds,
                  color: 'bg-emerald-600',
                },
                {
                  label: 'طلبات مؤكدة',
                  value: totals.ordersCount,
                  color: 'bg-red-600',
                },
              ].map((step) => {
                const pct = Math.max(
                  step.value > 0 ? 4 : 0,
                  Math.round((step.value / funnelBase) * 100)
                );
                return (
                  <div key={step.label} className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-medium text-zinc-700">{step.label}</span>
                      <span className="font-bold text-zinc-950 tabular-nums">
                        {step.value.toLocaleString('en-US')}
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-100">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${step.color}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="border-t border-zinc-100 pt-3 grid grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 space-y-0.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800">
                  <MessageCircle className="h-3.5 w-3.5" />
                  واتساب
                </span>
                <p className="text-lg font-bold text-emerald-900 tabular-nums">
                  {totals.whatsappClicks}
                </p>
              </div>
              <div className="rounded-xl border border-violet-200 bg-violet-50/70 p-3 space-y-0.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-violet-800">
                  <MessageSquareText className="h-3.5 w-3.5" />
                  المساعد
                </span>
                <p className="text-lg font-bold text-violet-900 tabular-nums">
                  {totals.aiChats}
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowTable((prev) => !prev)}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-zinc-200 bg-[#FAFAF8] py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100"
          >
            <span>{showTable ? 'إخفاء الجدول اليومي' : 'عرض الأرقام اليومية بالتفصيل'}</span>
            {showTable ? (
              <ChevronUp className="h-4 w-4" />
            ) : (
              <ChevronDown className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Daily Table */}
      {showTable && (
        <div className="overflow-hidden rounded-2xl border border-zinc-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead className="bg-zinc-50 border-b border-zinc-200 text-zinc-600">
                <tr>
                  <th className="py-3 px-4 font-semibold">التاريخ</th>
                  <th className="py-3 px-3 font-semibold">الزوار</th>
                  <th className="py-3 px-3 font-semibold">المشاهدات</th>
                  <th className="py-3 px-3 font-semibold">المنتجات</th>
                  <th className="py-3 px-3 font-semibold">السلة</th>
                  <th className="py-3 px-3 font-semibold">واتساب</th>
                  <th className="py-3 px-3 font-semibold">المساعد</th>
                  <th className="py-3 px-3 font-semibold">الطلبات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 tabular-nums">
                {[...seriesData].reverse().map((row) => (
                  <tr key={row.date} className="hover:bg-zinc-50">
                    <td className="py-2.5 px-4 font-semibold text-zinc-900 whitespace-nowrap">
                      {formatShortArabicDate(row.date)}
                      {row.date === todayKey && (
                        <span className="mr-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                          اليوم
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-bold text-amber-800">{row.visitors}</td>
                    <td className="py-2.5 px-3 text-zinc-800">{row.pageViews}</td>
                    <td className="py-2.5 px-3 text-blue-800">{row.productViews}</td>
                    <td className="py-2.5 px-3 text-emerald-800">{row.cartAdds}</td>
                    <td className="py-2.5 px-3 text-green-800">{row.whatsappClicks}</td>
                    <td className="py-2.5 px-3 text-violet-800">{row.aiChats}</td>
                    <td className="py-2.5 px-3 font-bold text-red-700">{row.ordersCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
