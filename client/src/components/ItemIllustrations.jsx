import React, { useState } from 'react';
import {
  PackageSearch,
  Laptop,
  Smartphone,
  Headphones,
  KeyRound,
  CreditCard,
  Backpack,
  GlassWater,
} from 'lucide-react';

function renderCategoryIcon(item) {
  const hay = `${item?.extracted?.category || ''} ${item?.title || ''} ${item?.description || ''}`.toLowerCase();
  if (hay.includes('earbud') || hay.includes('airdope') || hay.includes('headphone') || hay.includes('airpod')) {
    return <Headphones className="w-5 h-5" />;
  }
  if (hay.includes('laptop') || hay.includes('charger') || hay.includes('adapter') || hay.includes('macbook')) {
    return <Laptop className="w-5 h-5" />;
  }
  if (hay.includes('phone') || hay.includes('mobile') || hay.includes('iphone')) {
    return <Smartphone className="w-5 h-5" />;
  }
  if (hay.includes('key')) {
    return <KeyRound className="w-5 h-5" />;
  }
  if (hay.includes('id') || hay.includes('card') || hay.includes('wallet')) {
    return <CreditCard className="w-5 h-5" />;
  }
  if (hay.includes('bag') || hay.includes('backpack')) {
    return <Backpack className="w-5 h-5" />;
  }
  if (hay.includes('bottle') || hay.includes('flask') || hay.includes('thermos')) {
    return <GlassWater className="w-5 h-5" />;
  }
  return <PackageSearch className="w-5 h-5" />;
}

/**
 * Renders an item's uploaded photograph, or a soft light-slate gradient card
 * with a category icon when no photo is attached (or if image load fails).
 */
export function ItemVisual({ item, className = 'w-full h-full' }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (item?.imageUrl && !imgFailed) {
    return (
      <img
        src={item.imageUrl}
        alt={item.title || 'Reported item'}
        onError={() => setImgFailed(true)}
        className={`${className} object-cover bg-slate-50`}
      />
    );
  }

  return (
    <div
      className={`${className} flex flex-col items-center justify-center gap-2.5 px-4 text-center bg-gradient-to-br from-slate-100 to-indigo-50`}
      aria-label="Text-only report without uploaded photo"
    >
      <div className="w-11 h-11 rounded-2xl bg-white/90 border border-indigo-100 shadow-xs flex items-center justify-center text-[#1E1B4B]/75">
        {renderCategoryIcon(item)}
      </div>
      <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-white/85 border border-slate-200/80 text-[10px] font-semibold text-slate-600 shadow-2xs">
        Text-Only Report &bull; Awaiting Visual Match
      </span>
    </div>
  );
}
