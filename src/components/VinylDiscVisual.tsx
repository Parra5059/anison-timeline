import React from 'react';

interface VinylDiscVisualProps {
  vinylId?: string | null;
  playerColor?: string;
  spinning?: boolean;
  coverUrl?: string | null;
  coverAlt?: string;
  centerSubtext?: string;
  sizeClass?: string;
}

/**
 * Renders either the classic player-colored vinyl pressing or one of the
 * Ichiraku Vinyl Shop collectible pressings (Sakura Comum, Sasuke Incomum, Naruto Raro).
 */
export const VinylDiscVisual: React.FC<VinylDiscVisualProps> = ({
  vinylId = null,
  playerColor = '#E04F2E',
  spinning = true,
  coverUrl = null,
  coverAlt = '',
  centerSubtext = '秘密',
  sizeClass = 'w-full h-full',
}) => {
  const spinClass = spinning ? 'animate-vinyl-spin' : 'animate-vinyl-paused';

  // === COMUM: SAKURA HARUNO (Pétala de Konoha) ===
  if (vinylId === 'vinyl-sakura') {
    return (
      <div
        className={`relative ${sizeClass} rounded-full flex items-center justify-center transition-all duration-500 ${spinClass}`}
        style={{
          backgroundImage: `
            repeating-radial-gradient(
              circle at 50% 50%,
              rgba(82, 22, 46, 0.34) 0px,
              rgba(82, 22, 46, 0.34) 1.3px,
              rgba(255, 240, 246, 0.14) 2px,
              rgba(82, 22, 46, 0.12) 3.4px
            ),
            radial-gradient(
              circle at 50% 50%,
              #FBCFE8 0%,
              #EC7FA9 42%,
              #B83B6B 76%,
              #5A1A36 100%
            )
          `,
          boxShadow:
            'inset 0 0 0 2px rgba(253, 242, 248, 0.65), inset 0 0 22px rgba(68, 12, 36, 0.52), 0 14px 34px rgba(0,0,0,0.6), 0 0 24px rgba(244, 114, 182, 0.24)',
        }}
      >
        <div className="vinyl-sheen absolute inset-0 rounded-full pointer-events-none" />

        {/* Subtle drifted sakura petal marks in the clear pink vinyl */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none opacity-45"
          viewBox="0 0 200 200"
          aria-hidden="true"
        >
          <ellipse cx="44" cy="68" rx="6.5" ry="3.2" transform="rotate(-28 44 68)" fill="#FFF1F7" />
          <ellipse cx="158" cy="76" rx="5.5" ry="2.8" transform="rotate(34 158 76)" fill="#FFF1F7" />
          <ellipse cx="64" cy="154" rx="6" ry="3" transform="rotate(20 64 154)" fill="#FFE4F0" />
          <ellipse cx="144" cy="148" rx="5" ry="2.6" transform="rotate(-42 144 148)" fill="#FFE4F0" />
        </svg>

        {/* Center Label */}
        <div
          className="relative w-[42%] h-[42%] rounded-full overflow-hidden border-2 border-[#4C142B] shadow-inner flex items-center justify-center"
          style={{
            backgroundColor: coverUrl ? '#171411' : '#FFF7FA',
            boxShadow: 'inset 0 0 0 3px #EC4899',
          }}
        >
          {coverUrl ? (
            <img src={coverUrl} alt={coverAlt} className="w-full h-full object-cover" />
          ) : (
            <svg viewBox="0 0 100 100" className="w-[82%] h-[82%]" aria-hidden="true">
              {/* Minimalist 5-petal Sakura Blossom */}
              {[0, 72, 144, 216, 288].map((deg) => (
                <path
                  key={deg}
                  d="M 50 50 C 42 36, 40 20, 47 16 L 50 22 L 53 16 C 60 20, 58 36, 50 50 Z"
                  fill="#F472B6"
                  fillOpacity="0.88"
                  stroke="#BE185D"
                  strokeWidth="1.4"
                  transform={`rotate(${deg} 50 50)`}
                />
              ))}
              <circle cx="50" cy="50" r="9" fill="#FFF7FA" stroke="#BE185D" strokeWidth="1.8" />
            </svg>
          )}
        </div>
      </div>
    );
  }

  // === INCOMUM: SASUKE UCHIHA (Eclipse Uchiha) ===
  if (vinylId === 'vinyl-sasuke') {
    return (
      <div
        className={`relative ${sizeClass} rounded-full flex items-center justify-center transition-all duration-500 ${spinClass}`}
        style={{
          backgroundImage: `
            repeating-radial-gradient(
              circle at 50% 50%,
              rgba(8, 10, 22, 0.56) 0px,
              rgba(8, 10, 22, 0.56) 1.3px,
              rgba(165, 180, 252, 0.1) 2px,
              rgba(12, 14, 30, 0.16) 3.4px
            ),
            conic-gradient(
              from 35deg at 50% 50%,
              #0D1022 0deg,
              #292266 52deg,
              #131733 118deg,
              #3B2A86 185deg,
              #0B0D1C 248deg,
              #25215E 315deg,
              #0D1022 360deg
            )
          `,
          boxShadow:
            'inset 0 0 0 2px rgba(199, 210, 254, 0.55), inset 0 0 24px rgba(5, 6, 16, 0.78), 0 16px 38px rgba(0,0,0,0.72), 0 0 30px rgba(99, 102, 241, 0.34)',
        }}
      >
        <div className="vinyl-sheen absolute inset-0 rounded-full pointer-events-none" />

        {/* Subtle Chidori violet-cyan lightning cracks & silver metallic groove ring */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          viewBox="0 0 200 200"
          aria-hidden="true"
        >
          <circle cx="100" cy="100" r="82" fill="none" stroke="#A5B4FC" strokeWidth="1" strokeOpacity="0.4" />
          <circle cx="100" cy="100" r="56" fill="none" stroke="#DC2626" strokeWidth="1.2" strokeOpacity="0.55" strokeDasharray="6 4" />
          <path
            d="M 28 74 L 46 68 L 54 78 L 68 72"
            fill="none"
            stroke="#93C5FD"
            strokeWidth="1.5"
            strokeOpacity="0.65"
            strokeLinecap="round"
          />
          <path
            d="M 134 128 L 148 122 L 156 132 L 172 124"
            fill="none"
            stroke="#A5B4FC"
            strokeWidth="1.5"
            strokeOpacity="0.65"
            strokeLinecap="round"
          />
          <path
            d="M 122 32 L 128 48 L 118 54"
            fill="none"
            stroke="#C4B5FD"
            strokeWidth="1.2"
            strokeOpacity="0.55"
            strokeLinecap="round"
          />
        </svg>

        {/* Center Label: Uchiha Fan Crest (うちは) */}
        <div
          className="relative w-[42%] h-[42%] rounded-full overflow-hidden border-2 border-[#CBD5E1] shadow-inner flex items-center justify-center"
          style={{
            backgroundColor: coverUrl ? '#171411' : '#0E101D',
            boxShadow: 'inset 0 0 0 2.5px #DC2626',
          }}
        >
          {coverUrl ? (
            <img src={coverUrl} alt={coverAlt} className="w-full h-full object-cover" />
          ) : (
            <svg viewBox="0 0 100 100" className="w-[80%] h-[80%]" aria-hidden="true">
              {/* Iconic Minimalist Uchiha Uchiwa Fan Crest */}
              <path
                d="M 50 15 A 28 28 0 0 1 78 44 L 22 44 A 28 28 0 0 1 50 15 Z"
                fill="#DC2626"
              />
              <path
                d="M 22 44 L 78 44 A 28 28 0 0 1 58 70 L 58 84 L 42 84 L 42 70 A 28 28 0 0 1 22 44 Z"
                fill="#F8FAFC"
              />
              <line x1="22" y1="44" x2="78" y2="44" stroke="#0E101D" strokeWidth="2.5" />
            </svg>
          )}
        </div>
      </div>
    );
  }

  // === RARO: NARUTO UZUMAKI (Selo das Nove Caudas) ===
  if (vinylId === 'vinyl-naruto') {
    const nineTailAngles = [0, 40, 80, 120, 160, 200, 240, 280, 320];
    return (
      <div
        className={`relative ${sizeClass} rounded-full flex items-center justify-center transition-all duration-500 ${spinClass}`}
        style={{
          backgroundImage: `
            repeating-radial-gradient(
              circle at 50% 50%,
              rgba(20, 8, 3, 0.48) 0px,
              rgba(20, 8, 3, 0.48) 1.3px,
              rgba(255, 224, 140, 0.14) 2px,
              rgba(20, 8, 3, 0.14) 3.4px
            ),
            radial-gradient(
              circle at 50% 50%,
              #FDE68A 0%,
              #FB923C 32%,
              #EA580C 58%,
              #9A250C 80%,
              #160B07 100%
            )
          `,
          boxShadow:
            'inset 0 0 0 2.5px rgba(254, 215, 170, 0.78), inset 0 0 28px rgba(26, 9, 3, 0.8), 0 18px 42px rgba(0,0,0,0.78), 0 0 38px rgba(249, 115, 22, 0.48)',
        }}
      >
        <div className="vinyl-sheen absolute inset-0 rounded-full pointer-events-none" />

        {/* 9 Discreet Flowing Kurama Tails around the Groove Ring */}
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          viewBox="0 0 200 200"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="kuramaTailGrad" x1="0%" y1="100%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#FFF3C4" stopOpacity="0.58" />
              <stop offset="55%" stopColor="#FB923C" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#7C2D12" stopOpacity="0.06" />
            </linearGradient>
          </defs>
          {/* Subtle outer golden rim hairline */}
          <circle cx="100" cy="100" r="91" fill="none" stroke="#FDE68A" strokeWidth="1.1" strokeOpacity="0.52" />
          {/* 9 subtle, graceful sweeping flame-tails */}
          {nineTailAngles.map((deg) => (
            <path
              key={deg}
              d="M 100 54 C 107 40, 119 30, 128 19 C 114 23, 102 33, 95 51 Z"
              fill="url(#kuramaTailGrad)"
              stroke="#FEF08A"
              strokeWidth="0.65"
              strokeOpacity="0.45"
              transform={`rotate(${deg} 100 100)`}
            />
          ))}
          {/* Fine dark ink outer seal circle framing the center medallion */}
          <circle
            cx="100"
            cy="100"
            r="49"
            fill="none"
            stroke="#1A0D07"
            strokeWidth="2.4"
            strokeDasharray="10 4"
            strokeOpacity="0.72"
          />
          <circle cx="100" cy="100" r="45.5" fill="none" stroke="#FDE68A" strokeWidth="1.1" strokeOpacity="0.65" />
        </svg>

        {/* Center Medallion: Naruto's Eight Trigrams Belly Seal (八卦の封印式) */}
        <div
          className="relative w-[42%] h-[42%] rounded-full overflow-hidden border-2 border-[#160B06] shadow-inner flex items-center justify-center"
          style={{
            background: coverUrl
              ? '#171411'
              : 'radial-gradient(circle at 50% 50%, #FFF7DC 0%, #FCD34D 52%, #EA580C 100%)',
            boxShadow: 'inset 0 0 0 2.5px #1C0D07, 0 0 16px rgba(251, 146, 60, 0.45)',
          }}
        >
          {coverUrl ? (
            <img src={coverUrl} alt={coverAlt} className="w-full h-full object-cover" />
          ) : (
            <svg viewBox="0 0 100 100" className="w-[90%] h-[90%]" aria-hidden="true">
              {/* Outer double-ink seal ring */}
              <circle cx="50" cy="50" r="44" fill="none" stroke="#180C06" strokeWidth="2.2" />
              <circle
                cx="50"
                cy="50"
                r="38"
                fill="none"
                stroke="#180C06"
                strokeWidth="1.1"
                strokeDasharray="5 4"
                strokeOpacity="0.75"
              />
              {/* 4 cardinal double seal bars (inspired by Naruto's belly seal) */}
              {[0, 90, 180, 270].map((deg) => (
                <g key={deg} transform={`rotate(${deg} 50 50)`}>
                  <line x1="46" y1="7" x2="46" y2="17" stroke="#180C06" strokeWidth="2.4" strokeLinecap="round" />
                  <line x1="54" y1="7" x2="54" y2="17" stroke="#180C06" strokeWidth="2.4" strokeLinecap="round" />
                </g>
              ))}
              {/* 4 diagonal subtle flame seal dots */}
              {[45, 135, 225, 315].map((deg) => (
                <circle
                  key={deg}
                  cx="50"
                  cy="12"
                  r="2.4"
                  fill="#9A1C1C"
                  transform={`rotate(${deg} 50 50)`}
                />
              ))}
              {/* Iconic bold obsidian calligraphic spiral of Naruto's belly seal */}
              <path
                d="M 50 50 m -1.8,0 a 1.8,1.8 0 1,0 3.6,0 a 6,6 0 1,0 -12,0 a 11.5,11.5 0 1,0 23,0 a 17.5,17.5 0 1,0 -35,0 a 23.5,23.5 0 1,0 47,0"
                fill="none"
                stroke="#140A05"
                strokeWidth="4.2"
                strokeLinecap="round"
              />
            </svg>
          )}
        </div>
      </div>
    );
  }

  // === CLASSIC: PLAYER-COLORED VINYL PRESSING ===
  return (
    <div
      className={`relative ${sizeClass} rounded-full flex items-center justify-center transition-all duration-500 ${spinClass}`}
      style={{
        backgroundImage: `
          repeating-radial-gradient(
            circle at 50% 50%,
            rgba(12, 10, 9, 0.48) 0px,
            rgba(12, 10, 9, 0.48) 1.4px,
            rgba(255, 248, 238, 0.08) 2px,
            rgba(12, 10, 9, 0.14) 3.4px
          ),
          radial-gradient(
            circle at 50% 50%,
            color-mix(in srgb, ${playerColor} 78%, #161311) 0%,
            color-mix(in srgb, ${playerColor} 64%, #12100E) 58%,
            color-mix(in srgb, ${playerColor} 46%, #0C0A09) 100%
          )
        `,
        boxShadow: `
          inset 0 0 0 2px color-mix(in srgb, ${playerColor} 55%, #FFF8EE),
          inset 0 0 26px rgba(0, 0, 0, 0.62),
          0 18px 40px rgba(0, 0, 0, 0.65),
          0 0 34px color-mix(in srgb, ${playerColor} 26%, transparent)
        `,
      }}
    >
      <div className="vinyl-sheen absolute inset-0 rounded-full pointer-events-none" />

      <div
        className="relative w-[42%] h-[42%] rounded-full overflow-hidden border-2 border-[#141210] shadow-inner flex items-center justify-center"
        style={{
          backgroundColor: coverUrl ? '#171411' : '#F5EFE4',
          boxShadow: `inset 0 0 0 3px ${playerColor}`,
        }}
      >
        {coverUrl ? (
          <img src={coverUrl} alt={coverAlt} className="w-full h-full object-cover" />
        ) : (
          <div className="flex flex-col items-center justify-center text-center px-1">
            <span className="font-mono-tech text-[8px] font-extrabold tracking-widest uppercase text-[#171411]">
              SIDE A
            </span>
            <span className="font-jp text-[10px] font-black" style={{ color: playerColor }}>
              {centerSubtext}
            </span>
          </div>
        )}
      </div>
    </div>
  );
};
