import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Disc3,
  Volume2,
  VolumeX,
  Home,
  Shuffle,
  Sparkles,
  Lock,
  ShieldAlert,
  FastForward,
  Clock,
  CheckCircle2,
  XCircle,
  Copy,
  Check,
  Wifi,
  AlertCircle,
  Hand,
} from 'lucide-react';
import rawCatalog from './data/catalog.json';
import type {
  AnimeCard,
  GameSettings,
  GameState,
  Player,
  SoloConfig,
  SoloLeaderboardEntry,
  SoloRunState,
} from './types/game';
import {
  buildUniformNonRepeatingDeck,
  clearGameState,
  DIFFICULTY_CONFIGS,
  filterCatalogByDifficulty,
  findSlotIndexForYear,
  getDifficultyBadgeText,
  getEffectiveOp1Only,
  getEffectiveRequireExactYear,
  getEffectiveStartingCoins,
  getEffectiveTrackLimitSec,
  loadGameState,
  resolveCardFlip,
  saveGameState,
  saveLocalRemainingShoe,
  shuffleDeck,
} from './utils/gameLogic';
import { sfx } from './utils/sfx';
import { resolveActiveFranchiseArt } from './utils/cardArts';
import { getEffectivePlayerColor } from './utils/vinylSkins';
import { LobbyScreen } from './components/LobbyScreen';
import { OnlineWaitingRoom } from './components/OnlineWaitingRoom';
import { SoloGameView } from './components/SoloGameView';
import { PlayerHudBar } from './components/PlayerHudBar';
import { VinylTurntable } from './components/VinylTurntable';
import { TimelineShelf } from './components/TimelineShelf';
import { CardInspectModal, RevealModal } from './components/RevealModal';
import { VictoryScreen } from './components/VictoryScreen';
import { CoinIcon } from './components/CoinBadge';
import { AnimeGuessInput, formatSpoilerFreeTitle } from './components/AnimeGuessInput';
import { AuthModal } from './components/AuthModal';
import { CatalogModal } from './components/CatalogModal';
import { LootboxModal } from './components/LootboxModal';
import { VinylShopModal } from './components/VinylShopModal';
import { getRoomCodeFromUrl, useOnlineRoom } from './hooks/useOnlineRoom';
import { useAuth } from './hooks/useAuth';

const CATALOG = rawCatalog as AnimeCard[];

const CHALLENGE_SECONDS = 10;
const BOUGHT_CARD_SECONDS = 20;
const HARD_TRACK_SECONDS = 20;

function formatTitleWithYear(title: string, year: number): string {
  return title.includes(`(${year})`) ? title : `${title} (${year})`;
}

