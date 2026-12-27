import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  CheckCircle2,
  Disc3,
  Film,
  Flame,
  Gift,
  Home,
  Lock,
  RotateCcw,
  Skull,
  Sparkles,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { AccountProfile, AnimeCard, Player, SoloRunState } from '../types/game';
import {
  DIFFICULTY_CONFIGS,
  findSlotIndexForYear,
  getDifficultyBadgeText,
} from '../utils/gameLogic';
import { getEffectivePlayerColor } from '../utils/vinylSkins';
import { resolveActiveFranchiseArt } from '../utils/cardArts';
import { VinylTurntable } from './VinylTurntable';
import { TimelineShelf } from './TimelineShelf';
import { VinylSleeveCard } from './VinylSleeveCard';
import { sfx } from '../utils/sfx';

interface SoloGameViewProps {
  run: SoloRunState;
  account: AccountProfile | null;
  authToken: string;
  sfxEnabled: boolean;
  onToggleSfx: () => void;
  onUpdateRun: (next: SoloRunState) => void;
  onRefreshAccount: () => void;
  onRestart: () => void;
  onExitToLobby: () => void;
  onOpenLootbox: () => void;
  onInspectCard: (card: AnimeCard, masteryWins: number, ownerColor: string, artId: string | null) => void;
}

