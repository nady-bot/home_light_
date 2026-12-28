import { useState } from 'react';
import { Lightbulb } from 'lucide-react';
import type { VisualKind } from '../data/storeData';

interface ProductVisualProps {
  visual: VisualKind;
  alt: string;
  className?: string;
  eager?: boolean;
}

const MOTIF_TO_PHOTO_FALLBACK: Record<string, string> = {
  'track-light': '/src/assets/images/homelite_prod_track_light_1797664743640.jpg',
  'led-profile': '/src/assets/images/homelite_prod_led_profile_1797664742998.jpg',
  'induction-hob': '/src/assets/images/homelite_prod_induction_hob_1797664743352.jpg',
  'ceiling-fan': '/src/assets/images/homelite_prod_ceiling_fan_1797664743475.jpg',
  'hammer-drill': '/src/assets/images/homelite_prod_hammer_drill_1797664758934.jpg',
  stabilizer: '/src/assets/images/homelite_prod_stabilizer_1797664759973.jpg',
  'smart-breaker': '/src/assets/images/homelite_prod_smart_breaker_1797664760130.jpg',
  'surge-reel': '/src/assets/images/homelite_prod_surge_reel_1797664762807.jpg',
};

export function ProductVisual({
  visual,
  alt,
  className = '',
  eager = false,
}: ProductVisualProps) {
  const [imgError, setImgError] = useState(false);

  const resolvedSrc =
    visual.type === 'photo'
      ? visual.src
      : MOTIF_TO_PHOTO_FALLBACK[visual.motif] ??
        '/src/assets/images/homelite_cat_lighting_1797575638872.jpg';

  if (imgError) {
    return (
      <div
        className={`flex h-full w-full flex-col items-center justify-center gap-2 bg-[#F2F1ED] text-zinc-500 p-6 ${className}`}
      >
        <Lightbulb className="h-8 w-8 text-amber-700" aria-hidden="true" />
        <span className="text-xs font-medium text-center text-zinc-600">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setImgError(true)}
      className={`h-full w-full object-cover ${className}`}
    />
  );
}
