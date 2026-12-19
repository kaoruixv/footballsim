import React from 'react';
import { Nation } from '../types';
import { FIFA_ISO_MAP } from '../data/flagMap';

interface NationFlagProps {
  nation?: Nation | null;
  year?: number;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<NationFlagProps['size']>, string> = {
  xs: 'w-4 h-3',
  sm: 'w-5 h-[15px]',
  md: 'w-6 h-[18px]',
  lg: 'w-8 h-6',
  xl: 'w-12 h-9',
};

function renderCustomSvg(
  id: string,
  year: number | undefined,
  nation: Nation | null | undefined,
  clipUid: string
): React.ReactNode | null {
  // === ERA-ACCURATE HISTORICAL FLAGS FOR CONTINUOUS NATIONS ===
  if (id === 'finland' && year !== undefined && year < 1918) {
    return <svg viewBox="0 0 60 40" className="h-full w-full"><rect width="60" height="40" fill="white"/><rect y="13.33" width="60" height="13.34" fill="#0039a6"/><rect y="26.67" width="60" height="13.33" fill="#d52b1e"/></svg>;
  }
  if (id === 'germany' && year !== undefined && year <= 1918) {
    // German Empire Black-White-Red (1904-1918)
    return (
      <svg viewBox="0 0 60 40" className="h-full w-full">
        <rect width="60" height="13.34" y="0" fill="#111827" />
        <rect width="60" height="13.34" y="13.33" fill="#ffffff" />
        <rect width="60" height="13.34" y="26.66" fill="#dc2626" />
      </svg>
    );
  }
  if (id === 'austria' && year !== undefined && year <= 1918) {
    // Habsburg Cisleithania Black-over-Gold (1904-1918)
    return (
      <svg viewBox="0 0 60 40" className="h-full w-full">
        <rect width="60" height="20" y="0" fill="#111827" />
        <rect width="60" height="20" y="20" fill="#facc15" />
      </svg>
    );
  }
  if (id === 'hungary' && year !== undefined && year <= 1956) {
    // 1904-1945 Kingdom of Hungary (Crowned Kiscimer), 1946-1948 Second Republic (Kossuth shield), 1949-1956 Rakosi emblem
    const clipId = `hu_${clipUid}`;
    if (year >= 1949) {
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="13.34" y="0" fill="#ce2939" />
          <rect width="60" height="13.34" y="13.33" fill="#ffffff" />
          <rect width="60" height="13.34" y="26.66" fill="#477050" />
          <circle cx="30" cy="20" r="6.8" fill="#38bdf8" stroke="#facc15" strokeWidth="1.6" />
          <circle cx="30" cy="20" r="5.3" fill="none" stroke="#ca8a04" strokeWidth="0.7" strokeDasharray="1.4 0.9" />
          <polygon points="30,11.3 30.8,13.3 33,13.3 31.2,14.5 31.9,16.5 30,15.3 28.1,16.5 28.8,14.5 27,13.3 29.2,13.3" fill="#ce2939" stroke="#facc15" strokeWidth="0.4" />
          <path d="M28.2 21.8 L31.8 18.2 M30 17.5 V23" stroke="#facc15" strokeWidth="1.2" strokeLinecap="round" />
          <rect x="26.5" y="25.2" width="7" height="1.8" rx="0.7" fill="#ce2939" />
        </svg>
      );
    }
    const isKingdom = year <= 1945;
    return (
      <svg viewBox="0 0 60 40" className="h-full w-full">
        <defs>
          <clipPath id={clipId}>
            <path d="M24.2 14 H35.8 V21.4 C35.8 25.4 30 28.6 30 28.6 C30 28.6 24.2 25.4 24.2 21.4 Z" />
          </clipPath>
        </defs>
        <rect width="60" height="13.34" y="0" fill="#ce2939" />
        <rect width="60" height="13.34" y="13.33" fill="#ffffff" />
        <rect width="60" height="13.34" y="26.66" fill="#477050" />
        <g clipPath={`url(#${clipId})`}>
          {/* Left half: Arpad stripes */}
          <rect x="24" y="14" width="6" height="15" fill="#ce2939" />
          <rect x="24" y="16.1" width="6" height="2.1" fill="#ffffff" />
          <rect x="24" y="20.3" width="6" height="2.1" fill="#ffffff" />
          <rect x="24" y="24.5" width="6" height="2.1" fill="#ffffff" />
          {/* Right half: double cross on green trimount */}
          <rect x="30" y="14" width="6" height="15" fill="#ce2939" />
          <path d="M30 24.5 Q31.1 22.8 32.3 23.8 Q33.2 22.1 34.2 23.8 Q35.2 22.8 36 24.5 V29 H30 Z" fill="#2f6f44" />
          <path d="M33.0 15.6 V23.6 M31.6 17.4 H34.4 M31.1 19.6 H34.9" stroke="#ffffff" strokeWidth="1.1" strokeLinecap="square" />
        </g>
        <path
          d="M24.2 14 H35.8 V21.4 C35.8 25.4 30 28.6 30 28.6 C30 28.6 24.2 25.4 24.2 21.4 Z"
          fill="none"
          stroke="#b45309"
          strokeWidth="0.65"
        />
        {isKingdom && (
          <g>
            <path d="M25.2 13.8 C25.6 10.2 34.4 10.2 34.8 13.8 Z" fill="#facc15" stroke="#92400e" strokeWidth="0.45" />
            <rect x="25.0" y="12.5" width="10.0" height="1.5" rx="0.4" fill="#eab308" stroke="#92400e" strokeWidth="0.35" />
            <path d="M30.0 10.4 L30.8 7.7 M28.9 8.9 L31.6 9.6" stroke="#facc15" strokeWidth="0.95" strokeLinecap="round" />
          </g>
        )}
      </svg>
    );
  }
  if (id === 'italy' && year !== undefined && year <= 1945) {
    // Kingdom of Italy (Savoy coat of arms)
    return (
      <svg viewBox="0 0 60 40" className="h-full w-full">
        <rect width="20" height="40" x="0" fill="#009246" />
        <rect width="20" height="40" x="20" fill="#ffffff" />
        <rect width="20" height="40" x="40" fill="#ce2b37" />
        <rect x="25" y="13" width="10" height="14" rx="1.5" fill="#1d4ed8" stroke="#facc15" strokeWidth="1" />
        <path d="M27 20h6M30 16v8" stroke="#ffffff" strokeWidth="1.6" />
      </svg>
    );
  }
  if (id === 'spain' && year !== undefined && year >= 1931 && year <= 1939) {
    // Second Spanish Republic (Red-Yellow-Murrey)
    return (
      <svg viewBox="0 0 60 40" className="h-full w-full">
        <rect width="60" height="13.34" y="0" fill="#da121a" />
        <rect width="60" height="13.34" y="13.33" fill="#fcdd09" />
        <rect width="60" height="13.34" y="26.66" fill="#632b6c" />
      </svg>
    );
  }
  if (id === 'south_africa' && year !== undefined && year <= 1993) {
    // Historical 1928-1994 Orange-White-Blue tricolor
    return (
      <svg viewBox="0 0 60 40" className="h-full w-full">
        <rect width="60" height="13.34" y="0" fill="#f97316" />
        <rect width="60" height="13.34" y="13.33" fill="#ffffff" />
        <rect width="60" height="13.34" y="26.66" fill="#1d4ed8" />
        <rect x="25" y="16" width="10" height="8" fill="#1e3a8a" stroke="#dc2626" strokeWidth="0.8" />
      </svg>
    );
  }
  if (id === 'canada' && year !== undefined && year <= 1964) {
    // Canadian Red Ensign
    return (
      <svg viewBox="0 0 60 40" className="h-full w-full">
        <rect width="60" height="40" fill="#c8102e" />
        <rect width="26" height="18" fill="#012169" />
        <path d="M0 0L26 18M26 0L0 18" stroke="#ffffff" strokeWidth="3.2" />
        <path d="M0 0L26 18M26 0L0 18" stroke="#c8102e" strokeWidth="1.6" />
        <path d="M13 0v18M0 9h26" stroke="#ffffff" strokeWidth="4.5" />
        <path d="M13 0v18M0 9h26" stroke="#c8102e" strokeWidth="2.5" />
        <rect x="38" y="13" width="12" height="14" rx="2" fill="#ffffff" stroke="#facc15" strokeWidth="1" />
        <rect x="38" y="22" width="12" height="5" fill="#16a34a" />
      </svg>
    );
  }
  if (id === 'china' && year !== undefined && year <= 1948) {
    if (year <= 1927) {
      // Five Races Under One Union (1912-1927)
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="8" y="0" fill="#dc2626" />
          <rect width="60" height="8" y="8" fill="#facc15" />
          <rect width="60" height="8" y="16" fill="#2563eb" />
          <rect width="60" height="8" y="24" fill="#ffffff" />
          <rect width="60" height="8" y="32" fill="#111827" />
        </svg>
      );
    }
    // Nationalist Republic of China (1928-1948)
    return (
      <svg viewBox="0 0 60 40" className="h-full w-full">
        <rect width="60" height="40" fill="#fe0000" />
        <rect width="28" height="20" fill="#000095" />
        <circle cx="14" cy="10" r="5.5" fill="#ffffff" />
      </svg>
    );
  }
  if (id === 'iran' && year !== undefined && year <= 1979) {
    // Imperial State of Iran (Lion & Sun)
    return (
      <svg viewBox="0 0 60 40" className="h-full w-full">
        <rect width="60" height="13.34" y="0" fill="#239f40" />
        <rect width="60" height="13.34" y="13.33" fill="#ffffff" />
        <rect width="60" height="13.34" y="26.66" fill="#da0000" />
        <circle cx="30" cy="20" r="4.5" fill="#eab308" />
      </svg>
    );
  }
  if (id === 'egypt' && year !== undefined && year <= 1957) {
    if (year <= 1952) {
      // Kingdom of Egypt (1923-1952): green field, white crescent & 3 white stars
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="40" fill="#007a3d" />
          <circle cx="25" cy="20" r="10.5" fill="#ffffff" />
          <circle cx="28.5" cy="20" r="8.5" fill="#007a3d" />
          {[
            [31, 14.5],
            [35.5, 20],
            [31, 25.5],
          ].map(([cx, cy], idx) => (
            <polygon
              key={idx}
              points={`${cx},${cy - 2.3} ${cx + 0.7},${cy - 0.7} ${cx + 2.3},${cy - 0.7} ${cx + 1},${cy + 0.4} ${cx + 1.5},${cy + 2.1} ${cx},${cy + 1.1} ${cx - 1.5},${cy + 2.1} ${cx - 1},${cy + 0.4} ${cx - 2.3},${cy - 0.7} ${cx - 0.7},${cy - 0.7}`}
              fill="#ffffff"
            />
          ))}
        </svg>
      );
    }
    // Republic of Egypt (1953-1958)
    return (
      <svg viewBox="0 0 60 40" className="h-full w-full">
        <rect width="60" height="13.34" y="0" fill="#ce1126" />
        <rect width="60" height="13.34" y="13.33" fill="#ffffff" />
        <rect width="60" height="13.34" y="26.66" fill="#111827" />
        <rect x="26.5" y="15" width="7" height="10" rx="1.5" fill="#eab308" />
        <circle cx="30" cy="20" r="2" fill="#007a3d" />
      </svg>
    );
  }
  if (id === 'greece' && year !== undefined && (year <= 1969 || (year >= 1975 && year <= 1978))) {
    // Classic Greek white cross on blue (until Dec 1978, excluding 1970-1974 junta dark-blue stripes)
    return (
      <svg viewBox="0 0 60 40" className="h-full w-full">
        <rect width="60" height="40" fill="#0d5eaf" />
        <path d="M30 0v40M0 20h60" stroke="#ffffff" strokeWidth="8" />
      </svg>
    );
  }
  if (id === 'greece' && year !== undefined && year >= 1970 && year <= 1974) {
    // 1970-1974 dark navy blue 9-stripe Greek flag
    return (
      <svg viewBox="0 0 54 36" className="h-full w-full">
        <rect width="54" height="36" fill="#0a2463" />
        <rect y="4" width="54" height="4" fill="#ffffff" />
        <rect y="12" width="54" height="4" fill="#ffffff" />
        <rect y="20" width="54" height="4" fill="#ffffff" />
        <rect y="28" width="54" height="4" fill="#ffffff" />
        <rect width="20" height="20" fill="#0a2463" />
        <rect x="8" width="4" height="20" fill="#ffffff" />
        <rect y="8" width="20" height="4" fill="#ffffff" />
      </svg>
    );
  }
  if (id === 'libya' && year !== undefined && year >= 1977 && year <= 2011) {
    // Libyan Arab Jamahiriya (1977-2011)
    return (
      <svg viewBox="0 0 60 40" className="h-full w-full">
        <rect width="60" height="40" fill="#007a3d" />
      </svg>
    );
  }
  if (id === 'syria' && year !== undefined && year >= 1932 && year <= 1963) {
    // First Syrian Republic (Green-White-Black + 3 red stars)
    return (
      <svg viewBox="0 0 60 40" className="h-full w-full">
        <rect width="60" height="13.34" y="0" fill="#007a3d" />
        <rect width="60" height="13.34" y="13.33" fill="#ffffff" />
        <rect width="60" height="13.34" y="26.66" fill="#111827" />
        {[18, 30, 42].map((cx) => (
          <circle key={cx} cx={cx} cy="20" r="2.4" fill="#ce1126" />
        ))}
      </svg>
    );
  }
  if (id === 'ethiopia' && year !== undefined && year <= 1974) {
    // Imperial Ethiopia (1897-1974)
    return (
      <svg viewBox="0 0 60 40" className="h-full w-full">
        <rect width="60" height="13.34" y="0" fill="#009a44" />
        <rect width="60" height="13.34" y="13.33" fill="#fedd00" />
        <rect width="60" height="13.34" y="26.66" fill="#ef3340" />
        <circle cx="30" cy="20" r="4" fill="#b45309" stroke="#78350f" strokeWidth="0.8" />
      </svg>
    );
  }
  if (id === 'portugal' && year !== undefined && year <= 1910) {
    // Kingdom of Portugal (Blue-White bicolor + royal shield)
    return (
      <svg viewBox="0 0 60 40" className="h-full w-full">
        <rect width="30" height="40" x="0" fill="#003399" />
        <rect width="30" height="40" x="30" fill="#ffffff" />
        <rect x="25" y="13" width="10" height="14" rx="2" fill="#ffffff" stroke="#003399" strokeWidth="1.4" />
        <circle cx="30" cy="20" r="2.5" fill="#dc2626" />
      </svg>
    );
  }

  // === DEFUNCT / HISTORICAL / SPECIAL TEAMS ===
  switch (id) {
    case 'ireland_united':
      // St. Patrick's Saltire (All-Ireland IFA 1882-1922)
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="40" fill="#ffffff" />
          <path d="M0 0L60 40M60 0L0 40" stroke="#c8102e" strokeWidth="7" />
        </svg>
      );
    case 'n_ireland':
      // Ulster Banner
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="40" fill="#ffffff" />
          <path d="M30 0v40M0 20h60" stroke="#c8102e" strokeWidth="8" />
          <polygon points="30,10 33,17 40,17 35,21 37,28 30,24 23,28 25,21 20,17 27,17" fill="#ffffff" stroke="#111827" strokeWidth="0.6" />
          <circle cx="30" cy="20" r="2.6" fill="#c8102e" />
        </svg>
      );
    case 'bohemia':
      // Bohemia white over red
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="20" y="0" fill="#ffffff" />
          <rect width="60" height="20" y="20" fill="#d7141a" />
        </svg>
      );
    case 'rus_emp':
      // Russian Empire (1912-1917): tricolor with gold Imperial canton
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="13.34" y="0" fill="#ffffff" />
          <rect width="60" height="13.34" y="13.33" fill="#0039a6" />
          <rect width="60" height="13.34" y="26.66" fill="#d52b1e" />
          <rect width="22" height="16" fill="#facc15" />
          <circle cx="11" cy="8" r="4" fill="#111827" />
        </svg>
      );
    case 'ussr':
      // Soviet Union (1923-1991): crimson field, hollow red star bordered in gold, crossed hammer & sickle
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="40" fill="#cc0000" />
          <polygon
            points="14.2,4.4 15.1,6.8 17.6,6.8 15.6,8.3 16.3,10.7 14.2,9.2 12.1,10.7 12.8,8.3 10.8,6.8 13.3,6.8"
            fill="#cc0000"
            stroke="#ffd700"
            strokeWidth="0.9"
            strokeLinejoin="miter"
          />
          <path
            d="M12.3 12.4 C16.7 12.9 19.3 16.2 18.1 19.6 C17.0 22.3 13.4 23.1 10.8 21.4 L11.6 20.3 C13.6 21.5 15.8 20.8 16.5 18.9 C17.3 16.6 15.5 14.2 12.3 12.4 Z"
            fill="#ffd700"
          />
          <path d="M11.2 21.2 L9.2 23.2" stroke="#ffd700" strokeWidth="1.6" strokeLinecap="round" />
          <path d="M11.8 15.6 L18.3 22.5" stroke="#ffd700" strokeWidth="1.6" strokeLinecap="round" />
          <polygon points="9.7,16.4 12.8,13.3 14.5,15.0 12.3,17.2 11.0,17.7" fill="#ffd700" />
        </svg>
      );
    case 'cis':
      // CIS Euro 1992
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="40" fill="#0f296b" />
          <circle cx="30" cy="20" r="10" fill="none" stroke="#facc15" strokeWidth="2.5" />
          <circle cx="30" cy="20" r="3.5" fill="#ffffff" />
        </svg>
      );
    case 'yugoslavia':
      // Yugoslavia (SFRY red star if >= 1945, plain Kingdom tricolor if < 1945)
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="13.34" y="0" fill="#003893" />
          <rect width="60" height="13.34" y="13.33" fill="#ffffff" />
          <rect width="60" height="13.34" y="26.66" fill="#de0000" />
          {(year === undefined || year >= 1945) && (
            <polygon
              points="30,11 32.5,17.5 39.5,17.5 34,21.5 36,28 30,24 24,28 26,21.5 20.5,17.5 27.5,17.5"
              fill="#de0000"
              stroke="#ffd700"
              strokeWidth="1.2"
            />
          )}
        </svg>
      );
    case 'serbia_montenegro':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="13.34" y="0" fill="#003893" />
          <rect width="60" height="13.34" y="13.33" fill="#ffffff" />
          <rect width="60" height="13.34" y="26.66" fill="#de0000" />
        </svg>
      );
    case 'czechoslovakia':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="20" y="0" fill="#ffffff" />
          <rect width="60" height="20" y="20" fill="#d7141a" />
          <polygon points="0,0 30,20 0,40" fill="#11457e" />
        </svg>
      );
    case 'west_germany':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="13.34" y="0" fill="#111827" />
          <rect width="60" height="13.34" y="13.33" fill="#dd0000" />
          <rect width="60" height="13.34" y="26.66" fill="#ffce00" />
        </svg>
      );
    case 'east_germany':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="13.34" y="0" fill="#111827" />
          <rect width="60" height="13.34" y="13.33" fill="#dd0000" />
          <rect width="60" height="13.34" y="26.66" fill="#ffce00" />
          <circle cx="30" cy="20" r="6.8" fill="#dd0000" stroke="#ffce00" strokeWidth="1.6" />
          <path d="M27.5 23 L30 16 L32.5 23 M26.8 20.5 H33.2" stroke="#ffce00" strokeWidth="1.2" fill="none" strokeLinecap="round" />
        </svg>
      );
    case 'saarland':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="26" height="40" x="0" fill="#003580" />
          <rect width="34" height="40" x="26" fill="#ce1126" />
          <path d="M24 0v40M0 20h60" stroke="#ffffff" strokeWidth="6" />
        </svg>
      );
    case 'mandatory_palestine':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="40" fill="#cf142b" />
          <rect width="26" height="18" fill="#00247d" />
          <path d="M0 0L26 18M26 0L0 18" stroke="#ffffff" strokeWidth="3" />
          <path d="M13 0v18M0 9h26" stroke="#ffffff" strokeWidth="4.5" />
          <path d="M13 0v18M0 9h26" stroke="#cf142b" strokeWidth="2.5" />
          <circle cx="44" cy="20" r="7" fill="#ffffff" />
        </svg>
      );
    case 'dutch_east_indies':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="13.34" y="0" fill="#ae1c28" />
          <rect width="60" height="13.34" y="13.33" fill="#ffffff" />
          <rect width="60" height="13.34" y="26.66" fill="#21468b" />
        </svg>
      );
    case 'south_vietnam':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="40" fill="#ffda00" />
          <rect width="60" height="3.5" y="12" fill="#da251d" />
          <rect width="60" height="3.5" y="18.25" fill="#da251d" />
          <rect width="60" height="3.5" y="24.5" fill="#da251d" />
        </svg>
      );
    case 'north_vietnam':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="40" fill="#da251d" />
          <polygon points="30,10 32.8,18 41,18 34.4,22.8 36.8,31 30,26 23.2,31 25.6,22.8 19,18 27.2,18" fill="#ffff00" />
        </svg>
      );
    case 'malaya':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="40" fill="#ffffff" />
          {[0, 7.2, 14.4, 21.6, 28.8, 36].map((y) => (
            <rect key={y} width="60" height="3.6" y={y} fill="#cc0001" />
          ))}
          <rect width="28" height="22" fill="#010066" />
          <circle cx="12" cy="11" r="5" fill="#ffcc00" />
          <circle cx="14" cy="11" r="4" fill="#010066" />
        </svg>
      );
    case 'north_yemen':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="13.34" y="0" fill="#ce1126" />
          <rect width="60" height="13.34" y="13.33" fill="#ffffff" />
          <rect width="60" height="13.34" y="26.66" fill="#111827" />
          <polygon points="30,14 31.6,18.5 36,18.5 32.5,21.2 33.8,25.5 30,23 26.2,25.5 27.5,21.2 24,18.5 28.4,18.5" fill="#007a3d" />
        </svg>
      );
    case 'south_yemen':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="13.34" y="0" fill="#ce1126" />
          <rect width="60" height="13.34" y="13.33" fill="#ffffff" />
          <rect width="60" height="13.34" y="26.66" fill="#111827" />
          <polygon points="0,0 26,20 0,40" fill="#38bdf8" />
          <polygon points="9,15 10.4,19 14.5,19 11.2,21.5 12.4,25.5 9,23 5.6,25.5 6.8,21.5 3.5,19 7.6,19" fill="#ce1126" />
        </svg>
      );
    case 'uar':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="13.34" y="0" fill="#ce1126" />
          <rect width="60" height="13.34" y="13.33" fill="#ffffff" />
          <rect width="60" height="13.34" y="26.66" fill="#111827" />
          {[22, 38].map((cx) => (
            <polygon
              key={cx}
              points={`${cx},17 ${cx + 0.9},19.1 ${cx + 3.1},19.1 ${cx + 1.3},20.4 ${cx + 2},22.6 ${cx},21.3 ${cx - 2},22.6 ${cx - 1.3},20.4 ${cx - 3.1},19.1 ${cx - 0.9},19.1`}
              fill="#007a3d"
            />
          ))}
        </svg>
      );
    case 'zaire':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="40" fill="#008844" />
          <circle cx="30" cy="20" r="9.5" fill="#fcd116" />
          <path d="M29 14v12M26 17l3-3 3 3" stroke="#ce1126" strokeWidth="2.5" fill="none" />
        </svg>
      );
    case 'rhodesia':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="20" height="40" x="0" fill="#007847" />
          <rect width="20" height="40" x="20" fill="#ffffff" />
          <rect width="20" height="40" x="40" fill="#007847" />
          <rect x="25" y="13" width="10" height="14" rx="2" fill="#16a34a" stroke="#facc15" strokeWidth="1" />
        </svg>
      );
    case 'upper_volta':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="13.34" y="0" fill="#111827" />
          <rect width="60" height="13.34" y="13.33" fill="#ffffff" />
          <rect width="60" height="13.34" y="26.66" fill="#ce1126" />
        </svg>
      );
    case 'dahomey':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="22" height="40" x="0" fill="#008751" />
          <rect width="38" height="20" x="22" y="0" fill="#fcd116" />
          <rect width="38" height="20" x="22" y="20" fill="#e8112d" />
        </svg>
      );
    case 'gold_coast':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="40" fill="#012169" />
          <rect width="26" height="18" fill="#012169" />
          <path d="M0 0L26 18M26 0L0 18" stroke="#ffffff" strokeWidth="3" />
          <path d="M13 0v18M0 9h26" stroke="#ffffff" strokeWidth="4.5" />
          <path d="M13 0v18M0 9h26" stroke="#c8102e" strokeWidth="2.5" />
          <circle cx="44" cy="20" r="6" fill="#fcd116" />
        </svg>
      );
    case 'tanganyika':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="40" fill="#1eb53a" />
          <rect width="60" height="12" y="14" fill="#fcd116" />
          <rect width="60" height="8" y="16" fill="#111827" />
        </svg>
      );
    case 'netherlands_antilles':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="40" fill="#ffffff" />
          <rect width="12" height="40" x="24" fill="#dc171d" />
          <rect width="60" height="12" y="14" fill="#012a87" />
          <circle cx="24" cy="18" r="1.4" fill="#ffffff" />
          <circle cx="36" cy="18" r="1.4" fill="#ffffff" />
          <circle cx="30" cy="16" r="1.4" fill="#ffffff" />
          <circle cx="26" cy="23" r="1.4" fill="#ffffff" />
          <circle cx="34" cy="23" r="1.4" fill="#ffffff" />
        </svg>
      );
    case 'dutch_guiana':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="40" fill="#ffffff" />
          <ellipse cx="30" cy="20" rx="18" ry="11" fill="none" stroke="#111827" strokeWidth="1.2" />
          <circle cx="16" cy="20" r="2.2" fill="#111827" />
          <circle cx="23" cy="15" r="2.2" fill="#dc2626" />
          <circle cx="30" cy="20" r="2.2" fill="#facc15" />
          <circle cx="37" cy="15" r="2.2" fill="#854d0e" />
          <circle cx="44" cy="20" r="2.2" fill="#2563eb" />
        </svg>
      );
    case 'gran_colombia':
      return (
        <svg viewBox="0 0 60 40" className="h-full w-full">
          <rect width="60" height="20" y="0" fill="#fcd116" />
          <rect width="60" height="10" y="20" fill="#003893" />
          <rect width="60" height="10" y="30" fill="#ce1126" />
          <circle cx="30" cy="20" r="4.5" fill="#ffffff" stroke="#003893" strokeWidth="1" />
        </svg>
      );
    default:
      break;
  }

  if (id === 'great_britain' || id === 'gb_united') {
    return null; // Handled via flag-icons fi-gb
  }

  // Fallback for custom user-created / merged superstate nations
  if (nation && (id.startsWith('custom_') || !FIFA_ISO_MAP[id])) {
    const c1 = nation.colors?.[0] || '#7c5cff';
    const c2 = nation.colors?.[1] || '#141724';
    return (
      <svg viewBox="0 0 60 40" className="h-full w-full">
        <rect width="60" height="40" fill={c1} />
        <polygon points="0,40 60,0 60,40" fill={c2} opacity="0.9" />
        <rect x="0" y="15" width="60" height="10" fill="#0f1119" opacity="0.55" />
        <text
          x="30"
          y="23"
          textAnchor="middle"
          fill="#ffffff"
          fontSize="10"
          fontWeight="800"
          fontFamily="monospace"
        >
          {nation.code.slice(0, 3)}
        </text>
      </svg>
    );
  }

  return null;
}

