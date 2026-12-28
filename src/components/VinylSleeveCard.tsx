import React from 'react';
import { motion } from 'framer-motion';
import { Disc3, Sparkles } from 'lucide-react';
import type { AnimeCard } from '../types/game';
import { getContrastInk, getDecadePalette } from '../utils/decadeTheme';
import { getMasteryTier } from '../utils/mastery';
import { getFranchiseArtById, RARITY_BY_ID, type ArtMotif } from '../utils/cardArts';
import { VinylDiscVisual } from './VinylDiscVisual';

const FranchiseArtMotifOverlay: React.FC<{ motif?: ArtMotif; compact?: boolean }> = ({
  motif,
  compact = false,
}) => {
  if (!motif) return null;

  // Clean atmospheric framing & subtle editorial lighting (NO symbols in the bottom-right corner!)
  if (motif === 'hxh-nen') {
    return (
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none z-20"
        viewBox="0 0 320 220"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="hxhNenGlow" cx="85%" cy="76%" r="58%">
            <stop offset="0%" stopColor="#10B981" stopOpacity="0.34" />
            <stop offset="42%" stopColor="#38BDF8" stopOpacity="0.18" />
            <stop offset="75%" stopColor="#E11D48" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="hxhPrismLine" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="48%" stopColor="#FFE082" />
            <stop offset="100%" stopColor="#10B981" />
          </linearGradient>
        </defs>
        <rect width="320" height="220" fill="url(#hxhNenGlow)" />
        <path
          d="M 7 24 L 7 7 L 24 7 M 313 24 L 313 7 L 296 7 M 7 196 L 7 213 L 24 213 M 313 196 L 313 213 L 296 213"
          fill="none"
          stroke="url(#hxhPrismLine)"
          strokeWidth={compact ? '2.4' : '2.1'}
          strokeOpacity="0.88"
        />
      </svg>
    );
  }

  if (motif === 'eva-atfield') {
    return (
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none z-20"
        viewBox="0 0 320 220"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="evaAtGlow" cx="80%" cy="72%" r="52%">
            <stop offset="0%" stopColor="#FF6A00" stopOpacity="0.32" />
            <stop offset="55%" stopColor="#9333EA" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="320" height="220" fill="url(#evaAtGlow)" />
        <path
          d="M 8 22 L 8 8 L 26 8 M 312 198 L 312 212 L 294 212"
          fill="none"
          stroke="#FF6A00"
          strokeWidth="2"
          strokeOpacity="0.82"
        />
      </svg>
    );
  }

  if (motif === 'op-compass') {
    return (
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none z-20"
        viewBox="0 0 320 220"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="opGoldAura" cx="82%" cy="78%" r="55%">
            <stop offset="0%" stopColor="#FACC15" stopOpacity="0.26" />
            <stop offset="65%" stopColor="#1D4ED8" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="320" height="220" fill="url(#opGoldAura)" />
        <rect x="7" y="7" width="306" height="206" rx="8" fill="none" stroke="#FFD56B" strokeWidth="1.2" strokeOpacity="0.48" />
      </svg>
    );
  }

  if (motif === 'joe-ring') {
    return (
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none z-20"
        viewBox="0 0 320 220"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="joeSpot" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFF5E8" stopOpacity="0.22" />
            <stop offset="50%" stopColor="#DC2626" stopOpacity="0.08" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon points="150,0 275,0 130,220 38,220" fill="url(#joeSpot)" />
      </svg>
    );
  }

  if (motif === 'kaiji-stakes') {
    return (
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none z-20"
        viewBox="0 0 320 220"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <rect x="7" y="7" width="306" height="206" rx="8" fill="none" stroke="#FACC15" strokeWidth="1.2" strokeOpacity="0.42" />
      </svg>
    );
  }

  if (motif === 'naruto-spiral') {
    return (
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none z-20"
        viewBox="0 0 320 220"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="narutoFlame" cx="84%" cy="78%" r="54%">
            <stop offset="0%" stopColor="#F97316" stopOpacity="0.34" />
            <stop offset="48%" stopColor="#DC2626" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="320" height="220" fill="url(#narutoFlame)" />
        <path
          d="M 8 22 L 8 8 L 22 8 M 312 198 L 312 212 L 298 212"
          fill="none"
          stroke="#F97316"
          strokeWidth="2"
          strokeOpacity="0.82"
        />
      </svg>
    );
  }

  if (motif === 'db-solar') {
    return (
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none z-20"
        viewBox="0 0 320 220"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="dbKiAura" cx="84%" cy="78%" r="56%">
            <stop offset="0%" stopColor="#FACC15" stopOpacity="0.32" />
            <stop offset="48%" stopColor="#38BDF8" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="320" height="220" fill="url(#dbKiAura)" />
        <rect x="7" y="7" width="306" height="206" rx="8" fill="none" stroke="#FACC15" strokeWidth="1.3" strokeOpacity="0.48" />
      </svg>
    );
  }

  if (motif === 'aot-wings') {
    return (
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none z-20"
        viewBox="0 0 320 220"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="aotMist" x1="100%" y1="0%" x2="35%" y2="100%">
            <stop offset="0%" stopColor="#E2E8F0" stopOpacity="0.2" />
            <stop offset="50%" stopColor="#2D8A68" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon points="210,0 320,0 240,220 140,220" fill="url(#aotMist)" />
        <path
          d="M 8 20 L 8 8 L 20 8 M 312 200 L 312 212 L 300 212"
          fill="none"
          stroke="#E5C57B"
          strokeWidth="1.6"
          strokeOpacity="0.6"
        />
      </svg>
    );
  }

  if (motif === 'mono-avant') {
    return (
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none z-20"
        viewBox="0 0 320 220"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <polygon points="282,0 320,0 320,48" fill="#DC2626" fillOpacity="0.42" />
        <line x1="56" y1="214" x2="314" y2="214" stroke="#DC2626" strokeWidth="2.4" strokeOpacity="0.72" />
      </svg>
    );
  }

  if (motif === 'sg-nixie') {
    return (
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none z-20"
        viewBox="0 0 320 220"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="sgAmber" cx="86%" cy="84%" r="48%">
            <stop offset="0%" stopColor="#FF8A2B" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="320" height="220" fill="url(#sgAmber)" />
      </svg>
    );
  }

  if (motif === 'monster-noir') {
    return (
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none z-20"
        viewBox="0 0 320 220"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <rect x="6" y="6" width="308" height="208" rx="7" fill="none" stroke="#E2C98F" strokeWidth="1.2" strokeOpacity="0.5" />
        <rect x="11" y="11" width="298" height="198" rx="5" fill="none" stroke="#E2C98F" strokeWidth="0.6" strokeOpacity="0.28" />
      </svg>
    );
  }

  if (motif === 'jojo-baroque') {
    return (
      <svg className="absolute inset-0 w-full h-full pointer-events-none z-20" viewBox="0 0 320 220" preserveAspectRatio="none" aria-hidden="true">
        <path
          d="M 8 24 L 8 8 L 24 8 M 312 24 L 312 8 L 296 8 M 8 196 L 8 212 L 24 212 M 312 196 L 312 212 L 296 212"
          fill="none"
          stroke="#FDE047"
          strokeWidth="1.8"
          strokeOpacity="0.72"
        />
      </svg>
    );
  }

  if (motif === 'vinland-aurora') {
    return (
      <svg className="absolute inset-0 w-full h-full pointer-events-none z-20" viewBox="0 0 320 220" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="auroraBand" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#14B8A6" stopOpacity="0" />
            <stop offset="48%" stopColor="#5EEAD4" stopOpacity="0.26" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M 40 200 Q 140 156 220 184 T 320 160 L 320 220 L 40 220 Z" fill="url(#auroraBand)" />
      </svg>
    );
  }

  if (motif === 'kimetsu-washi') {
    return (
      <div
        className="absolute inset-0 pointer-events-none z-20 opacity-14"
        style={{
          backgroundImage:
            'repeating-linear-gradient(60deg, rgba(52,211,153,0.45) 0 1px, transparent 1px 14px), repeating-linear-gradient(-60deg, rgba(52,211,153,0.45) 0 1px, transparent 1px 14px)',
        }}
      />
    );
  }

  if (motif === 'dn-gothic') {
    return (
      <svg className="absolute inset-0 w-full h-full pointer-events-none z-20" viewBox="0 0 320 220" preserveAspectRatio="none" aria-hidden="true">
        <rect x="8" y="8" width="304" height="204" rx="6" fill="none" stroke="#A1A1AA" strokeWidth="1" strokeOpacity="0.38" />
      </svg>
    );
  }

  if (motif === 'cp-glitch') {
    return (
      <div
        className="absolute inset-0 pointer-events-none z-20 opacity-16"
        style={{
          backgroundImage:
            'repeating-linear-gradient(0deg, rgba(250,204,21,0.34) 0px, rgba(250,204,21,0.34) 1px, transparent 1px, transparent 5px)',
        }}
      />
    );
  }

  if (motif === 'kaguya-velvet') {
    return (
      <svg className="absolute inset-0 w-full h-full pointer-events-none z-20" viewBox="0 0 320 220" preserveAspectRatio="none" aria-hidden="true">
        <rect x="7" y="7" width="306" height="206" rx="7" fill="none" stroke="#FDE68A" strokeWidth="1" strokeOpacity="0.38" />
      </svg>
    );
  }

  return null;
};

/**
 * 100+ Celestial Crown Starlight Overlay — pure additive prestige layer
 * (etched liquid-gold inner border + twinkling prismatic diamond stars)
 * that NEVER overwrites the card's paper or alternate art!
 */
const MasterStarlightOverlay: React.FC<{ compact?: boolean }> = ({ compact = false }) => (
  <svg
    className="absolute inset-0 w-full h-full pointer-events-none z-30"
    viewBox="0 0 320 220"
    preserveAspectRatio="none"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id="crownGoldFrame" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stopColor="#FFF7CC" />
        <stop offset="35%" stopColor="#FFD56B" />
        <stop offset="68%" stopColor="#E9D5FF" />
        <stop offset="100%" stopColor="#FFD56B" />
      </linearGradient>
    </defs>
    {/* Crisp luminous double-etched prismatic gold border */}
    <rect
      x="3"
      y="3"
      width="314"
      height="214"
      rx="10"
      fill="none"
      stroke="url(#crownGoldFrame)"
      strokeWidth={compact ? '2.4' : '2'}
      strokeOpacity="0.9"
    />
    {/* 4-point twinkling celestial starlight sparkles */}
    {[
      [26, 20, 7, '0s'],
      [296, 26, 9, '0.7s'],
      [246, 134, 6, '1.3s'],
      [82, 166, 6, '1.8s'],
      [294, 198, 8, '0.4s'],
    ].map(([cx, cy, r, delay], idx) => {
      const x = Number(cx);
      const y = Number(cy);
      const s = compact ? Number(r) * 0.85 : Number(r);
      return (
        <g
          key={idx}
          className="animate-star-twinkle"
          style={{
            transformOrigin: `${x}px ${y}px`,
            animationDelay: String(delay),
          }}
        >
          <path
            d={`M ${x} ${y - s} L ${x + s * 0.24} ${y - s * 0.24} L ${x + s} ${y} L ${x + s * 0.24} ${y + s * 0.24} L ${x} ${y + s} L ${x - s * 0.24} ${y + s * 0.24} L ${x - s} ${y} L ${x - s * 0.24} ${y - s * 0.24} Z`}
            fill={idx % 2 === 0 ? '#FFFBEB' : '#FFE082'}
          />
        </g>
      );
    })}
  </svg>
);

interface VinylSleeveCardProps {
  card: AnimeCard;
  size?: 'shelf' | 'large';
  highlight?: 'none' | 'new' | 'valid' | 'wrong';
  obiColorOverride?: string;
  masteryWins?: number;
  artId?: string | null;
  onClick?: () => void;
}

export const VinylSleeveCard: React.FC<VinylSleeveCardProps> = ({
  card,
  size = 'shelf',
  highlight = 'none',
  obiColorOverride,
  masteryWins = 0,
  artId = null,
  onClick,
}) => {
  const palette = getDecadePalette(card.year);
  const mastery = getMasteryTier(masteryWins);
  const art = getFranchiseArtById(artId);
  const artRarity = art ? RARITY_BY_ID[art.rarity] : null;

  const isMaster = mastery.id === 'master';
  const isGold = mastery.id === 'gold';
  const showMasteryBadge = masteryWins >= 5;
  const resolvedCoverUrl = art?.altCoverUrl || card.coverUrl;

  // Franchise Special Art defines paper/obi/motif; Mastery (including 100+ Starlight Crown!) is a pure additive layer!
  const obiBackground = art?.obiOverrideBg
    ? art.obiOverrideBg
    : obiColorOverride || palette.obiBg;

  const obiText = art?.obiOverrideText
    ? art.obiOverrideText
    : obiColorOverride
    ? getContrastInk(obiColorOverride)
    : palette.obiText;

  const paperStyle: React.CSSProperties = art
    ? { backgroundColor: art.paperBgHex, color: art.paperTextHex }
    : isGold
    ? { backgroundColor: '#FAF0D7', color: '#1C160C' }
    : { backgroundColor: '#F5EFE4', color: '#171411' };

  const yearBarStyle: React.CSSProperties = art
    ? { backgroundColor: art.yearBarBgHex, color: art.yearBarTextHex }
    : isGold
    ? { backgroundColor: '#F3E2B8', color: '#1C160C' }
    : { backgroundColor: '#ECE4D6', color: '#171411' };

  const mutedColor = art ? art.mutedTextHex : '#6B6055';

  const ringClass =
    highlight === 'new'
      ? 'ring-2 ring-[#E5A93B] shadow-[0_0_28px_rgba(229,169,59,0.32)]'
      : highlight === 'valid'
      ? 'ring-2 ring-[#38A87E] shadow-[0_0_28px_rgba(56,168,126,0.35)]'
      : highlight === 'wrong'
      ? 'ring-2 ring-[#E04F2E] shadow-[0_0_28px_rgba(224,79,46,0.35)]'
      : 'ring-1 ring-[#F5EFE4]/15';

  // Mastery class first, Franchise Art class second so Mythic/Legendary animated borders stay vibrant while Mastery ::after shimmers over!
  const specialClasses = `${mastery.cardClass} ${art ? art.cssClass : ''}`;

  if (size === 'large') {
    return (
      <div
        style={paperStyle}
        className={`relative w-[320px] sm:w-[356px] rounded-xl overflow-hidden shadow-[0_26px_60px_rgba(0,0,0,0.75)] select-none ${ringClass} ${specialClasses}`}
      >
        <FranchiseArtMotifOverlay motif={art?.motif} />
        {isMaster && <MasterStarlightOverlay />}

        <div className="flex min-h-[248px] relative z-10">
          {/* Japanese Obi Strip (帯) */}
          <div
            className="w-[62px] shrink-0 flex flex-col items-center justify-between py-3 px-1.5 relative border-r border-black/20"
            style={{ background: obiBackground, color: obiText }}
          >
            <div className="flex flex-col items-center gap-1">
              <span className="font-mono-tech text-[9px] tracking-[0.18em] opacity-85 uppercase font-bold">
                {card.catalogCode}
              </span>
              <span className="w-6 h-[1px] bg-current opacity-35" />
            </div>

            <div className="flex flex-col items-center my-1">
              <span className="font-mono-tech font-bold text-xl leading-none tracking-tight">
                {card.year}
              </span>
              {card.season && (
                <span className="font-mono-tech text-[8px] uppercase tracking-wider opacity-85 mt-1 text-center">
                  {card.season}
                </span>
              )}
            </div>

            <div className="flex flex-col items-center gap-2">
              <span className="font-jp writing-vertical text-[11px] font-bold tracking-[0.22em] opacity-90">
                {art ? art.jpTag : palette.jpEra}
              </span>
              <span className="w-6 h-6 rounded-[3px] border border-current/70 flex items-center justify-center font-jp text-[9px] font-black leading-none bg-black/15">
                {palette.hankoText}
              </span>
            </div>
          </div>

          {/* Right Sleeve Content */}
          <div className="flex-1 flex flex-col relative">
            {/* Artwork header */}
            <div className="relative h-[142px] bg-[#1A1714] overflow-hidden">
              {resolvedCoverUrl ? (
                <img
                  src={resolvedCoverUrl}
                  alt={card.title}
                  style={art?.coverFilter ? { filter: art.coverFilter } : undefined}
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[#F5EFE4]/30">
                  <Disc3 className="w-12 h-12" />
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#141210]/85 via-transparent to-black/25" />
              <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1 flex-wrap">
                  {art && artRarity && (
                    <span
                      className={`font-mono-tech text-[9px] font-extrabold px-1.5 py-0.5 rounded border backdrop-blur-sm shadow ${artRarity.badgeClass}`}
                    >
                      {artRarity.rateLabel} · {art.name}
                    </span>
                  )}
                  {showMasteryBadge && (
                    <span
                      className={`font-mono-tech text-[9px] font-extrabold px-1.5 py-0.5 rounded border backdrop-blur-sm shadow ${mastery.pillClass}`}
                    >
                      {mastery.badgeText}
                    </span>
                  )}
                </div>
                <span className="font-mono-tech text-[10px] font-semibold px-2 py-0.5 rounded bg-[#141210]/80 text-[#F5EFE4] border border-[#F5EFE4]/20 backdrop-blur-sm shrink-0">
                  {card.themeSlug}
                </span>
              </div>
              <div className="absolute bottom-2 left-3 right-3">
                <p className="font-display font-extrabold text-[15px] leading-tight text-[#FFF8EE] drop-shadow line-clamp-2">
                  {card.title}
                </p>
              </div>
            </div>

            {/* Liner Notes Metadata */}
            <div className="p-3.5 flex-1 flex flex-col justify-between gap-2">
              <div>
                <p
                  className="font-mono-tech text-[9px] uppercase tracking-[0.16em]"
                  style={{ color: mutedColor }}
                >
                  OPENING TRACK
                </p>
                <p className="font-display font-bold text-sm leading-snug line-clamp-2 mt-0.5">
                  “{card.songTitle}”
                </p>
                <p
                  className="font-mono-tech text-[11px] truncate mt-0.5"
                  style={{ color: mutedColor }}
                >
                  {card.artists.length > 0 ? card.artists.join(', ') : 'Artista desconhecido'}
                </p>
              </div>

              <div
                className="flex items-center justify-between pt-2 border-t"
                style={{ borderColor: `${mutedColor}33` }}
              >
                <span
                  className="font-mono-tech text-[10px] uppercase tracking-wider"
                  style={{ color: mutedColor }}
                >
                  {card.type} · {palette.label}
                </span>
                {card.titleNative && (
                  <span
                    className="font-jp text-[10px] truncate max-w-[130px]"
                    style={{ color: mutedColor }}
                  >
                    {card.titleNative}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Shelf (Timeline) Compact Vinyl Sleeve Card
  return (
    <motion.button
      type="button"
      layout
      initial={{ opacity: 0, y: 12, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      whileHover={{ y: -6 }}
      transition={{ type: 'spring', stiffness: 360, damping: 26 }}
      onClick={onClick}
      style={paperStyle}
      className={`group relative w-[156px] sm:w-[168px] shrink-0 rounded-xl overflow-hidden text-left shadow-[0_14px_30px_rgba(0,0,0,0.52)] cursor-pointer select-none ${ringClass} ${specialClasses}`}
    >
      <FranchiseArtMotifOverlay motif={art?.motif} compact />
      {isMaster && <MasterStarlightOverlay compact />}

      <div className="flex h-[186px] relative z-10">
        {/* Vertical Obi Strip */}
        <div
          className="w-[36px] shrink-0 flex flex-col items-center justify-between py-2.5 px-1 border-r border-black/20"
          style={{ background: obiBackground, color: obiText }}
        >
          <span className="font-mono-tech text-[8px] font-bold tracking-wider opacity-85">
            {palette.label}
          </span>
          <span className="font-jp writing-vertical text-[10px] font-bold tracking-[0.2em] opacity-90">
            {art ? art.jpTag.slice(0, 4) : palette.jpEra}
          </span>
          <span className="w-5 h-5 rounded-[2px] border border-current/60 flex items-center justify-center font-jp text-[8px] font-black leading-none bg-black/15">
            {palette.hankoText}
          </span>
        </div>

        {/* Cover + Year + Info */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Big crisp Year Header */}
          <div
            className="px-2.5 py-1.5 flex items-baseline justify-between border-b border-black/15"
            style={yearBarStyle}
          >
            <span className="font-mono-tech font-extrabold text-xl leading-none tracking-tight">
              {card.year}
            </span>
            <span className="font-mono-tech text-[8px] uppercase tracking-wider opacity-75">
              {card.themeSlug}
            </span>
          </div>

          {/* Cover Image */}
          <div className="relative h-[82px] bg-[#1C1815] overflow-hidden">
            {resolvedCoverUrl ? (
              <img
                src={resolvedCoverUrl}
                alt={card.title}
                loading="lazy"
                style={art?.coverFilter ? { filter: art.coverFilter } : undefined}
                className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[#F5EFE4]/25">
                <Disc3 className="w-8 h-8" />
              </div>
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
            {art && artRarity && (
              <span
                className={`absolute top-1.5 left-1.5 font-mono-tech text-[7px] font-extrabold px-1 py-0.5 rounded border shadow ${artRarity.badgeClass}`}
              >
                {artRarity.rateLabel}
              </span>
            )}
            {showMasteryBadge && (
              <span
                className={`absolute top-1.5 right-1.5 font-mono-tech text-[8px] font-extrabold px-1.5 py-0.5 rounded border shadow ${mastery.pillClass}`}
              >
                {mastery.badgeText}
              </span>
            )}
          </div>

          {/* Title & Song */}
          <div className="p-2 flex-1 flex flex-col justify-between min-w-0">
            <p className="font-display font-bold text-[11px] leading-tight line-clamp-2">
              {card.title}
            </p>
            <p
              className="font-mono-tech text-[9px] truncate mt-1"
              style={{ color: mutedColor }}
            >
              ♪ {card.songTitle}
            </p>
          </div>
        </div>
      </div>
    </motion.button>
  );
};

interface MysterySleeveCardProps {
  catalogCode: string;
  label?: string;
  compact?: boolean;
  playerColor?: string;
  vinylId?: string | null;
}

export const MysterySleeveCard: React.FC<MysterySleeveCardProps> = ({
  catalogCode,
  label = 'DISCO MISTERIOSO',
  compact = false,
  playerColor = '#E04F2E',
  vinylId = null,
}) => {
  return (
    <div
      className={`relative rounded-xl overflow-hidden bg-[#1F1B18] border-2 text-[#F5EFE4] shadow-[0_18px_40px_rgba(0,0,0,0.6)] select-none ${
        compact ? 'w-[140px] h-[186px] shrink-0' : 'w-[320px] sm:w-[356px] min-h-[246px]'
      }`}
      style={{ borderColor: playerColor }}
    >
      <div
        className="absolute inset-0 opacity-10"
        style={{
          backgroundImage: `repeating-linear-gradient(-45deg, ${playerColor}, ${playerColor} 2px, transparent 2px, transparent 14px)`,
        }}
      />

      <div className="relative h-full p-3.5 flex flex-col items-center justify-between text-center">
        <div className="w-full flex items-center justify-between">
          <span className="font-mono-tech text-[9px] tracking-[0.18em] text-[#B7AD9F] uppercase">
            {catalogCode}
          </span>
          <span
            className="w-2 h-2 rounded-full animate-pulse"
            style={{ backgroundColor: playerColor }}
          />
        </div>

        <div className="flex flex-col items-center gap-2 my-2">
          {vinylId ? (
            <div
              className={`relative rounded-full shadow-[0_10px_22px_rgba(0,0,0,0.55)] ${
                compact ? 'w-16 h-16' : 'w-24 h-24'
              }`}
            >
              <VinylDiscVisual vinylId={vinylId} playerColor={playerColor} spinning />
            </div>
          ) : (
            <div
              className={`rounded-full flex items-center justify-center relative ${
                compact ? 'w-16 h-16' : 'w-24 h-24'
              }`}
              style={{
                backgroundImage: `
                  repeating-radial-gradient(
                    circle at 50% 50%,
                    rgba(12, 10, 9, 0.48) 0px,
                    rgba(12, 10, 9, 0.48) 1.3px,
                    rgba(255, 248, 238, 0.08) 2px,
                    rgba(12, 10, 9, 0.14) 3.2px
                  ),
                  radial-gradient(
                    circle at 50% 50%,
                    color-mix(in srgb, ${playerColor} 78%, #161311) 0%,
                    color-mix(in srgb, ${playerColor} 50%, #0E0C0B) 100%
                  )
                `,
                boxShadow: `inset 0 0 0 1.5px color-mix(in srgb, ${playerColor} 55%, #FFF8EE), 0 10px 22px rgba(0,0,0,0.55)`,
              }}
            >
              <div className="vinyl-sheen absolute inset-0 rounded-full" />
              <div
                className={`rounded-full flex items-center justify-center font-mono-tech font-extrabold text-[#171411] bg-[#F5EFE4] border-2 ${
                  compact ? 'w-6 h-6 text-[10px]' : 'w-9 h-9 text-sm'
                }`}
                style={{ borderColor: playerColor }}
              >
                ?
              </div>
            </div>
          )}
          <span className="font-mono-tech text-[10px] font-semibold tracking-[0.18em] uppercase text-[#F5EFE4]">
            {label}
          </span>
        </div>

        <div className="w-full pt-2 border-t border-[#F5EFE4]/12 flex items-center justify-center gap-1.5 text-[#B7AD9F]">
          <Sparkles className="w-3 h-3" style={{ color: playerColor }} />
          <span className="font-mono-tech text-[9px] tracking-widest uppercase">
            ANO OCULTO · ????
          </span>
        </div>
      </div>
    </div>
  );
};

interface FlipRevealCardProps {
  card: AnimeCard;
  flipped: boolean;
  highlight?: 'none' | 'valid' | 'wrong';
  obiColorOverride?: string;
  vinylId?: string | null;
  masteryWins?: number;
  artId?: string | null;
}

export const FlipRevealCard: React.FC<FlipRevealCardProps> = ({
  card,
  flipped,
  highlight = 'none',
  obiColorOverride,
  vinylId = null,
  masteryWins = 0,
  artId = null,
}) => {
  return (
    <div className="perspective-1200 w-[320px] sm:w-[356px] min-h-[248px]">
      <motion.div
        className="relative w-full min-h-[248px] preserve-3d"
        initial={{ rotateY: 0 }}
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ type: 'spring', stiffness: 180, damping: 20 }}
      >
        {/* Front: Mystery */}
        <div className="absolute inset-0 backface-hidden">
          <MysterySleeveCard
            catalogCode={card.catalogCode}
            label="VIRANDO DISCO..."
            playerColor={obiColorOverride || '#E04F2E'}
            vinylId={vinylId}
          />
        </div>

        {/* Back: Revealed Japanese Obi Vinyl Sleeve */}
        <div className="backface-hidden" style={{ transform: 'rotateY(180deg)' }}>
          <VinylSleeveCard
            card={card}
            size="large"
            highlight={highlight}
            obiColorOverride={obiColorOverride}
            masteryWins={masteryWins}
            artId={artId}
          />
        </div>
      </motion.div>
    </div>
  );
};
