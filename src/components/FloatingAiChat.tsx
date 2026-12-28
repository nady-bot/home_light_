import {
  Headset,
  Loader2,
  MessageCircle,
  MessageSquareText,
  Phone,
  RotateCcw,
  Send,
  X,
} from 'lucide-react';
import {
  Fragment,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from 'react';
import {
  buildWhatsAppUrl,
  type BranchInfo,
  type CategoryInfo,
  type HomePackage,
  type Product,
  type ServiceItem,
  type ShippingRate,
  type StoreSettings,
} from '../data/storeData';
import type { User } from '../lib/firebase';
import {
  recordAiReplyInChat,
  recordVisitorMessageInChat,
  subscribeAiChatMessages,
  subscribeAiChatSession,
  type AiChatMessageDoc,
  type AiChatMode,
  type AiChatSender,
} from '../lib/aiChatStore';
import {
  formatDeviceBadgeFromSessionId,
  getCompactDeviceLabel,
  getDeviceChatSessionId,
} from '../lib/deviceIdentity';
import { buildLiveStoreContext } from '../lib/storeContext';
import { trackStoreMetric } from '../lib/siteAnalytics';
import type { NavigateOptions, PageId } from '../types/navigation';

interface FloatingAiChatProps {
  storeSettings: StoreSettings;
  categories: CategoryInfo[];
  products: Product[];
  packages: HomePackage[];
  services: ServiceItem[];
  shippingRates: ShippingRate[];
  branches: BranchInfo[];
  user?: User | null;
  currentPage?: PageId;
  onNavigate: (page: PageId, options?: NavigateOptions) => void;
}

interface LocalMessage {
  id: string;
  sender: AiChatSender;
  senderLabel: string;
  content: string;
  isError?: boolean;
}

const STARTER_PROMPTS = [
  'إيه العروض والخصومات المتاحة؟',
  'رشحلي إضاءة لغرفة المعيشة',
  'تفاصيل الشحن والضمان',
  'عايز أتواصل مع الإدارة',
];

function isSafeInternalPath(href: string): boolean {
  return href.startsWith('/') && !href.startsWith('//') && !href.includes('\\');
}

function isSafeExternalLink(href: string): boolean {
  return (
    href.startsWith('https://wa.me/') ||
    href.startsWith('https://api.whatsapp.com/') ||
    href.startsWith('tel:')
  );
}

function resolveInternalRoute(
  rawPath: string
): { page: PageId; options?: NavigateOptions } | null {
  const [pathname, query = ''] = rawPath.split('?');
  const path = pathname.replace(/\/+$/, '') || '/';
  const params = new URLSearchParams(query);
  const q = params.get('q') ?? undefined;

  if (path === '/') return { page: 'home' };
  if (path === '/shop') return { page: 'shop', options: { category: 'all', searchQuery: q ?? '' } };
  if (path.startsWith('/shop/')) {
    const category = decodeURIComponent(path.slice('/shop/'.length));
    return { page: 'shop', options: { category: category || 'all', searchQuery: q ?? '' } };
  }
  if (path.startsWith('/product/')) {
    const productId = decodeURIComponent(path.slice('/product/'.length));
    if (productId) return { page: 'product', options: { productId } };
  }
  if (path === '/packages') return { page: 'packages' };
  if (path === '/services') return { page: 'services' };
  if (path === '/orders' || path === '/contact') return { page: 'contact' };
  if (path === '/checkout') return { page: 'checkout' };
  if (path === '/policies') return { page: 'policies' };
  if (path === '/calculator') return { page: 'calculator' };
  return null;
}

function renderBoldText(text: string, keyPrefix: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={`${keyPrefix}-b-${idx}`} className="font-semibold text-zinc-950">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <Fragment key={`${keyPrefix}-t-${idx}`}>{part}</Fragment>;
  });
}

