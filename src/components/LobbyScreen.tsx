import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Disc3,
  Play,
  Plus,
  Trash2,
  RotateCcw,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Wifi,
  Users,
  ArrowRight,
  AlertCircle,
  Library,
  LogIn,
  LogOut,
  Gift,
  Lock,
  Crown,
  Store,
  Flame,
  Trophy,
  Zap,
} from 'lucide-react';
import type {
  AccountProfile,
  AnimeCard,
  DifficultyId,
  GameSettings,
  GameState,
  MalUserSummary,
  SoloConfig,
  SoloLeaderboardEntry,
} from '../types/game';
import { PLAYER_COLORS } from '../utils/decadeTheme';
import { FRANCHISE_ARTS, RARITY_TIERS } from '../utils/cardArts';
import { getEffectivePlayerColor, VINYL_SKINS } from '../utils/vinylSkins';
import { computeSoloMultiplier, filterCatalogByDifficulty } from '../utils/gameLogic';
import { CoinIcon } from './CoinBadge';
import { VinylSleeveCard } from './VinylSleeveCard';
import { VinylDiscVisual } from './VinylDiscVisual';
import {
  DEFAULT_MAL_STATUSES,
  DifficultyModeSelector,
  MalModePanel,
  TableRulesPanel,
} from './MalModePanel';
import { sfx } from '../utils/sfx';

interface LobbyPlayerDraft {
  name: string;
  color: string;
}

interface LobbyScreenProps {
  totalCatalogCount: number;
  uniqueAnimeCount: number;
  yearRange: [number, number];
  catalog: AnimeCard[];
  account: AccountProfile | null;
  savedGame: GameState | null;
  initialInviteCode?: string;
  onlineStatus: 'idle' | 'connecting' | 'connected' | 'reconnecting';
  onlineError: string | null;
  onClearOnlineError: () => void;
  onOpenAuth: () => void;
  onLogout: () => void;
  onOpenCatalog: () => void;
  onOpenLootbox: (tab?: 'open' | 'armory') => void;
  onOpenVinylShop: () => void;
  onCreateOnlineRoom: (opts: {
    playerName: string;
    color: string;
    winTarget: number;
    difficulty: DifficultyId;
    includeDropped: boolean;
    malUsernames?: string[];
    customTrackLimitSec?: number | null;
    customRequireExactYear?: boolean;
  }) => void;
  onJoinOnlineRoom: (opts: { roomCode: string; playerName: string; color: string }) => void;
  onStartLocalGame: (
    players: LobbyPlayerDraft[],
    settings: GameSettings,
    customMalDeck?: AnimeCard[]
  ) => void;
  onStartSoloGame: (config: SoloConfig) => void;
  soloStarting?: boolean;
  soloError?: string | null;
  soloLeaderboard?: SoloLeaderboardEntry[];
  onResumeGame: () => void;
  onDiscardSavedGame: () => void;
}

