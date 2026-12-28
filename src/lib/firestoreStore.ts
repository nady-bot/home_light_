import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Timestamp,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  BRANCHES,
  CATEGORIES,
  DEFAULT_COUPONS,
  DEFAULT_STORE_SETTINGS,
  PACKAGES,
  PRODUCTS,
  SAMPLE_ORDERS,
  SERVICES,
  SHIPPING_RATES,
  type BranchInfo,
  type CategoryId,
  type CategoryInfo,
  type CouponCode,
  type HomePackage,
  type Product,
  type ProductReview,
  type ServiceItem,
  type ShippingRate,
  type StoreSettings,
  type StoredOrder,
} from '../data/storeData';
import {
  OperationType,
  auth,
  db,
  handleFirestoreError,
  type User,
} from './firebase';

export type OrderStatus = StoredOrder['status'];
export type BookingStatus = 'جديد' | 'مؤكد' | 'مكتمل' | 'ملغي';
export type InquiryStatus = 'جديد' | 'تم الرد' | 'مغلق';

export interface FirestoreOrder extends StoredOrder {
  status: OrderStatus;
  customerUid?: string | null;
  createdAtMs?: number;
}

export interface OrderTrackingSummary {
  orderNumber: string;
  status: OrderStatus;
  governorate: string;
  total: number;
  itemCount: number;
  createdAt: string;
}

export interface ServiceBookingRecord {
  refNumber: string;
  name: string;
  phone: string;
  city: string;
  serviceId: string;
  serviceTitle: string;
  preferredDate: string;
  notes: string;
  status: BookingStatus;
  createdAt: string;
  createdAtMs?: number;
}

export interface ContactInquiryRecord {
  id: string;
  name: string;
  phone: string;
  message: string;
  status: InquiryStatus;
  createdAt: string;
  createdAtMs?: number;
}

export interface AdminRecord {
  uid: string;
  email: string;
  note: string;
  createdAt: string;
  createdAtMs?: number;
}

export interface AdminEmailRecord {
  email: string;
  note: string;
  addedBy: string;
  createdAt: string;
  createdAtMs?: number;
}

export interface CouponValidationResult {
  valid: boolean;
  coupon?: CouponCode;
  discountAmount: number;
  error?: string;
}

function clampText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function sanitizeDocId(raw: string, fallbackPrefix = 'id'): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_\-]/g, '-');
  if (cleaned.length >= 2) {
    return cleaned.slice(0, 128);
  }
  return `${fallbackPrefix}-${Date.now()}`;
}

const REF_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateReferenceCode(prefix: string): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(-2);
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  let rand = '';
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(4);
    crypto.getRandomValues(bytes);
    for (let i = 0; i < bytes.length; i++) {
      rand += REF_ALPHABET[bytes[i] % REF_ALPHABET.length];
    }
  } else {
    for (let i = 0; i < 4; i++) {
      rand += REF_ALPHABET[Math.floor(Math.random() * REF_ALPHABET.length)];
    }
  }
  return `${prefix}-${yy}${mm}${dd}-${rand}`;
}

function formatTimestampDate(value: unknown): string {
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as Timestamp).toDate === 'function'
  ) {
    return (value as Timestamp).toDate().toISOString().slice(0, 10);
  }
  if (typeof value === 'string') {
    return value.slice(0, 10);
  }
  return new Date().toISOString().slice(0, 10);
}

function timestampToMs(value: unknown): number {
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as Timestamp).toDate === 'function'
  ) {
    return (value as Timestamp).toDate().getTime();
  }
  if (typeof value === 'string') {
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return Date.now();
}

export function getCategoryLabel(
  category: CategoryId,
  categoriesList: CategoryInfo[] = CATEGORIES
): string {
  return (
    categoriesList.find((cat) => cat.id === category)?.name ??
    CATEGORIES.find((cat) => cat.id === category)?.name ??
    category
  );
}

export function computeCouponDiscount(
  coupon: CouponCode,
  subtotal: number
): number {
  if (!coupon.active || subtotal < coupon.minOrder || subtotal <= 0) {
    return 0;
  }
  const rawDiscount =
    coupon.type === 'percent'
      ? Math.round((subtotal * coupon.value) / 100)
      : Math.round(coupon.value);
  return Math.max(0, Math.min(rawDiscount, Math.max(0, subtotal - 1)));
}

export async function checkIsUserAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  try {
    await getDocs(query(collection(db, 'admins'), limit(1)));
    return true;
  } catch {
    return false;
  }
}