export const NationFlag: React.FC<NationFlagProps> = ({
  nation,
  year,
  size = 'sm',
  className = '',
}) => {
  const uid = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const sizeClass = SIZE_CLASSES[size];

  if (!nation) {
    return (
      <span
        className={`inline-block shrink-0 rounded-[2px] border border-[#2a3147] bg-[#141724] ${sizeClass} ${className}`}
      />
    );
  }

  const customSvg = renderCustomSvg(nation.id, year, nation, uid);
  if (customSvg) {
    return (
      <span
        className={`inline-flex shrink-0 overflow-hidden rounded-[2px] border border-white/15 bg-[#0f1119] ${sizeClass} ${className}`}
        title={nation.name}
      >
        {customSvg}
      </span>
    );
  }

  const iso = nation.id === 'great_britain' || nation.id === 'gb_united' ? 'gb' : FIFA_ISO_MAP[nation.id];
  if (iso && iso !== 'CUSTOM_NIR') {
    return (
      <span
        className={`fi fi-${iso} inline-block shrink-0 rounded-[2px] border border-white/15 bg-cover bg-center ${sizeClass} ${className}`}
        style={{ width: undefined, lineHeight: 'normal' }}
        title={nation.name}
      />
    );
  }

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-[2px] border border-white/15 bg-[#20263a] font-mono-num text-[8px] font-bold text-white ${sizeClass} ${className}`}
      title={nation.name}
    >
      {nation.code.slice(0, 3)}
    </span>
  );
};
