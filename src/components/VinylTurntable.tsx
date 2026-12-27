import React, { useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  RefreshCw,
  AlertTriangle,
  Clock,
  Disc3,
} from 'lucide-react';
import type { AnimeCard, TurnPhase } from '../types/game';
import { getVinylSkinById } from '../utils/vinylSkins';
import { VinylDiscVisual } from './VinylDiscVisual';
import { sfx } from '../utils/sfx';

interface VinylTurntableProps {
  card: AnimeCard | null;
  phase: TurnPhase;
  isBoughtCard: boolean;
  playerColor: string;
  vinylId?: string | null;
  isOnline?: boolean;
  canControlPlayback?: boolean;
  trackStartedAt?: number | null;
  clockOffsetMs?: number;
  onSongEnded: () => void;
  onFreeSwapBrokenTrack: () => void;
  boughtCountdownSec?: number;
  hardTimeLimitSec?: number | null;
  hardCountdownSec?: number | null;
}

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const VinylTurntable: React.FC<VinylTurntableProps> = ({
  card,
  phase,
  isBoughtCard,
  playerColor,
  vinylId = null,
  isOnline = false,
  canControlPlayback = true,
  trackStartedAt = null,
  clockOffsetMs = 0,
  onSongEnded,
  onFreeSwapBrokenTrack,
  boughtCountdownSec = 20,
  hardTimeLimitSec = null,
  hardCountdownSec = null,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);
  const [needsUserUnlock, setNeedsUserUnlock] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const endedFiredRef = useRef(false);

  const shouldPlayAudio =
    Boolean(card) && !isBoughtCard && (phase === 'guess_anime' || phase === 'position_card');

  const isRevealed = phase === 'reveal' || phase === 'timeout' || isBoughtCard;
  const equippedSkin = getVinylSkinById(vinylId);
  const headshellColor = equippedSkin ? equippedSkin.accentHex : playerColor;

  // Load new track when card changes
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    endedFiredRef.current = false;
    setCurrentTime(0);
    setDuration(0);
    setHasError(false);
    setNeedsUserUnlock(false);

    if (!card || isBoughtCard) {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
      setIsPlaying(false);
      setIsLoading(false);
      return;
    }

    if (phase === 'guess_anime' || phase === 'position_card') {
      setIsLoading(true);
      audio.src = card.audioUrl;
      audio.volume = muted ? 0 : volume;
      audio.load();

      // Sync elapsed offset in online rooms when joining/reconnecting mid-track
      const syncStartOffset = () => {
        if (isOnline && trackStartedAt) {
          const elapsed = Math.max(0, (Date.now() + clockOffsetMs - trackStartedAt) / 1000);
          if (elapsed > 1.2 && audio.duration && elapsed < audio.duration - 1) {
            try {
              audio.currentTime = elapsed;
            } catch {
              // Ignore seek before ready
            }
          }
        }
      };

      audio.onloadeddata = syncStartOffset;
      sfx.needleDrop();
      const playPromise = audio.play();
      if (playPromise) {
        playPromise
          .then(() => {
            setIsPlaying(true);
            setIsLoading(false);
            setNeedsUserUnlock(false);
          })
          .catch(() => {
            setIsPlaying(false);
            setIsLoading(false);
            setNeedsUserUnlock(true);
          });
      }
    }
  }, [card?.id, card?.audioUrl, isBoughtCard]);

  // Pause audio when leaving active listening phases (e.g. challenge window or reveal)
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!shouldPlayAudio) {
      audio.pause();
      setIsPlaying(false);
    }
  }, [shouldPlayAudio]);

  // Sync volume
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = muted ? 0 : volume;
    }
  }, [volume, muted]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio || !card || isBoughtCard) return;
    sfx.click();
    if (audio.paused) {
      audio
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {});
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  };

  const restartAudio = () => {
    const audio = audioRef.current;
    if (!audio || !card || isBoughtCard) return;
    sfx.needleDrop();
    audio.currentTime = 0;
    audio
      .play()
      .then(() => setIsPlaying(true))
      .catch(() => {});
  };

  const isHardLimited = Boolean(hardTimeLimitSec && hardTimeLimitSec > 0 && !isBoughtCard);
  const remaining = isHardLimited
    ? Math.max(0, hardCountdownSec ?? hardTimeLimitSec!)
    : duration > 0
    ? Math.max(0, duration - currentTime)
    : 0;
  const progress = isHardLimited
    ? Math.min(100, Math.max(0, ((hardTimeLimitSec! - remaining) / hardTimeLimitSec!) * 100))
    : duration > 0
    ? Math.min(100, (currentTime / duration) * 100)
    : 0;
  const isUrgent =
    (!isBoughtCard &&
      shouldPlayAudio &&
      (isHardLimited ? remaining <= 5 : duration > 0 && remaining <= 15)) ||
    (isBoughtCard && phase === 'position_card' && boughtCountdownSec <= 5);

  // Decorative VU bars (16 channels)
  const vuBars = Array.from({ length: 16 }, (_, idx) => {
    const wave = isPlaying
      ? 24 + Math.abs(Math.sin(currentTime * 6.5 + idx * 0.72)) * 72
      : 10;
    return Math.round(wave);
  });

  return (
    <div className="relative rounded-2xl bg-[#1A1714] border border-[#F5EFE4]/14 p-4 sm:p-5 shadow-[0_24px_60px_rgba(0,0,0,0.55)] overflow-hidden">
      {/* Hidden native audio player */}
      <audio
        ref={audioRef}
        preload="auto"
        onLoadedMetadata={(e) => {
          setDuration(e.currentTarget.duration || 0);
          setIsLoading(false);
        }}
        onTimeUpdate={(e) => {
          setCurrentTime(e.currentTarget.currentTime);
        }}
        onEnded={() => {
          setIsPlaying(false);
          if (!endedFiredRef.current && shouldPlayAudio && canControlPlayback) {
            endedFiredRef.current = true;
            onSongEnded();
          }
        }}
        onError={() => {
          setIsLoading(false);
          setIsPlaying(false);
          setHasError(true);
        }}
      />

      {/* Hardware top bezel */}
      <div className="flex items-center justify-between gap-2 pb-3 mb-4 border-b border-[#F5EFE4]/10">
        <div className="flex items-center gap-2.5">
          <span
            className={`w-2.5 h-2.5 rounded-full transition-colors ${
              isPlaying
                ? 'bg-[#E04F2E] shadow-[0_0_10px_#E04F2E]'
                : isBoughtCard && phase === 'position_card'
                ? 'bg-[#E5A93B] shadow-[0_0_10px_#E5A93B]'
                : 'bg-[#F5EFE4]/25'
            }`}
          />
          <span className="font-mono-tech text-[11px] font-semibold tracking-[0.2em] uppercase text-[#D6CEC2]">
            DECK // AN-780 HI-FI
          </span>
          {equippedSkin && (
            <span
              className="hidden sm:inline-flex items-center font-mono-tech text-[9px] font-bold px-2 py-0.5 rounded-md border"
              style={{
                borderColor: `${equippedSkin.accentHex}66`,
                color: equippedSkin.accentHex,
                backgroundColor: `${equippedSkin.accentHex}16`,
              }}
            >
              ♪ {equippedSkin.name}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono-tech text-[10px] px-2 py-0.5 rounded bg-[#110F0D] border border-[#F5EFE4]/12 text-[#B7AD9F] uppercase">
            {card ? card.catalogCode : 'STANDBY'}
          </span>
          {!isBoughtCard && shouldPlayAudio && (
            <span
              className={`font-mono-tech text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                isPlaying
                  ? 'bg-[#E04F2E]/20 text-[#FF876B] border border-[#E04F2E]/40'
                  : 'bg-[#F5EFE4]/8 text-[#B7AD9F] border border-[#F5EFE4]/12'
              }`}
            >
              {isLoading ? 'CARREGANDO...' : isPlaying ? '● ON AIR' : 'PAUSADO'}
            </span>
          )}
        </div>
      </div>

      {/* Main Turntable Body */}
      <div className="flex flex-col md:flex-row items-center gap-5">
        {/* Vinyl Platter + Animated Tonearm */}
        <div className="relative w-[176px] h-[176px] sm:w-[196px] sm:h-[196px] shrink-0 flex items-center justify-center">
          {/* Outer brushed aluminum platter ring */}
          <div className="absolute inset-0 rounded-full bg-gradient-to-br from-[#2F2A25] via-[#1B1815] to-[#0E0C0B] p-2.5 shadow-[inset_0_2px_6px_rgba(255,248,235,0.08),0_12px_30px_rgba(0,0,0,0.65)] border border-[#F5EFE4]/10">
            <VinylDiscVisual
              vinylId={vinylId}
              playerColor={playerColor}
              spinning={isPlaying}
              coverUrl={isRevealed && card?.coverUrl ? card.coverUrl : null}
              coverAlt={card?.title || ''}
              centerSubtext={card ? '秘密' : '待機'}
            />
          </div>

          {/* Animated Pivot Tonearm */}
          <div
            className="absolute -right-1 top-2 w-12 h-32 pointer-events-none origin-[72%_14%] transition-transform duration-500 ease-out"
            style={{
              transform: isPlaying ? 'rotate(24deg)' : 'rotate(2deg)',
            }}
          >
            {/* Pivot Base */}
            <div className="absolute right-1.5 top-1 w-7 h-7 rounded-full bg-gradient-to-br from-[#4E473F] to-[#1D1A17] border border-[#F5EFE4]/25 shadow-lg flex items-center justify-center">
              <div className="w-2.5 h-2.5 rounded-full bg-[#E5A93B]" />
            </div>
            {/* Metallic Arm Rod */}
            <div className="absolute right-[17px] top-6 w-[4px] h-[82px] bg-gradient-to-b from-[#CFC6B8] via-[#8E8579] to-[#CFC6B8] rounded-full shadow" />
            {/* Headshell / Cartridge */}
            <div
              className="absolute right-[13px] top-[100px] w-3 h-5 rounded-sm border border-[#FFF8EE]/35 rotate-[14deg] shadow-md transition-colors duration-300"
              style={{ backgroundColor: headshellColor }}
            />
          </div>
        </div>

        {/* Right Side: LCD Readout + VU Meter + Tactile Controls */}
        <div className="flex-1 w-full flex flex-col gap-3">
          {/* Recessed Teenage Engineering LCD */}
          <div className="lcd-screen rounded-xl border border-[#F5EFE4]/12 p-3.5">
            {isBoughtCard && card ? (
              <div className="flex items-center justify-between gap-3">
                <div>
                  <span className="font-mono-tech text-[10px] tracking-[0.18em] text-[#E5A93B] uppercase">
                    FICHA COMPRADA · SEM ÁUDIO
                  </span>
                  <p className="font-display font-bold text-base text-[#F5EFE4] mt-0.5 line-clamp-1">
                    {card.title} ({card.year})
                  </p>
                  <p className="font-mono-tech text-[11px] text-[#9C9286] mt-0.5">
                    Encaixe na linha do tempo antes de zerar!
                  </p>
                </div>
                <div
                  className={`flex items-center gap-1.5 font-mono-tech font-bold text-3xl tabular-nums shrink-0 ${
                    isUrgent ? 'text-[#FF6B4A] animate-pulse' : 'text-[#E5A93B]'
                  }`}
                >
                  <Clock className="w-5 h-5" />
                  {boughtCountdownSec}s
                </div>
              </div>
            ) : !card ? (
              <div className="flex items-center justify-between py-2">
                <div>
                  <p className="font-mono-tech text-[10px] tracking-[0.18em] text-[#8F8579] uppercase">
                    PRONTO PARA A PRÓXIMA FAIXA
                  </p>
                  <p className="font-display text-sm text-[#D6CEC2] mt-1">
                    Puxe um disco misterioso ou compre uma ficha virada por 3 moedas.
                  </p>
                </div>
                <Disc3 className="w-7 h-7 text-[#F5EFE4]/20 shrink-0" />
              </div>
            ) : (
              <>
                <div className="flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <span className="font-mono-tech text-[10px] tracking-[0.18em] uppercase text-[#8F8579]">
                      {isRevealed
                        ? 'FAIXA REVELADA'
                        : isHardLimited
                        ? `LIMITE DE TEMPO · ${hardTimeLimitSec}S`
                        : 'TEMPO RESTANTE DA OPENING'}
                    </span>
                    <div
                      className={`font-mono-tech font-bold leading-none mt-1 tabular-nums ${
                        isRevealed
                          ? 'text-xl sm:text-2xl text-[#F5EFE4] truncate'
                          : `text-3xl sm:text-4xl ${isUrgent ? 'text-[#FF6B4A] animate-pulse' : 'text-[#F5EFE4]'}`
                      }`}
                    >
                      {isRevealed
                        ? `${card.year} · ${card.title}`
                        : isHardLimited
                        ? formatTime(remaining)
                        : duration > 0
                        ? formatTime(remaining)
                        : '--:--'}
                    </div>
                  </div>

                  {/* 16-bar VU Meter */}
                  <div className="flex items-end gap-[3px] h-10 pb-0.5 shrink-0" aria-hidden="true">
                    {vuBars.map((h, i) => (
                      <span
                        key={i}
                        className="w-[4px] rounded-t-sm transition-all duration-100"
                        style={{
                          height: `${h}%`,
                          backgroundColor:
                            i >= 12 ? '#E04F2E' : i >= 8 ? '#E5A93B' : '#41B383',
                          opacity: isPlaying ? 0.92 : 0.22,
                        }}
                      />
                    ))}
                  </div>
                </div>

                {/* Progress Track */}
                <div className="mt-3">
                  <div className="h-1.5 w-full rounded-full bg-[#F5EFE4]/10 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-150"
                      style={{
                        width: `${progress}%`,
                        backgroundColor: isUrgent ? '#E04F2E' : headshellColor,
                      }}
                    />
                  </div>
                  <div className="flex justify-between mt-1 font-mono-tech text-[10px] text-[#8A8074] tabular-nums">
                    <span>{formatTime(currentTime)}</span>
                    <span>
                      {isRevealed
                        ? card.songTitle
                        : isHardLimited
                        ? `LIMITE ${formatTime(hardTimeLimitSec!)}`
                        : duration > 0
                        ? formatTime(duration)
                        : 'CARREGANDO ÁUDIO...'}
                    </span>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Browser Autoplay Unlock Prompt (especially useful for Online Guests) */}
          {needsUserUnlock && shouldPlayAudio && !hasError && (
            <button
              type="button"
              onClick={() => {
                const audio = audioRef.current;
                if (!audio) return;
                if (isOnline && trackStartedAt) {
                  const elapsed = Math.max(0, (Date.now() + clockOffsetMs - trackStartedAt) / 1000);
                  if (audio.duration && elapsed < audio.duration - 1) {
                    audio.currentTime = elapsed;
                  }
                }
                audio
                  .play()
                  .then(() => {
                    setIsPlaying(true);
                    setNeedsUserUnlock(false);
                  })
                  .catch(() => {});
              }}
              className="te-btn w-full flex items-center justify-center gap-2 rounded-xl bg-[#E5A93B] text-[#171411] px-3.5 py-2 font-mono-tech text-xs font-extrabold uppercase tracking-wider cursor-pointer animate-pulse"
            >
              <Volume2 className="w-4 h-4" />
              Clique para ativar o áudio da abertura!
            </button>
          )}

          {/* Audio Error Recovery Banner */}
          {hasError && shouldPlayAudio && (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-[#E04F2E]/15 border border-[#E04F2E]/40 px-3 py-2">
              <div className="flex items-center gap-2 text-xs text-[#FFB3A1]">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Falha ao carregar o áudio desta OP.</span>
              </div>
              {canControlPlayback && (
                <button
                  type="button"
                  onClick={onFreeSwapBrokenTrack}
                  className="te-btn shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#E04F2E] text-[#FFF8EE] font-mono-tech text-[11px] font-bold cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Trocar grátis
                </button>
              )}
            </div>
          )}

          {/* Tactile Hardware Controls */}
          {!isBoughtCard && card && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              {!isOnline ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={togglePlay}
                    disabled={!shouldPlayAudio || hasError}
                    className="te-btn inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F5EFE4] text-[#141210] font-mono-tech text-xs font-bold uppercase tracking-wider disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                  >
                    {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    {isPlaying ? 'Pausar' : 'Tocar'}
                  </button>

                  <button
                    type="button"
                    onClick={restartAudio}
                    disabled={!shouldPlayAudio || hasError}
                    title="Reiniciar do começo"
                    className="te-btn inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#26211D] text-[#E6DFD3] border border-[#F5EFE4]/15 font-mono-tech text-xs font-semibold disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Início
                  </button>
                </div>
              ) : (
                <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#9A9084]">
                  {isPlaying ? '♪ Áudio sincronizado na sala' : 'Áudio pronto'}
                </span>
              )}

              {/* Volume Control */}
              <div className="flex items-center gap-2 bg-[#13110F] border border-[#F5EFE4]/12 rounded-xl px-2.5 py-1.5">
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className="text-[#B7AD9F] hover:text-[#F5EFE4] cursor-pointer"
                  title={muted ? 'Ativar som' : 'Silenciar'}
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="w-4 h-4 text-[#E04F2E]" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(e) => {
                    setMuted(false);
                    setVolume(Number(e.target.value));
                  }}
                  className="w-20 accent-[#E04F2E] cursor-pointer"
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
