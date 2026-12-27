import React from 'react';
import { Eye, Disc3 } from 'lucide-react';
import type { Player } from '../types/game';
import { getEffectivePlayerColor } from '../utils/vinylSkins';
import { CoinCounter } from './CoinBadge';
import { sfx } from '../utils/sfx';

interface PlayerHudBarProps {
  players: Player[];
  activePlayerIndex: number;
  viewingPlayerIndex: number;
  winTarget: number;
  myPlayerId?: string | null;
  onSelectViewPlayer: (index: number) => void;
}

export const PlayerHudBar: React.FC<PlayerHudBarProps> = ({
  players,
  activePlayerIndex,
  viewingPlayerIndex,
  winTarget,
  myPlayerId,
  onSelectViewPlayer,
}) => {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      {players.map((player, idx) => {
        const isActive = idx === activePlayerIndex;
        const isViewing = idx === viewingPlayerIndex;
        const isMe = Boolean(myPlayerId && player.id === myPlayerId);
        const isOffline = player.connected === false;
        const count = player.timeline.length;
        const displayColor = getEffectivePlayerColor(player.color, player.equippedVinylId);

        return (
          <div
            key={player.id}
            onClick={() => {
              sfx.click();
              onSelectViewPlayer(idx);
            }}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onSelectViewPlayer(idx);
              }
            }}
            className={`relative overflow-hidden rounded-xl p-3 transition-all cursor-pointer select-none border ${
              isActive
                ? 'bg-[#211D19] border-[#F5EFE4]/35 shadow-[0_12px_30px_rgba(0,0,0,0.45)]'
                : isViewing
                ? 'bg-[#1B1815] border-[#F5EFE4]/22'
                : 'bg-[#171412]/80 border-[#F5EFE4]/10 hover:border-[#F5EFE4]/22'
            }`}
          >
            {/* Top color accent bar */}
            <div
              className="absolute top-0 left-0 right-0 h-[3px] transition-opacity"
              style={{
                backgroundColor: displayColor,
                opacity: isActive ? 1 : 0.35,
              }}
            />

            <div className="flex items-center justify-between gap-2 mb-2.5">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-3 h-3 rounded-full shrink-0 ring-2 ring-black/40"
                  style={{ backgroundColor: displayColor }}
                />
                <span className="font-display font-bold text-sm text-[#F5EFE4] truncate">
                  {player.name}
                </span>
                {isMe && (
                  <span className="font-mono-tech text-[8px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#F5EFE4]/14 text-[#F5EFE4] shrink-0">
                    VOCÊ
                  </span>
                )}
                {isOffline && (
                  <span className="font-mono-tech text-[8px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#E04F2E]/20 text-[#FF9B85] shrink-0">
                    OFF
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {isActive ? (
                  <span className="font-mono-tech text-[9px] font-bold tracking-widest uppercase px-2 py-0.5 rounded bg-[#E04F2E]/20 text-[#FF8C70] border border-[#E04F2E]/40">
                    VEZ
                  </span>
                ) : isViewing ? (
                  <span className="inline-flex items-center gap-1 font-mono-tech text-[9px] tracking-wider uppercase px-1.5 py-0.5 rounded bg-[#F5EFE4]/10 text-[#D6CEC2]">
                    <Eye className="w-2.5 h-2.5" />
                    VENDO
                  </span>
                ) : null}
              </div>
            </div>

            {/* Bottom row: Fichas progress + Coin Counter */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex flex-col gap-1 flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <Disc3 className="w-3.5 h-3.5 text-[#B7AD9F]" />
                  <span className="font-mono-tech text-xs font-bold text-[#F5EFE4] tabular-nums">
                    {count}
                    <span className="text-[#8E8478] font-normal">/{winTarget}</span>
                  </span>
                </div>
                {/* Responsive record shelf pips (scales cleanly for 10, 15, or 20 targets) */}
                <div className="flex items-center gap-[2px] w-full max-w-[148px]">
                  {Array.from({ length: winTarget }, (_, pipIdx) => (
                    <span
                      key={pipIdx}
                      className="h-1.5 flex-1 rounded-[1px] transition-all"
                      style={{
                        backgroundColor:
                          pipIdx < count ? displayColor : 'rgba(245, 239, 228, 0.12)',
                      }}
                    />
                  ))}
                </div>
              </div>

              <CoinCounter coins={player.coins} compact />
            </div>
          </div>
        );
      })}
    </div>
  );
};
