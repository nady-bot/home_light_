import { Download, PlusSquare, Share, X } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'menu' | 'banner';
  className?: string;
}

export function PWAInstallButton({
  variant = 'compact',
  className = '',
}: PWAInstallButtonProps) {
  const {
    canInstall,
    canPromptNative,
    isDismissed,
    promptInstall,
    dismiss,
  } = usePWAInstall();
  const [showIOSModal, setShowIOSModal] = useState(false);

  if (!canInstall) return null;
  if (variant === 'banner' && isDismissed) return null;

  const handleClick = async () => {
    if (canPromptNative) {
      await promptInstall();
    } else {
      setShowIOSModal(true);
    }
  };

  return (
    <>
      {variant === 'banner' ? (
        <div
          className={`flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/90 px-3.5 py-2.5 text-xs text-amber-950 ${className}`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/pwa-192x192.png"
              alt="هوم لايت"
              className="h-9 w-9 shrink-0 rounded-lg border border-zinc-200"
            />
            <div className="min-w-0">
              <p className="font-bold text-zinc-950 truncate">
                ثبّت تطبيق هوم لايت
              </p>
              <p className="text-[11px] text-zinc-600 truncate">
                فتح أسرع من شاشة هاتفك دون متجر
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => void handleClick()}
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-zinc-900 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-amber-700 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>تثبيت</span>
            </button>
            <button
              type="button"
              onClick={dismiss}
              aria-label="إخفاء رسالة التثبيت"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-zinc-500 hover:bg-amber-100"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      ) : variant === 'menu' ? (
        <button
          type="button"
          onClick={() => void handleClick()}
          className={`flex w-full min-h-[44px] items-center gap-2 rounded-lg bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100 transition-colors ${className}`}
        >
          <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>تثبيت تطبيق هوم لايت على هاتفك</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0 ${className}`}
        >
          <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>تثبيت التطبيق</span>
        </button>
      )}

      {showIOSModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          onClick={() => setShowIOSModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="تثبيت تطبيق هوم لايت على آيفون"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-zinc-200 bg-white p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-zinc-100 pb-3">
              <div className="flex items-center gap-2.5">
                <img
                  src="/apple-touch-icon.png"
                  alt="هوم لايت"
                  className="h-10 w-10 rounded-xl border border-zinc-200"
                />
                <div>
                  <h2 className="font-display text-base font-bold text-zinc-950">
                    تثبيت هوم لايت على iPhone
                  </h2>
                  <p className="text-[11px] text-zinc-500">في خطوتين بسيطتين</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSModal(false)}
                aria-label="إغلاق"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <ol className="space-y-3 text-xs leading-relaxed text-zinc-700">
              <li className="flex items-start gap-2.5">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-900 font-bold">
                  1
                </span>
                <span className="flex-1">
                  اضغط على زر المشاركة{' '}
                  <Share
                    className="inline h-3.5 w-3.5 text-zinc-900 mx-0.5"
                    aria-hidden="true"
                  />{' '}
                  في شريط Safari أسفل الشاشة.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-100 text-amber-900 font-bold">
                  2
                </span>
                <span className="flex-1">
                  مرّر للأسفل واختر{' '}
                  <strong className="text-zinc-950">
                    إضافة إلى الشاشة الرئيسية
                  </strong>{' '}
                  <PlusSquare
                    className="inline h-3.5 w-3.5 text-zinc-900 mx-0.5"
                    aria-hidden="true"
                  />{' '}
                  ثم اضغط <strong className="text-zinc-950">إضافة</strong>.
                </span>
              </li>
            </ol>

            <button
              type="button"
              onClick={() => setShowIOSModal(false)}
              className="w-full min-h-[42px] rounded-lg bg-zinc-900 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-700"
            >
              فهمت
            </button>
          </div>
        </div>
      )}
    </>
  );
}
