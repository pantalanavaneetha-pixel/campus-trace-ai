import React from 'react';
import { PackageSearch } from 'lucide-react';

/**
 * Renders an item's uploaded photograph, or a clean vector placeholder
 * when a report was submitted with text metadata only.
 */
export function ItemVisual({ item, className = 'w-full h-full' }) {
  if (item?.imageUrl) {
    return (
      <img
        src={item.imageUrl}
        alt={item.title || 'Reported item'}
        className={`${className} object-cover`}
      />
    );
  }

  return (
    <div
      className={`${className} flex flex-col items-center justify-center gap-1.5 bg-gradient-to-br from-slate-100 to-indigo-50/60 text-slate-500`}
      aria-label="No photo attached"
    >
      <PackageSearch className="w-7 h-7 text-[#1E1B4B]/60" />
      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
        Text Report
      </span>
    </div>
  );
}