export const LobbyScreen: React.FC<LobbyScreenProps> = ({
  totalCatalogCount,
  uniqueAnimeCount,
  yearRange,
  catalog,
  account,
  savedGame,
  initialInviteCode = '',
  onlineStatus,
  onlineError,
  onClearOnlineError,
  onOpenAuth,
  onLogout,
  onOpenCatalog,
  onOpenLootbox,
  onOpenVinylShop,
  onCreateOnlineRoom,
  onJoinOnlineRoom,
  onStartLocalGame,
  onStartSoloGame,
  soloStarting = false,
  soloError = null,
  soloLeaderboard = [],
  onResumeGame,
  onDiscardSavedGame,
}) => {
  const [mode, setMode] = useState<'online' | 'solo' | 'local'>('online');

  // Online draft state
  const [myName, setMyName] = useState<string>(account?.username || '');
  const [myColor, setMyColor] = useState<string>(account?.favoriteColor || PLAYER_COLORS[0].hex);
  const [joinCode, setJoinCode] = useState<string>(initialInviteCode);

  useEffect(() => {
    if (account) {
      setMyName(account.username);
      if (account.favoriteColor) setMyColor(account.favoriteColor);
    }
  }, [account]);

  const unlockedCount = account ? Object.keys(account.mastery || {}).length : 0;

  // Local draft state
  const [players, setPlayers] = useState<LobbyPlayerDraft[]>([
    { name: 'Jogador 1', color: PLAYER_COLORS[0].hex },
    { name: 'Jogador 2', color: PLAYER_COLORS[1].hex },
  ]);

  // Local game settings (Online rooms configure deck/rules inside the waiting room!)
  const [winTarget, setWinTarget] = useState<number>(10);
  const [difficulty, setDifficulty] = useState<DifficultyId>('medium');
  const [malUsernames, setMalUsernames] = useState<string[]>([]);
  const [malUsersSummary, setMalUsersSummary] = useState<MalUserSummary[]>([]);
  const [malStatuses, setMalStatuses] = useState<number[]>(DEFAULT_MAL_STATUSES);
  const [malCards, setMalCards] = useState<AnimeCard[]>([]);
  const [malLoading, setMalLoading] = useState<boolean>(false);
  const [malError, setMalError] = useState<string | null>(null);
  const [trackLimitSec, setTrackLimitSec] = useState<number | null>(null);
  const [requireExactYear, setRequireExactYear] = useState<boolean>(false);
  const [startingCoins, setStartingCoins] = useState<1 | 2>(2);
  const [op1Only, setOp1Only] = useState<boolean>(false);
  const [showRules, setShowRules] = useState<boolean>(false);
  const [previewComboWins, setPreviewComboWins] = useState<0 | 50 | 100>(0);
  const [enteringIchiraku, setEnteringIchiraku] = useState<boolean>(false);

  const fetchMalDeckForUsers = async (nextUsers: string[], nextStatuses: number[] = malStatuses) => {
    setMalUsernames(nextUsers);
    setMalError(null);
    if (nextUsers.length === 0) {
      setMalUsersSummary([]);
      setMalCards([]);
      return;
    }
    setMalLoading(true);
    try {
      const res = await fetch('/api/mal/fetch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usernames: nextUsers, statuses: nextStatuses }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMalError(data.error || 'Erro ao buscar listas do MyAnimeList.');
        return;
      }
      setMalUsernames(data.usernames || nextUsers);
      setMalUsersSummary(data.users || []);
      setMalCards(data.cards || []);
      if ((data.cards || []).length === 0) {
        setMalError('Nenhuma opening jogável encontrada para os filtros selecionados.');
      }
    } catch {
      setMalError('Falha de rede ao consultar o MyAnimeList.');
    } finally {
      setMalLoading(false);
    }
  };

  const handleToggleMalStatus = (statusId: number) => {
    const exists = malStatuses.includes(statusId);
    if (exists && malStatuses.length <= 1) return;
    const next = exists
      ? malStatuses.filter((s) => s !== statusId)
      : [...malStatuses, statusId].sort((a, b) => a - b);
    setMalStatuses(next);
    if (malUsernames.length > 0) {
      void fetchMalDeckForUsers(malUsernames, next);
    }
  };

  const handleAddMalUsernames = (rawInput: string) => {
    const tokens = rawInput.split(/[\s,;]+/).map((t) => {
      const m = t.trim().match(/myanimelist\.net\/(?:profile|animelist)\/([a-zA-Z0-9_-]{2,20})/i);
      return (m ? m[1] : t.trim()).replace(/^@+/, '').replace(/\/+$/, '');
    });
    const merged = [...malUsernames];
    const seen = new Set(merged.map((u) => u.toLowerCase()));
    for (const t of tokens) {
      if (!/^[a-zA-Z0-9_-]{2,20}$/.test(t)) continue;
      if (!seen.has(t.toLowerCase())) {
        seen.add(t.toLowerCase());
        merged.push(t);
      }
    }
    if (merged.length === malUsernames.length) {
      setMalError('Digite nomes de usuário válidos do MyAnimeList (letras, números, _ ou -).');
      return;
    }
    void fetchMalDeckForUsers(merged.slice(0, 10));
  };

  const handleRemoveMalUsername = (username: string) => {
    const next = malUsernames.filter((u) => u.toLowerCase() !== username.toLowerCase());
    void fetchMalDeckForUsers(next);
  };

  const filteredMalCards = useMemo(
    () => (op1Only ? malCards.filter((c) => c.themeSlug === 'OP1') : malCards),
    [malCards, op1Only]
  );

  const difficultyCounts = useMemo(
    () => ({
      easy: filterCatalogByDifficulty(catalog, 'easy', op1Only).length,
      medium: filterCatalogByDifficulty(catalog, 'medium', op1Only).length,
      hard: filterCatalogByDifficulty(catalog, 'hard', op1Only).length,
      mal: filteredMalCards.length,
    }),
    [catalog, op1Only, filteredMalCards.length]
  );
  const minMalCardsForLocal = Math.max(6, players.length + 2);
  const isLocalMalBlocked = difficulty === 'mal' && filteredMalCards.length < minMalCardsForLocal;
  const isSoloMalBlocked = difficulty === 'mal' && filteredMalCards.length < 3;
  const soloMultiplier = useMemo(
    () =>
      computeSoloMultiplier({
        difficulty,
        trackLimitSec,
        requireExactYear,
        op1Only,
      }),
    [difficulty, trackLimitSec, requireExactYear, op1Only]
  );

  const handleStartSolo = () => {
    if (isSoloMalBlocked || soloStarting) return;
    sfx.needleDrop();
    onStartSoloGame({
      difficulty,
      trackLimitSec,
      requireExactYear,
      op1Only,
      malUsernames: difficulty === 'mal' ? malUsernames : undefined,
      malStatuses: difficulty === 'mal' ? malStatuses : undefined,
    });
  };

  const handleEnterIchirakuStorefront = () => {
    if (enteringIchiraku) return;
    sfx.crateOpen();
    setEnteringIchiraku(true);
    window.setTimeout(() => {
      onOpenVinylShop();
      window.setTimeout(() => setEnteringIchiraku(false), 320);
    }, 620);
  };

  const hxhShowcaseCard = useMemo(
    () =>
      catalog.find((c) => c.malId === 11061 && c.themeSlug === 'OP1') ||
      catalog.find((c) => c.franchiseKey === 'hunter-x-hunter') ||
      catalog[0],
    [catalog]
  );

  const hiddenSecretCount = FRANCHISE_ARTS.length - 3;

  const activeDeckSize = totalCatalogCount;
  const isConnecting = onlineStatus === 'connecting' || onlineStatus === 'reconnecting';

  const addPlayer = () => {
    if (players.length >= 4) return;
    sfx.click();
    const usedColors = new Set(players.map((p) => p.color));
    const nextColor =
      PLAYER_COLORS.find((c) => !usedColors.has(c.hex))?.hex ||
      PLAYER_COLORS[players.length % PLAYER_COLORS.length].hex;
    setPlayers([...players, { name: `Jogador ${players.length + 1}`, color: nextColor }]);
  };

  const removePlayer = (index: number) => {
    if (players.length <= 1) return;
    sfx.click();
    setPlayers(players.filter((_, i) => i !== index));
  };

  const updatePlayerName = (index: number, name: string) => {
    setPlayers(players.map((p, i) => (i === index ? { ...p, name } : p)));
  };

  const cyclePlayerColor = (index: number) => {
    sfx.click();
    const currentIdx = PLAYER_COLORS.findIndex((c) => c.hex === players[index].color);
    const next = PLAYER_COLORS[(currentIdx + 1) % PLAYER_COLORS.length].hex;
    setPlayers(players.map((p, i) => (i === index ? { ...p, color: next } : p)));
  };

  const handleStartLocal = () => {
    if (isLocalMalBlocked) return;
    sfx.needleDrop();
    const sanitized = players.map((p, i) => ({
      ...p,
      name: p.name.trim() || `Jogador ${i + 1}`,
    }));
    onStartLocalGame(
      sanitized,
      {
        winTarget,
        difficulty,
        includeDropped: true,
        sfxEnabled: true,
        trackLimitSec,
        requireExactYear,
        startingCoins,
        op1Only,
        malUsernames: difficulty === 'mal' ? malUsernames : undefined,
        malStatuses: difficulty === 'mal' ? malStatuses : undefined,
      },
      difficulty === 'mal' ? malCards : undefined
    );
  };

  const handleCreateOnline = () => {
    sfx.needleDrop();
    onCreateOnlineRoom({
      playerName: myName.trim() || 'Host',
      color: myColor,
      winTarget: 10,
      difficulty: 'medium',
      includeDropped: true,
    });
  };

  const handleJoinOnline = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!joinCode.trim()) return;
    sfx.needleDrop();
    onJoinOnlineRoom({
      roomCode: joinCode.trim().toUpperCase(),
      playerName: myName.trim() || 'Convidado',
      color: myColor,
    });
  };

  return (
    <div className="min-h-screen flex flex-col justify-between px-4 py-6 sm:px-8 sm:py-9 max-w-6xl mx-auto">
      {/* Editorial Top Bar */}
      <header className="flex items-center justify-between gap-4 pb-5 border-b border-[#F5EFE4]/12">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#E04F2E] flex items-center justify-center shadow-lg">
            <Disc3 className="w-5 h-5 text-[#FFF8EE]" />
          </div>
          <div>
            <span className="font-mono-tech text-[10px] tracking-[0.25em] uppercase text-[#B7AD9F] block">
              SHIBUYA KISSA EDITION · {yearRange[0]}–{yearRange[1]}
            </span>
            <span className="font-display font-extrabold text-lg tracking-tight text-[#FFF8EE]">
              ANISON<span className="text-[#E04F2E]">.</span>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[11px]">
          <div
            title="Seu saldo de Ienes (¥)"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#25170F] border border-[#E5A93B]/45 text-[#FFE59E] font-extrabold tabular-nums"
          >
            <span className="w-4 h-4 rounded-full bg-gradient-to-br from-[#FFE082] to-[#D97706] text-[#1A1004] text-[10px] font-black flex items-center justify-center">
              ¥
            </span>
            <span>{(account?.yen || 0).toLocaleString('pt-BR')}</span>
          </div>

          <button
            type="button"
            onClick={() => {
              sfx.click();
              onOpenCatalog();
            }}
            className="te-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#231F1B] hover:bg-[#2F2A25] border border-[#F5EFE4]/18 text-[#F5EFE4] font-bold cursor-pointer"
          >
            <Library className="w-3.5 h-3.5 text-[#E5A93B]" />
            Catálogo
            <span className="px-1.5 py-0.5 rounded bg-black/35 text-[10px] text-[#F7D78C]">
              {unlockedCount}/{activeDeckSize}
            </span>
          </button>

          {account ? (
            <div className="inline-flex items-center gap-2 pl-2.5 pr-1.5 py-1 rounded-xl bg-[#1C1815] border border-[#F5EFE4]/18">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{
                  backgroundColor: getEffectivePlayerColor(
                    account.favoriteColor,
                    account.equippedVinylId
                  ),
                }}
              />
              <span className="font-display font-bold text-xs text-[#FFF8EE]">
                {account.username}
              </span>
              <span className="text-[10px] text-[#7CE3B8]">
                {account.matchesWon}V
              </span>
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  onLogout();
                }}
                title="Sair da conta"
                className="p-1 rounded-lg text-[#9A9084] hover:text-[#FF8C70] hover:bg-white/5 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                sfx.click();
                onOpenAuth();
              }}
              className="te-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#E04F2E] hover:bg-[#EE5D3B] text-[#FFF8EE] font-bold cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              Entrar / Criar Conta
            </button>
          )}
        </div>
      </header>

      {/* Main Split Editorial Layout */}
      <main className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center my-7">
        {/* Left: Japanese Vinyl Poster Hero */}
        <div className="lg:col-span-6 flex flex-col gap-6">
          <div className="relative flex items-stretch gap-4 sm:gap-5">
            {/* Vertical Japanese Obi Strip Banner */}
            <div className="w-12 sm:w-14 shrink-0 rounded-xl bg-[#E04F2E] text-[#FFF8EE] py-4 flex flex-col items-center justify-between shadow-[0_14px_34px_rgba(224,79,46,0.35)]">
              <span className="font-mono-tech text-[9px] font-bold tracking-widest">LP-01</span>
              <span className="font-jp writing-vertical text-sm sm:text-base font-black tracking-[0.28em]">
                アニソン年表
              </span>
              <span className="w-7 h-7 rounded-[3px] border border-[#FFF8EE]/75 flex items-center justify-center font-jp text-[10px] font-black bg-black/15">
                音盤
              </span>
            </div>

            {/* Hero Copy */}
            <div className="flex flex-col justify-between py-1">
              <div>
                <p className="font-mono-tech text-[11px] tracking-[0.16em] uppercase text-[#E5A93B] mb-2">
                  OUÇA A OP · ADIVINHE O ANO · MONTE A ESTANTE
                </p>
                <h1 className="font-display font-extrabold text-4xl sm:text-6xl leading-[0.95] tracking-tight text-[#FFF8EE]">
                  ANIME
                  <br />
                  <span className="font-serif-editorial italic font-normal text-[#F5EFE4]/90 text-5xl sm:text-7xl">
                    Vinyl
                  </span>{' '}
                  TIMELINE
                </h1>
              </div>

              <p className="text-sm sm:text-base text-[#BEB4A7] leading-relaxed mt-4 max-w-md">
                Escute a abertura, acerte o anime para faturar moedas e encaixe cada ficha na ordem
                cronológica certa. Duvide dos amigos nos 10 segundos finais e chegue primeiro às{' '}
                <strong className="text-[#FFF8EE]">{winTarget} fichas</strong>.
              </p>
            </div>
          </div>

          {/* Ambient Vinyl Sleeve Visual (shows your equipped Ichiraku Vinyl!) */}
          <div className="relative rounded-2xl bg-[#1A1714] border border-[#F5EFE4]/12 p-4 flex items-center gap-5 overflow-hidden">
            <div className="relative w-24 h-24 shrink-0">
              <VinylDiscVisual
                vinylId={account?.equippedVinylId || null}
                playerColor={myColor}
                spinning
                centerSubtext="音盤"
              />
            </div>

            <div className="grid grid-cols-3 gap-3 flex-1">
              <div>
                <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[#8F8579]">
                  MÚSICAS
                </p>
                <p className="font-mono-tech font-bold text-xl text-[#FFF8EE] mt-0.5">
                  {activeDeckSize}
                </p>
                <p className="font-mono-tech text-[10px] text-[#B7AD9F]">
                  em {uniqueAnimeCount} animes
                </p>
              </div>
              <div>
                <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[#8F8579]">
                  MOEDAS INICIAIS
                </p>
                <p className="font-mono-tech font-bold text-xl text-[#F7D78C] mt-0.5 flex items-center gap-1">
                  <CoinIcon size="xs" /> {mode === 'local' ? startingCoins : 2}
                </p>
                <p className="font-mono-tech text-[10px] text-[#B7AD9F]">sem limite</p>
              </div>
              <div>
                <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[#8F8579]">
                  DESAFIO
                </p>
                <p className="font-mono-tech font-bold text-xl text-[#FF8C70] mt-0.5">10s</p>
                <p className="font-mono-tech text-[10px] text-[#B7AD9F]">quem acerta leva</p>
              </div>
            </div>
          </div>

          {/* Collapsible Rules Card */}
          <div className="rounded-2xl bg-[#181512] border border-[#F5EFE4]/12 overflow-hidden">
            <button
              type="button"
              onClick={() => {
                sfx.click();
                setShowRules((s) => !s);
              }}
              className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-[#F5EFE4]/5 transition cursor-pointer"
            >
              <span className="inline-flex items-center gap-2 font-mono-tech text-xs font-bold uppercase tracking-wider text-[#E6DFD3]">
                <BookOpen className="w-4 h-4 text-[#E5A93B]" />
                Regras da Mesa
              </span>
              {showRules ? (
                <ChevronUp className="w-4 h-4 text-[#B7AD9F]" />
              ) : (
                <ChevronDown className="w-4 h-4 text-[#B7AD9F]" />
              )}
            </button>

            {showRules && (
              <div className="px-4 pb-4 pt-1 text-xs text-[#C7BEB2] space-y-2 border-t border-[#F5EFE4]/8 leading-relaxed">
                <p>
                  • <strong className="text-[#FFF8EE]">Início:</strong> cada jogador começa com 1
                  ficha já virada e 2 moedas.
                </p>
                <p>
                  • <strong className="text-[#FFF8EE]">Turno:</strong> escute a OP inteira → digite
                  o <strong>anime/temporada</strong> (+1 moeda se acertar, sem spoiler se errar) →
                  posicione na linha do tempo <strong>antes da música acabar</strong>.
                </p>
                <p>
                  • <strong className="text-[#FFF8EE]">Empate:</strong> mesmo ano conta como{' '}
                  <strong>acerto</strong>!
                </p>
                <p>
                  • <strong className="text-[#FFF8EE]">Duvidar (10s):</strong> outros jogadores
                  clicam em espaços livres para apostar 1 moeda. Quem acertar leva a carta e{' '}
                  <strong>todas as moedas do pote</strong>. Se todos errarem, tudo é descartado.
                </p>
                <p>
                  • <strong className="text-[#FFF8EE]">Moedas:</strong> <strong>1 moeda</strong>{' '}
                  troca a música (1x/turno) · <strong>3 moedas</strong> compra uma ficha já virada
                  (substitui a rodada, 20s).
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right: Mode Switcher + Clean Setup Console */}
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          className="lg:col-span-6 rounded-2xl bg-[#1A1714] border border-[#F5EFE4]/15 p-5 sm:p-6 shadow-[0_28px_70px_rgba(0,0,0,0.6)]"
        >
          {/* Hardware 3-Tab Switch: ONLINE vs SOLO INFINITO vs PRESENCIAL */}
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#12100E] border border-[#F5EFE4]/12 mb-5">
            <button
              type="button"
              onClick={() => {
                sfx.click();
                setMode('online');
              }}
              className={`py-2.5 px-2 rounded-lg font-mono-tech text-[11px] font-extrabold uppercase tracking-wider flex items-center justify-center gap-1.5 transition cursor-pointer ${
                mode === 'online'
                  ? 'bg-[#F5EFE4] text-[#141210] shadow'
                  : 'text-[#A89E92] hover:text-[#FFF8EE]'
              }`}
            >
              <Wifi className="w-3.5 h-3.5 shrink-0" />
              <span>Online</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sfx.click();
                setMode('solo');
              }}
              className={`py-2.5 px-2 rounded-lg font-mono-tech text-[11px] font-extrabold uppercase tracking-wider flex items-center justify-center gap-1.5 transition cursor-pointer ${
                mode === 'solo'
                  ? 'bg-[#E04F2E] text-[#FFF8EE] shadow'
                  : 'text-[#FFB3A1] hover:text-[#FFF8EE]'
              }`}
            >
              <Flame className="w-3.5 h-3.5 shrink-0" />
              <span>Solo Infinito</span>
            </button>

            <button
              type="button"
              onClick={() => {
                sfx.click();
                setMode('local');
              }}
              className={`py-2.5 px-2 rounded-lg font-mono-tech text-[11px] font-extrabold uppercase tracking-wider flex items-center justify-center gap-1.5 transition cursor-pointer ${
                mode === 'local'
                  ? 'bg-[#F5EFE4] text-[#141210] shadow'
                  : 'text-[#A89E92] hover:text-[#FFF8EE]'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span>Presencial</span>
            </button>
          </div>

          {/* === TAB 1: ONLINE ROOM === */}
          {mode === 'online' ? (
            <div className="space-y-5">
              {/* Online Error Alert */}
              {onlineError && (
                <div className="rounded-xl bg-[#E04F2E]/18 border border-[#E04F2E]/55 px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs text-[#FFB3A1]">
                  <span className="flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    {onlineError}
                  </span>
                  <button
                    type="button"
                    onClick={onClearOnlineError}
                    className="font-mono-tech text-[10px] underline shrink-0 cursor-pointer"
                  >
                    Fechar
                  </button>
                </div>
              )}

              {/* Your Profile (Name + Vinyl Color) */}
              <div className="rounded-xl bg-[#13110F] border border-[#F5EFE4]/12 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono-tech text-[10px] tracking-[0.2em] uppercase text-[#A89E92]">
                    SEU PERFIL NA SALA
                  </span>
                  {account ? (
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#2B7F62]/20 border border-[#38A87E]/45 font-mono-tech text-[10px] font-bold text-[#8CEAC2]">
                      ✓ Logado ·{' '}
                      {Math.max(
                        0,
                        account.unlockedArts.length - (account.disabledArts?.length || 0)
                      )}{' '}
                      artes ativas
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        sfx.click();
                        onOpenAuth();
                      }}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E5A93B]/15 border border-[#E5A93B]/45 font-mono-tech text-[10px] font-bold text-[#F7D78C] hover:bg-[#E5A93B]/25 cursor-pointer"
                    >
                      Visitante (sem skins) · Entrar
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={myName}
                  maxLength={20}
                  onChange={(e) => setMyName(e.target.value)}
                  placeholder="Seu apelido (ex: Parra, Yuri, Ana...)"
                  className="w-full rounded-lg bg-[#1D1916] border border-[#F5EFE4]/14 px-3.5 py-2.5 text-sm font-display font-semibold text-[#FFF8EE] placeholder-[#6B6157] focus:outline-none focus:border-[#E5A93B]"
                />
              </div>

              {/* Join by Code (Highlighted if opened via invite link!) */}
              <form
                onSubmit={handleJoinOnline}
                className={`rounded-xl p-4 border space-y-3 ${
                  initialInviteCode
                    ? 'bg-[#E5A93B]/12 border-[#E5A93B]/50'
                    : 'bg-[#13110F] border-[#F5EFE4]/12'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono-tech text-[10px] tracking-[0.2em] uppercase text-[#E5A93B] font-bold">
                    {initialInviteCode
                      ? `CONVITE DETECTADO · SALA ${initialInviteCode}`
                      : 'ENTRAR EM UMA SALA EXISTENTE'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={joinCode}
                    maxLength={6}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="CÓDIGO (EX: AN7K)"
                    className="flex-1 rounded-xl bg-[#1D1916] border border-[#F5EFE4]/15 px-3.5 py-2.5 font-mono-tech text-sm font-bold tracking-[0.2em] uppercase text-[#FFF8EE] placeholder-[#6B6157] focus:outline-none focus:border-[#E5A93B]"
                  />
                  <button
                    type="submit"
                    disabled={!joinCode.trim() || isConnecting}
                    className="te-btn px-4 py-2.5 rounded-xl bg-[#F5EFE4] hover:bg-white text-[#141210] font-mono-tech text-xs font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5 disabled:opacity-35 cursor-pointer shrink-0"
                  >
                    Entrar
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </form>

              {/* Divider */}
              <div className="flex items-center gap-3 text-[10px] font-mono-tech uppercase tracking-widest text-[#7D746A]">
                <span className="flex-1 h-[1px] bg-[#F5EFE4]/10" />
                OU CRIE UMA NOVA SALA
                <span className="flex-1 h-[1px] bg-[#F5EFE4]/10" />
              </div>

              <button
                type="button"
                disabled={isConnecting}
                onClick={handleCreateOnline}
                className="te-btn w-full py-4 rounded-xl bg-[#E04F2E] hover:bg-[#EE5D3B] text-[#FFF8EE] font-display font-extrabold text-base uppercase tracking-wide flex items-center justify-center gap-2.5 disabled:opacity-45 cursor-pointer"
              >
                <Wifi className="w-5 h-5" />
                {isConnecting ? 'Conectando à sala...' : 'Criar Sala Online (até 4 Jogadores)'}
              </button>

              <p className="text-center font-mono-tech text-[10px] text-[#9A9084]">
                Dificuldade, Lista MAL e meta de fichas são configurados dentro da sala pelo Host
              </p>
            </div>
          ) : mode === 'solo' ? (
            /* === TAB 2: SOLO INFINITO (SURVIVAL / ENDLESS) === */
            <div className="space-y-4">
              {/* Survival Header Telemetry: Record + Multiplier + Reduced Box Milestones */}
              <div className="rounded-2xl bg-gradient-to-r from-[#261410] via-[#1C1411] to-[#1A1612] border border-[#E04F2E]/40 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E04F2E]/20 border border-[#E04F2E]/50 font-mono-tech text-[10px] font-extrabold text-[#FFB3A1] uppercase">
                      <Flame className="w-3 h-3" />
                      SEM MOEDAS · ERROU, PERDEU!
                    </span>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E5A93B]/18 border border-[#E5A93B]/50 font-mono-tech text-[10.5px] font-extrabold text-[#FFE082]">
                    <Zap className="w-3 h-3" />
                    {soloMultiplier.toFixed(2).replace(/\.00$/, '')}x ¥
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-0.5">
                  <div className="rounded-xl bg-black/30 border border-[#F5EFE4]/10 px-3 py-2 flex items-center justify-between">
                    <span className="font-mono-tech text-[9.5px] uppercase text-[#A89E92]">
                      SEU RECORDE
                    </span>
                    <span className="font-mono-tech text-sm font-black text-[#FFE082] inline-flex items-center gap-1">
                      <Trophy className="w-3.5 h-3.5 text-[#E5A93B]" />
                      {account?.bestSoloStreak || 0}
                    </span>
                  </div>
                  <div className="rounded-xl bg-black/30 border border-[#F5EFE4]/10 px-3 py-2 flex items-center justify-between">
                    <span className="font-mono-tech text-[9.5px] uppercase text-[#A89E92]">
                      MARCOS CAIXA
                    </span>
                    <span className="font-mono-tech text-[11px] font-extrabold text-[#7CE3B8]">
                      {requireExactYear ? '6 · 12 · 20...' : '12 · 24 · 40...'}
                    </span>
                  </div>
                </div>
              </div>

              {soloError && (
                <div className="rounded-xl bg-[#E04F2E]/18 border border-[#E04F2E]/55 px-3.5 py-2.5 flex items-center gap-2 text-xs text-[#FFB3A1]">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{soloError}</span>
                </div>
              )}

              {/* Bloco 1: Baralho */}
              <div className="rounded-2xl bg-[#13110F] border border-[#F5EFE4]/12 p-3.5 space-y-3">
                <DifficultyModeSelector
                  value={difficulty}
                  editable
                  onChange={setDifficulty}
                  opCountLabel={`${difficultyCounts[difficulty]} OPs`}
                />
                {difficulty === 'mal' && (
                  <>
                    <MalModePanel
                      editable
                      usernames={malUsernames}
                      usersSummary={malUsersSummary}
                      statuses={malStatuses}
                      totalOps={filteredMalCards.length}
                      isLoading={malLoading}
                      error={malError}
                      onAddUsernames={handleAddMalUsernames}
                      onRemoveUsername={handleRemoveMalUsername}
                      onToggleStatus={handleToggleMalStatus}
                    />
                    {filteredMalCards.length > 0 && filteredMalCards.length < 40 && (
                      <p className="font-mono-tech text-[10px] text-[#F7D78C] bg-[#E5A93B]/10 border border-[#E5A93B]/35 rounded-lg px-2.5 py-1.5">
                        Aviso: Lista MAL com menos de 40 OPs roda em Modo Treino (sem Caixas/¥/Ranking).
                      </p>
                    )}
                  </>
                )}
              </div>

              {/* Bloco 2: Regras Solo (Tempo + Ano Exato + Openings) */}
              <TableRulesPanel
                editable
                soloMode
                trackLimitSec={trackLimitSec}
                requireExactYear={requireExactYear}
                op1Only={op1Only}
                onChangeTrackLimitSec={setTrackLimitSec}
                onChangeRequireExactYear={setRequireExactYear}
                onChangeOp1Only={setOp1Only}
              />

              <button
                type="button"
                disabled={isSoloMalBlocked || malLoading || soloStarting}
                onClick={handleStartSolo}
                className="te-btn w-full py-4 rounded-xl bg-[#E04F2E] hover:bg-[#EE5D3B] text-[#FFF8EE] font-display font-extrabold text-base uppercase tracking-wide flex items-center justify-center gap-2.5 disabled:opacity-40 cursor-pointer"
              >
                <Flame className="w-5 h-5" />
                {soloStarting
                  ? 'Preparando discos...'
                  : isSoloMalBlocked
                  ? 'Carregue uma Lista MAL acima'
                  : 'Iniciar Solo Infinito'}
              </button>

              {/* Top Solo Leaderboard */}
              {soloLeaderboard.length > 0 && (
                <div className="rounded-2xl bg-[#13110F] border border-[#F5EFE4]/12 p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-bold uppercase tracking-[0.16em] text-[#E5A93B]">
                      <Trophy className="w-3.5 h-3.5" />
                      RANKING SOLO INFINITO
                    </span>
                    <span className="font-mono-tech text-[9.5px] text-[#7D746A]">
                      Top {soloLeaderboard.length}
                    </span>
                  </div>
                  <div className="space-y-1">
                    {soloLeaderboard.slice(0, 5).map((entry, idx) => (
                      <div
                        key={entry.username}
                        className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#1A1714] border border-[#F5EFE4]/8"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`font-mono-tech text-[10px] font-black w-4 text-center ${
                              idx === 0
                                ? 'text-[#FFD56B]'
                                : idx === 1
                                ? 'text-[#D6CEC2]'
                                : idx === 2
                                ? 'text-[#D98E47]'
                                : 'text-[#7D746A]'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{
                              backgroundColor: getEffectivePlayerColor(
                                entry.favoriteColor,
                                entry.equippedVinylId
                              ),
                            }}
                          />
                          <span className="font-display text-xs font-bold text-[#FFF8EE] truncate">
                            {entry.username}
                          </span>
                        </div>
                        <span className="font-mono-tech text-xs font-extrabold text-[#FFE082] shrink-0">
                          {entry.bestStreak} acertos
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* === TAB 3: LOCAL PASS-AND-PLAY === */
            <div>
              {/* Saved Game Banner */}
              {savedGame && savedGame.screen === 'playing' && (
                <div className="mb-5 rounded-xl bg-[#E5A93B]/12 border border-[#E5A93B]/40 p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-mono-tech text-[10px] font-bold uppercase tracking-widest text-[#F7D78C]">
                      PARTIDA PRESENCIAL SALVA
                    </p>
                    <p className="text-xs text-[#E6DFD3] mt-0.5">
                      Rodada {savedGame.roundNumber} ·{' '}
                      {savedGame.players
                        .map((p) => `${p.name} (${p.timeline.length})`)
                        .join(' · ')}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        sfx.click();
                        onDiscardSavedGame();
                      }}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-mono-tech text-[#C7BEB2] hover:text-[#FFF8EE] hover:bg-white/5 cursor-pointer"
                    >
                      Descartar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        sfx.needleDrop();
                        onResumeGame();
                      }}
                      className="te-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#E5A93B] text-[#171411] font-mono-tech text-xs font-bold cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Continuar
                    </button>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between mb-4">
                <div>
                  <span className="font-mono-tech text-[10px] tracking-[0.2em] uppercase text-[#A89E92]">
                    MESA PRESENCIAL
                  </span>
                  <h2 className="font-display font-bold text-xl text-[#FFF8EE]">
                    Jogadores ({players.length}/4)
                  </h2>
                </div>

                {players.length < 4 && (
                  <button
                    type="button"
                    onClick={addPlayer}
                    className="te-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#26211D] hover:bg-[#302A25] border border-[#F5EFE4]/16 font-mono-tech text-xs font-bold text-[#F5EFE4] cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#E04F2E]" />
                    Adicionar
                  </button>
                )}
              </div>

              {/* Player Inputs */}
              <div className="space-y-2.5 mb-5">
                {players.map((player, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-2.5 rounded-xl bg-[#13110F] border border-[#F5EFE4]/12 px-3 py-2.5"
                  >
                    <button
                      type="button"
                      onClick={() => cyclePlayerColor(idx)}
                      title="Clique para trocar a cor do disco"
                      className="w-7 h-7 rounded-full shrink-0 border-2 border-[#FFF8EE]/30 shadow cursor-pointer transition-transform hover:scale-110"
                      style={{ backgroundColor: player.color }}
                    />

                    <input
                      type="text"
                      value={player.name}
                      maxLength={20}
                      onChange={(e) => updatePlayerName(idx, e.target.value)}
                      placeholder={`Jogador ${idx + 1}`}
                      className="flex-1 bg-transparent text-sm font-display font-semibold text-[#FFF8EE] placeholder-[#6B6157] focus:outline-none"
                    />

                    <span className="font-mono-tech text-[10px] text-[#8A8074] hidden sm:inline">
                      P{idx + 1}
                    </span>

                    {players.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removePlayer(idx)}
                        className="p-1.5 rounded-lg text-[#8A8074] hover:text-[#FF7F63] hover:bg-[#E04F2E]/10 transition cursor-pointer"
                        title="Remover jogador"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* Match Options: Bloco 1 (Baralho) + Bloco 2 (Regras da Mesa) */}
              <div className="space-y-3 mb-6">
                <div className="rounded-2xl bg-[#13110F] border border-[#F5EFE4]/12 p-3.5 space-y-3">
                  <DifficultyModeSelector
                    value={difficulty}
                    editable
                    onChange={setDifficulty}
                    opCountLabel={`${difficultyCounts[difficulty]} OPs`}
                  />
                  {difficulty === 'mal' && (
                    <MalModePanel
                      editable
                      usernames={malUsernames}
                      usersSummary={malUsersSummary}
                      statuses={malStatuses}
                      totalOps={filteredMalCards.length}
                      isLoading={malLoading}
                      error={malError}
                      onAddUsernames={handleAddMalUsernames}
                      onRemoveUsername={handleRemoveMalUsername}
                      onToggleStatus={handleToggleMalStatus}
                    />
                  )}
                </div>

                <TableRulesPanel
                  editable
                  trackLimitSec={trackLimitSec}
                  requireExactYear={requireExactYear}
                  op1Only={op1Only}
                  startingCoins={startingCoins}
                  winTarget={winTarget}
                  onChangeTrackLimitSec={setTrackLimitSec}
                  onChangeRequireExactYear={setRequireExactYear}
                  onChangeOp1Only={setOp1Only}
                  onChangeStartingCoins={setStartingCoins}
                  onChangeWinTarget={setWinTarget}
                />
              </div>

              <button
                type="button"
                disabled={activeDeckSize < players.length + 2 || isLocalMalBlocked || malLoading}
                onClick={handleStartLocal}
                className="te-btn w-full py-4 rounded-xl bg-[#E04F2E] hover:bg-[#EE5D3B] text-[#FFF8EE] font-display font-extrabold text-base sm:text-lg tracking-wide uppercase flex items-center justify-center gap-2.5 disabled:opacity-40 cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                {isLocalMalBlocked
                  ? `Carregue pelo menos ${minMalCardsForLocal} OPs do MAL acima`
                  : 'Soltar a Agulha e Começar'}
              </button>
            </div>
          )}

          <p className="mt-3.5 text-center font-mono-tech text-[10px] text-[#8F8579] flex items-center justify-center gap-1.5">
            <Sparkles className="w-3 h-3 text-[#E5A93B]" />
            {mode === 'solo' ? (
              'Começa com 1 ficha virada · Sem moedas · Errou, perdeu!'
            ) : (
              <>
                Cada jogador começa com 1 ficha virada na estante +{' '}
                {mode === 'local' ? startingCoins : 2}{' '}
                {(mode === 'local' ? startingCoins : 2) === 1 ? 'moeda' : 'moedas'}
              </>
            )}
          </p>
        </motion.div>
      </main>

      {/* === ICHIRAKU RAMEN STOREFRONT ENTRANCE (ABOVE HxH LOOTBOX SPOTLIGHT!) === */}
      <section className="mt-6 mb-5 rounded-3xl bg-gradient-to-b from-[#25160E] via-[#1A110C] to-[#130C08] border-2 border-[#D98E47]/40 shadow-[0_30px_90px_rgba(0,0,0,0.72)] relative overflow-hidden">
        {/* Sloped Wooden Roof Eaves Trim */}
        <div className="h-3 w-full bg-gradient-to-r from-[#3B2212] via-[#6F4320] to-[#3B2212] border-b border-black/60 relative z-20" />
        {/* Bamboo Curtain Rod */}
        <div className="h-2.5 w-full bg-gradient-to-r from-[#5D3A1A] via-[#B87E43] to-[#5D3A1A] border-b border-black/55 relative z-20 shadow-md" />

        {/* Warm Interior Glow (blooms brightly as the Noren curtains part!) */}
        <motion.div
          animate={{
            opacity: enteringIchiraku ? 0.95 : 0.38,
            scale: enteringIchiraku ? 1.18 : 1,
          }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
          className="absolute inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(ellipse 68% 60% at 50% 42%, rgba(251, 146, 60, 0.34), rgba(224, 79, 46, 0.14) 55%, transparent 78%)',
          }}
        />

        {/* Interactive Storefront Body */}
        <div className="relative px-5 pb-6 pt-0 sm:px-8 sm:pb-8">
          {/* Hanging Paper Chōchin Lanterns (Left & Right) */}
          <div
            className="hidden md:flex flex-col items-center absolute left-6 top-2 z-20 pointer-events-none"
            aria-hidden="true"
          >
            <span className="w-0.5 h-3 bg-[#C9A884]/60" />
            <span className="w-5 h-1.5 rounded-t bg-[#22140C]" />
            <div className="w-11 h-16 rounded-full bg-gradient-to-b from-[#EF4444] via-[#DC2626] to-[#991B1B] border border-[#FCA5A5]/45 shadow-[0_0_32px_rgba(239,68,68,0.62)] flex flex-col items-center justify-center">
              <span className="font-jp font-black text-sm text-[#FEF3C7] leading-tight">一</span>
              <span className="font-jp font-black text-sm text-[#FEF3C7] leading-tight">楽</span>
            </div>
            <span className="w-4 h-1.5 rounded-b bg-[#22140C]" />
          </div>

          <div
            className="hidden md:flex flex-col items-center absolute right-6 top-2 z-20 pointer-events-none"
            aria-hidden="true"
          >
            <span className="w-0.5 h-3 bg-[#C9A884]/60" />
            <span className="w-5 h-1.5 rounded-t bg-[#22140C]" />
            <div className="w-11 h-16 rounded-full bg-gradient-to-b from-[#F59E0B] via-[#EA580C] to-[#9A3412] border border-[#FDE68A]/50 shadow-[0_0_32px_rgba(249,115,22,0.58)] flex flex-col items-center justify-center">
              <span className="font-jp font-black text-sm text-[#FFFBEB] leading-tight">音</span>
              <span className="font-jp font-black text-sm text-[#FFFBEB] leading-tight">盤</span>
            </div>
            <span className="w-4 h-1.5 rounded-b bg-[#22140C]" />
          </div>

          {/* === THE 5 HANGING ICHIRAKU NOREN CURTAINS (CLICKABLE + PARTING ANIMATION!) === */}
          <div
            role="button"
            tabIndex={0}
            onClick={handleEnterIchirakuStorefront}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                handleEnterIchirakuStorefront();
              }
            }}
            aria-label="Entrar na Loja Ichiraku de Vinis"
            className="group relative max-w-2xl mx-auto cursor-pointer select-none perspective-1200"
          >
            {/* Hanging Noren Panels Draped Over Front */}
            <div className="grid grid-cols-5 gap-1.5 sm:gap-2.5 relative z-20 px-2 sm:px-6">
              {(['一', '楽', '音', '盤', '店'] as const).map((kanji, idx) => {
                const isLeft = idx < 2;
                const isCenter = idx === 2;
                const animateTarget = enteringIchiraku
                  ? isLeft
                    ? {
                        x: idx === 0 ? -125 : -95,
                        rotateZ: idx === 0 ? -18 : -13,
                        rotateY: -52,
                        opacity: 0.12,
                      }
                    : isCenter
                    ? {
                        y: -38,
                        rotateX: 78,
                        scaleY: 0.55,
                        opacity: 0,
                      }
                    : {
                        x: idx === 4 ? 125 : 95,
                        rotateZ: idx === 4 ? 18 : 13,
                        rotateY: 52,
                        opacity: 0.12,
                      }
                  : { x: 0, y: 0, rotateZ: 0, rotateX: 0, rotateY: 0, scaleY: 1, opacity: 1 };

                return (
                  <motion.div
                    key={kanji}
                    animate={animateTarget}
                    whileHover={
                      !enteringIchiraku
                        ? {
                            y: -4,
                            rotateZ: isLeft ? -2.5 : isCenter ? 0 : 2.5,
                          }
                        : undefined
                    }
                    transition={{
                      type: 'spring',
                      stiffness: enteringIchiraku ? 125 : 260,
                      damping: enteringIchiraku ? 16 : 18,
                    }}
                    style={{ transformOrigin: 'top center' }}
                    className="h-24 sm:h-32 rounded-b-xl bg-gradient-to-b from-[#F7EFE0] via-[#F2E5CE] to-[#E5D3B3] border-x border-b-2 border-[#BFA377] shadow-[0_14px_28px_rgba(0,0,0,0.62)] flex flex-col items-center justify-between py-3 px-1 relative overflow-hidden"
                  >
                    {/* Subtle woven cloth vertical texture */}
                    <div
                      className="absolute inset-0 opacity-20 pointer-events-none"
                      style={{
                        backgroundImage:
                          'repeating-linear-gradient(90deg, rgba(90,60,30,0.18) 0 1px, transparent 1px 6px)',
                      }}
                    />
                    <span className="w-8 h-[2px] rounded-full bg-[#B91C1C]/35 relative z-10" />
                    <span
                      className={`font-jp font-black text-3xl sm:text-4xl relative z-10 drop-shadow-sm ${
                        idx < 2 ? 'text-[#B91C1C]' : 'text-[#1F150E]'
                      }`}
                    >
                      {kanji}
                    </span>
                    <span className="font-mono-tech text-[8px] font-bold tracking-widest uppercase text-[#7A5B3E] relative z-10">
                      {['ICHI', 'RAKU', 'VINYL', 'DISC', 'SHOP'][idx]}
                    </span>
                  </motion.div>
                );
              })}
            </div>

            {/* Warm Lantern-Lit Ramen Counter Preview Visible Under the Curtains */}
            <motion.div
              animate={{
                scale: enteringIchiraku ? 1.06 : 1,
                filter: enteringIchiraku ? 'brightness(1.3)' : 'brightness(1)',
              }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
              className="-mt-6 pt-10 pb-5 px-4 sm:px-6 rounded-2xl bg-gradient-to-b from-[#170E09] via-[#22150D] to-[#2F1C11] border border-[#D98E47]/35 shadow-inner relative z-10"
            >
              <div className="flex flex-col sm:flex-row items-center justify-between gap-5">
                {/* Left Copy */}
                <div className="text-center sm:text-left">
                  <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-extrabold uppercase tracking-[0.22em] text-[#F5B971]">
                    🍜 ICHIRAKU RAMEN · EDIÇÃO KONOHA
                  </span>
                  <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-[#FFF8EE] mt-1 leading-tight">
                    Loja Ichiraku de Vinis
                  </h2>
                  <p className="text-xs sm:text-sm text-[#D6C3AE] mt-1.5 max-w-md">
                    Junte <strong className="text-[#FFE59E]">Ienes (¥)</strong> jogando partidas e
                    desbloqueie prensagens exclusivas para girar no toca-discos da sala.
                  </p>
                </div>

                {/* Right: 3 Vinyls Peeking on the Warm Cedar Counter */}
                <div className="flex items-center -space-x-4 shrink-0">
                  {VINYL_SKINS.map((v, i) => (
                    <div
                      key={v.id}
                      style={{ zIndex: 10 + i }}
                      className="w-16 h-16 sm:w-20 sm:h-20 rounded-full p-1 bg-[#140B07] border border-[#E5A93B]/35 shadow-[0_10px_22px_rgba(0,0,0,0.75)] group-hover:scale-105 transition-transform"
                    >
                      <VinylDiscVisual vinylId={v.id} spinning={enteringIchiraku} />
                    </div>
                  ))}
                </div>
              </div>

              {/* Cedar Counter Action Bar */}
              <div className="mt-5 pt-4 border-t border-[#D98E47]/25 flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-2 font-mono-tech text-xs text-[#F5DCBA]">
                  <span className="w-6 h-6 rounded-full bg-gradient-to-br from-[#FFE082] to-[#D97706] text-[#1A1004] font-black text-xs flex items-center justify-center">
                    ¥
                  </span>
                  <span>
                    Seu saldo:{' '}
                    <strong className="text-[#FFE59E]">
                      {(account?.yen || 0).toLocaleString('pt-BR')} ¥
                    </strong>
                  </span>
                </div>

                <span className="te-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#E04F2E] via-[#F28C28] to-[#E5A93B] text-[#171006] font-display font-extrabold text-xs sm:text-sm uppercase tracking-wider shadow-[0_10px_28px_rgba(229,169,59,0.3)]">
                  <Store className="w-4 h-4" />
                  {enteringIchiraku ? 'Entrando...' : 'Entrar na Loja'}
                  <ArrowRight className="w-4 h-4" />
                </span>
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* === SPOTLIGHT SECTION: LOOTBOX RARITIES & FRANCHISE SPECIAL ART SHOWCASE === */}
      <section className="my-5 rounded-3xl bg-gradient-to-br from-[#0F1B15] via-[#151311] to-[#110F0D] border border-[#34D399]/30 p-5 sm:p-7 shadow-[0_28px_80px_rgba(0,0,0,0.65)] relative overflow-hidden">
        {/* Subtle emerald & gold Nen ambient glow behind the 1% Hunter x Hunter showcase */}
        <div
          className="absolute -right-24 -top-24 w-96 h-96 rounded-full pointer-events-none opacity-25 blur-3xl"
          style={{
            background: 'radial-gradient(circle, #34D399 0%, #FFD56B 48%, transparent 72%)',
          }}
        />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-7 items-center">
          {/* Left: Rarity Drop Table & Lootbox CTA */}
          <div className="lg:col-span-6 space-y-4">
            <div>
              <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-extrabold uppercase tracking-[0.24em] text-[#FFD56B]">
                <Crown className="w-3.5 h-3.5" />
                RECOMPENSA DE VITÓRIA · ARTES EXCLUSIVAS POR FRANQUIA
              </span>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-[#FFF8EE] mt-1 leading-tight">
                Vença partidas. Abra Caixas. Desbloqueie Edições Únicas.
              </h2>
              <p className="text-xs sm:text-sm text-[#BEB4A7] mt-2 leading-relaxed">
                Cada partida garante caixas:{' '}
                <strong className="text-[#FFD56B]">+2 na vitória</strong> (ou{' '}
                <strong className="text-[#FFD56B]">+3 no modo 20 fichas</strong>) e{' '}
                <strong className="text-[#FFF8EE]">+1 na derrota</strong>! São{' '}
                <strong>{FRANCHISE_ARTS.length} artes especiais</strong> por franquia que ativam em{' '}
                <strong className="text-[#FFF8EE]">todas as temporadas/OPs</strong> e{' '}
                <strong className="text-[#8CEAC2]">combam com o holograma de uso</strong> (5, 10,
                25, 50, 100)!
              </p>
            </div>

            {/* All 6 Rarity Tiers (1% -> 50%) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {RARITY_TIERS.map((tier) => (
                <div
                  key={tier.id}
                  className={`rounded-xl border px-3 py-2 flex items-center justify-between gap-2 ${tier.badgeClass}`}
                >
                  <span className="font-display font-bold text-xs">{tier.name}</span>
                  <span className="font-mono-tech font-extrabold text-sm">{tier.rateLabel}</span>
                </div>
              ))}
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  onOpenLootbox('open');
                }}
                className="te-btn inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-[#E04F2E] via-[#F28C28] to-[#E5A93B] text-[#171105] font-display font-extrabold text-xs sm:text-sm uppercase tracking-wider shadow-[0_10px_30px_rgba(229,169,59,0.28)] cursor-pointer"
              >
                <Gift className="w-4 h-4" />
                {account && account.lootboxes > 0
                  ? `Abrir Caixa Agora (${account.lootboxes})`
                  : 'Ver Caixa & Animação'}
              </button>

              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  onOpenLootbox('armory');
                }}
                className="te-btn inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#24201C] hover:bg-[#2F2A25] border border-[#F5EFE4]/16 text-[#F5EFE4] font-mono-tech text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                Minhas Artes ({account?.unlockedArts.length || 0}/{FRANCHISE_ARTS.length})
              </button>
            </div>
          </div>

          {/* Right: 1% Mythic Hunter x Hunter Spotlight + 2 Franchise Teasers + 23 Secrets */}
          <div className="lg:col-span-6 flex flex-col items-center gap-3.5">
            {/* Hero 1% Mythic Example: Hunter x Hunter */}
            <div className="flex flex-col items-center">
              <span className="mb-2.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gradient-to-r from-[#0A291D] via-[#1C4D36] to-[#2A2008] border border-[#34D399] text-[#FFE89E] font-mono-tech text-[10px] font-extrabold uppercase tracking-widest shadow-[0_0_24px_rgba(52,211,153,0.35)]">
                <Sparkles className="w-3 h-3 text-[#34D399]" />
                EXEMPLO 1% MÍTICA · HUNTER X HUNTER
              </span>
              <motion.div
                whileHover={{ scale: 1.03, rotate: -0.8 }}
                transition={{ type: 'spring', stiffness: 260, damping: 18 }}
              >
                <VinylSleeveCard
                  card={hxhShowcaseCard}
                  size="large"
                  artId="art-hunter-x-hunter"
                  masteryWins={previewComboWins}
                />
              </motion.div>

              {/* Interactive Combo Demo Toggle */}
              <div className="mt-3 flex items-center gap-1.5">
                <span className="font-mono-tech text-[9px] uppercase tracking-wider text-[#8F8579]">
                  Combar holograma:
                </span>
                {(
                  [
                    [0, 'Só Arte'],
                    [50, '✦ +Holo 50'],
                    [100, '👑 +Master 100'],
                  ] as const
                ).map(([wins, label]) => (
                  <button
                    key={wins}
                    type="button"
                    onClick={() => {
                      sfx.click();
                      setPreviewComboWins(wins);
                    }}
                    className={`px-2 py-0.5 rounded-md font-mono-tech text-[9px] font-bold border transition cursor-pointer ${
                      previewComboWins === wins
                        ? 'bg-[#34D399] text-[#071810] border-[#A7F3D0]'
                        : 'bg-[#191613] text-[#B7AD9F] border-[#F5EFE4]/15 hover:text-[#FFF8EE]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Subtle Secondary Franchise Teasers + Mystery Count (DON'T spoil the other 23!) */}
            <div className="grid grid-cols-3 gap-2.5 w-full max-w-[440px]">
              <div className="rounded-xl bg-[#0D1A2B] border border-[#FF5C8A]/50 p-2.5 text-center">
                <span className="font-mono-tech text-[9px] font-extrabold text-[#FF9EBA] block">
                  5% LENDÁRIA
                </span>
                <span className="font-display font-bold text-xs text-[#FFF8EE] block mt-0.5">
                  One Piece
                </span>
                <span className="font-mono-tech text-[9px] text-[#E8C57B] block">
                  Horizonte Dourado
                </span>
              </div>
              <div className="rounded-xl bg-[#131819] border border-[#B37BFF]/45 p-2.5 text-center">
                <span className="font-mono-tech text-[9px] font-extrabold text-[#DEC4FF] block">
                  10% ÉPICA
                </span>
                <span className="font-display font-bold text-xs text-[#FFF8EE] block mt-0.5">
                  Shingeki no Kyojin
                </span>
                <span className="font-mono-tech text-[9px] text-[#A7B6C2] block">
                  Muralha de Cinzas
                </span>
              </div>
              <div className="rounded-xl bg-[#110F0D] border border-dashed border-[#F5EFE4]/22 p-2.5 text-center flex flex-col items-center justify-center">
                <span className="font-mono-tech text-[9px] font-bold text-[#E5A93B] flex items-center gap-1">
                  <Lock className="w-2.5 h-2.5" /> +{hiddenSecretCount} OCULTAS
                </span>
                <span className="font-mono-tech text-[10px] text-[#8F8579] mt-0.5">
                  ??? Franquias
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="pt-4 border-t border-[#F5EFE4]/10 flex flex-wrap items-center justify-between gap-2 font-mono-tech text-[10px] text-[#7D746A]">
        <span>ANISON // ANIMELIST EDITION</span>
        <span>SEM LOGIN · SALAS ONLINE EM TEMPO REAL & MODO MESA</span>
      </footer>
    </div>
  );
};
