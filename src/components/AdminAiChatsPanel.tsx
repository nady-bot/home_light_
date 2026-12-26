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

interface AdminAiChatsPanelProps {
  sessions: AiChatSession[];
  storeName: string;
  adminLabel: string;
}

interface GroqHealthResponse {
  ok: boolean;
  configured: boolean;
  configuredModel: string;
  recommendedModel: string;
  availableModels: string[];
  lastDiagnostics: {
    at: string;
    ok: boolean;
    model: string;
    status?: number;
    errorCode?: string;
    reason?: string;
  } | null;
}

type FilterMode = 'all' | 'ai' | 'admin' | 'error' | 'closed';

export function AdminAiChatsPanel({
  sessions,
  storeName,
  adminLabel,
}: AdminAiChatsPanelProps) {
  const [selectedId, setSelectedId] = useState<string>('');
  const [mobileShowThread, setMobileShowThread] = useState(false);
  const [messages, setMessages] = useState<AiChatMessageDoc[]>([]);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [replyText, setReplyText] = useState('');
  const [sending, setSending] = useState(false);
  const [pauseAiOnReply, setPauseAiOnReply] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // Groq Health Diagnostics state
  const [health, setHealth] = useState<GroqHealthResponse | null>(null);
  const [loadingHealth, setLoadingHealth] = useState(false);

  const messagesContainerRef = useRef<HTMLDivElement | null>(null);

  const fetchHealth = async () => {
    setLoadingHealth(true);
    try {
      const res = await fetch('/api/chat', { method: 'GET' });
      if (!res.ok) {
        setHealth(null);
        return;
      }
      const data = (await res.json()) as GroqHealthResponse;
      setHealth(data);
    } catch {
      setHealth(null);
    } finally {
      setLoadingHealth(false);
    }
  };

  useEffect(() => {
    void fetchHealth();
  }, []);

  // Auto-select first session if none selected or selected was deleted
  useEffect(() => {
    if (sessions.length === 0) {
      setSelectedId('');
      return;
    }
    if (!selectedId || !sessions.some((s) => s.id === selectedId)) {
      setSelectedId(sessions[0].id);
    }
  }, [sessions, selectedId]);

  const selectedSession = useMemo(
    () => sessions.find((s) => s.id === selectedId) ?? null,
    [sessions, selectedId]
  );

  // Subscribe live to selected conversation messages
  useEffect(() => {
    if (!selectedId) {
      setMessages([]);
      return;
    }
    setLoadingMsgs(true);
    const unsub = subscribeAiChatMessages(
      selectedId,
      (docs) => {
        setMessages(docs);
        setLoadingMsgs(false);
      },
      () => {
        setLoadingMsgs(false);
      }
    );
    return unsub;
  }, [selectedId]);

  // Mark unread as read when admin opens a session
  useEffect(() => {
    if (selectedSession && selectedSession.unreadForAdmin > 0) {
      void markAiChatAsRead(selectedSession.id);
    }
  }, [selectedSession?.id, selectedSession?.unreadForAdmin]);

  useEffect(() => {
    const el = messagesContainerRef.current;
    if (!el) return;
    el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
  }, [messages.length, selectedId]);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sessions.filter((s) => {
      if (filterMode === 'ai' && s.mode !== 'ai') return false;
      if (filterMode === 'admin' && s.mode !== 'admin') return false;
      if (filterMode === 'closed' && s.mode !== 'closed') return false;
      if (filterMode === 'error' && !s.aiError) return false;
      if (q) {
        const devBadge = formatDeviceBadgeFromSessionId(s.id).toLowerCase();
        const hay = `${s.visitorName} ${s.visitorEmail} ${s.visitorPhone} ${s.lastMessage} ${s.currentPage} ${devBadge}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [sessions, searchQuery, filterMode]);

  const totalUnread = sessions.reduce((sum, s) => sum + s.unreadForAdmin, 0);
  const adminActiveCount = sessions.filter((s) => s.mode === 'admin').length;
  const errorCount = sessions.filter((s) => Boolean(s.aiError)).length;

  const handleSendAdminReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedSession || !replyText.trim() || sending) return;
    setSending(true);
    setActionMsg(null);
    try {
      await sendAdminReplyInChat({
        sessionId: selectedSession.id,
        content: replyText.trim(),
        adminLabel: adminLabel || `إدارة ${storeName}`,
        takeOverMode: pauseAiOnReply,
      });
      setReplyText('');
      setActionMsg(
        pauseAiOnReply
          ? 'تم إرسال ردك للعميل وإيقاف ردود الذكاء الاصطناعي مؤقتاً لهذه المحادثة.'
          : 'تم إرسال ردك للعميل مباشرة.'
      );
      window.setTimeout(() => setActionMsg(null), 3500);
    } catch {
      setActionMsg('تعذر إرسال الرد حالياً، حاول مرة أخرى.');
    } finally {
      setSending(false);
    }
  };

  const handleModeChange = async (mode: AiChatMode) => {
    if (!selectedSession) return;
    setActionMsg(null);
    try {
      await updateAiChatMode(selectedSession.id, mode);
      setActionMsg(
        mode === 'admin'
          ? 'تم استلام المحادثة — لن يرد المساعد الآلي حتى تعيد تفعيله.'
          : mode === 'ai'
            ? 'تم إعادة المحادثة للمساعد الذكي.'
            : 'تم إغلاق المحادثة.'
      );
      window.setTimeout(() => setActionMsg(null), 3000);
    } catch {
      setActionMsg('تعذر تغيير حالة المحادثة.');
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    try {
      await deleteAiChatSession(sessionId);
      setConfirmDeleteId(null);
      setActionMsg('تم حذف المحادثة.');
      window.setTimeout(() => setActionMsg(null), 2500);
    } catch {
      setActionMsg('تعذر حذف المحادثة.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Diagnostics Card */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-xl font-bold text-zinc-950">
              مراقبة المساعد الذكي والمحادثات المباشرة
            </h2>
            <p className="text-xs text-zinc-600 mt-0.5">
              تابع جميع شاتات العملاء لحظياً، راقب حالة Groq وأي أخطاء، وتدخل بالرد مباشرة داخل نفس شات العميل.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void fetchHealth()}
            disabled={loadingHealth}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-zinc-800 hover:bg-zinc-50 disabled:opacity-60"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loadingHealth ? 'animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>فحص حالة Groq</span>
          </button>
        </div>

        {/* KPI Row */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-zinc-200 bg-[#FAFAF8] p-3">
            <p className="text-[11px] text-zinc-500">إجمالي المحادثات</p>
            <p className="mt-1 text-xl font-bold text-zinc-950 tabular-nums">
              {sessions.length}
            </p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
            <p className="text-[11px] text-amber-800">رسائل غير مقروءة</p>
            <p className="mt-1 text-xl font-bold text-amber-900 tabular-nums">
              {totalUnread}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
            <p className="text-[11px] text-emerald-800">تحت إدارة المتجر</p>
            <p className="mt-1 text-xl font-bold text-emerald-900 tabular-nums">
              {adminActiveCount}
            </p>
          </div>
          <div className="rounded-xl border border-red-200 bg-red-50/70 p-3">
            <p className="text-[11px] text-red-700">محادثات بها أخطاء AI</p>
            <p className="mt-1 text-xl font-bold text-red-800 tabular-nums">
              {errorCount}
            </p>
          </div>
        </div>

        {/* Live Groq Status Banner */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 text-xs ${
            !health
              ? 'border-zinc-200 bg-zinc-50 text-zinc-700'
              : !health.configured
                ? 'border-amber-200 bg-amber-50 text-amber-900'
                : health.ok
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          <div className="flex items-start gap-2 min-w-0">
            {!health ? (
              <Loader2 className="h-4 w-4 shrink-0 mt-0.5 text-zinc-500 animate-spin" />
            ) : health.ok ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-700" />
            ) : (
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-red-700" />
            )}
            <div className="space-y-0.5 min-w-0">
              <p className="font-bold">
                {!health
                  ? 'جارٍ التحقق من حالة الخادم...'
                  : !health.configured
                    ? 'مفتاح GROQ_API_KEY غير مضاف في متغيرات البيئة'
                    : health.ok
                      ? `Groq يعمل بشكل طبيعي (${health.recommendedModel})`
                      : `آخر محاولة مع Groq فشلت (${health.lastDiagnostics?.errorCode || 'error'})`}
              </p>
              {health?.lastDiagnostics?.reason && !health.lastDiagnostics.ok && (
                <p className="text-[11px] opacity-90 break-all" dir="ltr">
                  {health.lastDiagnostics.reason}
                </p>
              )}
              {health?.configured && (
                <p className="text-[11px] opacity-80" dir="ltr">
                  Configured: {health.configuredModel}
                  {health.availableModels.length > 0
                    ? ` · Active: ${health.availableModels.slice(0, 3).join(', ')}`
                    : ''}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Split Inbox */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Sessions List */}
        <aside
          className={`lg:col-span-5 rounded-2xl border border-zinc-200 bg-white overflow-hidden flex-col max-h-[680px] ${
            mobileShowThread ? 'hidden lg:flex' : 'flex'
          }`}
        >
          <div className="p-3.5 border-b border-zinc-100 space-y-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="بحث بالاسم، الإيميل، الهاتف، أو الرسالة..."
                className="h-10 sm:h-9 w-full rounded-lg border border-zinc-300 bg-[#FAFAF8] pr-9 pl-3 text-base sm:text-xs focus:border-amber-700 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap gap-1">
              {(
                [
                  { id: 'all', label: 'الكل' },
                  { id: 'ai', label: 'AI' },
                  { id: 'admin', label: 'إدارة' },
                  { id: 'error', label: 'أخطاء' },
                  { id: 'closed', label: 'مغلقة' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilterMode(f.id)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    filterMode === f.id
                      ? 'bg-zinc-900 text-white'
                      : 'bg-zinc-100 text-zinc-600 hover:bg-zinc-200'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-zinc-100">
            {filteredSessions.length === 0 ? (
              <div className="p-8 text-center text-xs text-zinc-500 space-y-2">
                <MessageSquareText className="h-8 w-8 mx-auto text-zinc-300" />
                <p>لا توجد محادثات مطابقة حالياً.</p>
              </div>
            ) : (
              filteredSessions.map((sess) => {
                const isSelected = sess.id === selectedId;
                return (
                  <button
                    key={sess.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(sess.id);
                      setMobileShowThread(true);
                    }}
                    className={`w-full text-right p-3.5 space-y-1.5 transition-colors ${
                      isSelected ? 'bg-amber-50/70' : 'hover:bg-zinc-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="truncate text-xs font-bold text-zinc-950">
                          {sess.visitorName}
                        </span>
                        {sess.unreadForAdmin > 0 && (
                          <span className="rounded-full bg-amber-700 px-1.5 py-0.5 text-[10px] font-bold text-white tabular-nums">
                            {sess.unreadForAdmin}
                          </span>
                        )}
                        {sess.aiError && (
                          <span
                            title={`خطأ AI: ${sess.aiError}`}
                            className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-red-100 text-red-700"
                          >
                            <AlertTriangle className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-zinc-500 shrink-0 tabular-nums">
                        {sess.updatedAtLabel}
                      </span>
                    </div>

                    <p className="text-[11px] text-zinc-600 line-clamp-2">
                      {sess.lastSender === 'admin' && (
                        <span className="font-semibold text-emerald-700">أنت: </span>
                      )}
                      {sess.lastSender === 'ai' && (
                        <span className="font-semibold text-amber-800">AI: </span>
                      )}
                      {sess.lastMessage}
                    </p>

                    <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span
                        className="inline-flex items-center gap-1 rounded-md bg-zinc-100 px-1.5 py-0.5 font-mono font-semibold text-zinc-700"
                        dir="ltr"
                      >
                        <Smartphone className="h-2.5 w-2.5" />
                        {formatDeviceBadgeFromSessionId(sess.id)}
                      </span>
                      <span
                        className={`rounded-md px-1.5 py-0.5 font-semibold ${
                          sess.mode === 'admin'
                            ? 'bg-emerald-100 text-emerald-800'
                            : sess.mode === 'closed'
                              ? 'bg-zinc-200 text-zinc-700'
                              : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {sess.mode === 'admin'
                          ? 'تدخل الإدارة'
                          : sess.mode === 'closed'
                            ? 'مغلقة'
                            : 'ذكاء اصطناعي'}
                      </span>
                      <span className="text-zinc-500 tabular-nums">
                        {sess.messageCount} رسالة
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
        </aside>

        {/* Conversation Thread */}
        <section
          className={`lg:col-span-7 rounded-2xl border border-zinc-200 bg-white overflow-hidden flex-col h-[78dvh] max-h-[680px] ${
            mobileShowThread ? 'flex' : 'hidden lg:flex'
          }`}
        >
          {!selectedSession ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-sm text-zinc-500 space-y-2">
              <MessageSquareText className="h-10 w-10 text-zinc-300" />
              <p>اختر محادثة من القائمة لعرضها والرد على العميل مباشرة.</p>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="border-b border-zinc-200 bg-zinc-50 p-4 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-0.5">
                    <h3 className="text-sm font-bold text-zinc-950 flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setMobileShowThread(false)}
                        aria-label="العودة للقائمة"
                        className="inline-flex lg:hidden h-8 w-8 items-center justify-center rounded-lg border border-zinc-300 bg-white text-zinc-700"
                      >
                        <ArrowRight className="h-4 w-4" />
                      </button>
                      <span>{selectedSession.visitorName}</span>
                      <span
                        className="inline-flex items-center gap-1 rounded-md bg-zinc-200/80 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-zinc-800"
                        dir="ltr"
                      >
                        <Smartphone className="h-3 w-3" />
                        {formatDeviceBadgeFromSessionId(selectedSession.id)}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                          selectedSession.mode === 'admin'
                            ? 'bg-emerald-100 text-emerald-800'
                            : selectedSession.mode === 'closed'
                              ? 'bg-zinc-200 text-zinc-700'
                              : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {selectedSession.mode === 'admin'
                          ? 'تحت رد الإدارة'
                          : selectedSession.mode === 'closed'
                            ? 'مغلقة'
                            : 'يرد بالذكاء الاصطناعي'}
                      </span>
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-500">
                      {selectedSession.visitorEmail && (
                        <span dir="ltr">{selectedSession.visitorEmail}</span>
                      )}
                      <span>صفحة: <span dir="ltr">{selectedSession.currentPage}</span></span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    {selectedSession.visitorPhone && (
                      <>
                        <a
                          href={`tel:${selectedSession.visitorPhone}`}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 text-[11px] font-semibold text-zinc-800 hover:bg-zinc-100"
                        >
                          <Phone className="h-3.5 w-3.5 text-amber-700" />
                          <span dir="ltr">{selectedSession.visitorPhone}</span>
                        </a>
                        <a
                          href={buildWhatsAppUrl(
                            selectedSession.visitorPhone,
                            `مرحباً ${selectedSession.visitorName}، معك إدارة ${storeName} بخصوص استفسارك على الموقع.`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-[11px] font-semibold text-emerald-800 hover:bg-emerald-100"
                        >
                          <MessageCircle className="h-3.5 w-3.5" />
                          <span>واتساب</span>
                        </a>
                      </>
                    )}
                  </div>
                </div>

                {/* Mode Controls */}
                <div className="flex flex-wrap items-center gap-2">
                  {selectedSession.mode !== 'admin' ? (
                    <button
                      type="button"
                      onClick={() => void handleModeChange('admin')}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-[11px] font-semibold text-white hover:bg-emerald-700"
                    >
                      <Headset className="h-3.5 w-3.5" />
                      <span>استلام المحادثة (إيقاف AI)</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleModeChange('ai')}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-amber-700 px-3 text-[11px] font-semibold text-white hover:bg-amber-800"
                    >
                      <Bot className="h-3.5 w-3.5" />
                      <span>إعادة تفعيل المساعد الذكي</span>
                    </button>
                  )}

                  {selectedSession.mode !== 'closed' ? (
                    <button
                      type="button"
                      onClick={() => void handleModeChange('closed')}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-100"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>إغلاق</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleModeChange('ai')}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-300 bg-white px-2.5 text-[11px] font-semibold text-zinc-700 hover:bg-zinc-100"
                    >
                      <Bot className="h-3.5 w-3.5" />
                      <span>إعادة فتح</span>
                    </button>
                  )}

                  {confirmDeleteId === selectedSession.id ? (
                    <div className="inline-flex items-center gap-1 mr-auto">
                      <button
                        type="button"
                        onClick={() => void handleDeleteSession(selectedSession.id)}
                        className="h-8 rounded-lg bg-red-600 px-2.5 text-[11px] font-semibold text-white hover:bg-red-700"
                      >
                        تأكيد الحذف
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="h-8 rounded-lg border border-zinc-300 bg-white px-2 text-[11px] text-zinc-700"
                      >
                        إلغاء
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(selectedSession.id)}
                      aria-label="حذف المحادثة"
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 text-[11px] font-semibold text-red-700 hover:bg-red-50 mr-auto"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>حذف</span>
                    </button>
                  )}
                </div>

                {selectedSession.aiError && (
                  <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-800 flex items-start gap-2">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
                    <span className="break-all">
                      <strong>آخر خطأ AI:</strong> {selectedSession.aiError}
                    </span>
                  </div>
                )}
              </div>

              {/* Messages */}
              <div
                ref={messagesContainerRef}
                className="flex-1 min-h-0 overflow-y-auto overscroll-contain bg-[#FAFAF8] p-4 space-y-3"
              >
                {loadingMsgs ? (
                  <div className="flex items-center justify-center py-10 text-xs text-zinc-500 gap-2">
                    <Loader2 className="h-4 w-4 animate-spin text-amber-700" />
                    <span>جارٍ تحميل الرسائل...</span>
                  </div>
                ) : messages.length === 0 ? (
                  <p className="text-center text-xs text-zinc-500 py-8">
                    لا توجد رسائل مسجلة في هذه المحادثة بعد.
                  </p>
                ) : (
                  messages.map((msg) => {
                    const isUser = msg.sender === 'user';
                    const isAdminReply = msg.sender === 'admin';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isUser ? 'items-start' : 'items-end'}`}
                      >
                        <div className="mb-1 flex items-center gap-1.5 text-[10px] text-zinc-500">
                          <span
                            className={`font-bold ${
                              isUser
                                ? 'text-zinc-700'
                                : isAdminReply
                                  ? 'text-emerald-700'
                                  : msg.isError
                                    ? 'text-red-700'
                                    : 'text-amber-800'
                            }`}
                          >
                            {isUser
                              ? msg.senderLabel || selectedSession.visitorName
                              : isAdminReply
                                ? `${msg.senderLabel || 'إدارة المتجر'} (أنت)`
                                : 'المساعد الذكي'}
                          </span>
                          {msg.model && msg.sender === 'ai' && (
                            <span className="rounded bg-zinc-200/70 px-1 py-0.5 text-[9px] font-mono text-zinc-600" dir="ltr">
                              {msg.model}
                            </span>
                          )}
                          <span className="tabular-nums">{msg.createdAtLabel}</span>
                        </div>
                        <div
                          className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[13px] leading-relaxed whitespace-pre-wrap shadow-xs ${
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

              {/* Admin Reply Composer */}
              <form
                onSubmit={handleSendAdminReply}
                className="border-t border-zinc-200 bg-white p-3.5 space-y-2"
              >
                {actionMsg && (
                  <p className="rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 text-[11px] font-medium text-emerald-800">
                    {actionMsg}
                  </p>
                )}

                <label className="inline-flex items-center gap-2 text-[11px] text-zinc-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pauseAiOnReply}
                    onChange={(e) => setPauseAiOnReply(e.target.checked)}
                    className="h-3.5 w-3.5 accent-emerald-600"
                  />
                  <span>إيقاف رد المساعد الآلي تلقائياً عند إرسال ردي (أكمل المحادثة بنفسي)</span>
                </label>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    enterKeyHint="send"
                    autoComplete="off"
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="اكتب ردك هنا ليظهر للعميل فوراً داخل نفس الشات..."
                    maxLength={2000}
                    disabled={sending}
                    className="h-11 sm:h-10 flex-1 min-w-0 rounded-lg border border-zinc-300 bg-[#FAFAF8] px-3 text-base sm:text-xs text-zinc-900 focus:border-emerald-600 focus:outline-none disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={sending || !replyText.trim()}
                    className="inline-flex h-11 sm:h-10 shrink-0 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-xs font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5 -scale-x-100" />
                    <span>{sending ? 'جارٍ الإرسال...' : 'إرسال رد'}</span>
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