function renderSafeMessageContent(
  content: string,
  onInternalNavigate: (href: string) => void
): ReactNode {
  const lines = content.split('\n');
  const tokenRegex =
    /(\[[^\]]+\]\([^)\s]+\)|https:\/\/wa\.me\/[^\s)]+|tel:[+\d]+)/g;

  return (
    <div className="space-y-1.5 text-[13px] leading-relaxed break-words">
      {lines.map((line, lineIdx) => {
        if (!line.trim()) {
          return <div key={`ln-${lineIdx}`} className="h-1" />;
        }

        const segments: ReactNode[] = [];
        let lastIndex = 0;
        let match: RegExpExecArray | null;
        tokenRegex.lastIndex = 0;

        while ((match = tokenRegex.exec(line)) !== null) {
          if (match.index > lastIndex) {
            segments.push(
              ...renderBoldText(
                line.slice(lastIndex, match.index),
                `l${lineIdx}-p${lastIndex}`
              )
            );
          }

          const token = match[0];
          const mdMatch = token.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);

          if (mdMatch) {
            const label = mdMatch[1];
            const href = mdMatch[2];
            if (isSafeInternalPath(href)) {
              segments.push(
                <button
                  key={`l${lineIdx}-m${match.index}`}
                  type="button"
                  onClick={() => onInternalNavigate(href)}
                  className="inline font-semibold text-amber-800 underline decoration-amber-700/50 underline-offset-2 hover:text-amber-900"
                >
                  {label}
                </button>
              );
            } else if (isSafeExternalLink(href)) {
              const isWa = href.includes('wa.me') || href.includes('whatsapp.com');
              segments.push(
                <a
                  key={`l${lineIdx}-e${match.index}`}
                  href={href}
                  target={isWa ? '_blank' : undefined}
                  rel={isWa ? 'noopener noreferrer' : undefined}
                  className={`inline font-semibold underline underline-offset-2 ${
                    isWa
                      ? 'text-emerald-700 decoration-emerald-600/50 hover:text-emerald-800'
                      : 'text-amber-800 decoration-amber-700/50 hover:text-amber-900'
                  }`}
                >
                  {label}
                </a>
              );
            } else {
              segments.push(
                <Fragment key={`l${lineIdx}-x${match.index}`}>{label}</Fragment>
              );
            }
          } else if (isSafeExternalLink(token)) {
            const isWa = token.includes('wa.me');
            segments.push(
              <a
                key={`l${lineIdx}-u${match.index}`}
                href={token}
                target={isWa ? '_blank' : undefined}
                rel={isWa ? 'noopener noreferrer' : undefined}
                dir="ltr"
                className={`inline font-semibold underline underline-offset-2 ${
                  isWa
                    ? 'text-emerald-700 decoration-emerald-600/50 hover:text-emerald-800'
                    : 'text-amber-800 decoration-amber-700/50 hover:text-amber-900'
                }`}
              >
                {isWa ? 'تواصل عبر واتساب' : token.replace(/^tel:/, '')}
              </a>
            );
          }

          lastIndex = match.index + token.length;
        }

        if (lastIndex < line.length) {
          segments.push(
            ...renderBoldText(line.slice(lastIndex), `l${lineIdx}-end`)
          );
        }

        return <p key={`ln-${lineIdx}`}>{segments}</p>;
      })}
    </div>
  );
}

