import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from './firebase';

export type AiChatMode = 'ai' | 'admin' | 'closed';
export type AiChatSender = 'user' | 'ai' | 'admin';

export interface AiChatSession {
  id: string;
  visitorName: string;
  visitorEmail: string;
  visitorUid: string;
  visitorPhone: string;
  currentPage: string;
  mode: AiChatMode;
  lastMessage: string;
  lastSender: AiChatSender;
  messageCount: number;
  unreadForAdmin: number;
  aiError: string;
  createdAtMs: number;
  updatedAtMs: number;
  createdAtLabel: string;
  updatedAtLabel: string;
}

export interface AiChatMessageDoc {
  id: string;
  sender: AiChatSender;
  senderLabel: string;
  content: string;
  model: string;
  isError: boolean;
  createdAtMs: number;
  createdAtLabel: string;
}

function clamp(text: string | undefined | null, maxLen: number): string {
  return String(text ?? '').replace(/\0/g, '').trim().slice(0, maxLen);
}

function sanitizeId(raw: string, fallback: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  return cleaned.length >= 2 ? cleaned : fallback;
}

function formatTs(ts: unknown): { ms: number; label: string } {
  const maybeTs = ts as Timestamp | undefined;
  if (maybeTs && typeof maybeTs.toDate === 'function') {
    const d = maybeTs.toDate();
    return {
      ms: d.getTime(),
      label: d.toLocaleString('ar-EG', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
  }
  return { ms: Date.now(), label: 'الآن' };
}

export function generateAiSessionId(): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 16)}${Math.random().toString(36).slice(2, 12)}`;
  return `chat_${randomPart}`.slice(0, 64);
}

export function generateAiMessageId(): string {
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  return `m_${randomPart}`.slice(0, 64);
}

export function extractEgyptianPhone(text: string): string {
  const normalized = text.replace(/[٠-٩]/g, (d) =>
    String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))
  );
  const match = normalized.match(/(?:\+?20)?0?1[0125]\d{8}/);
  if (!match) return '';
  const digits = match[0].replace(/\D/g, '');
  if (digits.startsWith('20') && digits.length === 12) return `0${digits.slice(2)}`;
  if (digits.length === 10 && digits.startsWith('1')) return `0${digits}`;
  return digits.slice(0, 15);
}

function mapSessionDoc(id: string, data: Record<string, unknown>): AiChatSession {
  const created = formatTs(data.createdAt);
  const updated = formatTs(data.updatedAt);
  const modeRaw = String(data.mode ?? 'ai');
  const mode: AiChatMode =
    modeRaw === 'admin' || modeRaw === 'closed' ? modeRaw : 'ai';
  const senderRaw = String(data.lastSender ?? 'user');
  const lastSender: AiChatSender =
    senderRaw === 'ai' || senderRaw === 'admin' ? senderRaw : 'user';
  return {
    id,
    visitorName: String(data.visitorName ?? 'زائر'),
    visitorEmail: String(data.visitorEmail ?? ''),
    visitorUid: String(data.visitorUid ?? ''),
    visitorPhone: String(data.visitorPhone ?? ''),
    currentPage: String(data.currentPage ?? '/'),
    mode,
    lastMessage: String(data.lastMessage ?? ''),
    lastSender,
    messageCount: Number(data.messageCount ?? 0),
    unreadForAdmin: Number(data.unreadForAdmin ?? 0),
    aiError: String(data.aiError ?? ''),
    createdAtMs: created.ms,
    updatedAtMs: updated.ms,
    createdAtLabel: created.label,
    updatedAtLabel: updated.label,
  };
}

function mapMessageDoc(
  id: string,
  data: Record<string, unknown>
): AiChatMessageDoc {
  const created = formatTs(data.createdAt);
  const senderRaw = String(data.sender ?? 'user');
  const sender: AiChatSender =
    senderRaw === 'ai' || senderRaw === 'admin' ? senderRaw : 'user';
  return {
    id,
    sender,
    senderLabel: String(data.senderLabel ?? ''),
    content: String(data.content ?? ''),
    model: String(data.model ?? ''),
    isError: Boolean(data.isError),
    createdAtMs: created.ms,
    createdAtLabel: created.label,
  };
}

export async function recordVisitorMessageInChat(params: {
  sessionId: string;
  visitorName: string;
  visitorEmail?: string;
  visitorUid?: string;
  currentPage: string;
  content: string;
}): Promise<void> {
  const sessionId = sanitizeId(params.sessionId, generateAiSessionId());
  const msgId = generateAiMessageId();
  const content = clamp(params.content, 2000);
  if (!content) return;

  const detectedPhone = extractEgyptianPhone(content);
  const sessionRef = doc(db, 'aiChats', sessionId);
  const messageRef = doc(db, 'aiChats', sessionId, 'messages', msgId);

  try {
    const snap = await getDoc(sessionRef);
    if (!snap.exists()) {
      await setDoc(sessionRef, {
        id: sessionId,
        visitorName: clamp(params.visitorName || 'زائر', 80),
        visitorEmail: clamp(params.visitorEmail ?? '', 160),
        visitorUid: clamp(params.visitorUid ?? '', 128),
        visitorPhone: clamp(detectedPhone, 30),
        currentPage: clamp(params.currentPage || '/', 120),
        mode: 'ai',
        lastMessage: clamp(content, 300),
        lastSender: 'user',
        messageCount: 1,
        unreadForAdmin: 1,
        aiError: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existing = snap.data() as Record<string, unknown>;
      const updatePayload: Record<string, unknown> = {
        visitorName: clamp(
          params.visitorName || String(existing.visitorName ?? 'زائر'),
          80
        ),
        visitorEmail: clamp(
          params.visitorEmail || String(existing.visitorEmail ?? ''),
          160
        ),
        visitorUid: clamp(
          params.visitorUid || String(existing.visitorUid ?? ''),
          128
        ),
        visitorPhone: clamp(
          detectedPhone || String(existing.visitorPhone ?? ''),
          30
        ),
        currentPage: clamp(params.currentPage || '/', 120),
        lastMessage: clamp(content, 300),
        lastSender: 'user',
        messageCount: Math.min(2000, Number(existing.messageCount ?? 0) + 1),
        unreadForAdmin: Math.min(500, Number(existing.unreadForAdmin ?? 0) + 1),
        updatedAt: serverTimestamp(),
      };
      await updateDoc(sessionRef, updatePayload);
    }

    await setDoc(messageRef, {
      id: msgId,
      sender: 'user',
      senderLabel: clamp(params.visitorName || 'العميل', 80),
      content,
      model: '',
      isError: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `aiChats/${sessionId}`);
  }
}

export async function recordAiReplyInChat(params: {
  sessionId: string;
  content: string;
  model?: string;
  isError?: boolean;
  aiError?: string;
}): Promise<void> {
  const sessionId = sanitizeId(params.sessionId, generateAiSessionId());
  const msgId = generateAiMessageId();
  const content = clamp(params.content, 2000);
  if (!content) return;

  const sessionRef = doc(db, 'aiChats', sessionId);
  const messageRef = doc(db, 'aiChats', sessionId, 'messages', msgId);

  try {
    await setDoc(messageRef, {
      id: msgId,
      sender: 'ai',
      senderLabel: 'مساعد هوم لايت',
      content,
      model: clamp(params.model ?? '', 80),
      isError: Boolean(params.isError),
      createdAt: serverTimestamp(),
    });

    await updateDoc(sessionRef, {
      lastMessage: clamp(content, 300),
      lastSender: 'ai',
      messageCount: increment(1),
      aiError: params.isError ? clamp(params.aiError || content, 240) : '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `aiChats/${sessionId}`);
  }
}

export async function sendAdminReplyInChat(params: {
  sessionId: string;
  content: string;
  adminLabel: string;
  takeOverMode?: boolean;
}): Promise<void> {
  const sessionId = sanitizeId(params.sessionId, 'chat');
  const msgId = generateAiMessageId();
  const content = clamp(params.content, 2000);
  if (!content) return;

  const sessionRef = doc(db, 'aiChats', sessionId);
  const messageRef = doc(db, 'aiChats', sessionId, 'messages', msgId);

  try {
    await setDoc(messageRef, {
      id: msgId,
      sender: 'admin',
      senderLabel: clamp(params.adminLabel || 'إدارة هوم لايت', 80),
      content,
      model: 'human-admin',
      isError: false,
      createdAt: serverTimestamp(),
    });

    const patch: Record<string, unknown> = {
      lastMessage: clamp(content, 300),
      lastSender: 'admin',
      messageCount: increment(1),
      unreadForAdmin: 0,
      updatedAt: serverTimestamp(),
    };
    if (params.takeOverMode !== false) {
      patch.mode = 'admin';
    }
    await updateDoc(sessionRef, patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `aiChats/${sessionId}`);
  }
}

export async function updateAiChatMode(
  sessionId: string,
  mode: AiChatMode
): Promise<void> {
  const id = sanitizeId(sessionId, 'chat');
  try {
    await updateDoc(doc(db, 'aiChats', id), {
      mode,
      unreadForAdmin: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `aiChats/${id}`);
  }
}

export async function markAiChatAsRead(sessionId: string): Promise<void> {
  const id = sanitizeId(sessionId, 'chat');
  try {
    await updateDoc(doc(db, 'aiChats', id), {
      unreadForAdmin: 0,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    // Non-fatal
    console.warn('markAiChatAsRead warning:', error);
  }
}

export async function deleteAiChatSession(sessionId: string): Promise<void> {
  const id = sanitizeId(sessionId, 'chat');
  const msgsRef = collection(db, 'aiChats', id, 'messages');
  try {
    const snap = await getDocs(query(msgsRef, limit(200)));
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    await deleteDoc(doc(db, 'aiChats', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `aiChats/${id}`);
  }
}

export function subscribeAiChatSession(
  sessionId: string,
  onData: (session: AiChatSession | null) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const id = sanitizeId(sessionId, 'chat');
  return onSnapshot(
    doc(db, 'aiChats', id),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapSessionDoc(snap.id, snap.data() as Record<string, unknown>));
    },
    (err) => {
      onError?.(err);
    }
  );
}

export function subscribeAiChatMessages(
  sessionId: string,
  onData: (messages: AiChatMessageDoc[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const id = sanitizeId(sessionId, 'chat');
  const q = query(
    collection(db, 'aiChats', id, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) =>
          mapMessageDoc(d.id, d.data() as Record<string, unknown>)
        )
      );
    },
    (err) => {
      onError?.(err);
    }
  );
}

export function subscribeAllAiChats(
  onData: (sessions: AiChatSession[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'aiChats'),
    orderBy('updatedAt', 'desc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      onData(
        snap.docs.map((d) =>
          mapSessionDoc(d.id, d.data() as Record<string, unknown>)
        )
      );
    },
    (err) => {
      onError?.(err);
    }
  );
}
