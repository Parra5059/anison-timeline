import React, { useEffect } from 'react';
import { motion } from 'framer-motion';
import { Trophy, RotateCcw, Home, Disc3, Sparkles, Library, Gift } from 'lucide-react';
import type { Player } from '../types/game';
import { resolveActiveFranchiseArt } from '../utils/cardArts';
import { getEffectivePlayerColor } from '../utils/vinylSkins';
import { VinylSleeveCard } from './VinylSleeveCard';
import { CoinIcon } from './CoinBadge';
import { sfx } from '../utils/sfx';

interface VictoryScreenProps {
  players: Player[];
  winnerId: string;
  isOnline?: boolean;
  isHost?: boolean;
  lootboxAwarded?: boolean;
  myBoxesAwarded?: number;
  didIWin?: boolean;
  onOpenLootbox?: () => void;
  onOpenCatalog?: () => void;
  onRematch: () => void;
  onBackToLobby: () => void;
}

export const VictoryScreen: React.FC<VictoryScreenProps> = ({
  players,
  winnerId,
  isOnline = false,
  isHost = true,
  lootboxAwarded = false,
  myBoxesAwarded = 0,
  didIWin = true,
  onOpenLootbox,
  onOpenCatalog,
  onRematch,
  onBackToLobby,
}) => {
  const winner = players.find((p) => p.id === winnerId) || players[0];
  const standings = [...players].sort(
    (a, b) => b.timeline.length - a.timeline.length || b.coins - a.coins
  );

  useEffect(() => {
    sfx.victory();
  }, []);

  return (
    <div className="min-h-screen px-4 py-8 sm:px-8 max-w-6xl mx-auto flex flex-col justify-center">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-3xl bg-[#1A1714] border border-[#F5EFE4]/18 p-6 sm:p-10 shadow-[0_32px_90px_rgba(0,0,0,0.75)]"
      >
        {/* LP Gatefold Liner Notes Header */}
        <div className="flex flex-col items-center text-center pb-7 border-b border-[#F5EFE4]/12">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#E5A93B]/20 border border-[#E5A93B]/45 text-[#F7D78C] font-mono-tech text-xs font-bold tracking-[0.2em] uppercase mb-4">
            <Trophy className="w-4 h-4" />
            CAMPEÃO DA ESTANTE · LINER NOTES
          </div>

          <h1 className="font-display font-extrabold text-4xl sm:text-6xl text-[#FFF8EE] tracking-tight">
            {winner.name}
          </h1>

          <p className="font-mono-tech text-sm text-[#C7BEB2] mt-2">
            Completou a coleção com <strong className="text-[#FFF8EE]">{winner.timeline.length} fichas</strong>{' '}
            cronológicas e <strong className="text-[#F7D78C]">{winner.coins} moedas</strong>!
          </p>
        </div>

        {/* Winning Collection Showcase */}
        <div className="my-7">
          <div className="flex items-center justify-between mb-3">
            <span className="font-mono-tech text-[11px] font-bold tracking-[0.2em] uppercase text-[#B7AD9F]">
              COLEÇÃO VENCEDORA ({winner.timeline[0]?.year} –{' '}
              {winner.timeline[winner.timeline.length - 1]?.year})
            </span>
          </div>

          <div className="shelf-scroll overflow-x-auto pb-3">
            <div className="inline-flex items-center gap-3">
              {winner.timeline.map((card) => (
                <VinylSleeveCard
                  key={card.id}
                  card={card}
                  size="shelf"
                  obiColorOverride={getEffectivePlayerColor(winner.color, winner.equippedVinylId)}
                  masteryWins={winner.mastery?.[card.id] || 0}
                  artId={
                    resolveActiveFranchiseArt(
                      card.franchiseKey,
                      winner.unlockedArts,
                      winner.disabledArts
                    )?.id
                  }
                />
              ))}
            </div>
          </div>

          {(lootboxAwarded || myBoxesAwarded > 0) && (
            <div className="mt-4 rounded-2xl bg-gradient-to-r from-[#2A1B06]/90 via-[#3B2609]/90 to-[#2A1B06]/90 border-2 border-[#FFD56B] p-4 flex flex-wrap items-center justify-between gap-3 shadow-[0_0_32px_rgba(255,213,107,0.28)]">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#FFD56B] text-[#171105] flex items-center justify-center shrink-0">
                  <Gift className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-mono-tech text-[10px] font-extrabold uppercase tracking-widest text-[#FFE89E] flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />{' '}
                    {didIWin ? 'RECOMPENSA DE VITÓRIA' : 'RECOMPENSA DE PARTIDA'}
                  </p>
                  <p className="font-display font-extrabold text-base text-[#FFF8EE]">
                    {myBoxesAwarded > 0
                      ? `+${myBoxesAwarded} ${
                          myBoxesAwarded === 1 ? 'Caixa' : 'Caixas'
                        } de Arte + Ienes (¥) na sua conta!`
                      : `Caixas de Arte + Ienes (¥) entregues aos jogadores!`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {onOpenLootbox && (
                  <button
                    type="button"
                    onClick={() => {
                      sfx.click();
                      onOpenLootbox();
                    }}
                    className="te-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FFD56B] hover:bg-[#FFE396] text-[#171105] font-mono-tech text-xs font-extrabold uppercase cursor-pointer"
                  >
                    <Gift className="w-4 h-4" />
                    Abrir {myBoxesAwarded > 1 ? 'Caixas!' : 'Caixa!'}
                  </button>
                )}
                {onOpenCatalog && (
                  <button
                    type="button"
                    onClick={() => {
                      sfx.click();
                      onOpenCatalog();
                    }}
                    className="te-btn inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#24201C] border border-[#F5EFE4]/16 font-mono-tech text-[11px] font-bold text-[#F5EFE4] cursor-pointer"
                  >
                    <Library className="w-3.5 h-3.5 text-[#E5A93B]" />
                    Catálogo
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Final Standings */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
          {standings.map((p, rank) => (
            <div
              key={p.id}
              className={`rounded-xl p-3.5 border flex items-center justify-between ${
                p.id === winner.id
                  ? 'bg-[#E5A93B]/12 border-[#E5A93B]/45'
                  : 'bg-[#13110F] border-[#F5EFE4]/12'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="font-mono-tech text-xs font-bold text-[#A89E92]">#{rank + 1}</span>
                <span
                  className="w-3 h-3 rounded-full shrink-0"
                  style={{
                    backgroundColor: getEffectivePlayerColor(p.color, p.equippedVinylId),
                  }}
                />
                <span className="font-display font-bold text-sm text-[#FFF8EE] truncate">
                  {p.name}
                </span>
              </div>
              <div className="flex items-center gap-3 shrink-0 font-mono-tech text-xs">
                <span className="inline-flex items-center gap-1 text-[#F5EFE4] font-bold">
                  <Disc3 className="w-3.5 h-3.5 text-[#B7AD9F]" />
                  {p.timeline.length}
                </span>
                <span className="inline-flex items-center gap-1 text-[#F7D78C] font-bold">
                  <CoinIcon size="xs" />
                  {p.coins}
                </span>
              </div>
            </div>
          ))}
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center justify-center gap-3">
          {(!isOnline || isHost) ? (
            <button
              type="button"
              onClick={() => {
                sfx.needleDrop();
                onRematch();
              }}
              className="te-btn inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#E04F2E] hover:bg-[#EE5D3B] text-[#FFF8EE] font-display font-extrabold text-sm uppercase tracking-wide cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Revanche com Mesmos Jogadores
            </button>
          ) : (
            <span className="font-mono-tech text-xs text-[#F7D78C] px-4 py-3 rounded-xl bg-[#231F1B] border border-[#E5A93B]/35">
              Aguardando o host iniciar revanche...
            </span>
          )}

          <button
            type="button"
            onClick={() => {
              sfx.click();
              onBackToLobby();
            }}
            className="te-btn inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#26211D] border border-[#F5EFE4]/16 text-[#F5EFE4] font-mono-tech text-xs font-bold uppercase tracking-wider cursor-pointer"
          >
            <Home className="w-4 h-4" />
            {isOnline ? 'Sair da Sala' : 'Voltar ao Lobby'}
          </button>
        </div>
      </motion.div>
    </div>
  );
};