export function FloatingAiChat({
  storeSettings,
  categories,
  products,
  packages,
  services,
  shippingRates,
  branches,
  user,
  currentPage = 'home',
  onNavigate,
}: FloatingAiChatProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [sessionId, setSessionId] = useState<string>(() =>
    getDeviceChatSessionId()
  );
  const [sessionMode, setSessionMode] = useState<AiChatMode>('ai');
  const [remoteMessages, setRemoteMessages] = useState<AiChatMessageDoc[]>([]);
  const [localFallback, setLocalFallback] = useState<LocalMessage[]>([]);
  const [hasNewAdminReply, setHasNewAdminReply] = useState(false);
  const lastAdminCountRef = useRef(0);
  const notifiedFirstMessageRef = useRef(false);
  const lastNotifiedErrorRef = useRef('');

  const messagesContainerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const welcomeMessage: LocalMessage = {
    id: 'welcome',
    sender: 'ai',
    senderLabel: `مساعد ${storeSettings.storeName}`,
    content: `أهلاً بك في ${storeSettings.storeName}! أنا المساعد الذكي للمتجر، أقدر أساعدك في البحث عن المنتجات والأسعار والعروض أو خدمات التركيب والشحن، أو أوصّلك بالإدارة مباشرة.`,
  };

  const whatsappUrl = buildWhatsAppUrl(
    storeSettings.whatsappNumber,
    `مرحباً ${storeSettings.storeName}، أرغب في التواصل مع الإدارة.`
  );
  const cleanPhoneHref = `tel:${storeSettings.phonePrimary.replace(/[^+\d]/g, '')}`;

  // Subscribe live to this visitor's Firestore session (for real-time admin takeover & replies)
  useEffect(() => {
    if (!sessionId) {
      setRemoteMessages([]);
      setSessionMode('ai');
      lastAdminCountRef.current = 0;
      return;
    }

    const unsubSession = subscribeAiChatSession(
      sessionId,
      (sess) => {
        if (!sess) return;
        setSessionMode(sess.mode);
      },
      () => {
        // Non-fatal fallback
      }
    );

    const unsubMessages = subscribeAiChatMessages(
      sessionId,
      (docs) => {
        setRemoteMessages(docs);
        const adminCount = docs.filter((m) => m.sender === 'admin').length;
        if (adminCount > lastAdminCountRef.current && !isOpen) {
          setHasNewAdminReply(true);
        }
        lastAdminCountRef.current = adminCount;
      },
      () => {
        // Non-fatal fallback
      }
    );

    return () => {
      unsubSession();
      unsubMessages();
    };
  }, [sessionId, isOpen]);

  const displayMessages: LocalMessage[] = [
    welcomeMessage,
    ...(remoteMessages.length > 0
      ? remoteMessages.map((m) => ({
          id: m.id,
          sender: m.sender,
          senderLabel:
            m.senderLabel ||
            (m.sender === 'admin'
              ? `إدارة ${storeSettings.storeName}`
              : m.sender === 'ai'
                ? `مساعد ${storeSettings.storeName}`
                : 'أنت'),
          content: m.content,
          isError: m.isError,
        }))
      : localFallback),
  ];

  // Full-screen mobile viewport handling via visualViewport so the sheet adapts cleanly to iOS/Android keyboards
  const [mobileViewport, setMobileViewport] = useState<{
    height: number;
    offsetTop: number;
    keyboardOpen: boolean;
  } | null>(null);
  const baselineHeightRef = useRef<number>(0);

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    const el = messagesContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
  };

  useEffect(() => {
    if (!isOpen || typeof window === 'undefined') {
      setMobileViewport(null);
      baselineHeightRef.current = 0;
      return;
    }

    const isMobile = () => window.innerWidth < 640;
    const prevOverflow = document.body.style.overflow;
    if (isMobile()) {
      document.body.style.overflow = 'hidden';
    }

    const updateViewport = () => {
      if (!isMobile()) {
        setMobileViewport(null);
        return;
      }

      const vv = window.visualViewport;
      const visibleHeight = vv ? Math.round(vv.height) : window.innerHeight;
      const offsetTop = vv ? Math.round(vv.offsetTop) : 0;

      if (baselineHeightRef.current === 0 || visibleHeight > baselineHeightRef.current) {
        baselineHeightRef.current = Math.max(window.innerHeight, visibleHeight);
      }

      const keyboardOpen = baselineHeightRef.current - visibleHeight > 120;
      setMobileViewport({
        height: visibleHeight,
        offsetTop,
        keyboardOpen,
      });
    };

    updateViewport();
    window.addEventListener('resize', updateViewport);
    window.visualViewport?.addEventListener('resize', updateViewport);
    window.visualViewport?.addEventListener('scroll', updateViewport);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('resize', updateViewport);
      window.visualViewport?.removeEventListener('resize', updateViewport);
      window.visualViewport?.removeEventListener('scroll', updateViewport);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setHasNewAdminReply(false);
      scrollToBottom('smooth');
      // Auto-focus only on desktop so mobile keyboard does not immediately jump up
      if (typeof window !== 'undefined' && window.innerWidth >= 640) {
        window.setTimeout(() => inputRef.current?.focus(), 120);
      }
    }
  }, [isOpen, displayMessages.length, loading]);

  useEffect(() => {
    if (isOpen && mobileViewport?.keyboardOpen) {
      scrollToBottom('auto');
    }
  }, [isOpen, mobileViewport?.height, mobileViewport?.keyboardOpen]);

  const handleInternalNavigate = (href: string) => {
    const resolved = resolveInternalRoute(href);
    if (!resolved) return;
    onNavigate(resolved.page, resolved.options);
    if (typeof window !== 'undefined' && window.innerWidth < 640) {
      setIsOpen(false);
    }
  };

  const ensureSessionId = (): string => {
    const stableId = getDeviceChatSessionId();
    if (sessionId !== stableId) {
      setSessionId(stableId);
    }
    return stableId;
  };

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || loading) return;

    const activeSessionId = ensureSessionId();
    const deviceBadge = formatDeviceBadgeFromSessionId(activeSessionId);
    const deviceLabel = getCompactDeviceLabel();
    const visitorName =
      user?.displayName?.trim() ||
      (user?.email
        ? user.email.split('@')[0]
        : `زائر (${deviceLabel} · ${deviceBadge})`);
    const pageLabel =
      typeof window !== 'undefined'
        ? `${window.location.pathname}`
        : `/${currentPage}`;

    setInput('');
    setLoading(true);

    // Build history before adding optimistic local message
    const historyForApi = displayMessages
      .filter((m) => !m.isError && m.id !== 'welcome')
      .slice(-8)
      .map((m) => ({
        role: m.sender === 'user' ? ('user' as const) : ('assistant' as const),
        content: m.content,
      }));
    historyForApi.push({ role: 'user', content: text });

    // Local fallback update in case Firestore snapshot is delayed
    if (remoteMessages.length === 0) {
      setLocalFallback((prev) => [
        ...prev,
        {
          id: `local-u-${Date.now()}`,
          sender: 'user',
          senderLabel: visitorName,
          content: text,
        },
      ]);
    }

    const isFirstVisitorMessage =
      !notifiedFirstMessageRef.current &&
      remoteMessages.filter((m) => m.sender === 'user').length === 0 &&
      localFallback.filter((m) => m.sender === 'user').length === 0;
    if (isFirstVisitorMessage) {
      notifiedFirstMessageRef.current = true;
      void fetch('/api/notify-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'chat',
          title: `زائر جديد بدأ محادثة (${deviceBadge})`,
          lines: [
            `الزائر: ${visitorName}`,
            `الصفحة: ${pageLabel}`,
            `الرسالة: ${text.slice(0, 180)}`,
          ],
        }),
      }).catch(() => {});
    }

    try {
      trackStoreMetric('aiChats');
      // Save visitor message in Firestore for live Admin monitoring
      await recordVisitorMessageInChat({
        sessionId: activeSessionId,
        visitorName,
        visitorEmail: user?.email ?? '',
        visitorUid: user?.uid ?? '',
        currentPage: pageLabel,
        content: text,
      });
    } catch (err) {
      console.warn('AI chat log warning:', err);
    }

    // If Admin took over this chat, do NOT call Groq so human admin replies cleanly
    if (sessionMode === 'admin') {
      setLoading(false);
      return;
    }

    try {
      const compactContext = buildLiveStoreContext({
        storeSettings,
        categories,
        products,
        packages,
        services,
        shippingRates,
        branches,
        userQuery: text,
      });

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: historyForApi,
          context: compactContext,
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        reply?: string;
        error?: string;
        model?: string;
        reason?: string;
        detail?: string;
      };

      if (!res.ok || !data.reply) {
        const errText =
          data.error ||
          'تعذر الحصول على رد من المساعد الذكي حالياً، تم تسجيل رسالتك وسترد عليك الإدارة قريباً أو تواصل معنا عبر واتساب.';
        const diagnosticNote = [data.reason, data.detail]
          .filter(Boolean)
          .join(': ')
          .slice(0, 240);

        if (remoteMessages.length === 0) {
          setLocalFallback((prev) => [
            ...prev,
            {
              id: `local-e-${Date.now()}`,
              sender: 'ai',
              senderLabel: `مساعد ${storeSettings.storeName}`,
              content: errText,
              isError: true,
            },
          ]);
        }

        const errSig = diagnosticNote || errText.slice(0, 80);
        if (lastNotifiedErrorRef.current !== errSig) {
          lastNotifiedErrorRef.current = errSig;
          void fetch('/api/notify-order', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              type: 'ai_error',
              title: `خطأ رد المساعد الذكي (${deviceBadge})`,
              lines: [
                `السبب: ${errSig.slice(0, 180)}`,
                `رسالة الزائر: ${text.slice(0, 140)}`,
              ],
            }),
          }).catch(() => {});
        }

        await recordAiReplyInChat({
          sessionId: activeSessionId,
          content: errText,
          model: data.model || 'error',
          isError: true,
          aiError: diagnosticNote || errText,
        }).catch(() => {});
        return;
      }

      if (remoteMessages.length === 0) {
        setLocalFallback((prev) => [
          ...prev,
          {
            id: `local-a-${Date.now()}`,
            sender: 'ai',
            senderLabel: `مساعد ${storeSettings.storeName}`,
            content: data.reply as string,
          },
        ]);
      }

      await recordAiReplyInChat({
        sessionId: activeSessionId,
        content: data.reply,
        model: data.model || 'groq',
        isError: false,
      }).catch(() => {});
    } catch {
      const netErr =
        'حدث مشكلة في الاتصال بالشبكة. يمكنك التواصل مع الإدارة مباشرة عبر الأرقام بالأسفل أو واتساب.';
      if (remoteMessages.length === 0) {
        setLocalFallback((prev) => [
          ...prev,
          {
            id: `local-e-${Date.now()}`,
            sender: 'ai',
            senderLabel: `مساعد ${storeSettings.storeName}`,
            content: netErr,
            isError: true,
          },
        ]);
      }
      await recordAiReplyInChat({
        sessionId: activeSessionId,
        content: netErr,
        model: 'network-error',
        isError: true,
        aiError: 'network_error',
      }).catch(() => {});
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  const handleResetChat = () => {
    // Keep the exact same device-linked session so returning messages stay in one thread for Admin
    setLocalFallback([]);
    setInput('');
    scrollToBottom('smooth');
  };

  return (
    <>
      {isOpen && (
        <section
          aria-label={`مساعد ${storeSettings.storeName} الذكي`}
          style={
            mobileViewport
              ? {
                  height: `${mobileViewport.height}px`,
                  top: `${mobileViewport.offsetTop}px`,
                }
              : undefined
          }
          className="fixed inset-x-0 top-0 bottom-0 z-50 flex flex-col overflow-hidden bg-white sm:inset-auto sm:bottom-20 sm:right-5 sm:z-40 sm:h-[500px] sm:max-h-[calc(100vh-7rem)] sm:w-[375px] sm:rounded-2xl sm:border sm:border-zinc-200 sm:shadow-2xl"
        >
          {/* Header */}
          <div className="shrink-0 flex items-center justify-between gap-3 bg-zinc-900 px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:pt-3 text-white">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white ${
                  sessionMode === 'admin' ? 'bg-emerald-600' : 'bg-amber-700'
                }`}
              >
                {sessionMode === 'admin' ? (
                  <Headset className="h-4.5 w-4.5" aria-hidden="true" />
                ) : (
                  <MessageSquareText className="h-4.5 w-4.5" aria-hidden="true" />
                )}
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold leading-tight">
                  {sessionMode === 'admin'
                    ? `إدارة ${storeSettings.storeName} (مباشر)`
                    : `مساعد ${storeSettings.storeName}`}
                </h2>
                <p className="truncate text-[11px] text-zinc-300">
                  {sessionMode === 'admin'
                    ? 'أنت الآن تتحدث مباشرة مع فريق المتجر'
                    : 'إجابات فورية عن المنتجات والخدمات'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={handleResetChat}
                aria-label="بدء محادثة جديدة"
                title="محادثة جديدة"
                className="inline-flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="إغلاق المحادثة"
                className="inline-flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-zinc-300 transition-colors hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-5 w-5 sm:h-4 sm:w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {sessionMode === 'admin' && (
            <div className="border-b border-emerald-200 bg-emerald-50 px-3.5 py-1.5 text-[11px] font-semibold text-emerald-900">
              انضم أحد مسؤولي المتجر للمحادثة وسيتم الرد عليك مباشرة هنا.
            </div>
          )}

          {sessionMode === 'closed' && (
            <div className="border-b border-zinc-200 bg-zinc-100 px-3.5 py-1.5 text-[11px] font-medium text-zinc-700">
              تم إغلاق هذه المحادثة من قبل الإدارة. يمكنك بدء محادثة جديدة بالأعلى.
            </div>
          )}

          {/* Messages */}
          <div
            ref={messagesContainerRef}
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-[#FAFAF8] p-3.5 sm:p-4 space-y-3"
          >
            {displayMessages.map((msg) => {
              const isUser = msg.sender === 'user';
              const isAdminReply = msg.sender === 'admin';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-start' : 'items-end'}`}
                >
                  {isAdminReply && (
                    <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                      <Headset className="h-3 w-3" aria-hidden="true" />
                      {msg.senderLabel || `إدارة ${storeSettings.storeName}`}
                    </span>
                  )}
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 shadow-xs ${
                      isUser
                        ? 'bg-zinc-900 text-white rounded-br-md'
                        : isAdminReply
                          ? 'border border-emerald-300 bg-emerald-50 text-emerald-950 rounded-bl-md'
                          : msg.isError
                            ? 'border border-red-200 bg-red-50 text-red-900 rounded-bl-md'
                            : 'border border-zinc-200 bg-white text-zinc-800 rounded-bl-md'
                    }`}
                  >
                    {isUser ? (
                      <p className="text-[13px] leading-relaxed whitespace-pre-wrap">
                        {msg.content}
                      </p>
                    ) : (
                      renderSafeMessageContent(msg.content, handleInternalNavigate)
                    )}
                  </div>
                </div>
              );
            })}

            {displayMessages.length === 1 && !loading && (
              <div className="pt-1 flex flex-wrap gap-1.5">
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void sendMessage(prompt)}
                    className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-[11px] font-medium text-zinc-700 transition-colors hover:border-amber-700 hover:bg-amber-50 hover:text-amber-900"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {loading && sessionMode !== 'admin' && (
              <div className="flex justify-end">
                <div className="inline-flex items-center gap-2 rounded-2xl rounded-bl-md border border-zinc-200 bg-white px-3.5 py-2.5 text-xs text-zinc-600 shadow-xs">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-amber-700" aria-hidden="true" />
                  <span>جارٍ البحث في بيانات المتجر...</span>
                </div>
              </div>
            )}

          </div>

          {/* Direct Contact Bar */}
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-200 bg-zinc-50 px-3 py-1.5 text-[11px] text-zinc-600">
            <span className="whitespace-nowrap">تحتاج مساعدة من الإدارة؟</span>
            <div className="flex items-center gap-1.5 shrink-0">
              <a
                href={cleanPhoneHref}
                className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1.5 sm:px-2 sm:py-1 font-semibold text-zinc-800 hover:bg-zinc-100"
              >
                <Phone className="h-3 w-3 text-amber-700" aria-hidden="true" />
                <span dir="ltr">{storeSettings.phonePrimary}</span>
              </a>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackStoreMetric('whatsappClicks')}
                className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 sm:px-2 sm:py-1 font-semibold text-emerald-800 hover:bg-emerald-100"
              >
                <MessageCircle className="h-3 w-3" aria-hidden="true" />
                <span>واتساب</span>
              </a>
            </div>
          </div>

          {/* Input Form */}
          <form
            onSubmit={handleSubmit}
            className={`shrink-0 flex items-center gap-2 border-t border-zinc-200 bg-white p-2.5 ${
              mobileViewport?.keyboardOpen
                ? 'pb-2.5'
                : 'pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:pb-2.5'
            }`}
          >
            <input
              ref={inputRef}
              type="text"
              enterKeyHint="send"
              autoComplete="off"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onFocus={() => {
                window.setTimeout(() => scrollToBottom('smooth'), 250);
              }}
              placeholder={
                sessionMode === 'admin'
                  ? 'اكتب ردك لإدارة هوم لايت...'
                  : sessionMode === 'closed'
                    ? 'ابدأ محادثة جديدة من الأعلى'
                    : 'اسأل عن منتج، سعر، عرض، أو خدمة...'
              }
              maxLength={800}
              disabled={loading || sessionMode === 'closed'}
              aria-label="اكتب سؤالك للمساعد الذكي"
              className="h-11 sm:h-10 flex-1 min-w-0 rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-base sm:text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-amber-700 focus:outline-none disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={loading || sessionMode === 'closed' || !input.trim()}
              aria-label="إرسال الرسالة"
              className="inline-flex h-11 w-11 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-lg bg-zinc-900 text-white transition-colors hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-4 w-4 -scale-x-100" aria-hidden="true" />
            </button>
          </form>
        </section>
      )}

      {/* Floating Right Launcher Button (sits above mobile bottom nav; hidden on mobile when chat sheet is open) */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'إغلاق المساعد الذكي' : 'افتح المساعد الذكي'}
        title={`مساعد ${storeSettings.storeName} الذكي`}
        className={`fixed bottom-[calc(74px+env(safe-area-inset-bottom))] sm:bottom-5 right-4 sm:right-5 z-30 h-12 w-12 items-center justify-center rounded-full shadow-lg transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 focus-visible:ring-offset-2 ${
          isOpen ? 'hidden sm:inline-flex' : 'inline-flex'
        } ${
          isOpen
            ? 'bg-amber-700 text-white hover:bg-amber-800'
            : sessionMode === 'admin'
              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
              : 'bg-zinc-900 text-white hover:bg-amber-700'
        }`}
      >
        {hasNewAdminReply && !isOpen && (
          <span className="absolute -top-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-emerald-500 animate-pulse" />
        )}
        {isOpen ? (
          <X className="h-5 w-5 shrink-0" aria-hidden="true" />
        ) : sessionMode === 'admin' ? (
          <Headset className="h-5 w-5 shrink-0" aria-hidden="true" />
        ) : (
          <MessageSquareText className="h-5 w-5 shrink-0" aria-hidden="true" />
        )}
      </button>
    </>
  );
}
