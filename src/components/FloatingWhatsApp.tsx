import { MessageCircle } from 'lucide-react';
import { buildWhatsAppUrl } from '../data/storeData';

interface FloatingWhatsAppProps {
  whatsappNumber: string;
  storeName: string;
}

export function FloatingWhatsApp({
  whatsappNumber,
  storeName,
}: FloatingWhatsAppProps) {
  const url = buildWhatsAppUrl(
    whatsappNumber,
    `مرحباً ${storeName}، أرغب في الاستفسار عن المنتجات أو طلب عرض سعر.`
  );

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="تواصل مباشر عبر واتساب"
      title="تواصل معنا عبر واتساب"
      className="fixed bottom-16 sm:bottom-20 left-5 z-30 inline-flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-white shadow-lg transition-transform duration-200 hover:-translate-y-0.5 hover:bg-emerald-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
    >
      <MessageCircle className="h-6 w-6 shrink-0" aria-hidden="true" />
    </a>
  );
}
