import { ArrowRight, Lock, RefreshCw, ShieldCheck } from 'lucide-react';
import type { NavigateOptions, PageId } from '../types/navigation';

interface PoliciesPageProps {
  onNavigate: (page: PageId, options?: NavigateOptions) => void;
}

export function PoliciesPage({ onNavigate }: PoliciesPageProps) {
  return (
    <div className="mx-auto max-w-[1000px] px-4 sm:px-6 py-10 space-y-10">
      <div className="space-y-2 border-b border-zinc-200 pb-6">
        <p className="text-xs font-medium text-zinc-500">
          الرئيسية / سياسات المتجر والضمان والخصوصية
        </p>
        <h1 className="font-display text-3xl font-bold text-zinc-950 [text-wrap:balance]">
          سياسة الاستبدال والاسترجاع، الضمان المعتمد، والخصوصية
        </h1>
        <p className="max-w-2xl text-sm leading-relaxed text-zinc-600">
          نلتزم في متجر هوم لايت بالوضوح التام في حقوق العميل قبل الشراء وبعد
          التوصيل وفق أحكام جهاز حماية المستهلك.
        </p>
      </div>

      <div className="space-y-6">
        <section className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 border border-amber-200 text-amber-800">
              <RefreshCw className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="font-display text-xl font-bold text-zinc-950">
              1. سياسة الاستبدال والاسترجاع (خلال 14 يوماً)
            </h2>
          </div>

          <ul className="space-y-2.5 text-sm leading-relaxed text-zinc-700 list-disc pr-5">
            <li>
              يحق للعميل طلب استبدال أو استرجاع أي منتج خلال{' '}
              <strong className="text-zinc-950 tabular-nums">14 يوماً</strong>{' '}
              من تاريخ الاستلام الفعلي طالما كان بحالته الأصلية وغلافه الأصلي
              ولم يتم تركيبه أو قص أسلاكه.
            </li>
            <li>
              في حال وجود عيب صناعة أو عدم مطابقة للمواصفات المعلنة، يتم الاستبدال
              أو استرداد المبلغ بالكامل دون تحمل العميل أي مصاريف شحن.
            </li>
            <li>
              في حال رغبة العميل في الإرجاع دون وجود عيب صناعة، تُخصم تكلفة
              الشحن الفعلية ذهاباً وإياباً حسب جدول المحافظة.
            </li>
            <li>
              الأسلاك والكابلات المقصوصة حسب الطلب أو بروفايلات الليد التي تم
              تجهيزها بمقاس خاص لا تُسترجع إلا في حالة وجود عيب فني.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 border border-amber-200 text-amber-800">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="font-display text-xl font-bold text-zinc-950">
              2. شروط الضمان المعتمد وخدمة ما بعد البيع
            </h2>
          </div>

          <ul className="space-y-2.5 text-sm leading-relaxed text-zinc-700 list-disc pr-5">
            <li>
              تتمتع منتجات هوم لايت بضمان فعلي يتراوح بين{' '}
              <strong className="text-zinc-950">سنة إلى 5 سنوات</strong> حسب
              بطاقة المواصفات لكل منتج ضد عيوب الصناعة والمكونات الداخلية.
            </li>
            <li>
              يشمل الضمان صيانة أو استبدال وحدة الإضاءة أو المحول (الترانس) أو
              موتور الجهاز بقطع غيار أصلية مختومة.
            </li>
            <li>
              يُرجى الاحتفاظ برقم الطلب مثل{' '}
              <span className="font-semibold tabular-nums">HL-1042</span> أو
              الفاتورة لتفعيل خدمة الصيانة المنزلية للأجهزة الثقيلة أو الاستبدال
              في الفروع.
            </li>
            <li>
              لا يشمل الضمان الأعطال الناتجة عن الكسر الظاهري أو التركيب الخاطئ
              بجهد كهربائي غير مطابق أو التوصيل المباشر لوحدات 48V دون ترانس.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-zinc-200 bg-white p-6 sm:p-8 space-y-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 border border-amber-200 text-amber-800">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <h2 className="font-display text-xl font-bold text-zinc-950">
              3. سياسة الخصوصية وحماية البيانات
            </h2>
          </div>

          <ul className="space-y-2.5 text-sm leading-relaxed text-zinc-700 list-disc pr-5">
            <li>
              تُستخدم بياناتك (الاسم، رقم الهاتف، العنوان) حصرياً لتجهيز وشحن
              الطلبات والتواصل لتأكيد مواعيد التركيب والمعاينة.
            </li>
            <li>
              لا يتم عرض رقم الهاتف أو العنوان التفصيلي في صفحة تتبع الطلبات
              العامة، وتُحفظ بيانات الحسابات والطلبات وفق قواعد أمان Firebase
              المشفرة.
            </li>
            <li>
              في حال تسجيل الدخول بحساب Google، يمكنك استعراض سجل طلباتك السابقة
              بأمان من صفحة «تواصل معنا وتتبع الطلبات» في أي وقت.
            </li>
          </ul>
        </section>
      </div>

      <div className="flex flex-wrap items-center gap-3 border-t border-zinc-200 pt-6">
        <button
          type="button"
          onClick={() => onNavigate('shop')}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-zinc-900 px-6 py-2.5 text-xs font-semibold text-white hover:bg-amber-700 transition-colors"
        >
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
          <span>العودة لتسوق المنتجات</span>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('contact')}
          className="inline-flex min-h-[44px] items-center rounded-lg border border-zinc-300 bg-white px-6 py-2.5 text-xs font-semibold text-zinc-900 hover:bg-zinc-50 transition-colors"
        >
          تقديم طلب صيانة أو استبدال
        </button>
      </div>
    </div>
  );
}
