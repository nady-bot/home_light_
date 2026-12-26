import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'حدث خطأ غير متوقع في الاتصال بقاعدة البيانات.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendlyMsg = 'حدث خطأ غير متوقع أثناء تحميل الصفحة. يرجى إعادة التحميل.';
      try {
        const parsed = JSON.parse(this.state.message) as {
          error?: string;
          operationType?: string;
        };
        if (parsed?.error) {
          friendlyMsg = `خطأ في قاعدة البيانات (${parsed.operationType ?? 'read'}): ${parsed.error}`;
        }
      } catch {
        // non-JSON error message
      }

      return (
        <div
          dir="rtl"
          className="min-h-screen flex items-center justify-center bg-[#FAFAF8] px-4 text-zinc-900"
        >
          <div className="max-w-md w-full rounded-2xl border border-zinc-200 bg-white p-8 text-center space-y-4">
            <h1 className="font-display text-xl font-bold text-zinc-950">
              تنبيه في تشغيل النظام
            </h1>
            <p className="text-sm leading-relaxed text-zinc-600">{friendlyMsg}</p>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, message: '' })}
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-zinc-300 bg-white px-5 py-2.5 text-sm font-semibold text-zinc-800 hover:bg-zinc-50 transition-colors"
              >
                إعادة المحاولة
              </button>
              <button
                type="button"
                onClick={() => {
                  if (typeof window !== 'undefined') window.location.reload();
                }}
                className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-amber-700 transition-colors"
              >
                تحديث الصفحة
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