export function App() {
  const initialInviteCode = useMemo(() => getRoomCodeFromUrl(), []);
  const auth = useAuth();
  const online = useOnlineRoom();

  const [showAuthModal, setShowAuthModal] = useState(false);
  const [showCatalogModal, setShowCatalogModal] = useState(false);
  const [showVinylShopModal, setShowVinylShopModal] = useState(false);
  const [lootboxModalTab, setLootboxModalTab] = useState<'open' | 'armory' | null>(null);
  const [localVictoryBoxesAwarded, setLocalVictoryBoxesAwarded] = useState<number>(0);
  const [localVictoryDidIWin, setLocalVictoryDidIWin] = useState<boolean>(true);
  const [localCustomMalDeck, setLocalCustomMalDeck] = useState<AnimeCard[]>([]);
  const [soloRun, setSoloRun] = useState<SoloRunState | null>(null);
  const [lastSoloConfig, setLastSoloConfig] = useState<SoloConfig | null>(null);
  const [soloStarting, setSoloStarting] = useState<boolean>(false);
  const [soloError, setSoloError] = useState<string | null>(null);
  const [soloLeaderboard, setSoloLeaderboard] = useState<SoloLeaderboardEntry[]>([]);
  const [yenDeltaFlash, setYenDeltaFlash] = useState<{ amount: number; key: number } | null>(null);
  const prevYenRef = useRef<number | null>(null);

  const [savedGame, setSavedGame] = useState<GameState | null>(() => loadGameState());
  const [localGame, setLocalGame] = useState<GameState>(() => ({
    screen: 'lobby',
    settings: { winTarget: 10, difficulty: 'medium', includeDropped: true, sfxEnabled: true },
    players: [],
    activePlayerIndex: 0,
    roundNumber: 1,
    deck: [],
    discardPile: [],
    phase: 'turn_start',
    currentCard: null,
    isBoughtCard: false,
    swappedThisTurn: false,
    animeGuessResult: 'pending',
    guessedAnimeLabel: null,
    selectedSlotIndex: null,
    exactYearGuess: null,
    challenges: [],
    resolution: null,
    winnerId: null,
  }));

  const [sfxEnabled, setSfxEnabled] = useState<boolean>(true);
  const [viewingPlayerIndex, setViewingPlayerIndex] = useState<number>(0);
  const [selectedChallengerId, setSelectedChallengerId] = useState<string | null>(null);
  const [localChallengeTimer, setLocalChallengeTimer] = useState<number>(CHALLENGE_SECONDS);
  const [localBoughtTimer, setLocalBoughtTimer] = useState<number>(BOUGHT_CARD_SECONDS);
  const [localHardTimer, setLocalHardTimer] = useState<number>(HARD_TRACK_SECONDS);
  const [onlineChallengeMsLeft, setOnlineChallengeMsLeft] = useState<number>(0);
  const [onlineBoughtSecLeft, setOnlineBoughtSecLeft] = useState<number>(BOUGHT_CARD_SECONDS);
  const [onlineHardSecLeft, setOnlineHardSecLeft] = useState<number>(HARD_TRACK_SECONDS);
  const [exactYearInput, setExactYearInput] = useState<string>('');
  const [copiedRoomLink, setCopiedRoomLink] = useState<boolean>(false);

  const [inspectCard, setInspectCard] = useState<{
    card: AnimeCard;
    ownerColor?: string;
    masteryWins?: number;
    artId?: string | null;
  } | null>(null);

  const [toast, setToast] = useState<{
    kind: 'correct' | 'wrong' | 'info' | 'error';
    title: string;
    subtitle?: string;
    key: number;
  } | null>(null);

  const lastTickSecRef = useRef<number>(-1);

  const catalogStats = useMemo(() => {
    const years = CATALOG.map((c) => c.year);
    const minYear = years.length ? Math.min(...years) : 1970;
    const maxYear = years.length ? Math.max(...years) : 2026;
    const uniqueAnimes = new Set(CATALOG.map((c) => c.malId)).size;
    return {
      total: CATALOG.length,
      uniqueAnimes,
      yearRange: [minYear, maxYear] as [number, number],
    };
  }, []);

  const isOnline = Boolean(online.room);

  const fetchSoloLeaderboard = useCallback(async () => {
    try {
      const res = await fetch('/api/solo/leaderboard');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.leaderboard)) setSoloLeaderboard(data.leaderboard);
      }
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    void fetchSoloLeaderboard();
  }, [fetchSoloLeaderboard]);

  const handleStartSoloGame = useCallback(
    async (config: SoloConfig) => {
      setSoloStarting(true);
      setSoloError(null);
      setLastSoloConfig(config);
      try {
        const headers: Record<string, string> = { 'Content-Type': 'application/json' };
        if (auth.token) headers.Authorization = `Bearer ${auth.token}`;
        const res = await fetch('/api/solo/start', {
          method: 'POST',
          headers,
          body: JSON.stringify(config),
        });
        const data = await res.json();
        if (!res.ok || !data.state) {
          setSoloError(data.error || 'Não foi possível iniciar o Solo Infinito.');
          return;
        }
        setSoloRun(data.state);
      } catch {
        setSoloError('Falha de rede ao iniciar o Solo Infinito.');
      } finally {
        setSoloStarting(false);
      }
    },
    [auth.token]
  );

  // Merge static catalog + any extra MAL anime titles so autocomplete finds every anime in custom MAL lists
  const guessCatalog = useMemo(() => {
    const includeDropped = isOnline
      ? online.room?.settings.includeDropped !== false
      : localGame.settings.includeDropped !== false;
    const base = includeDropped
      ? CATALOG
      : CATALOG.filter((c) => c.myStatus !== 'Dropped');
    const extras: AnimeCard[] = [];
    const seenMal = new Set(base.map((c) => c.malId));
    if (isOnline && online.room?.extraGuessCatalog?.length) {
      for (const opt of online.room.extraGuessCatalog) {
        if (seenMal.has(opt.malId)) continue;
        seenMal.add(opt.malId);
        extras.push({
          id: opt.id,
          malId: opt.malId,
          franchiseKey: opt.franchiseKey,
          catalogCode: `MAL-${opt.malId}`,
          title: opt.title,
          titleEnglish: opt.titleEnglish,
          titleNative: opt.titleNative,
          year: 0,
          season: null,
          themeSlug: 'OP1',
          songTitle: '',
          artists: [],
          audioUrl: '',
          videoUrl: null,
          coverUrl: null,
          accentColor: null,
          myStatus: 'MAL',
          myScore: 0,
          type: 'TV',
          genres: [],
        });
      }
    } else if (!isOnline && localCustomMalDeck.length > 0) {
      for (const c of localCustomMalDeck) {
        if (seenMal.has(c.malId)) continue;
        seenMal.add(c.malId);
        extras.push(c);
      }
    }
    return extras.length > 0 ? [...base, ...extras] : base;
  }, [
    isOnline,
    online.room?.settings.includeDropped,
    online.room?.extraGuessCatalog,
    localGame.settings.includeDropped,
    localCustomMalDeck,
  ]);

  // Keep SFX synced
  useEffect(() => {
    sfx.enabled = sfxEnabled;
  }, [sfxEnabled]);

  // Self-heal room account linkage if player has a valid auth token but room player lacks accountId
  useEffect(() => {
    if (!online.room || !online.myPlayerId || !auth.token) return;
    const me = online.room.players.find((p) => p.id === online.myPlayerId);
    if (me && !me.accountId) {
      online.sendAction({ type: 'SYNC_AUTH', authToken: auth.token });
    }
  }, [online.room, online.myPlayerId, auth.token, online.sendAction]);

  // Track live Yen gains during matches to display crisp +¥ floating pop-ups!
  useEffect(() => {
    const curYen = auth.account?.yen;
    if (typeof curYen !== 'number') {
      prevYenRef.current = null;
      return;
    }
    if (prevYenRef.current !== null && curYen > prevYenRef.current) {
      const diff = curYen - prevYenRef.current;
      setYenDeltaFlash({ amount: diff, key: Date.now() });
    }
    prevYenRef.current = curYen;
  }, [auth.account?.yen]);

  useEffect(() => {
    if (!yenDeltaFlash) return;
    const id = window.setTimeout(() => setYenDeltaFlash(null), 2200);
    return () => window.clearTimeout(id);
  }, [yenDeltaFlash]);

  // Auto-dismiss floating toast
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(id);
  }, [toast]);

  // Surface server errors cleanly as toast when inside a room
  useEffect(() => {
    if (!online.errorMessage || !online.room) return;
    sfx.fail();
    setToast({
      kind: 'error',
      title: 'Atenção!',
      subtitle: online.errorMessage,
      key: Date.now(),
    });
    online.clearError();
  }, [online.errorMessage, online.room, online.clearError]);

  // React to server room events with crisp SFX & toasts
  useEffect(() => {
    const ev = online.lastEvent;
    if (!ev) return;

    if (ev.kind === 'GUESS_FEEDBACK' && ev.status) {
      if (ev.status === 'correct') {
        sfx.coin();
        auth.refreshProfile();
        setToast({
          kind: 'correct',
          title: `${ev.playerName || 'Jogador'} ACERTOU O ANIME! +1 MOEDA`,
          subtitle: `Cravou “${ev.label || ''}”`,
          key: ev._seq,
        });
      } else {
        sfx.fail();
        setToast({
          kind: 'wrong',
          title: `${ev.playerName || 'Jogador'} ERROU O ANIME!`,
          subtitle: `Não era “${ev.label || ''}” · Nome segue oculto`,
          key: ev._seq,
        });
      }
    } else if (ev.kind === 'CHALLENGE_OPENED') {
      sfx.challenge();
      setToast({
        kind: 'info',
        title: '10 SEGUNDOS PARA DUVIDAR!',
        subtitle: `Clique em um espaço dourado na estante de ${ev.activePlayerName || ''} para apostar 1 moeda.`,
        key: ev._seq,
      });
    } else if (ev.kind === 'CHALLENGE_PLACED') {
      sfx.coin();
      setToast({
        kind: 'info',
        title: `🪙 ${ev.playerName || 'Alguém'} DUVIDOU!`,
        subtitle: 'Moeda travada na estante!',
        key: ev._seq,
      });
    } else if (ev.kind === 'MASTERY_UPDATED') {
      auth.refreshProfile();
    } else if (ev.kind === 'SONG_SWAPPED') {
      sfx.needleDrop();
      setToast({
        kind: 'info',
        title: `${ev.playerName || 'Jogador'} trocou a música (-1 moeda)`,
        key: ev._seq,
      });
    }
  }, [online.lastEvent]);

  // Persist local match state automatically
  useEffect(() => {
    if (isOnline) return;
    if (localGame.screen === 'playing') {
      saveGameState(localGame);
      setSavedGame(localGame);
    } else if (localGame.screen === 'victory') {
      clearGameState();
      setSavedGame(null);
    }
  }, [localGame, isOnline]);

  // Active view state snap (always snap back to active player when phase/turn shifts!)
  const activePlayerIndexUnified = isOnline
    ? online.room!.activePlayerIndex
    : localGame.activePlayerIndex;
  const phaseUnified = isOnline ? online.room!.phase : localGame.phase;
  const screenUnified = isOnline ? online.room!.screen : localGame.screen;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [screenUnified]);

  useEffect(() => {
    if (screenUnified === 'playing') {
      setViewingPlayerIndex(activePlayerIndexUnified);
    }
  }, [screenUnified, activePlayerIndexUnified, phaseUnified]);

  // Smooth synced 10-second Challenge Timer & 20-second Bought-Card Timer for Online Rooms
  useEffect(() => {
    if (!isOnline || !online.room || online.room.screen !== 'playing') return;

    const challengeEndsAt = online.room.challengeEndsAt;
    const boughtEndsAt = online.room.boughtEndsAt;
    const trackEndsAt = online.room.trackEndsAt;
    const phase = online.room.phase;

    if (
      (phase === 'guess_anime' || phase === 'position_card') &&
      !online.room.isBoughtCard &&
      trackEndsAt
    ) {
      lastTickSecRef.current = -1;
      const update = () => {
        const leftSec = Math.max(
          0,
          Math.ceil((trackEndsAt - (Date.now() + online.clockOffsetMs)) / 1000)
        );
        setOnlineHardSecLeft(leftSec);
        if (leftSec > 0 && leftSec <= 5 && leftSec !== lastTickSecRef.current) {
          lastTickSecRef.current = leftSec;
          sfx.tick();
        }
      };
      update();
      const id = window.setInterval(update, 150);
      return () => window.clearInterval(id);
    }

    if (phase === 'challenge_window' && challengeEndsAt) {
      lastTickSecRef.current = -1;
      const update = () => {
        const left = Math.max(0, challengeEndsAt - (Date.now() + online.clockOffsetMs));
        setOnlineChallengeMsLeft(left);
        const ceilSec = Math.ceil(left / 1000);
        if (ceilSec > 0 && ceilSec <= 3 && ceilSec !== lastTickSecRef.current) {
          lastTickSecRef.current = ceilSec;
          sfx.tick();
        }
      };
      update();
      const id = window.setInterval(update, 60);
      return () => window.clearInterval(id);
    }

    if (phase === 'position_card' && online.room.isBoughtCard && boughtEndsAt) {
      lastTickSecRef.current = -1;
      const update = () => {
        const leftSec = Math.max(
          0,
          Math.ceil((boughtEndsAt - (Date.now() + online.clockOffsetMs)) / 1000)
        );
        setOnlineBoughtSecLeft(leftSec);
        if (leftSec > 0 && leftSec <= 5 && leftSec !== lastTickSecRef.current) {
          lastTickSecRef.current = leftSec;
          sfx.tick();
        }
      };
      update();
      const id = window.setInterval(update, 150);
      return () => window.clearInterval(id);
    }
  }, [
    isOnline,
    online.room?.screen,
    online.room?.phase,
    online.room?.challengeEndsAt,
    online.room?.boughtEndsAt,
    online.room?.trackEndsAt,
    online.room?.isBoughtCard,
    online.clockOffsetMs,
  ]);

  // Reset exact-year input whenever the active card changes
  const currentCardIdUnified = isOnline ? online.room?.currentCard?.id : localGame.currentCard?.id;
  useEffect(() => {
    setExactYearInput('');
  }, [currentCardIdUnified]);

  // --- LOCAL MODE HELPERS ---
  const drawNextCardLocal = (
    deck: AnimeCard[],
    discardPile: AnimeCard[]
  ): { card: AnimeCard | null; nextDeck: AnimeCard[]; nextDiscard: AnimeCard[] } => {
    let workingDeck = [...deck];
    let workingDiscard = [...discardPile];
    if (workingDeck.length === 0 && workingDiscard.length > 0) {
      workingDeck = shuffleDeck(workingDiscard);
      workingDiscard = [];
    }
    if (workingDeck.length === 0) {
      return { card: null, nextDeck: [], nextDiscard: workingDiscard };
    }
    const [card, ...rest] = workingDeck;
    saveLocalRemainingShoe(rest);
    return { card, nextDeck: rest, nextDiscard: workingDiscard };
  };

  const handleStartLocalGame = (
    drafts: { name: string; color: string }[],
    settings: GameSettings,
    customMalDeck?: AnimeCard[]
  ) => {
    const diff = settings.difficulty || 'medium';
    const op1Only = getEffectiveOp1Only(settings);
    let shuffled: AnimeCard[];
    if (diff === 'mal') {
      const rawPool = customMalDeck && customMalDeck.length > 0 ? customMalDeck : localCustomMalDeck;
      if (customMalDeck && customMalDeck.length > 0) {
        setLocalCustomMalDeck(customMalDeck);
      }
      const malPool = op1Only ? rawPool.filter((c) => c.themeSlug === 'OP1') : rawPool;
      shuffled = shuffleDeck(malPool);
    } else {
      const filteredPool = filterCatalogByDifficulty(CATALOG, diff, op1Only);
      shuffled = buildUniformNonRepeatingDeck(filteredPool);
    }
    const startingCoins = getEffectiveStartingCoins(settings);

    const players: Player[] = drafts.map((d, idx) => {
      const starterCard = shuffled[idx];
      const isLoggedUser =
        auth.account &&
        (idx === 0 || d.name.trim().toLowerCase() === auth.account.username.toLowerCase());
      return {
        id: `p-${idx + 1}`,
        accountId: isLoggedUser ? auth.account!.id : null,
        mastery: isLoggedUser ? { ...auth.account!.mastery } : {},
        unlockedArts: isLoggedUser ? [...auth.account!.unlockedArts] : [],
        disabledArts: isLoggedUser ? [...auth.account!.disabledArts] : [],
        equippedVinylId: isLoggedUser ? auth.account!.equippedVinylId : null,
        name: d.name,
        color: d.color,
        coins: startingCoins,
        timeline: starterCard ? [starterCard] : [],
      };
    });

    setLocalVictoryBoxesAwarded(0);
    setLocalVictoryDidIWin(true);

    const remaining = shuffled.slice(drafts.length);
    if (diff !== 'mal') {
      saveLocalRemainingShoe(remaining);
    }

    setSelectedChallengerId(null);
    setViewingPlayerIndex(0);
    setLocalGame({
      screen: 'playing',
      settings: { ...settings, difficulty: diff },
      players,
      activePlayerIndex: 0,
      roundNumber: 1,
      deck: shuffled.slice(drafts.length),
      discardPile: [],
      phase: 'turn_start',
      currentCard: null,
      isBoughtCard: false,
      swappedThisTurn: false,
      animeGuessResult: 'pending',
      guessedAnimeLabel: null,
      selectedSlotIndex: null,
      exactYearGuess: null,
      challenges: [],
      resolution: null,
      winnerId: null,
    });
  };

  const triggerLocalReveal = useCallback(() => {
    setSelectedChallengerId(null);
    setLocalGame((prev) => {
      if (!prev.currentCard || prev.selectedSlotIndex === null) return prev;
      const { updatedPlayers, resolution, cardDiscarded } = resolveCardFlip(
        prev.players,
        prev.activePlayerIndex,
        prev.selectedSlotIndex,
        prev.currentCard,
        prev.challenges,
        prev.isBoughtCard,
        {
          requireExactYear: getEffectiveRequireExactYear(prev.settings),
          exactYearGuess: prev.exactYearGuess,
        }
      );
      const winner = updatedPlayers.find((p) => p.timeline.length >= prev.settings.winTarget);

      // Immediately update catalog mastery whenever logged-in player places/steals a card!
      const placedCardId = prev.currentCard.id;
      const cardWinnerIdx = resolution.cardWinnerId
        ? updatedPlayers.findIndex((p) => p.id === resolution.cardWinnerId)
        : -1;
      if (
        cardWinnerIdx !== -1 &&
        auth.account &&
        updatedPlayers[cardWinnerIdx].accountId === auth.account.id
      ) {
        const curWins = updatedPlayers[cardWinnerIdx].mastery?.[placedCardId] || 0;
        updatedPlayers[cardWinnerIdx] = {
          ...updatedPlayers[cardWinnerIdx],
          mastery: {
            ...(updatedPlayers[cardWinnerIdx].mastery || {}),
            [placedCardId]: curWins + 1,
          },
        };
        auth.recordLocalCard(placedCardId, resolution.outcome === 'challenger_won');
      }

      // Grant Lootboxes (+2 win 10/15, +3 win 20, +1 defeat) & end-of-match Yen!
      if (winner && auth.account) {
        const loggedPlayer = updatedPlayers.find((p) => p.accountId === auth.account!.id);
        if (loggedPlayer) {
          const iWonLocal = winner.id === loggedPlayer.id;
          setLocalVictoryDidIWin(iWonLocal);
          auth
            .recordLocalVictory(loggedPlayer.coins, prev.settings.winTarget, iWonLocal)
            .then((res) => {
              setLocalVictoryBoxesAwarded(res.boxes);
            });
        }
      }
      return {
        ...prev,
        players: updatedPlayers,
        discardPile: cardDiscarded ? [...prev.discardPile, prev.currentCard] : prev.discardPile,
        resolution,
        winnerId: winner ? winner.id : null,
        phase: 'reveal',
      };
    });
  }, []);

  const handleLocalTimeout = useCallback(() => {
    sfx.fail();
    setLocalGame((prev) => {
      if (prev.phase !== 'guess_anime' && prev.phase !== 'position_card') return prev;
      if (!prev.currentCard) return prev;
      return {
        ...prev,
        discardPile: [...prev.discardPile, prev.currentCard],
        resolution: {
          outcome: 'timeout',
          cardWinnerId: null,
          activeWasRight: false,
          validSlotIndices: [],
          coinsAwardedToId: null,
          coinsAwardedAmount: 0,
          coinsBurned: 0,
          summary: 'TEMPO ESGOTADO — PERDEU A VEZ!',
          detail: `${formatTitleWithYear(
            prev.currentCard.title,
            prev.currentCard.year
          )} não foi posicionada a tempo e foi descartada.`,
        },
        phase: 'timeout',
      };
    });
  }, []);

  // Local 10s challenge countdown
  useEffect(() => {
    if (isOnline || localGame.screen !== 'playing' || localGame.phase !== 'challenge_window') return;
    if (localChallengeTimer <= 0) {
      triggerLocalReveal();
      return;
    }
    const id = window.setTimeout(() => {
      const next = localChallengeTimer - 1;
      if (next > 0 && next <= 3) sfx.tick();
      setLocalChallengeTimer(next);
    }, 1000);
    return () => window.clearTimeout(id);
  }, [isOnline, localGame.screen, localGame.phase, localChallengeTimer, triggerLocalReveal]);

  // Local 20s bought-card countdown
  useEffect(() => {
    if (
      isOnline ||
      localGame.screen !== 'playing' ||
      !localGame.isBoughtCard ||
      localGame.phase !== 'position_card'
    ) {
      return;
    }
    if (localBoughtTimer <= 0) {
      handleLocalTimeout();
      return;
    }
    const id = window.setTimeout(() => {
      const next = localBoughtTimer - 1;
      if (next > 0 && next <= 5) sfx.tick();
      setLocalBoughtTimer(next);
    }, 1000);
    return () => window.clearTimeout(id);
  }, [isOnline, localGame.screen, localGame.isBoughtCard, localGame.phase, localBoughtTimer, handleLocalTimeout]);

  // Local timed track countdown (Hard 20s or MAL custom 15s / 20s / 30s)
  const localTrackLimitSec = getEffectiveTrackLimitSec(localGame.settings);
  useEffect(() => {
    if (
      isOnline ||
      localGame.screen !== 'playing' ||
      !localTrackLimitSec ||
      localGame.isBoughtCard ||
      (localGame.phase !== 'guess_anime' && localGame.phase !== 'position_card')
    ) {
      return;
    }
    if (localHardTimer <= 0) {
      handleLocalTimeout();
      return;
    }
    const id = window.setTimeout(() => {
      const next = localHardTimer - 1;
      if (next > 0 && next <= 5) sfx.tick();
      setLocalHardTimer(next);
    }, 1000);
    return () => window.clearTimeout(id);
  }, [
    isOnline,
    localGame.screen,
    localTrackLimitSec,
    localGame.isBoughtCard,
    localGame.phase,
    localHardTimer,
    handleLocalTimeout,
  ]);

  // --- UNIFIED ACTION DISPATCHERS (Online sends WS, Local mutates state) ---
  const handleDrawMysteryCard = () => {
    sfx.needleDrop();
    if (isOnline) {
      online.sendAction({ type: 'DRAW_MYSTERY_CARD' });
      return;
    }
    setSelectedChallengerId(null);
    setLocalHardTimer(getEffectiveTrackLimitSec(localGame.settings) || HARD_TRACK_SECONDS);
    setExactYearInput('');
    setLocalGame((prev) => {
      const { card, nextDeck, nextDiscard } = drawNextCardLocal(prev.deck, prev.discardPile);
      if (!card) return prev;
      return {
        ...prev,
        deck: nextDeck,
        discardPile: nextDiscard,
        currentCard: card,
        isBoughtCard: false,
        swappedThisTurn: false,
        animeGuessResult: 'pending',
        guessedAnimeLabel: null,
        selectedSlotIndex: null,
        exactYearGuess: null,
        challenges: [],
        resolution: null,
        phase: 'guess_anime',
      };
    });
  };

  const handleBuyRevealedCard = () => {
    sfx.coin();
    if (isOnline) {
      online.sendAction({ type: 'BUY_REVEALED_CARD' });
      return;
    }
    const active = localGame.players[localGame.activePlayerIndex];
    if (!active || active.coins < 3) return;
    setSelectedChallengerId(null);
    setLocalBoughtTimer(BOUGHT_CARD_SECONDS);
    setLocalGame((prev) => {
      const { card, nextDeck, nextDiscard } = drawNextCardLocal(prev.deck, prev.discardPile);
      if (!card) return prev;
      const updatedPlayers = prev.players.map((p, idx) =>
        idx === prev.activePlayerIndex ? { ...p, coins: Math.max(0, p.coins - 3) } : p
      );
      return {
        ...prev,
        players: updatedPlayers,
        deck: nextDeck,
        discardPile: nextDiscard,
        currentCard: card,
        isBoughtCard: true,
        swappedThisTurn: true,
        animeGuessResult: 'skipped',
        guessedAnimeLabel: null,
        selectedSlotIndex: null,
        challenges: [],
        resolution: null,
        phase: 'position_card',
      };
    });
  };

  const handleSwapSong = () => {
    sfx.coin();
    if (isOnline) {
      online.sendAction({ type: 'SWAP_SONG' });
      return;
    }
    const active = localGame.players[localGame.activePlayerIndex];
    if (!active || active.coins < 1 || localGame.swappedThisTurn || localGame.isBoughtCard) return;
    setLocalHardTimer(getEffectiveTrackLimitSec(localGame.settings) || HARD_TRACK_SECONDS);
    setExactYearInput('');
    setLocalGame((prev) => {
      const baseDiscard = prev.currentCard
        ? [...prev.discardPile, prev.currentCard]
        : [...prev.discardPile];
      const { card, nextDeck, nextDiscard } = drawNextCardLocal(prev.deck, baseDiscard);
      if (!card) return prev;
      const updatedPlayers = prev.players.map((p, idx) =>
        idx === prev.activePlayerIndex ? { ...p, coins: Math.max(0, p.coins - 1) } : p
      );
      return {
        ...prev,
        players: updatedPlayers,
        deck: nextDeck,
        discardPile: nextDiscard,
        currentCard: card,
        swappedThisTurn: true,
        animeGuessResult: 'pending',
        guessedAnimeLabel: null,
        selectedSlotIndex: null,
        exactYearGuess: null,
        phase: 'guess_anime',
      };
    });
  };

  const handleFreeSwapBrokenTrack = () => {
    sfx.click();
    if (isOnline) {
      online.sendAction({ type: 'FREE_SWAP_BROKEN_TRACK' });
      return;
    }
    setLocalHardTimer(getEffectiveTrackLimitSec(localGame.settings) || HARD_TRACK_SECONDS);
    setExactYearInput('');
    setLocalGame((prev) => {
      const baseDiscard = prev.currentCard
        ? [...prev.discardPile, prev.currentCard]
        : [...prev.discardPile];
      const { card, nextDeck, nextDiscard } = drawNextCardLocal(prev.deck, baseDiscard);
      if (!card) return prev;
      return {
        ...prev,
        deck: nextDeck,
        discardPile: nextDiscard,
        currentCard: card,
        selectedSlotIndex: null,
        exactYearGuess: null,
        animeGuessResult: 'pending',
        guessedAnimeLabel: null,
        phase: 'guess_anime',
      };
    });
  };

  const handleSubmitAnimeGuess = (guessedCard: AnimeCard) => {
    const label = formatSpoilerFreeTitle(guessedCard);
    if (isOnline) {
      online.sendAction({
        type: 'SUBMIT_ANIME_GUESS',
        guessedCardId: guessedCard.id,
        guessedMalId: guessedCard.malId,
        guessedLabel: label,
      });
      return;
    }
    if (!localGame.currentCard) return;
    const isCorrect = guessedCard.malId === localGame.currentCard.malId;
    if (isCorrect) {
      sfx.coin();
      const activeLocal = localGame.players[localGame.activePlayerIndex];
      if (auth.account && activeLocal?.accountId === auth.account.id) {
        auth.recordLocalGuess();
      }
      setToast({
        kind: 'correct',
        title: 'ACERTOU O ANIME! +1 MOEDA',
        subtitle: `Cravou “${label}”`,
        key: Date.now(),
      });
    } else {
      sfx.fail();
      setToast({
        kind: 'wrong',
        title: 'ERROU O ANIME!',
        subtitle: `Não era “${label}” · Posicione na estante`,
        key: Date.now(),
      });
    }
    setLocalGame((prev) => ({
      ...prev,
      players: isCorrect
        ? prev.players.map((p, idx) =>
            idx === prev.activePlayerIndex ? { ...p, coins: p.coins + 1 } : p
          )
        : prev.players,
      animeGuessResult: isCorrect ? 'correct' : 'wrong',
      guessedAnimeLabel: label,
      phase: 'position_card',
    }));
  };

  const handleSkipAnimeGuess = () => {
    if (isOnline) {
      online.sendAction({ type: 'SKIP_ANIME_GUESS' });
      return;
    }
    setLocalGame((prev) => ({
      ...prev,
      animeGuessResult: 'skipped',
      guessedAnimeLabel: null,
      phase: 'position_card',
    }));
  };

  const handleSelectSlot = (slotIndex: number) => {
    if (isOnline) {
      online.sendAction({ type: 'PREVIEW_SLOT', slotIndex });
      return;
    }
    setLocalGame((prev) => ({ ...prev, selectedSlotIndex: slotIndex }));
  };

  const handleExactYearInputChange = (rawVal: string) => {
    const cleaned = rawVal.replace(/\D/g, '').slice(0, 4);
    setExactYearInput(cleaned);
    const parsed = cleaned.length === 4 ? Number(cleaned) : null;
    const validYear = parsed !== null && parsed >= 1960 && parsed <= 2030 ? parsed : null;
    if (isOnline) {
      online.sendAction({ type: 'SET_EXACT_YEAR', year: validYear });
      return;
    }
    setLocalGame((prev) => {
      const active = prev.players[prev.activePlayerIndex];
      return {
        ...prev,
        exactYearGuess: validYear,
        selectedSlotIndex:
          validYear !== null && active
            ? findSlotIndexForYear(active.timeline, validYear)
            : prev.selectedSlotIndex,
      };
    });
  };

  const handleConfirmPosition = () => {
    sfx.click();
    if (isOnline) {
      online.sendAction({ type: 'CONFIRM_POSITION' });
      return;
    }
    if (localGame.selectedSlotIndex === null || !localGame.currentCard) return;
    if (localGame.isBoughtCard || localGame.players.length <= 1) {
      triggerLocalReveal();
      return;
    }
    setLocalChallengeTimer(CHALLENGE_SECONDS);
    setSelectedChallengerId(null);
    setLocalGame((prev) => ({ ...prev, phase: 'challenge_window' }));
  };

  const handleSongEnded = useCallback(() => {
    if (isOnline) {
      online.sendAction({ type: 'SONG_ENDED' });
      return;
    }
    handleLocalTimeout();
  }, [isOnline, online.sendAction, handleLocalTimeout]);

  const handlePlaceChallengeAtSlot = (slotIndex: number) => {
    if (isOnline) {
      online.sendAction({ type: 'PLACE_CHALLENGE', slotIndex });
      return;
    }
    if (!selectedChallengerId) return;
    setLocalGame((prev) => {
      if (prev.phase !== 'challenge_window') return prev;
      if (prev.selectedSlotIndex === slotIndex) return prev;
      if (prev.challenges.some((c) => c.slotIndex === slotIndex)) return prev;
      if (prev.challenges.some((c) => c.playerId === selectedChallengerId)) return prev;
      const challenger = prev.players.find((p) => p.id === selectedChallengerId);
      if (!challenger || challenger.coins < 1) return prev;
      return {
        ...prev,
        players: prev.players.map((p) =>
          p.id === selectedChallengerId ? { ...p, coins: p.coins - 1 } : p
        ),
        challenges: [
          ...prev.challenges,
          { playerId: selectedChallengerId, slotIndex, timestamp: Date.now() },
        ],
      };
    });
    setSelectedChallengerId(null);
  };

  const handleNextTurn = () => {
    if (isOnline) {
      online.sendAction({ type: 'NEXT_TURN' });
      return;
    }
    setSelectedChallengerId(null);
    setLocalGame((prev) => {
      if (prev.winnerId) {
        return { ...prev, screen: 'victory' };
      }
      const nextIdx = (prev.activePlayerIndex + 1) % prev.players.length;
      const nextRound = nextIdx === 0 ? prev.roundNumber + 1 : prev.roundNumber;
      return {
        ...prev,
        activePlayerIndex: nextIdx,
        roundNumber: nextRound,
        phase: 'turn_start',
        currentCard: null,
        isBoughtCard: false,
        swappedThisTurn: false,
        animeGuessResult: 'pending',
        guessedAnimeLabel: null,
        selectedSlotIndex: null,
        challenges: [],
        resolution: null,
      };
    });
  };

  // --- SCREEN ROUTING ---
  // 1. Online Waiting Room
  if (isOnline && online.room && online.room.screen === 'waiting' && online.myPlayerId) {
    return (
      <OnlineWaitingRoom
        room={online.room}
        myPlayerId={online.myPlayerId}
        catalog={CATALOG}
        unlockedVinyls={auth.account?.unlockedVinyls || []}
        equippedVinylId={auth.account?.equippedVinylId || null}
        onEquipVinyl={(vId) => {
          auth.equipVinyl(vId);
        }}
        onUpdateProfile={(data) => online.sendAction({ type: 'UPDATE_PROFILE', ...data })}
        onUpdateSettings={(data) => online.sendAction({ type: 'UPDATE_SETTINGS', ...data })}
        onStartGame={() => online.sendAction({ type: 'START_GAME' })}
        onLeaveRoom={online.leaveRoom}
      />
    );
  }

  // 1.5 Solo Infinito (Survival / Endless)
  if (!isOnline && soloRun) {
    return (
      <>
        <SoloGameView
          run={soloRun}
          account={auth.account}
          authToken={auth.token}
          sfxEnabled={sfxEnabled}
          onToggleSfx={() => setSfxEnabled((v) => !v)}
          onUpdateRun={(next) => {
            setSoloRun(next);
            if (next.status !== 'playing') {
              void fetchSoloLeaderboard();
            }
          }}
          onRefreshAccount={() => auth.refreshProfile()}
          onRestart={() => {
            if (lastSoloConfig) {
              void handleStartSoloGame(lastSoloConfig);
            }
          }}
          onExitToLobby={() => {
            setSoloRun(null);
            void fetchSoloLeaderboard();
            auth.refreshProfile();
          }}
          onOpenLootbox={() => {
            auth.refreshProfile();
            setLootboxModalTab('open');
          }}
          onInspectCard={(card, masteryWins, ownerColor, artId) =>
            setInspectCard({ card, masteryWins, ownerColor, artId })
          }
        />
        {lootboxModalTab && (
          <LootboxModal
            account={auth.account}
            catalog={CATALOG}
            initialTab={lootboxModalTab}
            onOpenAuth={() => {
              setLootboxModalTab(null);
              setShowAuthModal(true);
            }}
            onOpenLootbox={auth.openLootbox}
            onToggleFranchiseArt={auth.toggleFranchiseArt}
            onClose={() => setLootboxModalTab(null)}
          />
        )}
        {inspectCard && (
          <CardInspectModal
            card={inspectCard.card}
            ownerColor={inspectCard.ownerColor}
            masteryWins={inspectCard.masteryWins}
            artId={inspectCard.artId}
            onClose={() => setInspectCard(null)}
          />
        )}
      </>
    );
  }

  // 2. Lobby (neither in online room nor playing local)
  if (!isOnline && localGame.screen === 'lobby') {
    return (
      <>
        <LobbyScreen
          totalCatalogCount={catalogStats.total}
          uniqueAnimeCount={catalogStats.uniqueAnimes}
          yearRange={catalogStats.yearRange}
          catalog={CATALOG}
          account={auth.account}
          savedGame={savedGame}
          initialInviteCode={initialInviteCode}
          onlineStatus={online.status}
          onlineError={online.errorMessage}
          onClearOnlineError={online.clearError}
          onOpenAuth={() => setShowAuthModal(true)}
          onLogout={auth.logout}
          onOpenCatalog={() => {
            auth.refreshProfile();
            setShowCatalogModal(true);
          }}
          onOpenLootbox={(tab = 'open') => {
            auth.refreshProfile();
            setLootboxModalTab(tab);
          }}
          onOpenVinylShop={() => {
            auth.refreshProfile();
            setShowVinylShopModal(true);
          }}
          onCreateOnlineRoom={(opts) =>
            online.createRoom({ ...opts, authToken: auth.token })
          }
          onJoinOnlineRoom={(opts) =>
            online.joinRoom({ ...opts, authToken: auth.token })
          }
          onStartLocalGame={handleStartLocalGame}
          onStartSoloGame={(cfg) => void handleStartSoloGame(cfg)}
          soloStarting={soloStarting}
          soloError={soloError}
          soloLeaderboard={soloLeaderboard}
          onResumeGame={() => {
            if (!savedGame) return;
            setLocalGame(savedGame);
            setViewingPlayerIndex(savedGame.activePlayerIndex);
          }}
          onDiscardSavedGame={() => {
            clearGameState();
            setSavedGame(null);
          }}
        />
        {showAuthModal && (
          <AuthModal
            onLogin={auth.login}
            onRegister={auth.register}
            onClose={() => setShowAuthModal(false)}
          />
        )}
        {showCatalogModal && (
          <CatalogModal
            catalog={CATALOG}
            account={auth.account}
            onClose={() => setShowCatalogModal(false)}
            onOpenAuth={() => {
              setShowCatalogModal(false);
              setShowAuthModal(true);
            }}
            onInspectCard={(card, masteryWins, ownerColor) =>
              setInspectCard({
                card,
                masteryWins,
                ownerColor,
                artId: auth.account
                  ? resolveActiveFranchiseArt(
                      card.franchiseKey,
                      auth.account.unlockedArts,
                      auth.account.disabledArts
                    )?.id
                  : null,
              })
            }
          />
        )}
        {lootboxModalTab && (
          <LootboxModal
            account={auth.account}
            catalog={CATALOG}
            initialTab={lootboxModalTab}
            onOpenAuth={() => {
              setLootboxModalTab(null);
              setShowAuthModal(true);
            }}
            onOpenLootbox={auth.openLootbox}
            onToggleFranchiseArt={auth.toggleFranchiseArt}
            onClose={() => setLootboxModalTab(null)}
          />
        )}
        {showVinylShopModal && (
          <VinylShopModal
            account={auth.account}
            onOpenAuth={() => {
              setShowVinylShopModal(false);
              setShowAuthModal(true);
            }}
            onBuyVinyl={auth.buyVinyl}
            onEquipVinyl={auth.equipVinyl}
            onClose={() => setShowVinylShopModal(false)}
          />
        )}
        {inspectCard && (
          <CardInspectModal
            card={inspectCard.card}
            ownerColor={inspectCard.ownerColor}
            masteryWins={inspectCard.masteryWins}
            artId={inspectCard.artId}
            onClose={() => setInspectCard(null)}
          />
        )}
      </>
    );
  }

  // 3. Victory Screen (Online or Local)
  if (isOnline && online.room && online.room.screen === 'victory' && online.room.winnerId) {
    const isHost = online.room.hostId === online.myPlayerId;
    const iWon = online.room.winnerId === online.myPlayerId;
    const myOnlineBoxes = auth.account
      ? iWon
        ? online.room.victoryWinnerBoxes || (online.room.settings.winTarget >= 20 ? 3 : 2)
        : online.room.victoryLoserBoxes || 1
      : 0;
    return (
      <>
        <VictoryScreen
          players={online.room.players}
          winnerId={online.room.winnerId}
          isOnline
          isHost={isHost}
          lootboxAwarded={Boolean(online.room.victoryLootboxAwarded)}
          myBoxesAwarded={myOnlineBoxes}
          didIWin={iWon}
          onOpenLootbox={
            auth.account
              ? () => {
                  auth.refreshProfile();
                  setLootboxModalTab('open');
                }
              : undefined
          }
          onOpenCatalog={() => {
            auth.refreshProfile();
            setShowCatalogModal(true);
          }}
          onRematch={() => online.sendAction({ type: 'REMATCH' })}
          onBackToLobby={online.leaveRoom}
        />
        {showCatalogModal && (
          <CatalogModal
            catalog={CATALOG}
            account={auth.account}
            onClose={() => setShowCatalogModal(false)}
            onOpenAuth={() => {
              setShowCatalogModal(false);
              setShowAuthModal(true);
            }}
            onInspectCard={(card, masteryWins, ownerColor) =>
              setInspectCard({
                card,
                masteryWins,
                ownerColor,
                artId: auth.account
                  ? resolveActiveFranchiseArt(
                      card.franchiseKey,
                      auth.account.unlockedArts,
                      auth.account.disabledArts
                    )?.id
                  : null,
              })
            }
          />
        )}
        {lootboxModalTab && (
          <LootboxModal
            account={auth.account}
            catalog={CATALOG}
            initialTab={lootboxModalTab}
            onOpenAuth={() => {
              setLootboxModalTab(null);
              setShowAuthModal(true);
            }}
            onOpenLootbox={auth.openLootbox}
            onToggleFranchiseArt={auth.toggleFranchiseArt}
            onClose={() => setLootboxModalTab(null)}
          />
        )}
        {showVinylShopModal && (
          <VinylShopModal
            account={auth.account}
            onOpenAuth={() => {
              setShowVinylShopModal(false);
              setShowAuthModal(true);
            }}
            onBuyVinyl={auth.buyVinyl}
            onEquipVinyl={auth.equipVinyl}
            onClose={() => setShowVinylShopModal(false)}
          />
        )}
        {inspectCard && (
          <CardInspectModal
            card={inspectCard.card}
            ownerColor={inspectCard.ownerColor}
            masteryWins={inspectCard.masteryWins}
            artId={inspectCard.artId}
            onClose={() => setInspectCard(null)}
          />
        )}
      </>
    );
  }

  if (!isOnline && localGame.screen === 'victory' && localGame.winnerId) {
    return (
      <>
        <VictoryScreen
          players={localGame.players}
          winnerId={localGame.winnerId}
          lootboxAwarded={localVictoryBoxesAwarded > 0}
          myBoxesAwarded={localVictoryBoxesAwarded}
          didIWin={localVictoryDidIWin}
          onOpenLootbox={
            auth.account
              ? () => {
                  auth.refreshProfile();
                  setLootboxModalTab('open');
                }
              : undefined
          }
          onOpenCatalog={() => {
            auth.refreshProfile();
            setShowCatalogModal(true);
          }}
          onRematch={() =>
            handleStartLocalGame(
              localGame.players.map((p) => ({ name: p.name, color: p.color })),
              localGame.settings
            )
          }
          onBackToLobby={() => {
            clearGameState();
            setSavedGame(null);
            setLocalGame((prev) => ({ ...prev, screen: 'lobby' }));
          }}
        />
        {showCatalogModal && (
          <CatalogModal
            catalog={CATALOG}
            account={auth.account}
            onClose={() => setShowCatalogModal(false)}
            onOpenAuth={() => {
              setShowCatalogModal(false);
              setShowAuthModal(true);
            }}
            onInspectCard={(card, masteryWins, ownerColor) =>
              setInspectCard({
                card,
                masteryWins,
                ownerColor,
                artId: auth.account
                  ? resolveActiveFranchiseArt(
                      card.franchiseKey,
                      auth.account.unlockedArts,
                      auth.account.disabledArts
                    )?.id
                  : null,
              })
            }
          />
        )}
        {lootboxModalTab && (
          <LootboxModal
            account={auth.account}
            catalog={CATALOG}
            initialTab={lootboxModalTab}
            onOpenAuth={() => {
              setLootboxModalTab(null);
              setShowAuthModal(true);
            }}
            onOpenLootbox={auth.openLootbox}
            onToggleFranchiseArt={auth.toggleFranchiseArt}
            onClose={() => setLootboxModalTab(null)}
          />
        )}
        {showVinylShopModal && (
          <VinylShopModal
            account={auth.account}
            onOpenAuth={() => {
              setShowVinylShopModal(false);
              setShowAuthModal(true);
            }}
            onBuyVinyl={auth.buyVinyl}
            onEquipVinyl={auth.equipVinyl}
            onClose={() => setShowVinylShopModal(false)}
          />
        )}
        {inspectCard && (
          <CardInspectModal
            card={inspectCard.card}
            ownerColor={inspectCard.ownerColor}
            masteryWins={inspectCard.masteryWins}
            artId={inspectCard.artId}
            onClose={() => setInspectCard(null)}
          />
        )}
      </>
    );
  }

  // --- UNIFIED PLAYING TABLE VIEW (ONLINE & LOCAL) ---
  const players = isOnline ? online.room!.players : localGame.players;
  const activePlayerIndex = isOnline
    ? online.room!.activePlayerIndex
    : localGame.activePlayerIndex;
  const settings = isOnline ? online.room!.settings : localGame.settings;
  const roundNumber = isOnline ? online.room!.roundNumber : localGame.roundNumber;
  const phase = isOnline ? online.room!.phase : localGame.phase;
  const currentCard = isOnline ? online.room!.currentCard : localGame.currentCard;
  const isBoughtCard = isOnline ? online.room!.isBoughtCard : localGame.isBoughtCard;
  const swappedThisTurn = isOnline ? online.room!.swappedThisTurn : localGame.swappedThisTurn;
  const animeGuessResult = isOnline ? online.room!.animeGuessResult : localGame.animeGuessResult;
  const guessedAnimeLabel = isOnline ? online.room!.guessedAnimeLabel : localGame.guessedAnimeLabel;
  const selectedSlotIndex = isOnline ? online.room!.selectedSlotIndex : localGame.selectedSlotIndex;
  const exactYearGuess = isOnline ? (online.room!.exactYearGuess ?? null) : localGame.exactYearGuess;
  const effectiveTrackLimitSec = getEffectiveTrackLimitSec(settings);
  const requireExactYear = getEffectiveRequireExactYear(settings);
  const activeDiffInfo = DIFFICULTY_CONFIGS[settings.difficulty || 'medium'];
  const challenges = isOnline ? online.room!.challenges : localGame.challenges;
  const passedChallengePlayerIds = isOnline ? online.room!.passedChallengePlayerIds : [];
  const resolution = isOnline ? online.room!.resolution : localGame.resolution;
  const winnerId = isOnline ? online.room!.winnerId : localGame.winnerId;

  const activePlayer = players[activePlayerIndex];
  const viewingPlayer = players[viewingPlayerIndex] || activePlayer;
  const isViewingActivePlayer = viewingPlayerIndex === activePlayerIndex;

  const myPlayer = isOnline
    ? players.find((p) => p.id === online.myPlayerId) || null
    : null;
  const isMyTurn = isOnline ? activePlayer?.id === online.myPlayerId : true;
  const isHost = isOnline ? online.room!.hostId === online.myPlayerId : true;

  // Online 1-click challenge eligibility
  const myAlreadyChallenged = Boolean(
    myPlayer && challenges.some((c) => c.playerId === myPlayer.id)
  );
  const myAlreadyPassed = Boolean(
    myPlayer && passedChallengePlayerIds.includes(myPlayer.id)
  );
  const canOneClickChallenge =
    isOnline &&
    phase === 'challenge_window' &&
    !isMyTurn &&
    Boolean(myPlayer) &&
    (myPlayer?.coins || 0) >= 1 &&
    !myAlreadyChallenged &&
    !myAlreadyPassed;

  // Local mode eligible challengers list
  const localEligibleChallengers = !isOnline
    ? players.filter(
        (p, idx) =>
          idx !== activePlayerIndex &&
          p.coins >= 1 &&
          !challenges.some((c) => c.playerId === p.id)
      )
    : [];

  const challengeProgressPct = isOnline
    ? Math.min(100, Math.max(0, (onlineChallengeMsLeft / (CHALLENGE_SECONDS * 1000)) * 100))
    : Math.min(100, Math.max(0, (localChallengeTimer / CHALLENGE_SECONDS) * 100));

  const challengeDisplayLabel = isOnline
    ? `${(onlineChallengeMsLeft / 1000).toFixed(1)}s`
    : `${localChallengeTimer}s`;

  const isChallengeUrgent = isOnline
    ? onlineChallengeMsLeft <= 3500
    : localChallengeTimer <= 3;

  const copyOnlineInvite = async () => {
    if (!online.room) return;
    sfx.click();
    const url = `${window.location.origin}${window.location.pathname}?sala=${online.room.code}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedRoomLink(true);
      window.setTimeout(() => setCopiedRoomLink(false), 2000);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="min-h-screen flex flex-col px-3 py-3 sm:px-6 sm:py-4 max-w-[1380px] mx-auto gap-3">
      {/* Compact Studio Top Navigation Bar */}
      <header className="flex flex-wrap items-center justify-between gap-2.5 pb-2.5 border-b border-[#F5EFE4]/12">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-[#E04F2E] flex items-center justify-center shadow">
            <Disc3 className="w-4 h-4 text-[#FFF8EE]" />
          </div>
          <div className="flex items-baseline gap-2.5">
            <span className="font-display font-extrabold text-base tracking-tight text-[#FFF8EE]">
              ANISON<span className="text-[#E04F2E]">.</span>
            </span>
            <span className="font-mono-tech text-[11px] text-[#A89E92]">
              RODADA {roundNumber}
            </span>
            <span
              className="font-mono-tech text-[10px] font-extrabold uppercase px-2 py-0.5 rounded border"
              style={{
                borderColor: `${activeDiffInfo.accentHex}66`,
                color: activeDiffInfo.accentHex,
                backgroundColor: `${activeDiffInfo.accentHex}16`,
              }}
            >
              {getDifficultyBadgeText(settings)}
            </span>
          </div>

          {isOnline && online.room && (
            <button
              type="button"
              onClick={copyOnlineInvite}
              title="Copiar link de convite da sala"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#231F1B] hover:bg-[#2E2924] border border-[#F5EFE4]/15 font-mono-tech text-[11px] font-bold text-[#F5EFE4] cursor-pointer"
            >
              <Wifi className="w-3 h-3 text-[#38A87E]" />
              SALA {online.room.code}
              {copiedRoomLink ? (
                <Check className="w-3 h-3 text-[#7CE3B8]" />
              ) : (
                <Copy className="w-3 h-3 text-[#B7AD9F]" />
              )}
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          {auth.account && (
            <div
              title="Seus Ienes (¥) da Loja Ichiraku — atualizam ao vivo na partida!"
              className="relative inline-flex items-center gap-1.5 font-mono-tech text-[11px] font-extrabold px-2.5 py-1 rounded-lg bg-[#25170F] border border-[#E5A93B]/50 text-[#FFE59E] tabular-nums shadow-sm"
            >
              <span className="w-4 h-4 rounded-full bg-gradient-to-br from-[#FFE082] to-[#D97706] text-[#1A1004] text-[10px] font-black flex items-center justify-center">
                ¥
              </span>
              <span>{auth.account.yen.toLocaleString('pt-BR')}</span>
              <AnimatePresence>
                {yenDeltaFlash && (
                  <motion.span
                    key={yenDeltaFlash.key}
                    initial={{ opacity: 0, y: 6, scale: 0.85 }}
                    animate={{ opacity: 1, y: -18, scale: 1 }}
                    exit={{ opacity: 0, y: -28 }}
                    transition={{ duration: 0.45 }}
                    className="absolute right-0 -top-1 pointer-events-none px-1.5 py-0.5 rounded bg-[#E5A93B] text-[#171006] text-[10px] font-extrabold shadow-lg whitespace-nowrap"
                  >
                    +{yenDeltaFlash.amount} ¥
                  </motion.span>
                )}
              </AnimatePresence>
            </div>
          )}

          <button
            type="button"
            onClick={() => setSfxEnabled((v) => !v)}
            title={sfxEnabled ? 'Silenciar efeitos sonoros' : 'Ativar efeitos sonoros'}
            className="p-2 rounded-lg bg-[#1A1714] border border-[#F5EFE4]/12 text-[#C7BEB2] hover:text-[#FFF8EE] cursor-pointer"
          >
            {sfxEnabled ? (
              <Volume2 className="w-4 h-4" />
            ) : (
              <VolumeX className="w-4 h-4 text-[#E04F2E]" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              sfx.click();
              if (isOnline) {
                online.leaveRoom();
              } else {
                setLocalGame((prev) => ({ ...prev, screen: 'lobby' }));
              }
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1A1714] border border-[#F5EFE4]/12 font-mono-tech text-[11px] font-semibold text-[#C7BEB2] hover:text-[#FFF8EE] cursor-pointer"
          >
            <Home className="w-3.5 h-3.5" />
            {isOnline ? 'Sair' : 'Lobby'}
          </button>
        </div>
      </header>

      {/* Player Scoreboard HUD */}
      <PlayerHudBar
        players={players}
        activePlayerIndex={activePlayerIndex}
        viewingPlayerIndex={viewingPlayerIndex}
        winTarget={settings.winTarget}
        myPlayerId={online.myPlayerId}
        onSelectViewPlayer={(idx) => setViewingPlayerIndex(idx)}
      />

      {/* Center Split: Turntable Deck (Left) + Active Turn Action Console (Right) */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-3.5 items-stretch">
        <div className="xl:col-span-7">
          <VinylTurntable
            card={currentCard}
            phase={phase}
            isBoughtCard={isBoughtCard}
            playerColor={activePlayer.color}
            vinylId={activePlayer.equippedVinylId || null}
            isOnline={isOnline}
            canControlPlayback={isMyTurn}
            trackStartedAt={isOnline ? online.room!.trackStartedAt : null}
            clockOffsetMs={online.clockOffsetMs}
            onSongEnded={handleSongEnded}
            onFreeSwapBrokenTrack={handleFreeSwapBrokenTrack}
            boughtCountdownSec={isOnline ? onlineBoughtSecLeft : localBoughtTimer}
            hardTimeLimitSec={effectiveTrackLimitSec}
            hardCountdownSec={
              effectiveTrackLimitSec ? (isOnline ? onlineHardSecLeft : localHardTimer) : null
            }
          />
        </div>

        {/* Turn Action Console */}
        <div className="xl:col-span-5 rounded-2xl bg-[#1A1714] border border-[#F5EFE4]/14 p-4 sm:p-5 shadow-[0_24px_60px_rgba(0,0,0,0.5)] flex flex-col justify-between gap-3.5">
          {/* Console Header */}
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#F5EFE4]/10">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-3 h-3 rounded-full shrink-0"
                style={{
                  backgroundColor: getEffectivePlayerColor(
                    activePlayer.color,
                    activePlayer.equippedVinylId
                  ),
                }}
              />
              <span className="font-mono-tech text-[11px] font-bold uppercase tracking-[0.18em] text-[#D6CEC2] truncate">
                {isOnline && isMyTurn ? 'SUA VEZ DE JOGAR' : `TURNO DE ${activePlayer.name}`}
              </span>
            </div>

            <span className="font-mono-tech text-[10px] px-2 py-0.5 rounded bg-[#110F0D] border border-[#F5EFE4]/12 text-[#E5A93B] uppercase shrink-0">
              {phase === 'turn_start' && 'ESCOLHA'}
              {phase === 'guess_anime' && 'PASSO 1 / 2'}
              {phase === 'position_card' && 'PASSO 2 / 2'}
              {phase === 'challenge_window' && 'DUVIDAR · 10S'}
              {(phase === 'reveal' || phase === 'timeout') && 'REVELAÇÃO'}
            </span>
          </div>

          {/* PHASE: TURN START */}
          {phase === 'turn_start' && (
            isMyTurn ? (
              <div className="flex-1 flex flex-col justify-center gap-3">
                <p className="text-sm text-[#C7BEB2]">
                  Sua vez, <strong className="text-[#FFF8EE]">{activePlayer.name}</strong>! Puxe um
                  disco misterioso para tocar a opening, ou use 3 moedas para substituir a rodada por
                  uma ficha já virada.
                </p>

                <button
                  type="button"
                  onClick={handleDrawMysteryCard}
                  className="te-btn w-full py-4 px-5 rounded-xl bg-[#E04F2E] hover:bg-[#EE5D3B] text-[#FFF8EE] font-display font-extrabold text-base uppercase tracking-wide flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <Disc3 className="w-5 h-5" />
                  Puxar Disco e Tocar Opening
                </button>

                <button
                  type="button"
                  disabled={activePlayer.coins < 3}
                  onClick={handleBuyRevealedCard}
                  className="te-btn w-full py-3 px-4 rounded-xl bg-[#24201C] hover:bg-[#2E2924] border border-[#E5A93B]/35 text-[#F7D78C] font-mono-tech text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                >
                  <CoinIcon size="xs" />
                  Comprar Ficha Virada (3 Moedas · Substitui Rodada)
                </button>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-center gap-2.5 py-4">
                <div
                  className="w-12 h-12 rounded-full flex items-center justify-center border border-white/20 animate-pulse"
                  style={{
                    backgroundColor: `${getEffectivePlayerColor(
                      activePlayer.color,
                      activePlayer.equippedVinylId
                    )}25`,
                  }}
                >
                  <Disc3
                    className="w-6 h-6"
                    style={{
                      color: getEffectivePlayerColor(
                        activePlayer.color,
                        activePlayer.equippedVinylId
                      ),
                    }}
                  />
                </div>
                <p className="font-display font-bold text-base text-[#FFF8EE]">
                  Aguardando {activePlayer.name} iniciar o turno...
                </p>
                <p className="text-xs text-[#A89E92] max-w-xs">
                  Assim que o disco girar, todos na sala ouvem a opening juntos. Clique no seu card
                  no topo se quiser olhar sua estante!
                </p>
              </div>
            )
          )}

          {/* PHASE: STEP 1 — GUESS ANIME / SEASON */}
          {phase === 'guess_anime' && currentCard && (
            isMyTurn ? (
              <div className="flex-1 flex flex-col justify-between gap-3">
                <div>
                  <p className="font-mono-tech text-[10px] tracking-[0.2em] uppercase text-[#E5A93B]">
                    PASSO 1 · BÔNUS DE MOEDA
                  </p>
                  <h3 className="font-display font-bold text-lg text-[#FFF8EE] mt-0.5">
                    Qual é o anime / temporada?
                  </h3>
                  <p className="text-xs text-[#B7AD9F] mt-1">
                    Digite e selecione na lista para validar automaticamente. Se acertar, ganha{' '}
                    <strong className="text-[#F7D78C]">+1 moeda</strong> — se errar, o nome continua
                    oculto até virar a carta!
                  </p>
                </div>

                <AnimeGuessInput
                  key={currentCard.id}
                  catalog={guessCatalog}
                  onSubmitGuess={handleSubmitAnimeGuess}
                  onSkip={handleSkipAnimeGuess}
                />

                <button
                  type="button"
                  disabled={swappedThisTurn || activePlayer.coins < 1}
                  onClick={handleSwapSong}
                  className="te-btn w-full py-2 px-3 rounded-xl bg-[#151210] border border-[#F5EFE4]/12 text-[#C7BEB2] hover:text-[#FFF8EE] hover:border-[#E5A93B]/45 font-mono-tech text-[11px] font-semibold flex items-center justify-center gap-2 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                >
                  <Shuffle className="w-3.5 h-3.5 text-[#E5A93B]" />
                  {swappedThisTurn
                    ? 'Troca de música já usada neste turno'
                    : 'Trocar música (1 moeda · máx. 1x/turno)'}
                </button>
              </div>
            ) : (
              <div className="flex-1 flex flex-col justify-center gap-3 text-center py-3">
                <span className="mx-auto font-mono-tech text-[10px] font-bold uppercase tracking-[0.2em] px-3 py-1 rounded-full bg-[#E5A93B]/15 text-[#F7D78C] border border-[#E5A93B]/35">
                  PASSO 1 · OUVINDO A OPENING
                </span>
                <h3 className="font-display font-bold text-lg text-[#FFF8EE]">
                  {activePlayer.name} está tentando adivinhar o anime...
                </h3>
                <p className="text-xs text-[#B7AD9F] max-w-sm mx-auto">
                  Preste atenção na música e já pense no ano de estreia! Se {activePlayer.name}{' '}
                  posicionar errado na estante abaixo, você terá <strong>10 segundos</strong> para
                  duvidar e roubar a carta!
                </p>
              </div>
            )
          )}

          {/* PHASE: STEP 2 — POSITION ON TIMELINE */}
          {phase === 'position_card' && currentCard && (
            <div className="flex-1 flex flex-col justify-between gap-3">
              <div className="space-y-2.5">
                {/* High-Visibility Anime Guess Feedback Banner */}
                {!isBoughtCard && animeGuessResult === 'correct' && (
                  <motion.div
                    key="banner-correct"
                    initial={{ opacity: 0, scale: 0.94, y: -6 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                    className="rounded-xl bg-[#2B7F62]/22 border-2 border-[#38A87E] px-3.5 py-2.5 flex items-center justify-between gap-3 shadow-[0_0_24px_rgba(56,168,126,0.25)]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <CheckCircle2 className="w-6 h-6 text-[#5EE2AE] shrink-0" />
                      <div className="min-w-0">
                        <p className="font-display font-extrabold text-sm sm:text-base text-[#A8F5D4] leading-tight">
                          ACERTOU O ANIME!
                        </p>
                        {guessedAnimeLabel && (
                          <p className="font-mono-tech text-[11px] text-[#D8FAEB] truncate">
                            {guessedAnimeLabel}
                          </p>
                        )}
                      </div>
                    </div>
                    <span className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E5A93B] text-[#171411] font-mono-tech text-xs font-extrabold shadow">
                      <CoinIcon size="xs" />
                      +1 MOEDA
                    </span>
                  </motion.div>
                )}

                {!isBoughtCard && animeGuessResult === 'wrong' && (
                  <motion.div
                    key="banner-wrong"
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: [0, -6, 6, -4, 4, 0] }}
                    transition={{ duration: 0.38 }}
                    className="rounded-xl bg-[#E04F2E]/20 border-2 border-[#E04F2E] px-3.5 py-2.5 flex items-center gap-2.5 shadow-[0_0_24px_rgba(224,79,46,0.22)]"
                  >
                    <XCircle className="w-6 h-6 text-[#FF7E61] shrink-0" />
                    <div className="min-w-0">
                      <p className="font-display font-extrabold text-sm sm:text-base text-[#FFB29F] leading-tight">
                        ERROU O ANIME!
                      </p>
                      <p className="font-mono-tech text-[11px] text-[#FFD3C8] truncate">
                        Não era “{guessedAnimeLabel}” · Nome segue oculto
                      </p>
                    </div>
                  </motion.div>
                )}

                {isMyTurn ? (
                  <div>
                    <p className="font-mono-tech text-[10px] tracking-[0.2em] uppercase text-[#FF8C70]">
                      PASSO 2 · LINHA DO TEMPO
                    </p>
                    <h3 className="font-display font-bold text-lg text-[#FFF8EE] mt-0.5">
                      {isBoughtCard
                        ? `Encaixe ${currentCard.title} (${currentCard.year})`
                        : requireExactYear
                        ? 'Digite o ano exato de estreia!'
                        : 'Agora escolha o espaço na estante abaixo'}
                    </h3>
                    <p className="text-xs text-[#B7AD9F] mt-1">
                      {isBoughtCard
                        ? 'Você tem 20 segundos para escolher a posição certa na estante.'
                        : requireExactYear
                        ? `Ano Exato: digite o ano de estreia (ex: 2016) antes ${
                            effectiveTrackLimitSec
                              ? `dos ${effectiveTrackLimitSec}s acabarem`
                              : 'da opening acabar'
                          } — a posição na estante encaixa automaticamente!`
                        : `Clique no "+" entre os discos na estante abaixo e trave antes ${
                            effectiveTrackLimitSec
                              ? `dos ${effectiveTrackLimitSec}s acabarem`
                              : 'da opening acabar'
                          }! Empate conta como acerto.`}
                    </p>
                  </div>
                ) : (
                  <div>
                    <p className="font-mono-tech text-[10px] tracking-[0.2em] uppercase text-[#FF8C70]">
                      PASSO 2 · POSICIONAMENTO AO VIVO
                    </p>
                    <h3 className="font-display font-bold text-lg text-[#FFF8EE] mt-0.5">
                      {activePlayer.name} está escolhendo o espaço...
                    </h3>
                    <p className="text-xs text-[#B7AD9F] mt-1">
                      {isBoughtCard
                        ? `${activePlayer.name} comprou uma ficha já virada (sem desafio).`
                        : 'Fique de olho na estante abaixo! Assim que travar a posição, abre a janela dinâmica de 10s para duvidar.'}
                    </p>
                  </div>
                )}
              </div>

              {!isViewingActivePlayer && (
                <button
                  type="button"
                  onClick={() => setViewingPlayerIndex(activePlayerIndex)}
                  className="text-xs font-mono-tech text-[#F7D78C] underline text-left cursor-pointer"
                >
                  ← Voltar para a estante de {activePlayer.name}
                </button>
              )}

              {isMyTurn && (
                <div className="space-y-2.5">
                  {requireExactYear && !isBoughtCard && (
                    <div className="rounded-xl bg-[#13110F] border-2 border-[#E04F2E]/60 p-3 flex items-center justify-between gap-3">
                      <label
                        htmlFor="hard-exact-year"
                        className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[#FF9B85]"
                      >
                        ANO EXATO:
                      </label>
                      <input
                        id="hard-exact-year"
                        type="text"
                        inputMode="numeric"
                        autoFocus
                        maxLength={4}
                        value={exactYearInput}
                        onChange={(e) => handleExactYearInputChange(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && exactYearGuess && selectedSlotIndex !== null) {
                            e.preventDefault();
                            handleConfirmPosition();
                          }
                        }}
                        placeholder="2016"
                        className="w-36 text-center rounded-lg bg-[#1F1A17] border border-[#E04F2E]/50 px-3 py-2 font-mono-tech text-lg font-extrabold tracking-[0.18em] text-[#FFF8EE] placeholder-[#6B6157] focus:outline-none focus:border-[#FFD56B]"
                      />
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={
                      selectedSlotIndex === null ||
                      (requireExactYear && !isBoughtCard && !exactYearGuess)
                    }
                    onClick={handleConfirmPosition}
                    className="te-btn w-full py-3.5 px-4 rounded-xl bg-[#E04F2E] hover:bg-[#EE5D3B] text-[#FFF8EE] font-display font-extrabold text-sm uppercase tracking-wide flex items-center justify-center gap-2 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                  >
                    <Lock className="w-4 h-4" />
                    {requireExactYear && !isBoughtCard && !exactYearGuess
                      ? 'Digite o ano exato (4 dígitos)'
                      : selectedSlotIndex === null
                      ? 'Selecione um espaço na estante'
                      : isBoughtCard || players.length <= 1
                      ? requireExactYear && exactYearGuess
                        ? `Confirmar Ano ${exactYearGuess}`
                        : 'Confirmar e Encaixar'
                      : requireExactYear && exactYearGuess
                      ? `Travar ${exactYearGuess} (Abre 10s p/ Duvidar)`
                      : 'Travar Posição (Abre 10s p/ Duvidar)'}
                  </button>

                  {!isBoughtCard && (
                    <button
                      type="button"
                      disabled={swappedThisTurn || activePlayer.coins < 1}
                      onClick={handleSwapSong}
                      className="te-btn w-full py-2 px-3 rounded-xl bg-[#151210] border border-[#F5EFE4]/12 text-[#C7BEB2] hover:text-[#FFF8EE] font-mono-tech text-[11px] font-semibold flex items-center justify-center gap-2 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                    >
                      <Shuffle className="w-3.5 h-3.5 text-[#E5A93B]" />
                      {swappedThisTurn
                        ? 'Troca já usada neste turno'
                        : 'Trocar música (1 moeda · máx. 1x/turno)'}
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* PHASE: DYNAMIC 10-SECOND CHALLENGE WINDOW */}
          {phase === 'challenge_window' && (
            <div className="flex-1 flex flex-col justify-between gap-3">
              {/* High-Tension Synced Countdown Header + Live Progress Bar */}
              <div
                className={`rounded-xl border-2 p-3.5 transition-colors ${
                  isChallengeUrgent
                    ? 'bg-[#E04F2E]/18 border-[#E04F2E] shadow-[0_0_26px_rgba(224,79,46,0.28)]'
                    : 'bg-[#E5A93B]/14 border-[#E5A93B]/65 shadow-[0_0_22px_rgba(229,169,59,0.2)]'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.2em] text-[#F7D78C] flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5" />
                      {isOnline && canOneClickChallenge
                        ? `DUVIDA DE ${activePlayer.name}?`
                        : `JANELA DE DESAFIO · ${activePlayer.name}`}
                    </p>
                    <p className="text-xs text-[#EFE8DC] mt-0.5 font-medium">
                      {isOnline
                        ? isMyTurn
                          ? 'Os outros jogadores têm 10s para duvidar da sua posição!'
                          : canOneClickChallenge
                          ? 'Clique em qualquer espaço dourado abaixo para apostar 1 moeda!'
                          : myAlreadyChallenged
                          ? 'Sua moeda está travada na estante! Aguardando virar...'
                          : myAlreadyPassed
                          ? 'Você decidiu não duvidar nesta rodada.'
                          : 'Você está sem moedas para duvidar nesta rodada.'
                        : 'Escolha quem duvida e clique num espaço livre da estante!'}
                    </p>
                  </div>

                  <div
                    className={`font-mono-tech font-extrabold text-3xl tabular-nums shrink-0 flex items-center gap-1 ${
                      isChallengeUrgent ? 'text-[#FF6B4A] animate-pulse' : 'text-[#F7D78C]'
                    }`}
                  >
                    <Clock className="w-5 h-5" />
                    {challengeDisplayLabel}
                  </div>
                </div>

                {/* Smooth Live Countdown Bar */}
                <div className="mt-3 h-2 w-full rounded-full bg-black/45 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-[width] duration-75 ease-linear"
                    style={{
                      width: `${challengeProgressPct}%`,
                      backgroundColor: isChallengeUrgent ? '#E04F2E' : '#E5A93B',
                    }}
                  />
                </div>
              </div>

              {/* ONLINE: Live Status of Every Other Player + Early-Pass Button */}
              {isOnline ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap gap-1.5">
                    {players
                      .filter((p) => p.id !== activePlayer.id)
                      .map((p) => {
                        const bet = challenges.find((c) => c.playerId === p.id);
                        const passed = passedChallengePlayerIds.includes(p.id);
                        const noCoins = p.coins < 1 && !bet;
                        return (
                          <span
                            key={p.id}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-mono-tech text-[10px] font-bold border ${
                              bet
                                ? 'bg-[#E5A93B]/20 border-[#E5A93B] text-[#FFE294]'
                                : passed
                                ? 'bg-[#2B7F62]/16 border-[#38A87E]/45 text-[#8EE6C2]'
                                : 'bg-[#141210] border-[#F5EFE4]/14 text-[#B7AD9F]'
                            }`}
                          >
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: p.color }}
                            />
                            {p.name}:{' '}
                            {bet
                              ? '🪙 DUVIDOU!'
                              : passed
                              ? '✓ Não duvidou'
                              : noCoins
                              ? 'Sem moedas'
                              : '⏳ Pensando...'}
                          </span>
                        );
                      })}
                  </div>

                  {canOneClickChallenge && (
                    <button
                      type="button"
                      onClick={() => {
                        sfx.click();
                        online.sendAction({ type: 'PASS_CHALLENGE' });
                      }}
                      className="te-btn w-full py-2.5 px-4 rounded-xl bg-[#26211D] hover:bg-[#322C27] border border-[#F5EFE4]/16 text-[#E6DFD3] font-mono-tech text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Hand className="w-4 h-4 text-[#7CE3B8]" />
                      Não Duvido (Acelerar Revelação)
                    </button>
                  )}
                </div>
              ) : (
                /* LOCAL MODE: Pick Challenger + Skip Button */
                <>
                  <div className="space-y-2">
                    <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[#A89E92]">
                      CLIQUE NO JOGADOR PARA APOSTAR 1 MOEDA:
                    </p>

                    {localEligibleChallengers.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {localEligibleChallengers.map((challenger) => {
                          const isPicked = selectedChallengerId === challenger.id;
                          return (
                            <button
                              key={challenger.id}
                              type="button"
                              onClick={() => {
                                sfx.click();
                                setSelectedChallengerId(isPicked ? null : challenger.id);
                              }}
                              className={`te-btn inline-flex items-center gap-2 px-3 py-2 rounded-xl font-mono-tech text-xs font-bold border transition cursor-pointer ${
                                isPicked
                                  ? 'bg-[#E5A93B] text-[#171411] border-[#FFF2C6]'
                                  : 'bg-[#24201C] text-[#F5EFE4] border-[#F5EFE4]/15 hover:border-[#E5A93B]/60'
                              }`}
                            >
                              <span
                                className="w-2.5 h-2.5 rounded-full"
                                style={{ backgroundColor: challenger.color }}
                              />
                              {challenger.name}
                              <span className="opacity-80">({challenger.coins}🪙)</span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="font-mono-tech text-xs text-[#8A8074]">
                        {challenges.length > 0
                          ? 'Todos os demais jogadores elegíveis já desafiaram.'
                          : 'Nenhum outro jogador disponível com moedas para duvidar.'}
                      </p>
                    )}

                    {challenges.length > 0 && (
                      <p className="font-mono-tech text-[11px] text-[#7CE3B8]">
                        ✓ {challenges.length}{' '}
                        {challenges.length === 1 ? 'desafio travado' : 'desafios travados'} na
                        estante!
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      sfx.click();
                      triggerLocalReveal();
                    }}
                    className="te-btn w-full py-3 px-4 rounded-xl bg-[#F5EFE4] hover:bg-white text-[#141210] font-mono-tech text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <FastForward className="w-4 h-4" />
                    {challenges.length > 0
                      ? 'Encerrar Tempo e Virar Carta!'
                      : 'Ninguém Duvida → Virar Carta Agora'}
                  </button>
                </>
              )}
            </div>
          )}

          {/* PHASE: REVEAL / TIMEOUT SUMMARY FALLBACK */}
          {(phase === 'reveal' || phase === 'timeout') && (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-2 text-[#B7AD9F]">
              <Sparkles className="w-6 h-6 text-[#E5A93B]" />
              <p className="font-mono-tech text-xs uppercase tracking-widest">
                RESULTADO DA RODADA ABERTO NA TELA
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Main Interactive Chronological Record Shelf (Active Turn or Peeked Player) */}
      <TimelineShelf
        owner={viewingPlayer}
        isViewingActivePlayer={isViewingActivePlayer}
        isMyTurn={isMyTurn}
        isOnline={isOnline}
        canOneClickChallenge={canOneClickChallenge}
        phase={phase}
        currentCard={currentCard}
        isBoughtCard={isBoughtCard}
        selectedSlotIndex={selectedSlotIndex}
        challenges={challenges}
        players={players}
        selectedChallengerId={isOnline ? null : selectedChallengerId}
        resolution={resolution}
        onSelectSlot={handleSelectSlot}
        onPlaceChallengeAtSlot={handlePlaceChallengeAtSlot}
        onInspectCard={(card) =>
          setInspectCard({
            card,
            ownerColor: getEffectivePlayerColor(
              viewingPlayer.color,
              viewingPlayer.equippedVinylId
            ),
            masteryWins: viewingPlayer.mastery?.[card.id] || 0,
            artId: resolveActiveFranchiseArt(
              card.franchiseKey,
              viewingPlayer.unlockedArts,
              viewingPlayer.disabledArts
            )?.id,
          })
        }
      />

      {/* Dramatic 3D Reveal Modal */}
      {(phase === 'reveal' || phase === 'timeout') && currentCard && resolution && (
        <RevealModal
          card={currentCard}
          resolution={resolution}
          players={players}
          animeGuessResult={animeGuessResult}
          guessedAnimeLabel={guessedAnimeLabel}
          canAdvance={!isOnline || isMyTurn || isHost}
          waitingAdvanceLabel={`Aguardando ${activePlayer.name} avançar para o próximo turno...`}
          onNextTurn={handleNextTurn}
          hasWinner={Boolean(winnerId)}
        />
      )}

      {/* Floating Non-Blocking Toast Feedback */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key={toast.key}
            initial={{ opacity: 0, y: -24, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -16, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 420, damping: 26 }}
            className="fixed top-5 left-1/2 -translate-x-1/2 z-50 pointer-events-none px-4 w-full max-w-md flex justify-center"
          >
            <div
              className={`flex items-center gap-3 px-5 py-3 rounded-2xl border-2 shadow-[0_20px_60px_rgba(0,0,0,0.75)] backdrop-blur-md ${
                toast.kind === 'correct'
                  ? 'bg-[#12261F]/95 border-[#38A87E] text-[#A8F5D4]'
                  : toast.kind === 'wrong' || toast.kind === 'error'
                  ? 'bg-[#2B1410]/95 border-[#E04F2E] text-[#FFB29F]'
                  : 'bg-[#261E12]/95 border-[#E5A93B] text-[#FFE59E]'
              }`}
            >
              {toast.kind === 'correct' ? (
                <CheckCircle2 className="w-6 h-6 text-[#5EE2AE] shrink-0" />
              ) : toast.kind === 'wrong' ? (
                <XCircle className="w-6 h-6 text-[#FF7E61] shrink-0" />
              ) : toast.kind === 'error' ? (
                <AlertCircle className="w-6 h-6 text-[#FF7E61] shrink-0" />
              ) : (
                <ShieldAlert className="w-6 h-6 text-[#E5A93B] shrink-0" />
              )}
              <div className="min-w-0">
                <p className="font-display font-extrabold text-sm sm:text-base leading-tight">
                  {toast.title}
                </p>
                {toast.subtitle && (
                  <p className="font-mono-tech text-[11px] opacity-85 mt-0.5 truncate">
                    {toast.subtitle}
                  </p>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Inspect any already-placed card on any player's shelf */}
      {inspectCard && (
        <CardInspectModal
          card={inspectCard.card}
          ownerColor={inspectCard.ownerColor}
          masteryWins={inspectCard.masteryWins}
          artId={inspectCard.artId}
          onClose={() => setInspectCard(null)}
        />
      )}
    </div>
  );
}

export default App;
