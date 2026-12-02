import { useState } from 'react';
import { CATEGORY_MAP } from '../db/categories';
import type { CategoryId } from '../db/types';

/** Nieuwsafbeelding met elegante fallback (categorie-verloop) als er geen of een kapotte afbeelding is. */
export function Img({ src, category, className = '', alt = '' }: { src?: string; category: CategoryId; className?: string; alt?: string }) {
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const c = CATEGORY_MAP[category];
  const fallback = (
    <div className={`absolute inset-0 flex items-center justify-center`} style={{ background: `radial-gradient(120% 90% at 20% 10%, ${c.color}cc, ${c.color}33 55%, #0b0d12 100%)` }}>
      <span className="text-4xl opacity-80 drop-shadow">{c.emoji}</span>
    </div>
  );
  return (
    <div className={`relative overflow-hidden bg-line ${className}`}>
      {(!src || failed) && fallback}
      {src && !failed && (
        <img src={src} alt={alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" onLoad={() => setLoaded(true)} onError={() => setFailed(true)}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${loaded ? 'opacity-100' : 'opacity-0'}`} />
      )}
    </div>
  );
}
