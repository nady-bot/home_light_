import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  Headset,
  Loader2,
  MessageCircle,
  MessageSquareText,
  Phone,
  RefreshCw,
  Search,
  Send,
  Smartphone,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { buildWhatsAppUrl } from '../data/storeData';
import {
  deleteAiChatSession,
  markAiChatAsRead,
  sendAdminReplyInChat,
  subscribeAiChatMessages,
  updateAiChatMode,
  type AiChatMessageDoc,
  type AiChatMode,
  type AiChatSession,
} from '../lib/aiChatStore';
import { formatDeviceBadgeFromSessionId } from '../lib/deviceIdentity';

interface FloatingAdminChatProps {
  sessions: AiChatSession[];
  storeName: string;
  adminLabel: string;
}

interface GroqHealthResponse {
  ok: boolean;
  configured: boolean;
  configuredModel: string;
  recommendedModel: string;
  lastDiagnostics: {
    errorCode?: string;
    reason?: string;
  } | null;
}

type FilterMode = 'all' | 'unread' | 'admin' | 'error';

export function FloatingAdminChat({
  sessions,
  storeName,
  adminLabel,
}: FloatingAdminChatProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState<'list' | 'thread'>('list');
  const [selectedId, setSelectedId] = useState<string>('');
  const [messages, setMessages] = useState<AiChatMessageDoc[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [pauseAiOnReply, setPauseAiOnReply] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [health, setHealth] = useState<GroqHealthResponse | null>(null);
  const [checkingHealth, setCheckingHealth] = useState(false);
  const [mobileViewport, setMobileViewport] = useState<{
    height: number;
    offsetTop: number;
    keyboardOpen: boolean;
  } | null>(null);
  const baselineHeightRef = useRef<number>(0);

  const messagesContainerRef = useRef<HTMLDivElement | null>(null);

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    const el = messagesContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior });
  };

  const totalUnread = useMemo(
    () => sessions.reduce((sum, s) => sum + s.unreadForAdmin, 0),
    [sessions]
  );
  const errorCount = useMemo(
    () => sessions.filter((s) => Boolean(s.aiError)).length,
    [sessions]
  );

  const selectedSession = useMemo(
    () => sessions.find((s) => s.id === selectedId) ?? null,
    [sessions, selectedId]
  );

  const fetchHealth = async () => {
    setCheckingHealth(true);
    try {
      const res = await fetch('/api/chat', { method: 'GET' });
      if (res.ok) {
        setHealth((await res.json()) as GroqHealthResponse);
      }
    } catch {
      // ignore
    } finally {
      setCheckingHealth(false);
    }
  };

  useEffect(() => {
    if (isOpen && !health) {
      void fetchHealth();
    }
  }, [isOpen, health]);

  // Dynamic mobile viewport handling for Messenger/Android/iOS keyboards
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
      setMobileViewport({
        height: visibleHeight,
        offsetTop,
        keyboardOpen: baselineHeightRef.current - visibleHeight > 120,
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
    if (!isOpen || !selectedId || view !== 'thread') {
      return;
    }
    setLoadingMsgs(true);
    const unsub = subscribeAiChatMessages(
      selectedId,
      (docs) => {
        setMessages(docs);
        setLoadingMsgs(false);
      },
      () => setLoadingMsgs(false)
    );
    return unsub;
  }, [isOpen, selectedId, view]);

  useEffect(() => {
    if (isOpen && view === 'thread' && selectedSession && selectedSession.unreadForAdmin > 0) {
      void markAiChatAsRead(selectedSession.id);
    }
  }, [isOpen, view, selectedSession?.id, selectedSession?.unreadForAdmin]);

  useEffect(() => {
    if (view === 'thread') {
      scrollToBottom('smooth');
    }
  }, [messages.length, view, selectedId]);

  useEffect(() => {
    if (isOpen && view === 'thread' && mobileViewport?.keyboardOpen) {
      scrollToBottom('auto');
    }
  }, [isOpen, view, mobileViewport?.height, mobileViewport?.keyboardOpen]);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessions.filter((s) => {
      if (filterMode === 'unread' && s.unreadForAdmin <= 0) return false;
      if (filterMode === 'admin' && s.mode !== 'admin') return false;
      if (filterMode === 'error' && !s.aiError) return false;
      if (q) {
        const badge = formatDeviceBadgeFromSessionId(s.id).toLowerCase();
        const hay = `${s.visitorName} ${s.visitorEmail} ${s.visitorPhone} ${s.lastMessage} ${badge}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sessions, searchQuery, filterMode]);

  const openThread = (sessionId: string) => {
    setSelectedId(sessionId);
    setConfirmDeleteId(null);
    setView('thread');
  };

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedSession || !replyText.trim() || sending) return;
    setSending(true);
    try {
      await sendAdminReplyInChat({
        sessionId: selectedSession.id,
        content: replyText.trim(),
        adminLabel,
        takeOverMode: pauseAiOnReply,
      });
      setReplyText('');
    } finally {
      setSending(false);
    }
  };

  const handleMode = async (mode: AiChatMode) => {
    if (!selectedSession) return;
    await updateAiChatMode(selectedSession.id, mode);
  };

  const handleDelete = async (id: string) => {
    await deleteAiChatSession(id);
    setConfirmDeleteId(null);
    setSelectedId('');
    setView('list');
  };

  return (
    <>
      {isOpen && (
        <section
          aria-label="صندوق محادثات العملاء المباشر"
          style={
            mobileViewport
              ? {
                  height: `${mobileViewport.height}px`,
                  top: `${mobileViewport.offsetTop}px`,
                }
              : undefined
          }
          className="fixed inset-x-0 top-0 bottom-0 z-50 flex flex-col overflow-hidden bg-white sm:inset-auto sm:bottom-20 sm:right-5 sm:z-40 sm:h-[580px] sm:max-h-[calc(100vh-7rem)] sm:w-[400px] sm:rounded-2xl sm:border sm:border-zinc-200 sm:shadow-2xl"
        >
          {/* Header */}
          <div className="shrink-0 flex items-center justify-between gap-2 bg-zinc-900 px-3.5 py-3 text-white pt-[max(0.75rem,env(safe-area-inset-top))] sm:pt-3">
            <div className="flex items-center gap-2 min-w-0">
              {view === 'thread' && selectedSession ? (
                <button
                  type="button"
                  onClick={() => setView('list')}
                  aria-label="العودة لقائمة المحادثات"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-zinc-800 text-white hover:bg-zinc-700"
                >
                  <ArrowRight className="h-4.5 w-4.5" aria-hidden="true" />
                </button>
              ) : (
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white">
                  <Headset className="h-4.5 w-4.5" aria-hidden="true" />
                </span>
              )}

              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold leading-tight">
                  {view === 'thread' && selectedSession
                    ? selectedSession.visitorName
                    : `محادثات العملاء (${sessions.length})`}
                </h2>
                <p className="truncate text-[11px] text-zinc-300 flex items-center gap-1.5">
                  {view === 'thread' && selectedSession ? (
                    <>
                      <span className="font-mono" dir="ltr">
                        {formatDeviceBadgeFromSessionId(selectedSession.id)}
                      </span>
                      <span>·</span>
                      <span>
                        {selectedSession.mode === 'admin'
                          ? 'رد الإدارة مباشر'
                          : selectedSession.mode === 'closed'
                            ? 'مغلقة'
                            : 'المساعد الذكي'}
                      </span>
                    </>
                  ) : (
                    <span>
                      {totalUnread > 0
                        ? `${totalUnread} رسالة غير مقروءة`
                        : 'كل المحادثات مربوطة بمعرّف الجهاز'}
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {view === 'list' && (
                <button
                  type="button"
                  onClick={() => void fetchHealth()}
                  aria-label="فحص حالة المساعد"
                  title="فحص حالة Groq"
                  className="inline-flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-zinc-300 hover:bg-zinc-800 hover:text-white"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${checkingHealth ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="إغلاق صندوق المحادثات"
                className="inline-flex h-9 w-9 sm:h-8 sm:w-8 items-center justify-center rounded-lg text-zinc-300 hover:bg-zinc-800 hover:text-white"
              >
                <X className="h-5 w-5 sm:h-4.5 sm:w-4.5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {view === 'list' ? (
            <>
              {/* Compact Groq Status Strip */}
              {health && (
                <div
                  className={`shrink-0 flex items-center justify-between gap-2 px-3.5 py-1.5 text-[11px] font-medium border-b ${
                    !health.configured
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : health.ok
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                        : 'bg-red-50 border-red-200 text-red-900'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5 truncate">
                    {health.ok ? (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                    ) : (
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                    )}
                    <span className="truncate">
                      {!health.configured
                        ? 'GROQ_API_KEY غير مضاف'
                        : health.ok
                          ? `Groq متصل (${health.recommendedModel})`
                          : `خطأ Groq: ${health.lastDiagnostics?.errorCode || 'error'}`}
                    </span>
                  </span>
                </div>
              )}

              {/* Search & Filter */}
              <div className="shrink-0 p-3 border-b border-zinc-200 bg-white space-y-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="بحث بالاسم، الهاتف، أو معرّف الجهاز..."
                    className="h-10 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] pr-9 pl-3 text-base sm:text-xs focus:border-emerald-600 focus:outline-none"
                  />
                </div>
                <div className="flex gap-1.5 overflow-x-auto pb-0.5">
                  {(
                    [
                      { id: 'all', label: `الكل (${sessions.length})` },
                      { id: 'unread', label: `غير مقروء (${sessions.filter((s) => s.unreadForAdmin > 0).length})` },
                      { id: 'admin', label: `تدخل الإدارة (${sessions.filter((s) => s.mode === 'admin').length})` },
                      { id: 'error', label: `أخطاء (${errorCount})` },
                    ] as const
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setFilterMode(tab.id)}
                      className={`whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                        filterMode === tab.id
                          ? 'bg-zinc-900 text-white'
                          : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Conversations List */}
              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain divide-y divide-zinc-100 bg-[#FAFAF8]">
                {filteredSessions.length === 0 ? (
                  <div className="p-10 text-center text-xs text-zinc-500 space-y-2">
                    <MessageSquareText className="h-9 w-9 mx-auto text-zinc-300" />
                    <p>لا توجد محادثات مطابقة حالياً.</p>
                  </div>
                ) : (
                  filteredSessions.map((sess) => {
                    const deviceBadge = formatDeviceBadgeFromSessionId(sess.id);
                    return (
                      <button
                        key={sess.id}
                        type="button"
                        onClick={() => openThread(sess.id)}
                        className="w-full text-right bg-white p-3.5 hover:bg-amber-50/60 active:bg-amber-50 transition-colors space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="truncate text-sm font-bold text-zinc-950">
                              {sess.visitorName}
                            </span>
                            {sess.unreadForAdmin > 0 && (
                              <span className="rounded-full bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums shrink-0">
                                {sess.unreadForAdmin}
                              </span>
                            )}
                            {sess.aiError && (
                              <AlertTriangle className="h-3.5 w-3.5 text-red-600 shrink-0" />
                            )}
                          </div>
                          <span className="text-[10px] text-zinc-500 shrink-0 tabular-nums">
                            {sess.updatedAtLabel}
                          </span>
                        </div>

                        <p className="text-xs text-zinc-600 line-clamp-1">
                          {sess.lastSender === 'admin' && (
                            <span className="font-semibold text-emerald-700">أنت: </span>
                          )}
                          {sess.lastSender === 'ai' && (
                            <span className="font-semibold text-amber-800">AI: </span>
                          )}
                          {sess.lastMessage}
                        </p>

                        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                          <span className="inline-flex items-center gap-1 rounded bg-zinc-100 px-1.5 py-0.5 font-mono font-semibold text-zinc-700" dir="ltr">
                            <Smartphone className="h-2.5 w-2.5" />
                            {deviceBadge}
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 font-semibold ${
                              sess.mode === 'admin'
                                ? 'bg-emerald-100 text-emerald-800'
                                : sess.mode === 'closed'
                                  ? 'bg-zinc-200 text-zinc-700'
                                  : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {sess.mode === 'admin'
                              ? 'إدارة'
                              : sess.mode === 'closed'
                                ? 'مغلقة'
                                : 'AI'}
                          </span>
                          {sess.visitorPhone && (
                            <span className="text-emerald-700 font-semibold" dir="ltr">
                              {sess.visitorPhone}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </>
          ) : selectedSession ? (
            <>
              {/* Thread Controls Bar */}
              <div className="shrink-0 border-b border-zinc-200 bg-zinc-50 px-3 py-2 flex flex-wrap items-center gap-1.5">
                {selectedSession.mode !== 'admin' ? (
                  <button
                    type="button"
                    onClick={() => void handleMode('admin')}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-[11px] font-semibold text-white hover:bg-emerald-700"
                  >
                    <Headset className="h-3.5 w-3.5" />
                    <span>استلام</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleMode('ai')}
                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-amber-700 px-2.5 text-[11px] font-semibold text-white hover:bg-amber-800"
                  >
                    <Bot className="h-3.5 w-3.5" />
                    <span>تشغيل AI</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() =>
                    void handleMode(selectedSession.mode === 'closed' ? 'ai' : 'closed')
                  }
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 text-[11px] font-semibold text-zinc-700"
                >
                  <XCircle className="h-3.5 w-3.5" />
                  <span>{selectedSession.mode === 'closed' ? 'فتح' : 'إغلاق'}</span>
                </button>

                {selectedSession.visitorPhone && (
                  <>
                    <a
                      href={`tel:${selectedSession.visitorPhone}`}
                      aria-label="اتصال هاتفي"
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2 text-[11px] font-semibold text-zinc-800"
                    >
                      <Phone className="h-3.5 w-3.5 text-amber-700" />
                    </a>
                    <a
                      href={buildWhatsAppUrl(
                        selectedSession.visitorPhone,
                        `مرحباً ${selectedSession.visitorName}، معك إدارة ${storeName}.`
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="واتساب"
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 text-[11px] font-semibold text-emerald-800"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                    </a>
                  </>
                )}

                {confirmDeleteId === selectedSession.id ? (
                  <button
                    type="button"
                    onClick={() => void handleDelete(selectedSession.id)}
                    className="mr-auto h-8 rounded-lg bg-red-600 px-2.5 text-[11px] font-semibold text-white"
                  >
                    تأكيد الحذف
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(selectedSession.id)}
                    aria-label="حذف المحادثة"
                    className="mr-auto inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-white text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Messages */}
              <div
                ref={messagesContainerRef}
                className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-[#FAFAF8] p-3.5 space-y-3"
              >
                {loadingMsgs ? (
                  <div className="flex items-center justify-center py-8 gap-2 text-xs text-zinc-500">
                    <Loader2 className="h-4 w-4 animate-spin text-emerald-700" />
                    <span>جارٍ تحميل الرسائل...</span>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isUser = msg.sender === 'user';
                    const isAdminReply = msg.sender === 'admin';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isUser ? 'items-start' : 'items-end'}`}
                      >
                        <span className="mb-0.5 text-[10px] text-zinc-500 flex items-center gap-1">
                          <strong
                            className={
                              isAdminReply
                                ? 'text-emerald-700'
                                : msg.isError
                                  ? 'text-red-700'
                                  : isUser
                                    ? 'text-zinc-700'
                                    : 'text-amber-800'
                            }
                          >
                            {isUser
                              ? 'العميل'
                              : isAdminReply
                                ? 'أنت (الإدارة)'
                                : 'AI'}
                          </strong>
                          <span className="tabular-nums">{msg.createdAtLabel}</span>
                        </span>
                        <div
                          className={`max-w-[86%] rounded-2xl px-3.5 py-2 text-[13px] leading-relaxed whitespace-pre-wrap shadow-xs ${
                            isUser
                              ? 'bg-zinc-900 text-white rounded-br-md'
                              : isAdminReply
                                ? 'border border-emerald-300 bg-emerald-50 text-emerald-950 rounded-bl-md'
                                : msg.isError
                                  ? 'border border-red-200 bg-red-50 text-red-900 rounded-bl-md'
                                  : 'border border-zinc-200 bg-white text-zinc-800 rounded-bl-md'
                          }`}
                        >
                          {msg.content}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Reply Input */}
              <form
                onSubmit={handleSend}
                className={`shrink-0 border-t border-zinc-200 bg-white p-2.5 space-y-1.5 ${
                  mobileViewport?.keyboardOpen
                    ? 'pb-2.5'
                    : 'pb-[max(0.625rem,env(safe-area-inset-bottom))] sm:pb-2.5'
                }`}
              >
                <label className="inline-flex items-center gap-1.5 text-[11px] text-zinc-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pauseAiOnReply}
                    onChange={(e) => setPauseAiOnReply(e.target.checked)}
                    className="h-3.5 w-3.5 accent-emerald-600"
                  />
                  <span>إيقاف المساعد الآلي عند إرسال ردي</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    enterKeyHint="send"
                    autoComplete="off"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    onFocus={() => {
                      window.setTimeout(() => scrollToBottom('smooth'), 250);
                    }}
                    placeholder="اكتب ردك للعميل..."
                    maxLength={2000}
                    disabled={sending}
                    className="h-11 sm:h-10 flex-1 min-w-0 rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-base sm:text-xs focus:border-emerald-600 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={sending || !replyText.trim()}
                    aria-label="إرسال الرد"
                    className="inline-flex h-11 w-11 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
                  >
                    <Send className="h-4 w-4 -scale-x-100" />
                  </button>
                </div>
              </form>
            </>
          ) : null}
        </section>
      )}

      {/* Floating Admin Chat Launcher (hidden on mobile when sheet is open) */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-label={isOpen ? 'إغلاق محادثات العملاء' : 'فتح محادثات العملاء'}
        title="محادثات العملاء"
        className={`fixed bottom-[calc(20px+env(safe-area-inset-bottom))] sm:bottom-5 right-4 sm:right-5 z-30 h-13 w-13 items-center justify-center rounded-full shadow-lg transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 ${
          isOpen ? 'hidden sm:inline-flex bg-amber-700 text-white' : 'inline-flex bg-emerald-600 text-white hover:bg-emerald-700'
        }`}
      >
        {totalUnread > 0 && !isOpen && (
          <span className="absolute -top-1 -left-1 flex h-5 min-w-[20px] items-center justify-center rounded-full border-2 border-white bg-red-600 px-1 text-[10px] font-bold text-white tabular-nums">
            {totalUnread > 99 ? '99+' : totalUnread}
          </span>
        )}
        {errorCount > 0 && totalUnread === 0 && !isOpen && (
          <span className="absolute -top-0.5 -left-0.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-amber-400" />
        )}
        {isOpen ? (
          <X className="h-5 w-5" aria-hidden="true" />
        ) : (
          <Headset className="h-6 w-6" aria-hidden="true" />
        )}
      </button>
    </>
  );
}