export async function upsertUserProfile(
  user: User,
  isAdminUser: boolean
): Promise<void> {
  const path = `users/${user.uid}`;
  try {
    const ref = doc(db, 'users', user.uid);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        email: clampText(user.email ?? '', 160),
        displayName: clampText(user.displayName ?? 'مستخدم هوم لايت', 120),
        role: isAdminUser ? 'admin' : 'customer',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        email: clampText(user.email ?? '', 160),
        displayName: clampText(user.displayName ?? 'مستخدم هوم لايت', 120),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchStoreProducts(): Promise<{
  items: Product[];
  fromFirestore: boolean;
}> {
  const path = 'products';
  try {
    const q = query(collection(db, path), where('price', '>', 0), limit(100));
    const snap = await getDocs(q);
    if (snap.empty) {
      return { items: PRODUCTS, fromFirestore: false };
    }
    const items = snap.docs.map((d) => {
      const data = d.data();
      const stockQuantity =
        typeof data.stockQuantity === 'number' ? data.stockQuantity : undefined;
      return {
        id: String(data.id ?? d.id),
        sku: String(data.sku ?? ''),
        name: String(data.name ?? ''),
        category: data.category as CategoryId,
        categoryLabel: String(data.categoryLabel ?? ''),
        price: Number(data.price ?? 0),
        oldPrice:
          typeof data.oldPrice === 'number' && data.oldPrice > 0
            ? data.oldPrice
            : undefined,
        shortSpec: String(data.shortSpec ?? ''),
        description: String(data.description ?? ''),
        warranty: String(data.warranty ?? ''),
        inStock:
          stockQuantity !== undefined
            ? Boolean(data.inStock) && stockQuantity > 0
            : Boolean(data.inStock),
        stockQuantity,
        featured: Boolean(data.featured),
        variants: Array.isArray(data.variants)
          ? data.variants.map(String)
          : ['قياسي'],
        specs: Array.isArray(data.specs)
          ? data.specs.map((s: { label?: unknown; value?: unknown }) => ({
              label: String(s?.label ?? ''),
              value: String(s?.value ?? ''),
            }))
          : [],
        visual: (data.visual as Product['visual']) ?? {
          type: 'photo',
          src: '/src/assets/images/homelite_cat_lighting_1797575638872.jpg',
        },
        galleryImages: Array.isArray(data.galleryImages)
          ? data.galleryImages.map(String).filter(Boolean).slice(0, 5)
          : undefined,
      };
    });
    return { items, fromFirestore: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchStoreCategories(): Promise<{
  items: CategoryInfo[];
  fromFirestore: boolean;
}> {
  const path = 'categories';
  try {
    const q = query(collection(db, path), where('name', '>=', ''), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) {
      return { items: CATEGORIES, fromFirestore: false };
    }
    const items = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        name: String(data.name ?? ''),
        subtitle: String(data.subtitle ?? ''),
        image: String(
          data.image ?? '/src/assets/images/homelite_cat_lighting_1797575638872.jpg'
        ),
        alt: String(data.alt ?? data.name ?? ''),
      };
    });
    return { items, fromFirestore: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function ensureDefaultCategoriesInFirestore(): Promise<void> {
  const path = 'categories';
  try {
    const existingSnap = await getDocs(
      query(collection(db, path), where('name', '>=', ''), limit(1))
    );
    if (!existingSnap.empty) return;
    const batch = writeBatch(db);
    for (const category of CATEGORIES) {
      const catId = sanitizeDocId(category.id, 'cat');
      batch.set(doc(db, 'categories', catId), {
        id: catId,
        name: clampText(category.name, 80),
        subtitle: clampText(category.subtitle, 160),
        image: clampText(category.image, 250000),
        alt: clampText(category.alt, 180),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCategoryToFirestore(
  category: CategoryInfo,
  isNew: boolean
): Promise<void> {
  const id = sanitizeDocId(category.id, 'cat');
  const path = `categories/${id}`;
  try {
    const cleanPayload = {
      name: clampText(category.name, 80),
      subtitle: clampText(category.subtitle || 'تجهيزات كهربائية حديثة', 160),
      image: clampText(
        category.image ||
          '/src/assets/images/homelite_cat_lighting_1797575638872.jpg',
        250000
      ),
      alt: clampText(category.alt || category.name, 180),
      updatedAt: serverTimestamp(),
    };

    const ref = doc(db, 'categories', id);
    if (isNew) {
      await setDoc(ref, {
        id,
        ...cleanPayload,
        createdAt: serverTimestamp(),
      });
    } else {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, cleanPayload);
      } else {
        await setDoc(ref, {
          id,
          ...cleanPayload,
          createdAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(
      error,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      path
    );
  }
}

export async function deleteCategoryFromFirestore(
  categoryId: string
): Promise<void> {
  const id = sanitizeDocId(categoryId, 'cat');
  const path = `categories/${id}`;
  try {
    await deleteDoc(doc(db, 'categories', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchStorePackages(): Promise<{
  items: HomePackage[];
  fromFirestore: boolean;
}> {
  const path = 'packages';
  try {
    const q = query(collection(db, path), where('price', '>', 0), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) {
      return { items: PACKAGES, fromFirestore: false };
    }
    const items = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        name: String(data.name ?? ''),
        areaLabel: String(data.areaLabel ?? ''),
        description: String(data.description ?? ''),
        price: Number(data.price ?? 0),
        regularPrice: Number(data.regularPrice ?? 0),
        items: Array.isArray(data.items) ? data.items.map(String) : [],
        warranty: String(data.warranty ?? ''),
        productIdToAdd: String(data.productIdToAdd ?? 'p-brass-pendant'),
      };
    });
    return { items, fromFirestore: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchStoreShippingRates(): Promise<{
  items: ShippingRate[];
  fromFirestore: boolean;
}> {
  const path = 'shippingRates';
  try {
    const q = query(collection(db, path), where('fee', '>=', 0), limit(50));
    const snap = await getDocs(q);
    if (snap.empty) {
      return { items: SHIPPING_RATES, fromFirestore: false };
    }
    const items = snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          governorate: String(data.governorate ?? ''),
          fee: Number(data.fee ?? 0),
          freeThreshold: Number(data.freeThreshold ?? 3000),
          estimatedDays: String(data.estimatedDays ?? '48 ساعة'),
        };
      })
      .sort((a, b) => a.fee - b.fee);
    return { items, fromFirestore: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function ensureDefaultShippingRatesInFirestore(): Promise<void> {
  const path = 'shippingRates';
  try {
    const existingSnap = await getDocs(
      query(collection(db, path), where('fee', '>=', 0), limit(1))
    );
    if (!existingSnap.empty) return;
    const batch = writeBatch(db);
    for (const rate of SHIPPING_RATES) {
      const id = sanitizeDocId(rate.id, 'ship');
      batch.set(doc(db, 'shippingRates', id), {
        id,
        governorate: clampText(rate.governorate, 60),
        fee: Math.max(0, Number(rate.fee)),
        freeThreshold: Math.max(0, Number(rate.freeThreshold)),
        estimatedDays: clampText(rate.estimatedDays, 60),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveShippingRateToFirestore(
  rate: ShippingRate,
  isNew: boolean
): Promise<void> {
  const id = sanitizeDocId(rate.id, 'ship');
  const path = `shippingRates/${id}`;
  try {
    const cleanPayload = {
      governorate: clampText(rate.governorate, 60),
      fee: Math.max(0, Math.min(5000, Math.round(Number(rate.fee)))),
      freeThreshold: Math.max(
        0,
        Math.min(100000, Math.round(Number(rate.freeThreshold)))
      ),
      estimatedDays: clampText(rate.estimatedDays || '48 ساعة عمل', 60),
      updatedAt: serverTimestamp(),
    };
    const ref = doc(db, 'shippingRates', id);
    if (isNew) {
      await setDoc(ref, { id, ...cleanPayload, createdAt: serverTimestamp() });
    } else {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, cleanPayload);
      } else {
        await setDoc(ref, { id, ...cleanPayload, createdAt: serverTimestamp() });
      }
    }
  } catch (error) {
    handleFirestoreError(
      error,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      path
    );
  }
}

export async function deleteShippingRateFromFirestore(
  rateId: string
): Promise<void> {
  const id = sanitizeDocId(rateId, 'ship');
  const path = `shippingRates/${id}`;
  try {
    await deleteDoc(doc(db, 'shippingRates', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAllCoupons(): Promise<CouponCode[]> {
  const path = 'coupons';
  try {
    const snap = await getDocs(query(collection(db, path), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        code: String(data.code ?? d.id),
        type: (data.type as CouponCode['type']) ?? 'fixed',
        value: Number(data.value ?? 0),
        minOrder: Number(data.minOrder ?? 0),
        active: Boolean(data.active),
        description: String(data.description ?? ''),
        expiresAt:
          typeof data.expiresAt === 'string' && data.expiresAt.trim()
            ? data.expiresAt.trim().slice(0, 10)
            : undefined,
        usageLimit:
          typeof data.usageLimit === 'number' && data.usageLimit > 0
            ? Math.floor(data.usageLimit)
            : undefined,
        usedCount:
          typeof data.usedCount === 'number' && data.usedCount >= 0
            ? Math.floor(data.usedCount)
            : 0,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function ensureDefaultCouponsInFirestore(): Promise<void> {
  const path = 'coupons';
  try {
    const existingSnap = await getDocs(query(collection(db, path), limit(1)));
    if (!existingSnap.empty) return;
    const batch = writeBatch(db);
    for (const coupon of DEFAULT_COUPONS) {
      const code = sanitizeDocId(coupon.code.toUpperCase(), 'CPN');
      batch.set(doc(db, 'coupons', code), {
        code,
        type: coupon.type,
        value: Number(coupon.value),
        minOrder: Number(coupon.minOrder),
        active: Boolean(coupon.active),
        description: clampText(coupon.description, 160),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCouponToFirestore(
  coupon: CouponCode,
  isNew: boolean
): Promise<void> {
  const code = sanitizeDocId(coupon.code.toUpperCase(), 'CPN');
  const path = `coupons/${code}`;
  try {
    const safeValue =
      coupon.type === 'percent'
        ? Math.max(1, Math.min(90, Math.round(Number(coupon.value))))
        : Math.max(1, Math.min(100000, Math.round(Number(coupon.value))));
    const rawExpires = coupon.expiresAt?.trim() ?? '';
    const safeExpires = /^\d{4}-\d{2}-\d{2}$/.test(rawExpires) ? rawExpires : '';
    const safeUsageLimit =
      typeof coupon.usageLimit === 'number' && coupon.usageLimit > 0
        ? Math.max(1, Math.min(100000, Math.floor(coupon.usageLimit)))
        : 0;

    const cleanPayload: Record<string, unknown> = {
      type: coupon.type,
      value: safeValue,
      minOrder: Math.max(0, Math.min(1000000, Math.round(Number(coupon.minOrder)))),
      active: Boolean(coupon.active),
      description: clampText(coupon.description || `كود خصم ${code}`, 160),
      expiresAt: safeExpires,
      usageLimit: safeUsageLimit,
      updatedAt: serverTimestamp(),
    };
    const ref = doc(db, 'coupons', code);
    if (isNew) {
      await setDoc(ref, {
        code,
        ...cleanPayload,
        usedCount: 0,
        createdAt: serverTimestamp(),
      });
    } else {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, cleanPayload);
      } else {
        await setDoc(ref, {
          code,
          ...cleanPayload,
          usedCount: 0,
          createdAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(
      error,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      path
    );
  }
}

export async function deleteCouponFromFirestore(codeInput: string): Promise<void> {
  const code = sanitizeDocId(codeInput.toUpperCase(), 'CPN');
  const path = `coupons/${code}`;
  try {
    await deleteDoc(doc(db, 'coupons', code));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function validateCouponCode(
  rawCode: string,
  subtotal: number
): Promise<CouponValidationResult> {
  const trimmed = rawCode.trim().toUpperCase();
  if (trimmed.length < 2) {
    return { valid: false, discountAmount: 0, error: 'أدخل كود خصم صحيح.' };
  }
  const code = sanitizeDocId(trimmed, 'CPN');
  const path = `coupons/${code}`;
  try {
    let coupon: CouponCode | null = null;
    const snap = await getDoc(doc(db, 'coupons', code));
    if (snap.exists()) {
      const data = snap.data();
      coupon = {
        code: String(data.code ?? code),
        type: (data.type as CouponCode['type']) ?? 'fixed',
        value: Number(data.value ?? 0),
        minOrder: Number(data.minOrder ?? 0),
        active: Boolean(data.active),
        description: String(data.description ?? ''),
        expiresAt:
          typeof data.expiresAt === 'string' && data.expiresAt.trim()
            ? data.expiresAt.trim().slice(0, 10)
            : undefined,
        usageLimit:
          typeof data.usageLimit === 'number' && data.usageLimit > 0
            ? Math.floor(data.usageLimit)
            : undefined,
        usedCount:
          typeof data.usedCount === 'number' && data.usedCount >= 0
            ? Math.floor(data.usedCount)
            : 0,
      };
    } else {
      const seeded = await checkCatalogSeeded();
      if (!seeded) {
        coupon = DEFAULT_COUPONS.find((c) => c.code === code) ?? null;
      }
    }

    if (!coupon) {
      return {
        valid: false,
        discountAmount: 0,
        error: 'كود الخصم غير موجود أو منتهي الصلاحية.',
      };
    }
    if (!coupon.active) {
      return {
        valid: false,
        discountAmount: 0,
        error: 'هذا الكوبون موقوف حالياً.',
      };
    }
    if (coupon.expiresAt && /^\d{4}-\d{2}-\d{2}$/.test(coupon.expiresAt)) {
      const todayIso = new Date().toISOString().slice(0, 10);
      if (coupon.expiresAt < todayIso) {
        return {
          valid: false,
          discountAmount: 0,
          error: 'انتهت صلاحية كود الخصم.',
        };
      }
    }
    if (
      typeof coupon.usageLimit === 'number' &&
      coupon.usageLimit > 0 &&
      (coupon.usedCount ?? 0) >= coupon.usageLimit
    ) {
      return {
        valid: false,
        discountAmount: 0,
        error: 'تم استنفاد الحد الأقصى لاستخدام هذا الكوبون.',
      };
    }
    if (subtotal < coupon.minOrder) {
      return {
        valid: false,
        discountAmount: 0,
        error: `الحد الأدنى لتطبيق هذا الكوبون هو ${coupon.minOrder.toLocaleString('en-US')} ج.م.`,
      };
    }

    const discountAmount = computeCouponDiscount(coupon, subtotal);
    return { valid: true, coupon, discountAmount };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchStoreBranches(): Promise<{
  items: BranchInfo[];
  fromFirestore: boolean;
}> {
  const path = 'branches';
  try {
    const q = query(collection(db, path), where('name', '>=', ''), limit(30));
    const snap = await getDocs(q);
    if (snap.empty) {
      return { items: BRANCHES, fromFirestore: false };
    }
    const items = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: String(data.id ?? d.id),
        city: String(data.city ?? ''),
        name: String(data.name ?? ''),
        address: String(data.address ?? ''),
        hours: String(data.hours ?? ''),
        phone: String(data.phone ?? ''),
      };
    });
    return { items, fromFirestore: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function ensureDefaultBranchesInFirestore(): Promise<void> {
  const path = 'branches';
  try {
    const existingSnap = await getDocs(
      query(collection(db, path), where('name', '>=', ''), limit(1))
    );
    if (!existingSnap.empty) return;
    const batch = writeBatch(db);
    for (const branch of BRANCHES) {
      const id = sanitizeDocId(branch.id, 'br');
      batch.set(doc(db, 'branches', id), {
        id,
        city: clampText(branch.city, 60),
        name: clampText(branch.name, 120),
        address: clampText(branch.address, 240),
        hours: clampText(branch.hours, 120),
        phone: clampText(branch.phone, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveBranchToFirestore(
  branch: BranchInfo,
  isNew: boolean
): Promise<void> {
  const id = sanitizeDocId(branch.id, 'br');
  const path = `branches/${id}`;
  try {
    const cleanPayload = {
      city: clampText(branch.city, 60),
      name: clampText(branch.name, 120),
      address: clampText(branch.address, 240),
      hours: clampText(branch.hours, 120),
      phone: clampText(branch.phone, 40),
      updatedAt: serverTimestamp(),
    };
    const ref = doc(db, 'branches', id);
    if (isNew) {
      await setDoc(ref, { id, ...cleanPayload, createdAt: serverTimestamp() });
    } else {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, cleanPayload);
      } else {
        await setDoc(ref, { id, ...cleanPayload, createdAt: serverTimestamp() });
      }
    }
  } catch (error) {
    handleFirestoreError(
      error,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      path
    );
  }
}

export async function deleteBranchFromFirestore(branchId: string): Promise<void> {
  const id = sanitizeDocId(branchId, 'br');
  const path = `branches/${id}`;
  try {
    await deleteDoc(doc(db, 'branches', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchStoreServices(): Promise<{
  items: ServiceItem[];
  fromFirestore: boolean;
}> {
  const path = 'services';
  try {
    const q = query(
      collection(db, path),
      where('startingPrice', '>=', 0),
      limit(30)
    );
    const snap = await getDocs(q);
    if (snap.empty) {
      return { items: SERVICES, fromFirestore: false };
    }
    const items = snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          number: String(data.number ?? '01'),
          title: String(data.title ?? ''),
          summary: String(data.summary ?? ''),
          duration: String(data.duration ?? ''),
          startingPrice: Number(data.startingPrice ?? 0),
          deliverables: Array.isArray(data.deliverables)
            ? data.deliverables.map(String)
            : [],
        };
      })
      .sort((a, b) => a.number.localeCompare(b.number));
    return { items, fromFirestore: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function ensureDefaultServicesInFirestore(): Promise<void> {
  const path = 'services';
  try {
    const existingSnap = await getDocs(
      query(collection(db, path), where('startingPrice', '>=', 0), limit(1))
    );
    if (!existingSnap.empty) return;
    const batch = writeBatch(db);
    for (const srv of SERVICES) {
      const id = sanitizeDocId(srv.id, 'srv');
      batch.set(doc(db, 'services', id), {
        id,
        number: clampText(srv.number, 12),
        title: clampText(srv.title, 160),
        summary: clampText(srv.summary, 500),
        duration: clampText(srv.duration, 120),
        startingPrice: Math.max(0, Number(srv.startingPrice)),
        deliverables: srv.deliverables.slice(0, 12).map((d) => clampText(d, 240)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveServiceToFirestore(
  service: ServiceItem,
  isNew: boolean
): Promise<void> {
  const id = sanitizeDocId(service.id, 'srv');
  const path = `services/${id}`;
  try {
    const cleanPayload = {
      number: clampText(service.number || '01', 12),
      title: clampText(service.title, 160),
      summary: clampText(service.summary, 500),
      duration: clampText(service.duration || 'خلال 24 ساعة', 120),
      startingPrice: Math.max(0, Math.min(100000, Number(service.startingPrice))),
      deliverables:
        service.deliverables.length > 0
          ? service.deliverables.slice(0, 12).map((d) => clampText(d, 240))
          : ['تنفيذ معتمد وفق معايير الأمان'],
      updatedAt: serverTimestamp(),
    };
    const ref = doc(db, 'services', id);
    if (isNew) {
      await setDoc(ref, { id, ...cleanPayload, createdAt: serverTimestamp() });
    } else {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        await updateDoc(ref, cleanPayload);
      } else {
        await setDoc(ref, { id, ...cleanPayload, createdAt: serverTimestamp() });
      }
    }
  } catch (error) {
    handleFirestoreError(
      error,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      path
    );
  }
}

export async function deleteServiceFromFirestore(
  serviceId: string
): Promise<void> {
  const id = sanitizeDocId(serviceId, 'srv');
  const path = `services/${id}`;
  try {
    await deleteDoc(doc(db, 'services', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function checkCatalogSeeded(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'storeMeta', 'seedState'));
    return snap.exists() && Boolean(snap.data()?.seeded);
  } catch {
    return false;
  }
}

export async function seedInitialCatalogToFirestore(): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const path = 'storeMeta/seedState';
  try {
    const batch = writeBatch(db);
    for (const category of CATEGORIES) {
      const catId = sanitizeDocId(category.id, 'cat');
      batch.set(doc(db, 'categories', catId), {
        id: catId,
        name: clampText(category.name, 80),
        subtitle: clampText(category.subtitle, 160),
        image: clampText(category.image, 250000),
        alt: clampText(category.alt, 180),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const product of PRODUCTS) {
      const stockQuantity =
        typeof product.stockQuantity === 'number'
          ? product.stockQuantity
          : product.inStock
            ? 15
            : 0;
      const payload: Record<string, unknown> = {
        id: sanitizeDocId(product.id, 'prod'),
        sku: sanitizeDocId(product.sku, 'HL'),
        name: clampText(product.name, 160),
        category: product.category,
        categoryLabel: clampText(product.categoryLabel, 60),
        price: Number(product.price),
        shortSpec: clampText(product.shortSpec, 120),
        description: clampText(product.description, 1200),
        warranty: clampText(product.warranty, 100),
        inStock: stockQuantity > 0 && Boolean(product.inStock),
        stockQuantity,
        featured: Boolean(product.featured),
        variants: product.variants.slice(0, 12).map((v) => clampText(v, 80)),
        specs: product.specs.slice(0, 20),
        visual: product.visual,
        galleryImages: (product.galleryImages ?? []).slice(0, 5),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (typeof product.oldPrice === 'number' && product.oldPrice > 0) {
        payload.oldPrice = Number(product.oldPrice);
      }
      batch.set(doc(db, 'products', product.id), payload);
    }

    for (const pkg of PACKAGES) {
      batch.set(doc(db, 'packages', pkg.id), {
        id: sanitizeDocId(pkg.id, 'pkg'),
        name: clampText(pkg.name, 160),
        areaLabel: clampText(pkg.areaLabel, 120),
        description: clampText(pkg.description, 1000),
        price: Number(pkg.price),
        regularPrice: Number(pkg.regularPrice),
        items: pkg.items.slice(0, 20).map((i) => clampText(i, 200)),
        warranty: clampText(pkg.warranty, 120),
        productIdToAdd: sanitizeDocId(pkg.productIdToAdd, 'p-brass-pendant'),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const rate of SHIPPING_RATES) {
      const id = sanitizeDocId(rate.id, 'ship');
      batch.set(doc(db, 'shippingRates', id), {
        id,
        governorate: clampText(rate.governorate, 60),
        fee: Number(rate.fee),
        freeThreshold: Number(rate.freeThreshold),
        estimatedDays: clampText(rate.estimatedDays, 60),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const coupon of DEFAULT_COUPONS) {
      const code = sanitizeDocId(coupon.code.toUpperCase(), 'CPN');
      batch.set(doc(db, 'coupons', code), {
        code,
        type: coupon.type,
        value: Number(coupon.value),
        minOrder: Number(coupon.minOrder),
        active: Boolean(coupon.active),
        description: clampText(coupon.description, 160),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const branch of BRANCHES) {
      const id = sanitizeDocId(branch.id, 'br');
      batch.set(doc(db, 'branches', id), {
        id,
        city: clampText(branch.city, 60),
        name: clampText(branch.name, 120),
        address: clampText(branch.address, 240),
        hours: clampText(branch.hours, 120),
        phone: clampText(branch.phone, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const srv of SERVICES) {
      const id = sanitizeDocId(srv.id, 'srv');
      batch.set(doc(db, 'services', id), {
        id,
        number: clampText(srv.number, 12),
        title: clampText(srv.title, 160),
        summary: clampText(srv.summary, 500),
        duration: clampText(srv.duration, 120),
        startingPrice: Number(srv.startingPrice),
        deliverables: srv.deliverables.slice(0, 12).map((d) => clampText(d, 240)),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const sample of SAMPLE_ORDERS) {
      const orderId = sanitizeDocId(sample.orderNumber, 'HL');
      batch.set(doc(db, 'orders', orderId), {
        orderNumber: orderId,
        customerUid: null,
        customerName: clampText(sample.customerName, 120),
        phone: clampText(sample.phone, 24),
        governorate: clampText(sample.governorate, 60),
        address: clampText(sample.address, 300),
        paymentMethod: sample.paymentMethod,
        status: 'قيد التجهيز',
        subtotal: Number(sample.total),
        shippingFee: 0,
        discountAmount: 0,
        couponCode: null,
        total: Number(sample.total),
        items: sample.items,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'orderTracking', orderId), {
        orderNumber: orderId,
        status: 'قيد التجهيز',
        governorate: clampText(sample.governorate, 60),
        total: Number(sample.total),
        itemCount: sample.items.reduce((s, item) => s + item.quantity, 0),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'storeMeta', 'seedState'), {
      seeded: true,
      seededBy: uid,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveProductToFirestore(
  product: Product,
  isNew: boolean
): Promise<void> {
  const id = sanitizeDocId(product.id, 'p');
  const path = `products/${id}`;
  try {
    const rawStock =
      typeof product.stockQuantity === 'number'
        ? Math.max(0, Math.min(100000, Math.floor(product.stockQuantity)))
        : product.inStock
          ? 15
          : 0;
    const finalInStock = rawStock > 0 && Boolean(product.inStock);
    const cleanGallery = (product.galleryImages ?? [])
      .filter((img) => typeof img === 'string' && img.trim().length > 0)
      .slice(0, 5)
      .map((img) => clampText(img, 250000));

    const cleanPayload: Record<string, unknown> = {
      id,
      sku: sanitizeDocId(product.sku, 'HL'),
      name: clampText(product.name, 160),
      category: sanitizeDocId(product.category, 'cat'),
      categoryLabel: clampText(product.categoryLabel || 'تجهيزات كهربائية', 60),
      price: Math.max(1, Number(product.price)),
      oldPrice:
        typeof product.oldPrice === 'number' && product.oldPrice > 0
          ? Number(product.oldPrice)
          : null,
      shortSpec: clampText(product.shortSpec || 'مواصفات معتمدة', 120),
      description: clampText(product.description, 1200),
      warranty: clampText(product.warranty || 'ضمان سنتين', 100),
      inStock: finalInStock,
      stockQuantity: rawStock,
      featured: Boolean(product.featured),
      variants:
        product.variants.length > 0
          ? product.variants.slice(0, 12).map((v) => clampText(v, 80))
          : ['قياسي'],
      specs: product.specs.slice(0, 20).map((s) => ({
        label: clampText(s.label, 60),
        value: clampText(s.value, 100),
      })),
      visual: product.visual,
      galleryImages: cleanGallery,
      updatedAt: serverTimestamp(),
    };

    const ref = doc(db, 'products', id);
    if (isNew) {
      await setDoc(ref, {
        ...cleanPayload,
        createdAt: serverTimestamp(),
      });
    } else {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const { id: _ignoreId, ...updateFields } = cleanPayload;
        await updateDoc(ref, updateFields);
      } else {
        await setDoc(ref, {
          ...cleanPayload,
          createdAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(
      error,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      path
    );
  }
}

export async function deleteProductFromFirestore(
  productId: string
): Promise<void> {
  const id = sanitizeDocId(productId, 'p');
  const path = `products/${id}`;
  try {
    await deleteDoc(doc(db, 'products', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function savePackageToFirestore(
  pkg: HomePackage,
  isNew: boolean
): Promise<void> {
  const id = sanitizeDocId(pkg.id, 'pkg');
  const path = `packages/${id}`;
  try {
    const safePrice = Math.max(1, Number(pkg.price));
    const safeRegular = Math.max(safePrice, Number(pkg.regularPrice));
    const cleanPayload = {
      name: clampText(pkg.name, 160),
      areaLabel: clampText(pkg.areaLabel, 120),
      description: clampText(pkg.description, 1000),
      price: safePrice,
      regularPrice: safeRegular,
      items:
        pkg.items.length > 0
          ? pkg.items.slice(0, 20).map((i) => clampText(i, 200))
          : ['مجموعة متكاملة'],
      warranty: clampText(pkg.warranty || 'ضمان سنتين', 120),
      productIdToAdd: sanitizeDocId(pkg.productIdToAdd, 'p-brass-pendant'),
      updatedAt: serverTimestamp(),
    };

    if (isNew) {
      await setDoc(doc(db, 'packages', id), {
        id,
        ...cleanPayload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'packages', id), cleanPayload);
    }
  } catch (error) {
    handleFirestoreError(
      error,
      isNew ? OperationType.CREATE : OperationType.UPDATE,
      path
    );
  }
}

export async function deletePackageFromFirestore(
  packageId: string
): Promise<void> {
  const id = sanitizeDocId(packageId, 'pkg');
  const path = `packages/${id}`;
  try {
    await deleteDoc(doc(db, 'packages', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function submitOrderToFirestore(input: {
  customerName: string;
  phone: string;
  governorate: string;
  address: string;
  paymentMethod: 'cod' | 'card' | 'wallet';
  couponCode?: string | null;
  shippingRates?: ShippingRate[];
  items: Array<{
    productId?: string;
    packageId?: string;
    name: string;
    variant: string;
    quantity: number;
    price: number;
  }>;
}): Promise<FirestoreOrder> {
  let orderNumber = generateReferenceCode('HL');
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const existingTracking = await getDoc(doc(db, 'orderTracking', orderNumber));
      if (!existingTracking.exists()) break;
      orderNumber = generateReferenceCode('HL');
    } catch {
      break;
    }
  }
  const path = `orders/${orderNumber}`;
  const customerUid =
    auth.currentUser && auth.currentUser.emailVerified
      ? auth.currentUser.uid
      : null;

  try {
    const batch = writeBatch(db);
    const verifiedItems: StoredOrder['items'] = [];
    const stockDeductions = new Map<string, { existingQty: number; qtyToDeduct: number }>();

    for (const rawItem of input.items.slice(0, 30)) {
      const qty = Math.max(1, Math.floor(Number(rawItem.quantity)));
      let verifiedPrice = Math.max(0, Number(rawItem.price));
      const cleanName = clampText(rawItem.name, 160);

      if (rawItem.packageId) {
        const pkgSnap = await getDoc(
          doc(db, 'packages', sanitizeDocId(rawItem.packageId, 'pkg'))
        );
        if (pkgSnap.exists() && typeof pkgSnap.data()?.price === 'number') {
          verifiedPrice = Number(pkgSnap.data()?.price);
        }
      } else if (rawItem.productId) {
        const prodId = sanitizeDocId(rawItem.productId, 'p');
        const prodSnap = await getDoc(doc(db, 'products', prodId));
        if (prodSnap.exists()) {
          const pData = prodSnap.data();
          if (typeof pData?.price === 'number' && pData.price > 0) {
            verifiedPrice = Number(pData.price);
          }
          if (typeof pData?.stockQuantity === 'number') {
            const currentAccum = stockDeductions.get(prodId)?.qtyToDeduct ?? 0;
            const totalNeeded = currentAccum + qty;
            if (pData.stockQuantity < totalNeeded) {
              throw new Error(
                `INSUFFICIENT_STOCK:${cleanName}:${pData.stockQuantity}`
              );
            }
            stockDeductions.set(prodId, {
              existingQty: pData.stockQuantity,
              qtyToDeduct: totalNeeded,
            });
          }
        }
      }

      verifiedItems.push({
        ...(rawItem.productId
          ? { productId: sanitizeDocId(rawItem.productId, 'p') }
          : {}),
        name: cleanName,
        variant: clampText(rawItem.variant, 80),
        quantity: qty,
        price: verifiedPrice,
      });
    }

    const subtotal = verifiedItems.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0
    );

    let appliedCouponCode: string | null = null;
    let discountAmount = 0;
    if (input.couponCode && input.couponCode.trim().length >= 2) {
      const couponCheck = await validateCouponCode(input.couponCode, subtotal);
      if (couponCheck.valid && couponCheck.coupon) {
        appliedCouponCode = couponCheck.coupon.code;
        discountAmount = couponCheck.discountAmount;
      }
    }

    const ratesList =
      input.shippingRates && input.shippingRates.length > 0
        ? input.shippingRates
        : SHIPPING_RATES;
    const matchedRate =
      ratesList.find((r) => r.governorate === input.governorate) ??
      ratesList[ratesList.length - 1];
    const shippingFee =
      !matchedRate ||
      subtotal === 0 ||
      (matchedRate.freeThreshold > 0 && subtotal >= matchedRate.freeThreshold)
        ? 0
        : Math.max(0, Number(matchedRate.fee));

    const total = Math.max(1, subtotal - discountAmount + shippingFee);
    const itemCount = verifiedItems.reduce((sum, item) => sum + item.quantity, 0);

    for (const [prodId, info] of stockDeductions.entries()) {
      const nextStock = Math.max(0, info.existingQty - info.qtyToDeduct);
      batch.update(doc(db, 'products', prodId), {
        stockQuantity: nextStock,
        inStock: nextStock > 0,
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'orders', orderNumber), {
      orderNumber,
      customerUid,
      customerName: clampText(input.customerName, 120),
      phone: clampText(input.phone, 24),
      governorate: clampText(input.governorate, 60),
      address: clampText(input.address, 300),
      paymentMethod: input.paymentMethod,
      status: 'قيد التجهيز',
      subtotal,
      shippingFee,
      discountAmount,
      couponCode: appliedCouponCode,
      total,
      items: verifiedItems,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'orderTracking', orderNumber), {
      orderNumber,
      status: 'قيد التجهيز',
      governorate: clampText(input.governorate, 60),
      total,
      itemCount: Math.max(1, itemCount),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await batch.commit();

    if (appliedCouponCode) {
      void updateDoc(doc(db, 'coupons', sanitizeDocId(appliedCouponCode, 'CPN')), {
        usedCount: increment(1),
        updatedAt: serverTimestamp(),
      }).catch(() => {
        // Non-blocking: order already succeeded; ignore if coupon is seeded-only fallback
      });
    }

    sendServerNotification({
      type: 'order',
      title: `طلب رقم #${orderNumber} (${total.toLocaleString('en-US')} ج.م)`,
      lines: [
        `العميل: ${clampText(input.customerName, 120)}`,
        `الهاتف: ${clampText(input.phone, 24)}`,
        `المحافظة: ${clampText(input.governorate, 60)}`,
        `عدد القطع: ${itemCount}`,
      ],
    });

    return {
      orderNumber,
      customerUid,
      createdAt: new Date().toISOString().slice(0, 10),
      customerName: clampText(input.customerName, 120),
      phone: clampText(input.phone, 24),
      governorate: clampText(input.governorate, 60),
      address: clampText(input.address, 300),
      paymentMethod: input.paymentMethod,
      status: 'قيد التجهيز',
      subtotal,
      shippingFee,
      discountAmount,
      couponCode: appliedCouponCode ?? undefined,
      total,
      items: verifiedItems,
    };
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.startsWith('INSUFFICIENT_STOCK:')
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function lookupOrderTracking(
  orderNumberInput: string
): Promise<OrderTrackingSummary | null> {
  const normalized = sanitizeDocId(
    orderNumberInput.trim().toUpperCase().replace(/^#/, ''),
    'HL'
  );
  const path = `orderTracking/${normalized}`;
  try {
    const snap = await getDoc(doc(db, 'orderTracking', normalized));
    if (snap.exists()) {
      const data = snap.data();
      return {
        orderNumber: String(data.orderNumber ?? normalized),
        status: data.status as OrderStatus,
        governorate: String(data.governorate ?? ''),
        total: Number(data.total ?? 0),
        itemCount: Number(data.itemCount ?? 1),
        createdAt: formatTimestampDate(data.createdAt),
      };
    }
    const sample = SAMPLE_ORDERS.find(
      (o) => o.orderNumber.toUpperCase() === normalized
    );
    if (sample) {
      return {
        orderNumber: sample.orderNumber,
        status: sample.status,
        governorate: sample.governorate,
        total: sample.total,
        itemCount: sample.items.reduce((s, i) => s + i.quantity, 0),
        createdAt: sample.createdAt,
      };
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchMyOrders(uid: string): Promise<FirestoreOrder[]> {
  const path = 'orders';
  try {
    const q = query(
      collection(db, path),
      where('customerUid', '==', uid),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          orderNumber: String(data.orderNumber ?? d.id),
          customerUid: data.customerUid ? String(data.customerUid) : null,
          createdAt: formatTimestampDate(data.createdAt),
          customerName: String(data.customerName ?? ''),
          phone: String(data.phone ?? ''),
          governorate: String(data.governorate ?? ''),
          address: String(data.address ?? ''),
          paymentMethod:
            (data.paymentMethod as StoredOrder['paymentMethod']) ?? 'cod',
          status: (data.status as OrderStatus) ?? 'قيد التجهيز',
          subtotal:
            typeof data.subtotal === 'number' ? data.subtotal : undefined,
          shippingFee:
            typeof data.shippingFee === 'number' ? data.shippingFee : undefined,
          discountAmount:
            typeof data.discountAmount === 'number'
              ? data.discountAmount
              : undefined,
          couponCode: data.couponCode ? String(data.couponCode) : undefined,
          total: Number(data.total ?? 0),
          items: Array.isArray(data.items) ? data.items : [],
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitBookingToFirestore(input: {
  name: string;
  phone: string;
  city: string;
  serviceId: string;
  serviceTitle: string;
  preferredDate: string;
  notes: string;
}): Promise<ServiceBookingRecord> {
  const refNumber = generateReferenceCode('SRV');
  const path = `serviceBookings/${refNumber}`;
  try {
    await setDoc(doc(db, 'serviceBookings', refNumber), {
      refNumber,
      name: clampText(input.name, 120),
      phone: clampText(input.phone, 24),
      city: clampText(input.city, 80),
      serviceId: sanitizeDocId(input.serviceId, 'srv'),
      serviceTitle: clampText(input.serviceTitle, 160),
      preferredDate: clampText(input.preferredDate, 20),
      notes: clampText(input.notes, 500),
      status: 'جديد',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    sendServerNotification({
      type: 'booking',
      title: `حجز رقم #${refNumber}`,
      lines: [
        `الخدمة: ${clampText(input.serviceTitle, 160)}`,
        `العميل: ${clampText(input.name, 120)}`,
        `الهاتف: ${clampText(input.phone, 24)}`,
        `المدينة: ${clampText(input.city, 80)}`,
        `التاريخ المفضل: ${clampText(input.preferredDate, 20)}`,
      ],
    });
    return {
      refNumber,
      name: clampText(input.name, 120),
      phone: clampText(input.phone, 24),
      city: clampText(input.city, 80),
      serviceId: input.serviceId,
      serviceTitle: clampText(input.serviceTitle, 160),
      preferredDate: input.preferredDate,
      notes: clampText(input.notes, 500),
      status: 'جديد',
      createdAt: new Date().toISOString().slice(0, 10),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function submitInquiryToFirestore(input: {
  name: string;
  phone: string;
  message: string;
}): Promise<void> {
  const id = `INQ-${Date.now()}`;
  const path = `inquiries/${id}`;
  try {
    await setDoc(doc(db, 'inquiries', id), {
      name: clampText(input.name, 120),
      phone: clampText(input.phone, 24),
      message: clampText(input.message, 1500),
      status: 'جديد',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    sendServerNotification({
      type: 'inquiry',
      title: `رسالة من ${clampText(input.name, 120)}`,
      lines: [
        `الهاتف: ${clampText(input.phone, 24)}`,
        clampText(input.message, 200),
      ],
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchAllOrders(): Promise<FirestoreOrder[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          orderNumber: String(data.orderNumber ?? d.id),
          customerUid: data.customerUid ? String(data.customerUid) : null,
          createdAt: formatTimestampDate(data.createdAt),
          customerName: String(data.customerName ?? ''),
          phone: String(data.phone ?? ''),
          governorate: String(data.governorate ?? ''),
          address: String(data.address ?? ''),
          paymentMethod:
            (data.paymentMethod as StoredOrder['paymentMethod']) ?? 'cod',
          status: (data.status as OrderStatus) ?? 'قيد التجهيز',
          subtotal:
            typeof data.subtotal === 'number' ? data.subtotal : undefined,
          shippingFee:
            typeof data.shippingFee === 'number' ? data.shippingFee : undefined,
          discountAmount:
            typeof data.discountAmount === 'number'
              ? data.discountAmount
              : undefined,
          couponCode: data.couponCode ? String(data.couponCode) : undefined,
          total: Number(data.total ?? 0),
          items: Array.isArray(data.items) ? data.items : [],
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateOrderStatusInFirestore(
  orderNumber: string,
  status: OrderStatus
): Promise<{ stockAdjusted: boolean }> {
  const id = sanitizeDocId(orderNumber, 'HL');
  const path = `orders/${id}`;
  try {
    const orderRef = doc(db, 'orders', id);
    const orderSnap = await getDoc(orderRef);
    const batch = writeBatch(db);
    let stockAdjusted = false;

    if (orderSnap.exists()) {
      const orderData = orderSnap.data();
      const prevStatus = String(orderData.status ?? '') as OrderStatus;
      const items = Array.isArray(orderData.items) ? orderData.items : [];
      const shouldRestore = prevStatus !== 'ملغي' && status === 'ملغي';
      const shouldRededuct = prevStatus === 'ملغي' && status !== 'ملغي';

      if (shouldRestore || shouldRededuct) {
        const qtyByProduct = new Map<string, number>();
        for (const item of items) {
          const rawProductId =
            item && typeof item === 'object' && 'productId' in item
              ? String((item as { productId?: unknown }).productId ?? '').trim()
              : '';
          const qty =
            item && typeof item === 'object' && 'quantity' in item
              ? Math.max(0, Math.floor(Number((item as { quantity?: unknown }).quantity ?? 0)))
              : 0;
          if (!rawProductId || qty <= 0) continue;
          const prodId = sanitizeDocId(rawProductId, 'p');
          qtyByProduct.set(prodId, (qtyByProduct.get(prodId) ?? 0) + qty);
        }

        for (const [prodId, qty] of qtyByProduct.entries()) {
          const prodRef = doc(db, 'products', prodId);
          const prodSnap = await getDoc(prodRef);
          if (!prodSnap.exists()) continue;
          const pData = prodSnap.data();
          if (typeof pData.stockQuantity !== 'number') continue;
          const nextStock = shouldRestore
            ? Math.min(100000, pData.stockQuantity + qty)
            : Math.max(0, pData.stockQuantity - qty);
          batch.update(prodRef, {
            stockQuantity: nextStock,
            inStock: nextStock > 0,
            updatedAt: serverTimestamp(),
          });
          stockAdjusted = true;
        }
      }
    }

    batch.update(orderRef, {
      status,
      updatedAt: serverTimestamp(),
    });
    const trackingSnap = await getDoc(doc(db, 'orderTracking', id));
    if (trackingSnap.exists()) {
      batch.update(doc(db, 'orderTracking', id), {
        status,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return { stockAdjusted };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteOrderFromFirestore(
  orderNumber: string
): Promise<void> {
  const id = sanitizeDocId(orderNumber, 'HL');
  const path = `orders/${id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'orders', id));
    batch.delete(doc(db, 'orderTracking', id));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAllBookings(): Promise<ServiceBookingRecord[]> {
  const path = 'serviceBookings';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          refNumber: String(data.refNumber ?? d.id),
          name: String(data.name ?? ''),
          phone: String(data.phone ?? ''),
          city: String(data.city ?? ''),
          serviceId: String(data.serviceId ?? ''),
          serviceTitle: String(data.serviceTitle ?? ''),
          preferredDate: String(data.preferredDate ?? ''),
          notes: String(data.notes ?? ''),
          status: (data.status as BookingStatus) ?? 'جديد',
          createdAt: formatTimestampDate(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateBookingInFirestore(
  refNumber: string,
  status: BookingStatus,
  notes: string
): Promise<void> {
  const id = sanitizeDocId(refNumber, 'SRV');
  const path = `serviceBookings/${id}`;
  try {
    await updateDoc(doc(db, 'serviceBookings', id), {
      status,
      notes: clampText(notes, 500),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteBookingFromFirestore(
  refNumber: string
): Promise<void> {
  const id = sanitizeDocId(refNumber, 'SRV');
  const path = `serviceBookings/${id}`;
  try {
    await deleteDoc(doc(db, 'serviceBookings', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAllInquiries(): Promise<ContactInquiryRecord[]> {
  const path = 'inquiries';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: String(data.name ?? ''),
          phone: String(data.phone ?? ''),
          message: String(data.message ?? ''),
          status: (data.status as InquiryStatus) ?? 'جديد',
          createdAt: formatTimestampDate(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateInquiryStatusInFirestore(
  inquiryId: string,
  status: InquiryStatus
): Promise<void> {
  const id = sanitizeDocId(inquiryId, 'INQ');
  const path = `inquiries/${id}`;
  try {
    await updateDoc(doc(db, 'inquiries', id), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteInquiryFromFirestore(
  inquiryId: string
): Promise<void> {
  const id = sanitizeDocId(inquiryId, 'INQ');
  const path = `inquiries/${id}`;
  try {
    await deleteDoc(doc(db, 'inquiries', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAdminList(): Promise<AdminRecord[]> {
  const path = 'admins';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid ?? d.id),
        email: String(data.email ?? ''),
        note: String(data.note ?? ''),
        createdAt: formatTimestampDate(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addAdminGrant(
  uid: string,
  email: string,
  note: string
): Promise<void> {
  const cleanUid = sanitizeDocId(uid, 'uid');
  const path = `admins/${cleanUid}`;
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      uid: cleanUid,
      email: clampText(email, 160),
      note: clampText(note, 120),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeAdminGrant(uid: string): Promise<void> {
  const cleanUid = sanitizeDocId(uid, 'uid');
  const path = `admins/${cleanUid}`;
  try {
    await deleteDoc(doc(db, 'admins', cleanUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function normalizeAdminEmail(email: string): string {
  return email.trim().toLowerCase();
}

export async function fetchAdminEmailList(): Promise<AdminEmailRecord[]> {
  const path = 'adminEmails';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          email: String(data.email ?? d.id).toLowerCase(),
          note: String(data.note ?? ''),
          addedBy: String(data.addedBy ?? ''),
          createdAt: formatTimestampDate(data.createdAt),
        };
      })
      .sort((a, b) => a.email.localeCompare(b.email));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addAdminEmailGrant(
  email: string,
  note: string,
  addedBy?: string
): Promise<void> {
  const normalized = normalizeAdminEmail(email);
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(normalized)) {
    throw new Error('INVALID_EMAIL');
  }
  const path = `adminEmails/${normalized}`;
  try {
    await setDoc(doc(db, 'adminEmails', normalized), {
      email: normalized,
      note: clampText(note, 120),
      addedBy: clampText(addedBy ?? '', 160),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeAdminEmailGrant(email: string): Promise<void> {
  const normalized = normalizeAdminEmail(email);
  const path = `adminEmails/${normalized}`;
  try {
    await deleteDoc(doc(db, 'adminEmails', normalized));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// --- Best-effort Server Notification Webhook (/api/notify-order) ---
function sendServerNotification(payload: {
  type: 'order' | 'booking' | 'inquiry';
  title: string;
  lines: string[];
}): void {
  if (typeof fetch === 'undefined') return;
  void fetch('/api/notify-order', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }).catch(() => {
    // Non-blocking: ignore if running without Vercel serverless functions
  });
}

// --- Central Store Settings (storeSettings/main) ---
export async function fetchStoreSettings(): Promise<{
  settings: StoreSettings;
  fromFirestore: boolean;
}> {
  const path = 'storeSettings/main';
  try {
    const snap = await getDoc(doc(db, 'storeSettings', 'main'));
    if (!snap.exists()) {
      return { settings: DEFAULT_STORE_SETTINGS, fromFirestore: false };
    }
    const d = snap.data();
    return {
      settings: {
        storeName: String(d.storeName ?? DEFAULT_STORE_SETTINGS.storeName),
        tagline: String(d.tagline ?? DEFAULT_STORE_SETTINGS.tagline),
        phonePrimary: String(d.phonePrimary ?? DEFAULT_STORE_SETTINGS.phonePrimary),
        phoneSecondary: String(
          d.phoneSecondary ?? DEFAULT_STORE_SETTINGS.phoneSecondary
        ),
        whatsappNumber: String(
          d.whatsappNumber ?? DEFAULT_STORE_SETTINGS.whatsappNumber
        ),
        address: String(d.address ?? DEFAULT_STORE_SETTINGS.address),
        workingHours: String(d.workingHours ?? DEFAULT_STORE_SETTINGS.workingHours),
        freeShippingThreshold: Number(
          d.freeShippingThreshold ?? DEFAULT_STORE_SETTINGS.freeShippingThreshold
        ),
        announcementEnabled: Boolean(
          d.announcementEnabled ?? DEFAULT_STORE_SETTINGS.announcementEnabled
        ),
        announcementText: String(
          d.announcementText ?? DEFAULT_STORE_SETTINGS.announcementText
        ),
        announcementLink: String(
          d.announcementLink ?? DEFAULT_STORE_SETTINGS.announcementLink
        ),
        heroTitle: String(d.heroTitle ?? DEFAULT_STORE_SETTINGS.heroTitle),
        heroSubtitle: String(d.heroSubtitle ?? DEFAULT_STORE_SETTINGS.heroSubtitle),
        heroImage: String(d.heroImage ?? DEFAULT_STORE_SETTINGS.heroImage),
        gaMeasurementId: String(d.gaMeasurementId ?? ''),
        metaPixelId: String(d.metaPixelId ?? ''),
      },
      fromFirestore: true,
    };
  } catch {
    return { settings: DEFAULT_STORE_SETTINGS, fromFirestore: false };
  }
}

export async function saveStoreSettingsToFirestore(
  settings: StoreSettings
): Promise<void> {
  const path = 'storeSettings/main';
  try {
    await setDoc(doc(db, 'storeSettings', 'main'), {
      storeName: clampText(settings.storeName || 'هوم لايت', 80),
      tagline: clampText(settings.tagline, 160),
      phonePrimary: clampText(settings.phonePrimary, 24),
      phoneSecondary: clampText(settings.phoneSecondary, 24),
      whatsappNumber: clampText(settings.whatsappNumber, 24),
      address: clampText(settings.address, 240),
      workingHours: clampText(settings.workingHours, 120),
      freeShippingThreshold: Math.max(
        0,
        Math.min(100000, Math.round(Number(settings.freeShippingThreshold) || 0))
      ),
      announcementEnabled: Boolean(settings.announcementEnabled),
      announcementText: clampText(settings.announcementText, 200),
      announcementLink: clampText(settings.announcementLink, 120),
      heroTitle: clampText(
        settings.heroTitle || DEFAULT_STORE_SETTINGS.heroTitle,
        160
      ),
      heroSubtitle: clampText(settings.heroSubtitle, 400),
      heroImage: clampText(
        settings.heroImage || DEFAULT_STORE_SETTINGS.heroImage,
        250000
      ),
      gaMeasurementId: clampText(settings.gaMeasurementId, 40),
      metaPixelId: clampText(settings.metaPixelId, 40),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// --- Real-time Admin Subscriptions (all collections) ---
export function subscribeToAllOrders(
  onUpdate: (orders: FirestoreOrder[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'orders';
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            orderNumber: String(data.orderNumber ?? d.id),
            customerUid: data.customerUid ? String(data.customerUid) : null,
            createdAt: formatTimestampDate(data.createdAt),
            createdAtMs: timestampToMs(data.createdAt),
            customerName: String(data.customerName ?? ''),
            phone: String(data.phone ?? ''),
            governorate: String(data.governorate ?? ''),
            address: String(data.address ?? ''),
            paymentMethod:
              (data.paymentMethod as StoredOrder['paymentMethod']) ?? 'cod',
            status: (data.status as OrderStatus) ?? 'قيد التجهيز',
            subtotal:
              typeof data.subtotal === 'number' ? data.subtotal : undefined,
            shippingFee:
              typeof data.shippingFee === 'number' ? data.shippingFee : undefined,
            discountAmount:
              typeof data.discountAmount === 'number'
                ? data.discountAmount
                : undefined,
            couponCode: data.couponCode ? String(data.couponCode) : undefined,
            total: Number(data.total ?? 0),
            items: Array.isArray(data.items) ? data.items : [],
          };
        })
        .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
      onUpdate(items);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export function subscribeToAllBookings(
  onUpdate: (bookings: ServiceBookingRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const path = 'serviceBookings';
  const q = query(collection(db, path), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            refNumber: String(data.refNumber ?? d.id),
            name: String(data.name ?? ''),
            phone: String(data.phone ?? ''),
            city: String(data.city ?? ''),
            serviceId: String(data.serviceId ?? ''),
            serviceTitle: String(data.serviceTitle ?? ''),
            preferredDate: String(data.preferredDate ?? ''),
            notes: String(data.notes ?? ''),
            status: (data.status as BookingStatus) ?? 'جديد',
            createdAt: formatTimestampDate(data.createdAt),
            createdAtMs: timestampToMs(data.createdAt),
          };
        })
        .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
      onUpdate(items);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export function subscribeToAllInquiries(
  onUpdate: (inquiries: ContactInquiryRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'inquiries'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: d.id,
            name: String(data.name ?? ''),
            phone: String(data.phone ?? ''),
            message: String(data.message ?? ''),
            status: (data.status as InquiryStatus) ?? 'جديد',
            createdAt: formatTimestampDate(data.createdAt),
            createdAtMs: timestampToMs(data.createdAt),
          };
        })
        .sort((a, b) => (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0));
      onUpdate(items);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export function subscribeToAllReviews(
  onUpdate: (reviews: ProductReview[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'reviews'), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: String(data.id ?? d.id),
            productId: String(data.productId ?? ''),
            productName: String(data.productName ?? ''),
            authorName: String(data.authorName ?? ''),
            rating: Math.max(1, Math.min(5, Number(data.rating ?? 5))),
            comment: String(data.comment ?? ''),
            approved: Boolean(data.approved),
            createdAt: formatTimestampDate(data.createdAt),
            createdAtMs: timestampToMs(data.createdAt),
          };
        })
        .sort(
          (a, b) =>
            Number(a.approved) - Number(b.approved) ||
            (b.createdAtMs ?? 0) - (a.createdAtMs ?? 0)
        );
      onUpdate(items);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export function subscribeToAllCoupons(
  onUpdate: (coupons: CouponCode[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'coupons'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => {
        const data = d.data();
        return {
          code: String(data.code ?? d.id),
          type: (data.type as CouponCode['type']) ?? 'fixed',
          value: Number(data.value ?? 0),
          minOrder: Number(data.minOrder ?? 0),
          active: Boolean(data.active),
          description: String(data.description ?? ''),
          expiresAt:
            typeof data.expiresAt === 'string' && data.expiresAt.trim()
              ? data.expiresAt.trim().slice(0, 10)
              : undefined,
          usageLimit:
            typeof data.usageLimit === 'number' && data.usageLimit > 0
              ? Math.floor(data.usageLimit)
              : undefined,
          usedCount:
            typeof data.usedCount === 'number' && data.usedCount >= 0
              ? Math.floor(data.usedCount)
              : 0,
        };
      });
      onUpdate(items);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export function subscribeToAllAdmins(
  onUpdate: (admins: AdminRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'admins'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs.map((d) => {
        const data = d.data();
        return {
          uid: String(data.uid ?? d.id),
          email: String(data.email ?? ''),
          note: String(data.note ?? ''),
          createdAt: formatTimestampDate(data.createdAt),
          createdAtMs: timestampToMs(data.createdAt),
        };
      });
      onUpdate(items);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export function subscribeToAllAdminEmails(
  onUpdate: (emails: AdminEmailRecord[]) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'adminEmails'), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            email: String(data.email ?? d.id).toLowerCase(),
            note: String(data.note ?? ''),
            addedBy: String(data.addedBy ?? ''),
            createdAt: formatTimestampDate(data.createdAt),
            createdAtMs: timestampToMs(data.createdAt),
          };
        })
        .sort((a, b) => a.email.localeCompare(b.email));
      onUpdate(items);
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export function subscribeToStoreProducts(
  onUpdate: (result: { items: Product[]; fromFirestore: boolean }) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'products'), where('price', '>', 0), limit(100));
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        onUpdate({ items: PRODUCTS, fromFirestore: false });
        return;
      }
      const items = snap.docs.map((d) => {
        const data = d.data();
        const stockQuantity =
          typeof data.stockQuantity === 'number' ? data.stockQuantity : undefined;
        return {
          id: String(data.id ?? d.id),
          sku: String(data.sku ?? ''),
          name: String(data.name ?? ''),
          category: data.category as CategoryId,
          categoryLabel: String(data.categoryLabel ?? ''),
          price: Number(data.price ?? 0),
          oldPrice:
            typeof data.oldPrice === 'number' && data.oldPrice > 0
              ? data.oldPrice
              : undefined,
          shortSpec: String(data.shortSpec ?? ''),
          description: String(data.description ?? ''),
          warranty: String(data.warranty ?? ''),
          inStock:
            stockQuantity !== undefined
              ? Boolean(data.inStock) && stockQuantity > 0
              : Boolean(data.inStock),
          stockQuantity,
          featured: Boolean(data.featured),
          variants: Array.isArray(data.variants)
            ? data.variants.map(String)
            : ['قياسي'],
          specs: Array.isArray(data.specs)
            ? data.specs.map((s: { label?: unknown; value?: unknown }) => ({
                label: String(s?.label ?? ''),
                value: String(s?.value ?? ''),
              }))
            : [],
          visual: (data.visual as Product['visual']) ?? {
            type: 'photo',
            src: '/src/assets/images/homelite_cat_lighting_1797575638872.jpg',
          },
          galleryImages: Array.isArray(data.galleryImages)
            ? data.galleryImages.map(String).filter(Boolean).slice(0, 5)
            : undefined,
        };
      });
      onUpdate({ items, fromFirestore: true });
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export function subscribeToStoreCategories(
  onUpdate: (result: { items: CategoryInfo[]; fromFirestore: boolean }) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'categories'), where('name', '>=', ''), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        onUpdate({ items: CATEGORIES, fromFirestore: false });
        return;
      }
      const items = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          name: String(data.name ?? ''),
          subtitle: String(data.subtitle ?? ''),
          image: String(
            data.image ?? '/src/assets/images/homelite_cat_lighting_1797575638872.jpg'
          ),
          alt: String(data.alt ?? data.name ?? ''),
        };
      });
      onUpdate({ items, fromFirestore: true });
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export function subscribeToStorePackages(
  onUpdate: (result: { items: HomePackage[]; fromFirestore: boolean }) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'packages'), where('price', '>', 0), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        onUpdate({ items: PACKAGES, fromFirestore: false });
        return;
      }
      const items = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          name: String(data.name ?? ''),
          areaLabel: String(data.areaLabel ?? ''),
          description: String(data.description ?? ''),
          price: Number(data.price ?? 0),
          regularPrice: Number(data.regularPrice ?? 0),
          items: Array.isArray(data.items) ? data.items.map(String) : [],
          warranty: String(data.warranty ?? ''),
          productIdToAdd: String(data.productIdToAdd ?? 'p-brass-pendant'),
        };
      });
      onUpdate({ items, fromFirestore: true });
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export function subscribeToStoreShippingRates(
  onUpdate: (result: { items: ShippingRate[]; fromFirestore: boolean }) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'shippingRates'), where('fee', '>=', 0), limit(50));
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        onUpdate({ items: SHIPPING_RATES, fromFirestore: false });
        return;
      }
      const items = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: String(data.id ?? d.id),
            governorate: String(data.governorate ?? ''),
            fee: Number(data.fee ?? 0),
            freeThreshold: Number(data.freeThreshold ?? 3000),
            estimatedDays: String(data.estimatedDays ?? '48 ساعة'),
          };
        })
        .sort((a, b) => a.fee - b.fee);
      onUpdate({ items, fromFirestore: true });
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export function subscribeToStoreBranches(
  onUpdate: (result: { items: BranchInfo[]; fromFirestore: boolean }) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(collection(db, 'branches'), where('name', '>=', ''), limit(30));
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        onUpdate({ items: BRANCHES, fromFirestore: false });
        return;
      }
      const items = snap.docs.map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          city: String(data.city ?? ''),
          name: String(data.name ?? ''),
          address: String(data.address ?? ''),
          hours: String(data.hours ?? ''),
          phone: String(data.phone ?? ''),
        };
      });
      onUpdate({ items, fromFirestore: true });
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export function subscribeToStoreServices(
  onUpdate: (result: { items: ServiceItem[]; fromFirestore: boolean }) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  const q = query(
    collection(db, 'services'),
    where('startingPrice', '>=', 0),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      if (snap.empty) {
        onUpdate({ items: SERVICES, fromFirestore: false });
        return;
      }
      const items = snap.docs
        .map((d) => {
          const data = d.data();
          return {
            id: String(data.id ?? d.id),
            number: String(data.number ?? '01'),
            title: String(data.title ?? ''),
            summary: String(data.summary ?? ''),
            duration: String(data.duration ?? ''),
            startingPrice: Number(data.startingPrice ?? 0),
            deliverables: Array.isArray(data.deliverables)
              ? data.deliverables.map(String)
              : [],
          };
        })
        .sort((a, b) => a.number.localeCompare(b.number));
      onUpdate({ items, fromFirestore: true });
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

export function subscribeToStoreSettings(
  onUpdate: (result: { settings: StoreSettings; fromFirestore: boolean }) => void,
  onError?: (err: unknown) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'storeSettings', 'main'),
    (snap) => {
      if (!snap.exists()) {
        onUpdate({ settings: DEFAULT_STORE_SETTINGS, fromFirestore: false });
        return;
      }
      const d = snap.data();
      onUpdate({
        settings: {
          storeName: String(d.storeName ?? DEFAULT_STORE_SETTINGS.storeName),
          tagline: String(d.tagline ?? DEFAULT_STORE_SETTINGS.tagline),
          phonePrimary: String(d.phonePrimary ?? DEFAULT_STORE_SETTINGS.phonePrimary),
          phoneSecondary: String(
            d.phoneSecondary ?? DEFAULT_STORE_SETTINGS.phoneSecondary
          ),
          whatsappNumber: String(
            d.whatsappNumber ?? DEFAULT_STORE_SETTINGS.whatsappNumber
          ),
          address: String(d.address ?? DEFAULT_STORE_SETTINGS.address),
          workingHours: String(d.workingHours ?? DEFAULT_STORE_SETTINGS.workingHours),
          freeShippingThreshold: Number(
            d.freeShippingThreshold ?? DEFAULT_STORE_SETTINGS.freeShippingThreshold
          ),
          announcementEnabled: Boolean(
            d.announcementEnabled ?? DEFAULT_STORE_SETTINGS.announcementEnabled
          ),
          announcementText: String(
            d.announcementText ?? DEFAULT_STORE_SETTINGS.announcementText
          ),
          announcementLink: String(
            d.announcementLink ?? DEFAULT_STORE_SETTINGS.announcementLink
          ),
          heroTitle: String(d.heroTitle ?? DEFAULT_STORE_SETTINGS.heroTitle),
          heroSubtitle: String(d.heroSubtitle ?? DEFAULT_STORE_SETTINGS.heroSubtitle),
          heroImage: String(d.heroImage ?? DEFAULT_STORE_SETTINGS.heroImage),
          gaMeasurementId: String(d.gaMeasurementId ?? ''),
          metaPixelId: String(d.metaPixelId ?? ''),
        },
        fromFirestore: true,
      });
    },
    (error) => {
      if (onError) onError(error);
    }
  );
}

// --- Moderated Product Reviews ---
export async function fetchApprovedReviewsForProduct(
  productId: string
): Promise<ProductReview[]> {
  const cleanId = sanitizeDocId(productId, 'p');
  const path = 'reviews';
  try {
    const q = query(
      collection(db, path),
      where('productId', '==', cleanId),
      where('approved', '==', true),
      limit(30)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          productId: String(data.productId ?? cleanId),
          productName: String(data.productName ?? ''),
          authorName: String(data.authorName ?? ''),
          rating: Math.max(1, Math.min(5, Number(data.rating ?? 5))),
          comment: String(data.comment ?? ''),
          approved: Boolean(data.approved),
          createdAt: formatTimestampDate(data.createdAt),
        };
      })
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

export async function fetchApprovedReviewsSummary(): Promise<
  Record<string, { avg: number; count: number }>
> {
  try {
    const q = query(
      collection(db, 'reviews'),
      where('approved', '==', true),
      limit(200)
    );
    const snap = await getDocs(q);
    const buckets: Record<string, { sum: number; count: number }> = {};
    for (const d of snap.docs) {
      const data = d.data();
      const pid = String(data.productId ?? '').trim();
      const rating = Math.max(1, Math.min(5, Number(data.rating ?? 0)));
      if (!pid || !rating) continue;
      if (!buckets[pid]) buckets[pid] = { sum: 0, count: 0 };
      buckets[pid].sum += rating;
      buckets[pid].count += 1;
    }
    const result: Record<string, { avg: number; count: number }> = {};
    for (const [pid, stats] of Object.entries(buckets)) {
      result[pid] = {
        avg: Number((stats.sum / stats.count).toFixed(1)),
        count: stats.count,
      };
    }
    return result;
  } catch {
    return {};
  }
}

export async function submitProductReview(input: {
  productId: string;
  productName: string;
  authorName: string;
  rating: number;
  comment: string;
}): Promise<void> {
  const id = generateReferenceCode('REV');
  const cleanProductId = sanitizeDocId(input.productId, 'p');
  const path = `reviews/${id}`;
  try {
    await setDoc(doc(db, 'reviews', id), {
      id,
      productId: cleanProductId,
      productName: clampText(input.productName, 160),
      authorName: clampText(input.authorName, 80),
      rating: Math.max(1, Math.min(5, Math.round(Number(input.rating) || 5))),
      comment: clampText(input.comment, 600),
      approved: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchAllReviews(): Promise<ProductReview[]> {
  const path = 'reviews';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => {
        const data = d.data();
        return {
          id: String(data.id ?? d.id),
          productId: String(data.productId ?? ''),
          productName: String(data.productName ?? ''),
          authorName: String(data.authorName ?? ''),
          rating: Math.max(1, Math.min(5, Number(data.rating ?? 5))),
          comment: String(data.comment ?? ''),
          approved: Boolean(data.approved),
          createdAt: formatTimestampDate(data.createdAt),
        };
      })
      .sort((a, b) => Number(a.approved) - Number(b.approved));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateReviewApproval(
  reviewId: string,
  approved: boolean
): Promise<void> {
  const id = sanitizeDocId(reviewId, 'REV');
  const path = `reviews/${id}`;
  try {
    await updateDoc(doc(db, 'reviews', id), {
      approved: Boolean(approved),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteReviewFromFirestore(reviewId: string): Promise<void> {
  const id = sanitizeDocId(reviewId, 'REV');
  const path = `reviews/${id}`;
  try {
    await deleteDoc(doc(db, 'reviews', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
