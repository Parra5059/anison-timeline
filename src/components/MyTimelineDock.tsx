import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Disc3 } from 'lucide-react';
import type { AnimeCard, Player } from '../types/game';
import { getContrastInk } from '../utils/decadeTheme';
import { VinylSleeveCard } from './VinylSleeveCard';
import { CoinIcon } from './CoinBadge';
import { sfx } from '../utils/sfx';

interface MyTimelineDockProps {
  me: Player;
  winTarget: number;
  onInspectCard: (card: AnimeCard) => void;
}

/**
 * Always-visible personal timeline dock shown when playing online and it's NOT your turn
 * (or when inspecting another player's shelf), keeping your own cards clean, readable, and expandable.
 */
export const MyTimelineDock: React.FC<MyTimelineDockProps> = ({
  me,
  winTarget,
  onInspectCard,
}) => {
  const [expanded, setExpanded] = useState(false);
  const ink = getContrastInk(me.color);

  return (
    <section
      className="sticky bottom-2 z-30 relative overflow-hidden rounded-2xl bg-[#161311]/95 backdrop-blur-md border border-[#F5EFE4]/18 p-3 sm:p-3.5 shadow-[0_-10px_40px_rgba(0,0,0,0.65)]"
      style={{
        boxShadow: `inset 0 1px 0 color-mix(in srgb, ${me.color} 35%, transparent), 0 -10px 40px rgba(0,0,0,0.65)`,
      }}
    >
      {/* Left accent stripe */}
      <div
        className="absolute top-0 bottom-0 left-0 w-1"
        style={{ backgroundColor: me.color }}
      />

      {/* Dock Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pl-2 mb-3">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span
            className="w-3 h-3 rounded-full shrink-0"
            style={{ backgroundColor: me.color }}
          />
          <span className="font-mono-tech text-[11px] font-bold uppercase tracking-[0.18em] text-[#FFF8EE]">
            SUA LINHA DO TEMPO · {me.name}
          </span>
          <span className="inline-flex items-center gap-1 font-mono-tech text-[11px] font-bold px-2 py-0.5 rounded bg-[#110F0D] border border-[#F5EFE4]/12 text-[#D6CEC2]">
            <Disc3 className="w-3 h-3" style={{ color: me.color }} />
            {me.timeline.length}/{winTarget}
          </span>
          <span className="inline-flex items-center gap-1 font-mono-tech text-[11px] font-bold px-2 py-0.5 rounded bg-[#110F0D] border border-[#F5EFE4]/12 text-[#F7D78C]">
            <CoinIcon size="xs" />
            {me.coins}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            sfx.click();
            setExpanded((e) => !e);
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#231F1B] hover:bg-[#2D2823] border border-[#F5EFE4]/14 font-mono-tech text-[10px] font-bold uppercase tracking-wider text-[#D6CEC2] cursor-pointer"
        >
          {expanded ? (
            <>
              <ChevronDown className="w-3.5 h-3.5" /> Compactar
            </>
          ) : (
            <>
              <ChevronUp className="w-3.5 h-3.5" /> Expandir capas
            </>
          )}
        </button>
      </div>

      {/* Compact Strip vs Full Cards */}
      <div className="shelf-scroll overflow-x-auto pb-1.5 pl-2">
        {expanded ? (
          <div className="inline-flex items-center gap-2.5">
            {me.timeline.map((card) => (
              <VinylSleeveCard
                key={card.id}
                card={card}
                size="shelf"
                obiColorOverride={me.color}
                onClick={() => {
                  sfx.click();
                  onInspectCard(card);
                }}
              />
            ))}
          </div>
        ) : (
          <div className="inline-flex items-center gap-2">
            {me.timeline.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => {
                  sfx.click();
                  onInspectCard(card);
                }}
                className="group shrink-0 flex items-stretch rounded-xl overflow-hidden bg-[#F5EFE4] text-[#171411] border border-[#F5EFE4]/20 hover:-translate-y-0.5 transition shadow cursor-pointer h-[62px] max-w-[205px]"
              >
                {/* Mini colored Obi year tab */}
                <div
                  className="px-2.5 flex flex-col items-center justify-center shrink-0 border-r border-black/15"
                  style={{ backgroundColor: me.color, color: ink }}
                >
                  <span className="font-mono-tech font-extrabold text-sm leading-none">
                    {card.year}
                  </span>
                </div>

                {/* Mini cover */}
                {card.coverUrl && (
                  <img
                    src={card.coverUrl}
                    alt={card.title}
                    loading="lazy"
                    className="w-11 h-full object-cover shrink-0 bg-[#1B1815]"
                  />
                )}

                {/* Title */}
                <div className="px-2.5 py-1.5 flex flex-col justify-center text-left min-w-0">
                  <p className="font-display font-bold text-[11px] leading-tight text-[#171411] line-clamp-2">
                    {card.title}
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};
