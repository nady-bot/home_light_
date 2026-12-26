import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { auth, storage } from './firebase';

/**
 * Compresses an image file selected from the user's device into a crisp JPEG Blob.
 */
async function resizeImageToBlob(
  file: File,
  maxDimension = 1200,
  quality = 0.84
): Promise<Blob> {
  if (!file.type.startsWith('image/')) {
    throw new Error('يرجى اختيار ملف صورة صالح (JPG أو PNG أو WebP).');
  }

  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('تعذر قراءة الصورة المختارة.'));
      el.src = imageUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('تعذر معالجة الصورة في المتصفح.');
    }

    ctx.fillStyle = '#FAFAF8';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((result) => resolve(result), 'image/jpeg', quality)
    );
    if (!blob) {
      throw new Error('تعذر ضغط الصورة المختارة.');
    }
    return blob;
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

/**
 * Compresses an image file selected from the user's device into a crisp JPEG Data URL
 * sized cleanly below Firestore document/field limits (~35–145 KB).
 */
export async function compressDeviceImage(
  file: File,
  maxDimension = 800,
  maxStringLength = 150000
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('يرجى اختيار ملف صورة صالح (JPG أو PNG أو WebP).');
  }

  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('تعذر قراءة الصورة المختارة.'));
      el.src = imageUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('تعذر معالجة الصورة في المتصفح.');
    }

    ctx.fillStyle = '#FAFAF8';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    let quality = 0.82;
    let dataUrl = canvas.toDataURL('image/jpeg', quality);
    while (dataUrl.length > maxStringLength && quality > 0.35) {
      quality -= 0.12;
      dataUrl = canvas.toDataURL('image/jpeg', quality);
    }

    if (dataUrl.length > maxStringLength) {
      throw new Error(
        'حجم الصورة كبير جداً حتى بعد الضغط، يرجى اختيار صورة أصغر.'
      );
    }

    return dataUrl;
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

/**
 * Attempts high-quality upload to Firebase Storage when an admin is signed in.
 * Automatically falls back to compact JPEG Data URL if Firebase Storage bucket rules aren't enabled yet.
 */
export async function uploadDeviceImage(
  file: File,
  folder = 'catalog'
): Promise<{ url: string; source: 'storage' | 'inline' }> {
  if (auth.currentUser) {
    try {
      const blob = await resizeImageToBlob(file, 1200, 0.84);
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 48);
      const storageRef = ref(storage, `${folder}/${Date.now()}-${safeName}.jpg`);
      await Promise.race([
        uploadBytes(storageRef, blob, { contentType: 'image/jpeg' }),
        new Promise<never>((_, reject) =>
          window.setTimeout(() => reject(new Error('storage-timeout')), 6000)
        ),
      ]);
      const url = await getDownloadURL(storageRef);
      return { url, source: 'storage' };
    } catch {
      // Graceful fallback to inline compressed JPEG Data URL
    }
  }

  const dataUrl = await compressDeviceImage(file, 800, 150000);
  return { url: dataUrl, source: 'inline' };
}
