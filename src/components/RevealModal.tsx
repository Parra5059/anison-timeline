import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Film,
  X,
  Trophy,
  Flame,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Volume2,
  Sparkles,
} from 'lucide-react';
import type { AnimeCard, Player, TurnResolution } from '../types/game';
import { resolveActiveFranchiseArt } from '../utils/cardArts';
import { getEffectivePlayerColor } from '../utils/vinylSkins';
import { FlipRevealCard } from './VinylSleeveCard';
import { CoinIcon } from './CoinBadge';
import { sfx } from '../utils/sfx';

interface RevealModalProps {
  card: AnimeCard;
  resolution: TurnResolution;
  players: Player[];
  animeGuessResult: 'pending' | 'correct' | 'wrong' | 'skipped';
  guessedAnimeLabel: string | null;
  canAdvance?: boolean;
  waitingAdvanceLabel?: string;
  onNextTurn: () => void;
  hasWinner: boolean;
}

export const RevealModal: React.FC<RevealModalProps> = ({
  card,
  resolution,
  players,
  animeGuessResult,
  guessedAnimeLabel,
  canAdvance = true,
  waitingAdvanceLabel,
  onNextTurn,
  hasWinner,
}) => {
  const [flipped, setFlipped] = useState(false);
  const [showVideo, setShowVideo] = useState(false);

  useEffect(() => {
    const t1 = window.setTimeout(() => {
      sfx.flip();
      setFlipped(true);
    }, 260);

    const t2 = window.setTimeout(() => {
      if (resolution.outcome === 'active_won' || resolution.outcome === 'bought_placed') {
        sfx.success();
      } else if (resolution.outcome === 'challenger_won') {
        sfx.victory();
      } else {
        sfx.fail();
      }
    }, 620);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [card.id, resolution.outcome]);

  const cardWinner = resolution.cardWinnerId
    ? players.find((p) => p.id === resolution.cardWinnerId)
    : null;

  const isPositive =
    resolution.outcome === 'active_won' ||
    resolution.outcome === 'challenger_won' ||
    resolution.outcome === 'bought_placed';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 18 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="relative w-full max-w-2xl rounded-2xl bg-[#1A1714] border border-[#F5EFE4]/18 p-5 sm:p-7 shadow-[0_32px_90px_rgba(0,0,0,0.85)] max-h-[92vh] overflow-y-auto"
      >
        {/* Top Result Pill */}
        <div className="flex flex-col items-center text-center mb-6">
          <div
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full font-mono-tech text-xs font-bold uppercase tracking-widest border mb-3 ${
              resolution.outcome === 'challenger_won'
                ? 'bg-[#E5A93B]/20 text-[#F7D78C] border-[#E5A93B]/50'
                : isPositive
                ? 'bg-[#38A87E]/20 text-[#7CE3B8] border-[#38A87E]/50'
                : 'bg-[#E04F2E]/20 text-[#FF9B85] border-[#E04F2E]/50'
            }`}
          >
            {resolution.outcome === 'challenger_won' ? (
              <Trophy className="w-3.5 h-3.5" />
            ) : isPositive ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5" />
            )}
            <span>
              {resolution.outcome === 'timeout'
                ? 'TEMPO ESGOTADO'
                : resolution.outcome === 'challenger_won'
                ? 'DESAFIO VENCIDO!'
                : isPositive
                ? 'ENCAIXE PERFEITO!'
                : 'CARTA DESCARTADA'}
            </span>
          </div>

          <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-[#FFF8EE] leading-tight">
            {resolution.summary}
          </h2>
          <p className="text-sm text-[#C7BEB2] mt-1.5 max-w-lg">{resolution.detail}</p>
        </div>

        {/* 3D Flipping Vinyl Sleeve OR Video Monitor */}
        <div className="flex flex-col items-center gap-4">
          {showVideo && card.videoUrl ? (
            <div className="w-full rounded-xl overflow-hidden bg-black border border-[#F5EFE4]/20 shadow-2xl">
              <div className="flex items-center justify-between px-3 py-2 bg-[#141210] border-b border-[#F5EFE4]/10">
                <span className="font-mono-tech text-[11px] text-[#D6CEC2] truncate">
                  {card.title} ({card.year}) — {card.themeSlug}
                </span>
                <button
                  type="button"
                  onClick={() => setShowVideo(false)}
                  className="inline-flex items-center gap-1 text-xs font-mono-tech text-[#B7AD9F] hover:text-[#FFF8EE] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" /> Fechar vídeo
                </button>
              </div>
              <video
                src={card.videoUrl}
                controls
                autoPlay
                className="w-full max-h-[300px] bg-black"
              />
            </div>
          ) : (
            <FlipRevealCard
              card={card}
              flipped={flipped}
              highlight={isPositive ? 'valid' : 'wrong'}
              obiColorOverride={
                cardWinner
                  ? getEffectivePlayerColor(cardWinner.color, cardWinner.equippedVinylId)
                  : undefined
              }
              vinylId={cardWinner?.equippedVinylId || null}
              masteryWins={cardWinner?.mastery?.[card.id] || 0}
              artId={
                cardWinner
                  ? resolveActiveFranchiseArt(
                      card.franchiseKey,
                      cardWinner.unlockedArts,
                      cardWinner.disabledArts
                    )?.id
                  : null
              }
            />
          )}

          {/* Coin / Card Awards Strip */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 mt-1">
            {animeGuessResult === 'correct' && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#38A87E]/15 border border-[#38A87E]/35 text-xs font-mono-tech text-[#7CE3B8]">
                <Sparkles className="w-3.5 h-3.5" />
                Acertou o anime (+1 moeda)
              </span>
            )}

            {animeGuessResult === 'wrong' && guessedAnimeLabel && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#24201C] border border-[#F5EFE4]/14 text-xs font-mono-tech text-[#B7AD9F]">
                <XCircle className="w-3.5 h-3.5 text-[#E04F2E]" />
                Palpite de anime: {guessedAnimeLabel}
              </span>
            )}

            {cardWinner && (
              <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#24201C] border border-[#F5EFE4]/14 text-xs font-mono-tech text-[#F5EFE4]">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{
                    backgroundColor: getEffectivePlayerColor(
                      cardWinner.color,
                      cardWinner.equippedVinylId
                    ),
                  }}
                />
                +1 ficha para <strong>{cardWinner.name}</strong> ({cardWinner.timeline.length})
              </span>
            )}

            {resolution.coinsAwardedAmount > 0 && resolution.coinsAwardedToId && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E5A93B]/15 border border-[#E5A93B]/35 text-xs font-mono-tech text-[#F7D78C]">
                <CoinIcon size="xs" />+
                {resolution.coinsAwardedAmount}{' '}
                {resolution.coinsAwardedAmount === 1 ? 'moeda' : 'moedas'} no pote
              </span>
            )}

            {resolution.coinsBurned > 0 && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E04F2E]/15 border border-[#E04F2E]/35 text-xs font-mono-tech text-[#FF9B85]">
                <Flame className="w-3.5 h-3.5" />
                {resolution.coinsBurned}{' '}
                {resolution.coinsBurned === 1 ? 'moeda descartada' : 'moedas descartadas'}
              </span>
            )}
          </div>

          {/* Actions */}
          <div className="w-full flex flex-wrap items-center justify-center gap-3 pt-4 mt-2 border-t border-[#F5EFE4]/10">
            {card.videoUrl && !showVideo && (
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  setShowVideo(true);
                }}
                className="te-btn inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#26211D] text-[#F5EFE4] border border-[#F5EFE4]/18 font-mono-tech text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                <Film className="w-4 h-4 text-[#E5A93B]" />
                Assistir Opening
              </button>
            )}

            {canAdvance ? (
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  onNextTurn();
                }}
                className="te-btn inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#E04F2E] hover:bg-[#EB5A38] text-[#FFF8EE] font-display font-bold text-sm uppercase tracking-wide cursor-pointer"
              >
                {hasWinner ? 'Ver Campeão!' : 'Próximo Turno'}
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <span className="font-mono-tech text-xs text-[#A89E92] px-4 py-2.5 rounded-xl bg-[#13110F] border border-[#F5EFE4]/12">
                {waitingAdvanceLabel || 'Aguardando avançar para o próximo turno...'}
              </span>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
};

interface CardInspectModalProps {
  card: AnimeCard;
  ownerColor?: string;
  masteryWins?: number;
  artId?: string | null;
  onClose: () => void;
}

export const CardInspectModal: React.FC<CardInspectModalProps> = ({
  card,
  ownerColor,
  masteryWins = 0,
  artId = null,
  onClose,
}) => {
  const [playMedia, setPlayMedia] = useState<'none' | 'audio' | 'video'>('none');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/78 backdrop-blur-md"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94 }}
        animate={{ opacity: 1, scale: 1 }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-lg rounded-2xl bg-[#1A1714] border border-[#F5EFE4]/18 p-5 shadow-2xl flex flex-col items-center gap-4"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-3.5 right-3.5 w-8 h-8 rounded-lg bg-[#26211D] text-[#B7AD9F] hover:text-[#FFF8EE] flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <span className="font-mono-tech text-[10px] tracking-[0.22em] uppercase text-[#A89E92]">
          FICHA NA ESTANTE · {card.catalogCode}
        </span>

        <FlipRevealCard
          card={card}
          flipped
          highlight="none"
          obiColorOverride={ownerColor}
          masteryWins={masteryWins}
          artId={artId}
        />

        {playMedia === 'audio' && (
          <audio src={card.audioUrl} controls autoPlay className="w-full max-w-[352px]" />
        )}

        {playMedia === 'video' && card.videoUrl && (
          <video
            src={card.videoUrl}
            controls
            autoPlay
            className="w-full max-w-[420px] rounded-xl bg-black border border-[#F5EFE4]/15"
          />
        )}

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setPlayMedia(playMedia === 'audio' ? 'none' : 'audio')}
            className="te-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#26211D] border border-[#F5EFE4]/15 font-mono-tech text-xs font-bold text-[#F5EFE4] cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5 text-[#E5A93B]" />
            {playMedia === 'audio' ? 'Parar Áudio' : 'Ouvir OP'}
          </button>

          {card.videoUrl && (
            <button
              type="button"
              onClick={() => setPlayMedia(playMedia === 'video' ? 'none' : 'video')}
              className="te-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#26211D] border border-[#F5EFE4]/15 font-mono-tech text-xs font-bold text-[#F5EFE4] cursor-pointer"
            >
              <Film className="w-3.5 h-3.5 text-[#E04F2E]" />
              {playMedia === 'video' ? 'Fechar Vídeo' : 'Ver Vídeo'}
            </button>
          )}
        </div>
      </motion.div>
    </div>
  );
};