export const SoloGameView: React.FC<SoloGameViewProps> = ({
  run,
  account,
  authToken,
  sfxEnabled,
  onToggleSfx,
  onUpdateRun,
  onRefreshAccount,
  onRestart,
  onExitToLobby,
  onOpenLootbox,
  onInspectCard,
}) => {
  const [selectedSlotIndex, setSelectedSlotIndex] = useState<number | null>(null);
  const [exactYearInput, setExactYearInput] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [secLeft, setSecLeft] = useState<number | null>(run.config.trackLimitSec);
  const [clockOffsetMs, setClockOffsetMs] = useState<number>(() => run.serverNow - Date.now());
  const [showFailVideo, setShowFailVideo] = useState<boolean>(false);
  const [hitBanner, setHitBanner] = useState<{
    card: AnimeCard;
    yen: number;
    boxes: number;
    key: number;
  } | null>(null);

  const timeoutSentRef = useRef<string | null>(null);
  const lastTickSecRef = useRef<number>(-1);

  useEffect(() => {
    setClockOffsetMs(run.serverNow - Date.now());
  }, [run.serverNow]);

  useEffect(() => {
    setHitBanner(null);
    setShowFailVideo(false);
  }, [run.sessionId]);

  // Reset per-card inputs whenever currentCard changes
  useEffect(() => {
    setSelectedSlotIndex(null);
    setExactYearInput('');
    setErrorMsg(null);
    timeoutSentRef.current = null;
    if (run.status !== 'playing') {
      setShowFailVideo(false);
    }
  }, [run.currentCard?.id, run.status]);

  const authHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = { 'Content-Type': 'application/json' };
    if (authToken) h.Authorization = `Bearer ${authToken}`;
    return h;
  }, [authToken]);

  const handleTimeout = useCallback(async () => {
    if (run.status !== 'playing' || !run.currentCard) return;
    if (timeoutSentRef.current === run.currentCard.id) return;
    timeoutSentRef.current = run.currentCard.id;
    sfx.fail();
    try {
      const res = await fetch('/api/solo/timeout', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ sessionId: run.sessionId }),
      });
      const data = await res.json();
      if (res.ok && data.state) {
        onUpdateRun(data.state);
        onRefreshAccount();
      }
    } catch {
      // Ignore network hiccup
    }
  }, [run.status, run.currentCard, run.sessionId, authHeaders, onUpdateRun, onRefreshAccount]);

  // Timed track countdown (15s / 20s / 30s)
  useEffect(() => {
    if (run.status !== 'playing' || !run.config.trackLimitSec || !run.trackEndsAt) {
      setSecLeft(null);
      return;
    }
    lastTickSecRef.current = -1;
    const update = () => {
      const left = Math.max(0, Math.ceil((run.trackEndsAt! - (Date.now() + clockOffsetMs)) / 1000));
      setSecLeft(left);
      if (left > 0 && left <= 5 && left !== lastTickSecRef.current) {
        lastTickSecRef.current = left;
        sfx.tick();
      }
      if (left <= 0) {
        void handleTimeout();
      }
    };
    update();
    const id = window.setInterval(update, 180);
    return () => window.clearInterval(id);
  }, [run.status, run.config.trackLimitSec, run.trackEndsAt, clockOffsetMs, handleTimeout]);

  const handleExactYearChange = (raw: string) => {
    const cleaned = raw.replace(/\D/g, '').slice(0, 4);
    setExactYearInput(cleaned);
    const parsed = cleaned.length === 4 ? Number(cleaned) : null;
    const valid = parsed !== null && parsed >= 1950 && parsed <= 2030 ? parsed : null;
    if (valid !== null) {
      setSelectedSlotIndex(findSlotIndexForYear(run.timeline, valid));
    }
  };

  const handleSubmitPlacement = async () => {
    if (submitting || run.status !== 'playing' || !run.currentCard) return;
    const exactMode = run.config.requireExactYear;
    const parsedYear = exactYearInput.length === 4 ? Number(exactYearInput) : null;
    if (exactMode && (!parsedYear || parsedYear < 1950 || parsedYear > 2030)) {
      setErrorMsg('Digite um ano válido de 4 dígitos (ex: 2016).');
      return;
    }
    if (!exactMode && selectedSlotIndex === null) return;

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/solo/place', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          sessionId: run.sessionId,
          slotIndex: selectedSlotIndex,
          exactYearGuess: exactMode ? parsedYear : null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Erro ao confirmar jogada.');
        return;
      }

      if (data.hit && data.revealedCard) {
        if (data.boxesEarnedNow > 0) {
          sfx.victory();
        } else {
          sfx.success();
        }
        setHitBanner({
          card: data.revealedCard,
          yen: Number(data.yenEarned || 0),
          boxes: Number(data.boxesEarnedNow || 0),
          key: Date.now(),
        });
      } else {
        sfx.fail();
      }

      if (data.state) {
        onUpdateRun(data.state);
      }
      onRefreshAccount();
    } catch {
      setErrorMsg('Falha de rede ao enviar jogada.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleFreeSwapBroken = async () => {
    if (run.status !== 'playing') return;
    sfx.click();
    try {
      const res = await fetch('/api/solo/free-swap', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ sessionId: run.sessionId }),
      });
      const data = await res.json();
      if (res.ok && data.state) {
        onUpdateRun(data.state);
      }
    } catch {
      // Ignore
    }
  };

  const playerColor = account?.favoriteColor || '#E04F2E';
  const equippedVinylId = account?.equippedVinylId || null;
  const effectiveColor = getEffectivePlayerColor(playerColor, equippedVinylId);
  const diffCfg = DIFFICULTY_CONFIGS[run.config.difficulty] || DIFFICULTY_CONFIGS.medium;
  const badgeText = getDifficultyBadgeText(run.config);

  const soloPlayerObj: Player = {
    id: 'solo-me',
    accountId: account?.id || null,
    name: account?.username || 'Você',
    color: playerColor,
    coins: 0,
    timeline: run.timeline,
    mastery: account?.mastery || {},
    unlockedArts: account?.unlockedArts || [],
    disabledArts: account?.disabledArts || [],
    equippedVinylId,
  };

  const boxSpan = Math.max(1, run.nextBoxAt - run.prevBoxAt);
  const boxProgress = Math.min(100, Math.max(0, ((run.streak - run.prevBoxAt) / boxSpan) * 100));
  const bestDisplay = Math.max(run.bestBeforeRun, run.streak);
  const parsedExact =
    exactYearInput.length === 4 && Number(exactYearInput) >= 1950 && Number(exactYearInput) <= 2030
      ? Number(exactYearInput)
      : null;

  const isGameOver = run.status === 'gameover' || run.status === 'cleared';

  return (
    <div className="min-h-screen flex flex-col px-3 py-3 sm:px-6 sm:py-4 max-w-[1380px] mx-auto gap-3">
      {/* Studio Top Bar */}
      <header className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 border-b border-[#F5EFE4]/12">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#E04F2E] flex items-center justify-center shadow">
            <Flame className="w-4 h-4 text-[#FFF8EE]" />
          </div>
          <span className="font-display font-extrabold text-base tracking-tight text-[#FFF8EE]">
            SOLO INFINITO<span className="text-[#E04F2E]">.</span>
          </span>
          <span
            className="font-mono-tech text-[10px] font-extrabold uppercase px-2 py-0.5 rounded border"
            style={{
              borderColor: `${diffCfg.accentHex}66`,
              color: diffCfg.accentHex,
              backgroundColor: `${diffCfg.accentHex}16`,
            }}
          >
            {badgeText}
          </span>
          <span className="font-mono-tech text-[10px] font-extrabold px-2 py-0.5 rounded bg-[#E5A93B]/15 border border-[#E5A93B]/45 text-[#FFE082] inline-flex items-center gap-1">
            <Zap className="w-3 h-3" />
            {run.multiplier.toFixed(2).replace(/\.00$/, '')}x ¥
          </span>
          {!run.rewardsEnabled && (
            <span className="font-mono-tech text-[10px] font-bold px-2 py-0.5 rounded bg-[#2A1D18] border border-[#E04F2E]/40 text-[#FFB3A1]">
              Modo Treino (&lt;40 OPs · sem Caixas/¥)
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {account && (
            <div className="inline-flex items-center gap-1.5 font-mono-tech text-[11px] font-extrabold px-2.5 py-1 rounded-lg bg-[#25170F] border border-[#E5A93B]/50 text-[#FFE59E] tabular-nums">
              <span className="w-4 h-4 rounded-full bg-gradient-to-br from-[#FFE082] to-[#D97706] text-[#1A1004] text-[10px] font-black flex items-center justify-center">
                ¥
              </span>
              <span>{account.yen.toLocaleString('pt-BR')}</span>
            </div>
          )}

          <button
            type="button"
            onClick={onToggleSfx}
            title={sfxEnabled ? 'Silenciar efeitos sonoros' : 'Ativar efeitos sonoros'}
            className="p-2 rounded-lg bg-[#1A1714] border border-[#F5EFE4]/12 text-[#C7BEB2] hover:text-[#FFF8EE] cursor-pointer"
          >
            {sfxEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4 text-[#E04F2E]" />}
          </button>

          <button
            type="button"
            onClick={() => {
              sfx.click();
              onExitToLobby();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A1714] border border-[#F5EFE4]/12 font-mono-tech text-[11px] font-semibold text-[#C7BEB2] hover:text-[#FFF8EE] cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" />
            Lobby
          </button>
        </div>
      </header>

      {/* Arcade Survival Telemetry Bar: Streak + Record + Next Box Progress + Earned */}
      <section className="grid grid-cols-2 lg:grid-cols-12 gap-2.5">
        <div className="lg:col-span-3 rounded-2xl bg-[#1A1714] border border-[#F5EFE4]/14 px-4 py-3 flex items-center justify-between">
          <div>
            <span className="font-mono-tech text-[10px] uppercase tracking-widest text-[#9A9084] block">
              STREAK ATUAL
            </span>
            <span className="font-mono-tech text-3xl font-black text-[#FFF8EE] tabular-nums leading-none mt-0.5 block">
              {run.streak}
            </span>
          </div>
          <div className="text-right">
            <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#E5A93B] block">
              RECORDE
            </span>
            <span className="font-mono-tech text-base font-extrabold text-[#FFE082] tabular-nums inline-flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5" />
              {bestDisplay}
            </span>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-2xl bg-[#1A1714] border border-[#F5EFE4]/14 px-4 py-3 flex flex-col justify-between">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono-tech text-[10px] font-bold uppercase tracking-wider text-[#B7AD9F] inline-flex items-center gap-1.5">
              <Gift className="w-3.5 h-3.5 text-[#E5A93B]" />
              PRÓXIMA CAIXA
            </span>
            <span className="font-mono-tech text-[11px] font-extrabold text-[#FFE082] tabular-nums">
              {run.streak} / {run.nextBoxAt} acertos
            </span>
          </div>
          <div className="mt-2 h-2.5 w-full rounded-full bg-[#0E0C0A] border border-[#F5EFE4]/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#E04F2E] via-[#E5A93B] to-[#7CE3B8] transition-all duration-300"
              style={{ width: `${boxProgress}%` }}
            />
          </div>
        </div>

        <div className="col-span-2 lg:col-span-4 rounded-2xl bg-[#1A1714] border border-[#F5EFE4]/14 px-4 py-3 flex items-center justify-around gap-3">
          <div className="text-center">
            <span className="font-mono-tech text-[9.5px] uppercase tracking-wider text-[#9A9084] block">
              GANHO NA RUN
            </span>
            <span className="font-mono-tech text-lg font-extrabold text-[#FFE082] tabular-nums">
              +{run.totalYenEarned.toLocaleString('pt-BR')} ¥
            </span>
          </div>
          <span className="w-[1px] h-8 bg-[#F5EFE4]/12" />
          <div className="text-center">
            <span className="font-mono-tech text-[9.5px] uppercase tracking-wider text-[#9A9084] block">
              CAIXAS GANHAS
            </span>
            <span className="font-mono-tech text-lg font-extrabold text-[#7CE3B8] tabular-nums inline-flex items-center gap-1">
              <Gift className="w-4 h-4" />
              {run.totalBoxesEarned}
            </span>
          </div>
        </div>
      </section>

      {/* Main Split: Turntable + Arcade Action Console (or Game Over Card) */}
      {!isGameOver ? (
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-stretch">
          <div className="xl:col-span-7">
            <VinylTurntable
              card={run.currentCard}
              phase="position_card"
              isBoughtCard={false}
              playerColor={playerColor}
              vinylId={equippedVinylId}
              isOnline={false}
              canControlPlayback
              onSongEnded={handleTimeout}
              onFreeSwapBrokenTrack={handleFreeSwapBroken}
              boughtCountdownSec={20}
              hardTimeLimitSec={run.config.trackLimitSec}
              hardCountdownSec={secLeft}
            />
          </div>

          <div className="xl:col-span-5 rounded-2xl bg-[#1A1714] border border-[#F5EFE4]/14 p-4 sm:p-5 shadow-[0_24px_60px_rgba(0,0,0,0.5)] flex flex-col justify-between gap-3.5">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#F5EFE4]/10">
                <div className="flex items-center gap-2">
                  <span
                    className="w-3 h-3 rounded-full"
                    style={{ backgroundColor: effectiveColor }}
                  />
                  <span className="font-display font-bold text-sm uppercase tracking-wide text-[#FFF8EE]">
                    SOBREVIVÊNCIA · ERROU, PERDEU!
                  </span>
                </div>
                <span className="font-mono-tech text-[10px] px-2 py-0.5 rounded bg-[#E04F2E]/15 border border-[#E04F2E]/40 text-[#FFB3A1] font-bold">
                  1 VIDA
                </span>
              </div>

              {/* Last Hit Celebration Toast (inline, non-blocking!) */}
              <AnimatePresence mode="wait">
                {hitBanner && (
                  <motion.div
                    key={hitBanner.key}
                    initial={{ opacity: 0, y: -6, scale: 0.96 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0 }}
                    className="rounded-xl bg-[#1C382E] border border-[#38C172]/55 px-3 py-2.5 flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <CheckCircle2 className="w-5 h-5 text-[#5EE2AE] shrink-0" />
                      <div className="min-w-0">
                        <p className="font-display font-extrabold text-xs text-[#A8F5D4] truncate">
                          ✓ {hitBanner.card.year} · {hitBanner.card.title}
                        </p>
                        <p className="font-mono-tech text-[10px] text-[#D8FAEB]">
                          {hitBanner.boxes > 0
                            ? `🎁 +${hitBanner.boxes} CAIXA DESBLOQUEADA! · +${hitBanner.yen} ¥`
                            : run.rewardsEnabled
                            ? `+${hitBanner.yen} ¥ · Próxima opening tocando!`
                            : 'Acertou! Próxima opening tocando!'}
                        </p>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div>
                <p className="font-mono-tech text-[10px] tracking-[0.2em] uppercase text-[#FF8C70]">
                  SEM MOEDAS · DIRETO NA ESTANTE
                </p>
                <h3 className="font-display font-bold text-lg text-[#FFF8EE] mt-0.5">
                  {run.config.requireExactYear
                    ? 'Digite o ano exato de estreia!'
                    : 'Escolha o espaço na linha do tempo abaixo'}
                </h3>
                <p className="text-xs text-[#B7AD9F] mt-1">
                  {run.config.requireExactYear
                    ? `Modo Ano Exato: digite os 4 dígitos antes ${
                        run.config.trackLimitSec
                          ? `dos ${run.config.trackLimitSec}s acabarem`
                          : 'da música acabar'
                      }. Errar 1 ano encerra a run!`
                    : `Clique no "+" certo na estante abaixo antes ${
                        run.config.trackLimitSec
                          ? `dos ${run.config.trackLimitSec}s acabarem`
                          : 'da opening acabar'
                      }. Empate conta como acerto!`}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {run.config.requireExactYear && (
                <div className="rounded-xl bg-[#13110F] border-2 border-[#E04F2E]/60 p-3 flex items-center justify-between gap-3">
                  <label
                    htmlFor="solo-exact-year"
                    className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[#FF9B85]"
                  >
                    ANO EXATO:
                  </label>
                  <input
                    id="solo-exact-year"
                    type="text"
                    inputMode="numeric"
                    autoFocus
                    maxLength={4}
                    value={exactYearInput}
                    onChange={(e) => handleExactYearChange(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && parsedExact) {
                        e.preventDefault();
                        void handleSubmitPlacement();
                      }
                    }}
                    placeholder="2016"
                    className="w-36 text-center rounded-lg bg-[#1F1A17] border border-[#E04F2E]/50 px-3 py-2 font-mono-tech text-lg font-extrabold tracking-[0.18em] text-[#FFF8EE] placeholder-[#6B6157] focus:outline-none focus:border-[#FFD56B]"
                  />
                </div>
              )}

              {errorMsg && (
                <p className="font-mono-tech text-[11px] text-[#FF9B85]">{errorMsg}</p>
              )}

              <button
                type="button"
                disabled={
                  submitting ||
                  (run.config.requireExactYear ? !parsedExact : selectedSlotIndex === null)
                }
                onClick={() => void handleSubmitPlacement()}
                className="te-btn w-full py-3.5 px-4 rounded-xl bg-[#E04F2E] hover:bg-[#EE5D3B] text-[#FFF8EE] font-display font-extrabold text-sm uppercase tracking-wide flex items-center justify-center gap-2 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                {submitting
                  ? 'Validando...'
                  : run.config.requireExactYear
                  ? parsedExact
                    ? `Confirmar Ano ${parsedExact}`
                    : 'Digite o ano exato (4 dígitos)'
                  : selectedSlotIndex === null
                  ? 'Selecione um espaço na estante abaixo'
                  : 'Confirmar Posição'}
              </button>
            </div>
          </div>
        </section>
      ) : (
        /* === GAME OVER / CLEARED SUMMARY === */
        <motion.section
          initial={{ opacity: 0, scale: 0.97 }}
          animate={{ opacity: 1, scale: 1 }}
          className="rounded-2xl bg-[#1A1714] border-2 border-[#E04F2E]/45 p-5 sm:p-6 shadow-[0_28px_80px_rgba(0,0,0,0.65)]"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E04F2E]/20 border border-[#E04F2E]/50 font-mono-tech text-xs font-extrabold uppercase tracking-wider text-[#FF9B85]">
                  {run.status === 'cleared' ? (
                    <>
                      <Trophy className="w-3.5 h-3.5 text-[#FFD56B]" />
                      BARALHO ZERADO!
                    </>
                  ) : (
                    <>
                      <Skull className="w-3.5 h-3.5" />
                      FIM DE RUN — ERROU, PERDEU!
                    </>
                  )}
                </span>
                {run.isNewRecord && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#E5A93B]/20 border border-[#FFD56B]/60 font-mono-tech text-xs font-extrabold text-[#FFE082] animate-pulse">
                    <Sparkles className="w-3.5 h-3.5" />
                    NOVO RECORDE PESSOAL!
                  </span>
                )}
              </div>

              <div>
                <h2 className="font-display font-extrabold text-3xl sm:text-4xl text-[#FFF8EE]">
                  {run.streak} {run.streak === 1 ? 'acerto seguido' : 'acertos seguidos'}
                </h2>
                {run.failReason && (
                  <p className="text-sm text-[#D6CEC2] mt-1.5 leading-relaxed">{run.failReason}</p>
                )}
              </div>

              {/* Rewards Summary */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="rounded-xl bg-[#12100E] border border-[#F5EFE4]/12 p-3 text-center">
                  <span className="font-mono-tech text-[9.5px] uppercase text-[#8F8579] block">
                    IENES GANHOS
                  </span>
                  <span className="font-mono-tech text-xl font-black text-[#FFE082]">
                    +{run.totalYenEarned.toLocaleString('pt-BR')} ¥
                  </span>
                </div>
                <div className="rounded-xl bg-[#12100E] border border-[#F5EFE4]/12 p-3 text-center">
                  <span className="font-mono-tech text-[9.5px] uppercase text-[#8F8579] block">
                    CAIXAS GANHAS
                  </span>
                  <span className="font-mono-tech text-xl font-black text-[#7CE3B8]">
                    +{run.totalBoxesEarned}
                  </span>
                </div>
                <div className="rounded-xl bg-[#12100E] border border-[#F5EFE4]/12 p-3 text-center">
                  <span className="font-mono-tech text-[9.5px] uppercase text-[#8F8579] block">
                    SEU RECORDE
                  </span>
                  <span className="font-mono-tech text-xl font-black text-[#FFF8EE]">
                    {bestDisplay}
                  </span>
                </div>
              </div>

              {!account && (
                <p className="font-mono-tech text-[11px] text-[#F7D78C]">
                  Dica: faça login no Lobby para salvar seus Ienes, Caixas, Maestria e entrar no Ranking!
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    sfx.needleDrop();
                    onRestart();
                  }}
                  className="te-btn inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#E04F2E] hover:bg-[#EE5D3B] text-[#FFF8EE] font-display font-extrabold text-sm uppercase tracking-wide cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Tentar Novamente
                </button>

                {account && run.totalBoxesEarned > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      sfx.click();
                      onOpenLootbox();
                    }}
                    className="te-btn inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#25170F] hover:bg-[#311F14] border border-[#E5A93B]/60 text-[#FFE082] font-mono-tech text-xs font-extrabold uppercase tracking-wider cursor-pointer"
                  >
                    <Gift className="w-4 h-4" />
                    Abrir Caixas ({account.lootboxes})
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    sfx.click();
                    onExitToLobby();
                  }}
                  className="te-btn inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#231F1B] hover:bg-[#2F2A25] border border-[#F5EFE4]/18 text-[#F5EFE4] font-mono-tech text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  <Home className="w-4 h-4" />
                  Voltar ao Lobby
                </button>
              </div>
            </div>

            {/* Failed Card Reveal + Optional Opening Video */}
            {run.failedCard && (
              <div className="lg:col-span-5 flex flex-col items-center gap-3">
                <span className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-[#FF9B85]">
                  CARTA QUE ENCERROU A RUN
                </span>
                {showFailVideo && run.failedCard.videoUrl ? (
                  <div className="w-full rounded-xl overflow-hidden border border-[#F5EFE4]/20 bg-black">
                    <video
                      src={run.failedCard.videoUrl}
                      controls
                      autoPlay
                      className="w-full max-h-[240px]"
                    />
                  </div>
                ) : (
                  <VinylSleeveCard
                    card={run.failedCard}
                    obiColorOverride={effectiveColor}
                    masteryWins={account?.mastery?.[run.failedCard.id] || 0}
                    artId={
                      resolveActiveFranchiseArt(
                        run.failedCard.franchiseKey,
                        account?.unlockedArts || [],
                        account?.disabledArts || []
                      )?.id || null
                    }
                    size="large"
                  />
                )}
                {run.failedCard.videoUrl && (
                  <button
                    type="button"
                    onClick={() => setShowFailVideo((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#231F1B] border border-[#F5EFE4]/15 font-mono-tech text-[11px] font-bold text-[#F5EFE4] hover:border-[#E5A93B]/60 cursor-pointer"
                  >
                    <Film className="w-3.5 h-3.5 text-[#E5A93B]" />
                    {showFailVideo ? 'Ver Carta' : 'Assistir Opening'}
                  </button>
                )}
              </div>
            )}
          </div>
        </motion.section>
      )}

      {/* Player Infinite Timeline Shelf */}
      <TimelineShelf
        owner={soloPlayerObj}
        isViewingActivePlayer
        isMyTurn={!isGameOver && !run.config.requireExactYear}
        isOnline={false}
        canOneClickChallenge={false}
        phase={isGameOver ? 'reveal' : 'position_card'}
        currentCard={run.currentCard}
        isBoughtCard={false}
        selectedSlotIndex={selectedSlotIndex}
        challenges={[]}
        players={[soloPlayerObj]}
        selectedChallengerId={null}
        resolution={null}
        onSelectSlot={(idx) => {
          if (isGameOver || run.config.requireExactYear) return;
          sfx.click();
          setSelectedSlotIndex(idx);
        }}
        onPlaceChallengeAtSlot={() => {}}
        onInspectCard={(card) => {
          const wins = account?.mastery?.[card.id] || 0;
          const artId =
            resolveActiveFranchiseArt(
              card.franchiseKey,
              account?.unlockedArts || [],
              account?.disabledArts || []
            )?.id || null;
          onInspectCard(card, wins, effectiveColor, artId);
        }}
      />

      <footer className="mt-auto pt-2 border-t border-[#F5EFE4]/10 flex items-center justify-between font-mono-tech text-[10px] text-[#7D746A]">
        <span className="inline-flex items-center gap-1.5">
          <Disc3 className="w-3 h-3" />
          ANISON SOLO INFINITO // {run.remainingCount} DISCOS RESTANTES NA RUN
        </span>
        <span>SEM MOEDAS · ERROU, PERDEU</span>
      </footer>
    </div>
  );
};
