import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Lock, Plus, ShieldAlert, CheckCircle2, XCircle } from 'lucide-react';
import type { AnimeCard, ChallengeBet, Player, TurnPhase, TurnResolution } from '../types/game';
import { formatSlotHint } from '../utils/gameLogic';
import { resolveActiveFranchiseArt } from '../utils/cardArts';
import { getEffectivePlayerColor } from '../utils/vinylSkins';
import { VinylSleeveCard, MysterySleeveCard } from './VinylSleeveCard';
import { CoinIcon } from './CoinBadge';
import { sfx } from '../utils/sfx';

interface TimelineShelfProps {
  owner: Player;
  isViewingActivePlayer: boolean;
  isMyTurn?: boolean;
  isOnline?: boolean;
  canOneClickChallenge?: boolean;
  phase: TurnPhase;
  currentCard: AnimeCard | null;
  isBoughtCard: boolean;
  selectedSlotIndex: number | null;
  challenges: ChallengeBet[];
  players: Player[];
  selectedChallengerId: string | null;
  resolution: TurnResolution | null;
  onSelectSlot: (slotIndex: number) => void;
  onPlaceChallengeAtSlot: (slotIndex: number) => void;
  onInspectCard: (card: AnimeCard) => void;
}

export const TimelineShelf: React.FC<TimelineShelfProps> = ({
  owner,
  isViewingActivePlayer,
  isMyTurn = true,
  isOnline = false,
  canOneClickChallenge = false,
  phase,
  currentCard,
  isBoughtCard,
  selectedSlotIndex,
  challenges,
  players,
  selectedChallengerId,
  resolution,
  onSelectSlot,
  onPlaceChallengeAtSlot,
  onInspectCard,
}) => {
  const canPosition =
    isViewingActivePlayer && isMyTurn && phase === 'position_card' && Boolean(currentCard);
  const showActivePreviewReadOnly =
    isViewingActivePlayer &&
    !isMyTurn &&
    phase === 'position_card' &&
    Boolean(currentCard) &&
    selectedSlotIndex !== null;
  const isChallengeMode = isViewingActivePlayer && phase === 'challenge_window' && Boolean(currentCard);
  const isRevealMode = isViewingActivePlayer && phase === 'reveal' && Boolean(resolution);
  const effectiveOwnerColor = getEffectivePlayerColor(owner.color, owner.equippedVinylId);

  const slotCount = owner.timeline.length + 1;

  const getChallengerAtSlot = (slotIndex: number) => {
    const bet = challenges.find((c) => c.slotIndex === slotIndex);
    if (!bet) return null;
    const player = players.find((p) => p.id === bet.playerId);
    return player ? { bet, player } : null;
  };

  return (
    <div
      className={`relative rounded-2xl bg-[#181512] p-4 sm:p-5 shadow-[0_20px_50px_rgba(0,0,0,0.45)] transition-all duration-300 border ${
        isChallengeMode && canOneClickChallenge
          ? 'border-[#E5A93B] ring-2 ring-[#E5A93B]/30 shadow-[0_0_40px_rgba(229,169,59,0.22)]'
          : 'border-[#F5EFE4]/12'
      }`}
    >
      {/* Shelf Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-[#F5EFE4]/10">
        <div className="flex items-center gap-2.5">
          <span
            className="w-3 h-3 rounded-full"
            style={{ backgroundColor: effectiveOwnerColor }}
          />
          <h2 className="font-display font-bold text-base sm:text-lg text-[#F5EFE4]">
            {isOnline && isViewingActivePlayer && isMyTurn
              ? `Sua Estante (${owner.name})`
              : isOnline && isViewingActivePlayer
              ? `Estante da Rodada · ${owner.name}`
              : `Estante de ${owner.name}`}
          </h2>
          <span className="font-mono-tech text-[11px] px-2 py-0.5 rounded bg-[#110F0D] border border-[#F5EFE4]/12 text-[#B7AD9F]">
            {owner.timeline.length} {owner.timeline.length === 1 ? 'ficha' : 'fichas'}
          </span>
        </div>

        <div className="font-mono-tech text-[11px] text-[#A89E92]">
          {canPosition ? (
            <span className="text-[#F38C6B] font-semibold">
              ← MAIS ANTIGO · CLIQUE NUM ESPAÇO PARA POSICIONAR · MAIS RECENTE →
            </span>
          ) : isChallengeMode ? (
            canOneClickChallenge ? (
              <span className="text-[#F7D78C] font-bold animate-pulse">
                ⚡ CLIQUE EM QUALQUER ESPAÇO DOURADO PARA DUVIDAR COM 1 MOEDA!
              </span>
            ) : selectedChallengerId ? (
              <span className="text-[#F7D78C] font-semibold animate-pulse">
                CLIQUE NUM ESPAÇO LIVRE PARA APOSTAR 1 MOEDA!
              </span>
            ) : isOnline ? (
              <span className="text-[#E5A93B]">
                JANELA DE DESAFIO EM ANDAMENTO (10s)
              </span>
            ) : (
              <span className="text-[#E5A93B]">
                SELECIONE UM DESAFIANTE ACIMA PARA DUVIDAR EM OUTRO ESPAÇO
              </span>
            )
          ) : (
            <span>← MAIS ANTIGO · ORDEM CRONOLÓGICA · MAIS RECENTE →</span>
          )}
        </div>
      </div>

      {/* Horizontal Record Shelf */}
      <div className="shelf-scroll overflow-x-auto pb-4 pt-2">
        <div className="inline-flex items-center gap-2 sm:gap-3 min-w-full px-1">
          {Array.from({ length: slotCount }, (_, slotIndex) => {
            const cardAfterSlot = owner.timeline[slotIndex] ?? null;
            const isSelectedByActive = isViewingActivePlayer && selectedSlotIndex === slotIndex;
            const challengerEntry = isViewingActivePlayer ? getChallengerAtSlot(slotIndex) : null;
            const isOccupiedInChallenge = isSelectedByActive || Boolean(challengerEntry);
            const isSlotValidInReveal = Boolean(
              isRevealMode && resolution?.validSlotIndices.includes(slotIndex)
            );
            const rangeHint = formatSlotHint(owner.timeline, slotIndex);

            const canDropChallengeHere =
              isChallengeMode &&
              (canOneClickChallenge || Boolean(selectedChallengerId)) &&
              !isOccupiedInChallenge;

            return (
              <React.Fragment key={`slot-group-${slotIndex}`}>
                {/* Insertion Slot */}
                {(canPosition || showActivePreviewReadOnly || isChallengeMode || isRevealMode) && (
                  <div className="shrink-0 flex flex-col items-center gap-1.5">
                    {/* Active player's chosen card preview inside this slot */}
                    <AnimatePresence mode="wait">
                      {isSelectedByActive && currentCard ? (
                        <motion.div
                          key="active-pick"
                          initial={{ opacity: 0, scale: 0.88 }}
                          animate={{ opacity: 1, scale: 1 }}
                          exit={{ opacity: 0, scale: 0.88 }}
                          className="relative flex flex-col items-center"
                        >
                          {isBoughtCard ? (
                            <VinylSleeveCard
                              card={currentCard}
                              size="shelf"
                              highlight="new"
                              obiColorOverride={effectiveOwnerColor}
                              masteryWins={owner.mastery?.[currentCard.id] || 0}
                              artId={
                                resolveActiveFranchiseArt(
                                  currentCard.franchiseKey,
                                  owner.unlockedArts,
                                  owner.disabledArts
                                )?.id
                              }
                            />
                          ) : (
                            <MysterySleeveCard
                              catalogCode={currentCard.catalogCode}
                              label={
                                phase === 'challenge_window'
                                  ? `TRAVADO · ${owner.name}`
                                  : 'SUA POSIÇÃO'
                              }
                              compact
                              playerColor={effectiveOwnerColor}
                              vinylId={owner.equippedVinylId || null}
                            />
                          )}
                          <span
                            className="mt-1.5 inline-flex items-center gap-1 font-mono-tech text-[10px] font-bold px-2 py-0.5 rounded-full text-[#141210]"
                            style={{ backgroundColor: effectiveOwnerColor }}
                          >
                            <Lock className="w-2.5 h-2.5" />
                            {rangeHint}
                          </span>
                        </motion.div>
                      ) : challengerEntry ? (
                        <motion.div
                          key={`challenge-${challengerEntry.player.id}`}
                          initial={{ opacity: 0, y: -12, scale: 0.9 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          className={`w-[116px] h-[186px] rounded-xl border-2 flex flex-col items-center justify-center gap-2 p-2.5 text-center ${
                            isRevealMode
                              ? isSlotValidInReveal
                                ? 'bg-[#38A87E]/20 border-[#38A87E]'
                                : 'bg-[#E04F2E]/15 border-[#E04F2E]/60'
                              : 'bg-[#E5A93B]/14 border-[#E5A93B]'
                          }`}
                        >
                          <div className="relative">
                            <CoinIcon size="lg" />
                            {isRevealMode && (
                              <span className="absolute -bottom-1 -right-1">
                                {isSlotValidInReveal ? (
                                  <CheckCircle2 className="w-4 h-4 text-[#38A87E] fill-[#141210]" />
                                ) : (
                                  <XCircle className="w-4 h-4 text-[#E04F2E] fill-[#141210]" />
                                )}
                              </span>
                            )}
                          </div>
                          <span
                            className="font-mono-tech text-[10px] font-bold px-2 py-0.5 rounded-full text-[#141210] max-w-full truncate"
                            style={{
                              backgroundColor: getEffectivePlayerColor(
                                challengerEntry.player.color,
                                challengerEntry.player.equippedVinylId
                              ),
                            }}
                          >
                            {challengerEntry.player.name}
                          </span>
                          <span className="font-mono-tech text-[10px] text-[#E5A93B] font-semibold">
                            DUVIDOU!
                          </span>
                          <span className="font-mono-tech text-[9px] text-[#B7AD9F]">
                            {rangeHint}
                          </span>
                        </motion.div>
                      ) : canPosition ? (
                        <motion.button
                          key="pos-btn"
                          type="button"
                          whileHover={{ scale: 1.04 }}
                          whileTap={{ scale: 0.96 }}
                          onClick={() => {
                            sfx.click();
                            onSelectSlot(slotIndex);
                          }}
                          className="group w-[66px] hover:w-[100px] h-[186px] rounded-xl border-2 border-dashed border-[#F5EFE4]/22 hover:border-[#E04F2E] bg-[#141210]/70 hover:bg-[#E04F2E]/14 flex flex-col items-center justify-center gap-2 px-1.5 transition-all duration-200 cursor-pointer"
                        >
                          <span className="w-8 h-8 rounded-full bg-[#24201C] group-hover:bg-[#E04F2E] text-[#D6CEC2] group-hover:text-[#FFF8EE] flex items-center justify-center transition-colors">
                            <Plus className="w-4 h-4" />
                          </span>
                          <span className="font-mono-tech text-[9px] font-bold tracking-wider uppercase text-[#B7AD9F] group-hover:text-[#FFF8EE] text-center leading-tight">
                            {rangeHint}
                          </span>
                        </motion.button>
                      ) : isChallengeMode ? (
                        <button
                          key="chal-btn"
                          type="button"
                          disabled={!canDropChallengeHere}
                          onClick={() => {
                            if (canDropChallengeHere) {
                              sfx.challenge();
                              onPlaceChallengeAtSlot(slotIndex);
                            }
                          }}
                          className={`h-[186px] rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-2 px-1.5 transition-all ${
                            canDropChallengeHere
                              ? canOneClickChallenge
                                ? 'w-[86px] sm:w-[98px] hover:w-[110px] border-[#E5A93B] bg-[#E5A93B]/16 hover:bg-[#E5A93B]/30 text-[#FFE59E] shadow-[0_0_20px_rgba(229,169,59,0.22)] cursor-pointer'
                                : 'w-[62px] border-[#E5A93B]/65 bg-[#E5A93B]/10 hover:bg-[#E5A93B]/25 hover:w-[100px] text-[#F7D78C] cursor-pointer'
                              : 'w-[58px] border-[#F5EFE4]/10 bg-[#141210]/40 text-[#6F665D] opacity-55 cursor-not-allowed'
                          }`}
                        >
                          {canDropChallengeHere && canOneClickChallenge ? (
                            <CoinIcon size="md" />
                          ) : (
                            <ShieldAlert className="w-4 h-4" />
                          )}
                          <span className="font-mono-tech text-[10px] font-extrabold uppercase text-center leading-tight">
                            {canDropChallengeHere ? 'DUVIDAR!' : rangeHint}
                          </span>
                          {canDropChallengeHere && (
                            <span className="font-mono-tech text-[9px] opacity-90">{rangeHint}</span>
                          )}
                        </button>
                      ) : isRevealMode && isSlotValidInReveal ? (
                        <div className="w-[26px] h-[186px] rounded-lg bg-[#38A87E]/25 border border-[#38A87E] flex items-center justify-center">
                          <CheckCircle2 className="w-4 h-4 text-[#38A87E]" />
                        </div>
                      ) : null}
                    </AnimatePresence>
                  </div>
                )}

                {/* Existing Vinyl Card on Shelf */}
                {cardAfterSlot && (
                  <VinylSleeveCard
                    card={cardAfterSlot}
                    size="shelf"
                    obiColorOverride={effectiveOwnerColor}
                    masteryWins={owner.mastery?.[cardAfterSlot.id] || 0}
                    artId={
                      resolveActiveFranchiseArt(
                        cardAfterSlot.franchiseKey,
                        owner.unlockedArts,
                        owner.disabledArts
                      )?.id
                    }
                    highlight={
                      isRevealMode && currentCard?.id === cardAfterSlot.id ? 'new' : 'none'
                    }
                    onClick={() => {
                      sfx.click();
                      onInspectCard(cardAfterSlot);
                    }}
                  />
                )}
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Physical Shelf Aluminum Rail */}
      <div className="h-2.5 rounded-full bg-gradient-to-b from-[#342E28] via-[#211D19] to-[#110F0D] border border-[#F5EFE4]/10 shadow-inner" />
    </div>
  );
};
