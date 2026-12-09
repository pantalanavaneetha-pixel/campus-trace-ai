import React from 'react';
import { PackageSearch } from 'lucide-react';

/**
 * Lightweight inline SVG illustrations (<5 KB total) for demo scenarios
 * and fallback rendering, plus uploaded photo preview support.
 */
export function ItemVisual({ item, className = 'w-full h-full' }) {
  if (item?.imageUrl) {
    return (
      <img
        src={item.imageUrl}
        alt={item.title}
        className={`${className} object-cover`}
      />
    );
  }

  switch (item?.illustrationKey) {
    case 'dell-charger':
      return (
        <svg
          viewBox="0 0 160 110"
          className={className}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-label="Dell Laptop Charger illustration"
        >
          <rect width="160" height="110" rx="12" fill="#EEF2FF" />
          <circle cx="132" cy="24" r="24" fill="#0284C7" fillOpacity="0.09" />
          {/* Coiled USB-C Cable */}
          <path
            d="M36 60 C20 60, 18 30, 40 30 C56 30, 56 42, 42 42"
            stroke="#1E293B"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
          <path
            d="M114 58 C134 58, 138 82, 118 84 L96 84"
            stroke="#1E293B"
            strokeWidth="4"
            strokeLinecap="round"
          />
          {/* Burnt-orange velcro cable tie */}
          <rect x="26" y="40" width="9" height="14" rx="2.5" fill="#F97316" />
          {/* USB-C Tip */}
          <rect x="82" y="79" width="16" height="10" rx="3" fill="#334155" />
          <rect x="75" y="81.5" width="7" height="5" rx="1.2" fill="#94A3B8" />
          <circle cx="91" cy="84" r="1.8" fill="#38BDF8" />
          {/* Power Brick */}
          <rect x="42" y="34" width="72" height="40" rx="7" fill="#0F172A" />
          <rect x="44" y="36" width="68" height="36" rx="5.5" fill="#1E293B" />
          {/* Dell-style oval badge */}
          <ellipse cx="64" cy="54" rx="12" ry="6.5" stroke="#475569" strokeWidth="1.4" />
          <text
            x="64"
            y="56.5"
            textAnchor="middle"
            fill="#94A3B8"
            fontSize="6.5"
            fontWeight="700"
            fontFamily="sans-serif"
          >
            65W
          </text>
          {/* Hidden detail: Holographic astronaut sticker */}
          {item?.showHiddenMarkers !== false && (
            <g transform="translate(91, 39)">
              <circle cx="9" cy="9" r="8.5" fill="#7C3AED" fillOpacity="0.22" stroke="#A78BFA" strokeWidth="1" />
              <circle cx="9" cy="7.5" r="3.4" fill="#E0E7FF" />
              <rect x="6.5" y="6.2" width="5" height="2.4" rx="1.2" fill="#0284C7" />
              <path d="M5.5 14.5 C5.5 11.8, 12.5 11.8, 12.5 14.5" fill="#C4B5FD" />
            </g>
          )}
        </svg>
      );

    case 'student-id':
      return (
        <svg
          viewBox="0 0 160 110"
          className={className}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-label="Student ID Card illustration"
        >
          <rect width="160" height="110" rx="12" fill="#ECFEFF" />
          <circle cx="28" cy="86" r="26" fill="#312E81" fillOpacity="0.07" />
          {/* Indigo woven lanyard */}
          <path d="M62 0 L76 26 L84 26 L98 0" stroke="#312E81" strokeWidth="5.5" strokeLinejoin="round" />
          {/* Silver clasp */}
          <rect x="75.5" y="23" width="9" height="8" rx="2" fill="#94A3B8" />
          {/* ID Card Body */}
          <rect x="44" y="30" width="72" height="68" rx="7" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
          <rect x="44" y="30" width="72" height="15" rx="7" fill="#312E81" />
          <rect x="44" y="39" width="72" height="6" fill="#312E81" />
          <text x="80" y="40.5" textAnchor="middle" fill="#FFFFFF" fontSize="6.5" fontWeight="700" fontFamily="sans-serif">
            CAMPUS ID
          </text>
          {/* Photo box */}
          <rect x="51" y="51" width="22" height="26" rx="3.5" fill="#E2E8F0" />
          <circle cx="62" cy="60" r="4.5" fill="#64748B" />
          <path d="M55 73 C55 68, 69 68, 69 73" fill="#64748B" />
          {/* Info lines */}
          <rect x="78" y="53" width="29" height="4" rx="2" fill="#1E293B" fillOpacity="0.75" />
          <rect x="78" y="61" width="21" height="3" rx="1.5" fill="#94A3B8" />
          <rect x="78" y="68" width="25" height="3" rx="1.5" fill="#CBD5E1" />
          {/* Barcode strip */}
          <rect x="51" y="83" width="42" height="8" rx="1.5" fill="#F1F5F9" />
          <path d="M54 84.5v5 M57 84.5v5 M59 84.5v5 M63 84.5v5 M66 84.5v5 M70 84.5v5 M73 84.5v5 M77 84.5v5 M81 84.5v5 M85 84.5v5" stroke="#334155" strokeWidth="1.3" />
          {/* Hidden detail: Gold Robotics Seal */}
          {item?.showHiddenMarkers !== false && (
            <g transform="translate(99, 80)">
              <circle cx="6" cy="6" r="6" fill="#F59E0B" fillOpacity="0.25" stroke="#F59E0B" strokeWidth="1.2" />
              <path d="M6 2.8 L7 5 L9.4 5.3 L7.6 6.9 L8.1 9.2 L6 8 L3.9 9.2 L4.4 6.9 L2.6 5.3 L5 5 Z" fill="#D97706" />
            </g>
          )}
        </svg>
      );

    case 'water-bottle':
      return (
        <svg
          viewBox="0 0 160 110"
          className={className}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-label="Matte Blue Water Bottle illustration"
        >
          <rect width="160" height="110" rx="12" fill="#EFF6FF" />
          <circle cx="126" cy="82" r="24" fill="#0284C7" fillOpacity="0.08" />
          {/* Carabiner handle loop */}
          <path d="M74 16 C74 10, 86 10, 86 16" stroke="#334155" strokeWidth="3" strokeLinecap="round" />
          {/* Matte Black Chug Cap */}
          <rect x="68" y="16" width="24" height="10" rx="3" fill="#0F172A" />
          <rect x="70" y="25" width="20" height="5" rx="1.5" fill="#334155" />
          {/* Bottle Shoulder & Matte Cobalt Body */}
          <path
            d="M64 38 C64 31, 70 29, 70 29 L90 29 C90 29, 96 31, 96 38 L96 92 C96 96, 92 98, 88 98 L72 98 C68 98, 64 96, 64 92 Z"
            fill="#1D4ED8"
          />
          {/* Subtle matte highlight */}
          <rect x="68" y="38" width="5" height="54" rx="2.5" fill="#60A5FA" fillOpacity="0.28" />
          {/* Hidden detail: White mountain decal */}
          {item?.showHiddenMarkers !== false && (
            <g transform="translate(71, 56)">
              <rect x="0" y="0" width="18" height="13" rx="3" fill="#FFFFFF" fillOpacity="0.92" />
              <path d="M2.5 10.5 L7 4.2 L10.2 8.2 L12.4 5.5 L15.5 10.5 Z" fill="#0284C7" />
            </g>
          )}
          {/* Hidden detail: Small dent near lower-left base */}
          {item?.showHiddenMarkers !== false && (
            <path d="M64 87 C66.5 88, 66.5 92, 64 93" stroke="#93C5FD" strokeWidth="1.6" strokeLinecap="round" />
          )}
        </svg>
      );

    default:
      return (
        <div className={`${className} flex items-center justify-center bg-gradient-to-br from-indigo-50 to-sky-50 text-indigo-700`}>
          <PackageSearch className="w-8 h-8 opacity-75" />
        </div>
      );
  }
}
