import type { AnimeCard, ChallengeBet, DifficultyId, GameSettings, GameState, Player, TurnResolution } from '../types/game';

const STORAGE_KEY = 'anison_timeline_match_v1';
const LOCAL_SHOE_KEY = 'anison_local_shoe_v1';

export interface DifficultyConfig {
  id: DifficultyId;
  label: string;
  shortDesc: string;
  detail: string;
  startingCoins: number;
  trackLimitSec: number | null;
  requireExactYear: boolean;
  yenMultiplier: number;
  accentHex: string;
}

export const DIFFICULTY_CONFIGS: Record<DifficultyId, DifficultyConfig> = {
  easy: {
    id: 'easy',
    label: 'Top 150',
    shortDesc: 'Mais famosos',
    detail: 'Os 150 animes mais populares do MyAnimeList (sem filmes · inclui OVAs com OP)',
    startingCoins: 2,
    trackLimitSec: null,
    requireExactYear: false,
    yenMultiplier: 1,
    accentHex: '#41B383',
  },
  medium: {
    id: 'medium',
    label: 'Top 500',
    shortDesc: 'Populares MAL',
    detail: 'Os 500 animes mais populares do MyAnimeList (sem filmes · inclui OVAs com OP)',
    startingCoins: 2,
    trackLimitSec: null,
    requireExactYear: false,
    yenMultiplier: 1,
    accentHex: '#E5A93B',
  },
  hard: {
    id: 'hard',
    label: 'Top 1000+',
    shortDesc: 'Catálogo inteiro',
    detail: 'Catálogo completo (Top 1000+ do MyAnimeList + sua lista e OVAs, sem filmes)',
    startingCoins: 2,
    trackLimitSec: null,
    requireExactYear: false,
    yenMultiplier: 1,
    accentHex: '#E04F2E',
  },
  mal: {
    id: 'mal',
    label: 'Lista MAL',
    shortDesc: 'Por usuário',
    detail: 'Mistura as listas públicas do MyAnimeList (funciona até com animes fora do Top 1000!)',
    startingCoins: 2,
    trackLimitSec: null,
    requireExactYear: false,
    yenMultiplier: 1,
    accentHex: '#5B8DEF',
  },
};

export const DIFFICULTY_LIST: DifficultyConfig[] = [
  DIFFICULTY_CONFIGS.easy,
  DIFFICULTY_CONFIGS.medium,
  DIFFICULTY_CONFIGS.hard,
  DIFFICULTY_CONFIGS.mal,
];

export function getEffectiveTrackLimitSec(settings: Partial<GameSettings>): number | null {
  if ('trackLimitSec' in settings) {
    const t = Number(settings.trackLimitSec);
    return Number.isFinite(t) && t > 0 ? t : null;
  }
  if ('customTrackLimitSec' in settings && settings.customTrackLimitSec !== undefined) {
    const t = Number(settings.customTrackLimitSec);
    return Number.isFinite(t) && t > 0 ? t : null;
  }
  return null;
}

export function getEffectiveRequireExactYear(settings: Partial<GameSettings>): boolean {
  if (typeof settings.requireExactYear === 'boolean') return settings.requireExactYear;
  if (typeof settings.customRequireExactYear === 'boolean') return settings.customRequireExactYear;
  return false;
}

export function getEffectiveStartingCoins(settings: Partial<GameSettings>): number {
  return settings.startingCoins === 1 ? 1 : 2;
}

export function getEffectiveOp1Only(settings: Partial<GameSettings>): boolean {
  return Boolean(settings.op1Only);
}

export function getEffectiveYenMultiplier(settings: Partial<GameSettings>): number {
  return getEffectiveRequireExactYear(settings) ? 1.5 : 1;
}

export function getDifficultyBadgeText(settings: Partial<GameSettings>): string {
  const diff = settings.difficulty || 'medium';
  const cfg = DIFFICULTY_CONFIGS[diff] || DIFFICULTY_CONFIGS.medium;
  const parts = [cfg.label.toUpperCase()];
  if (getEffectiveOp1Only(settings)) parts.push('SÓ OP1');
  const limit = getEffectiveTrackLimitSec(settings);
  if (limit) parts.push(`${limit}S`);
  if (getEffectiveRequireExactYear(settings)) parts.push('ANO EXATO');
  return parts.join(' · ');
}

export function computeSoloMultiplier(opts: {
  difficulty: DifficultyId;
  trackLimitSec: number | null;
  requireExactYear: boolean;
  op1Only: boolean;
}): number {
  const deckM =
    opts.difficulty === 'hard' ? 1.5 : opts.difficulty === 'medium' ? 1.2 : 1.0;
  const timeM =
    opts.trackLimitSec === 15
      ? 1.5
      : opts.trackLimitSec === 20
      ? 1.3
      : opts.trackLimitSec === 30
      ? 1.15
      : 1.0;
  const yearM = opts.requireExactYear ? 2.0 : 1.0;
  const opM = opts.op1Only ? 0.85 : 1.0;
  return Math.round(deckM * timeM * yearM * opM * 100) / 100;
}

/**
 * Filters the catalog according to deck tier + optional op1Only toggle:
 * - easy: Top 150 most popular anime
 * - medium: Top 500 most popular anime
 * - hard: Full catalog (Top 1000+ anime)
 */
export function filterCatalogByDifficulty(
  catalog: AnimeCard[],
  difficulty: DifficultyId = 'medium',
  op1Only = false
): AnimeCard[] {
  let pool: AnimeCard[] = catalog;
  if (difficulty === 'easy' || difficulty === 'medium') {
    const popByMal = new Map<number, number>();
    for (const c of catalog) {
      const p = Number(c.popularity || 0);
      if (p > (popByMal.get(c.malId) || 0)) {
        popByMal.set(c.malId, p);
      }
    }
    const ranked = [...popByMal.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([malId]) => malId);

    const limit = difficulty === 'easy' ? 150 : 500;
    const topSet = new Set(ranked.slice(0, limit));
    pool = catalog.filter((c) => topSet.has(c.malId));
  }

  return op1Only ? pool.filter((c) => c.themeSlug === 'OP1') : pool;
}

export function findSlotIndexForYear(timeline: AnimeCard[], year: number): number {
  const idx = timeline.findIndex((c) => c.year > year);
  return idx === -1 ? timeline.length : idx;
}

/**
 * 100% uniform cryptographic Fisher-Yates shuffle (every card has identical probability).
 */
export function shuffleDeck<T>(items: T[]): T[] {
  const arr = [...items];
  const hasCrypto = typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function';
  const buf = hasCrypto ? new Uint32Array(1) : null;

  for (let i = arr.length - 1; i > 0; i--) {
    let j: number;
    if (buf) {
      crypto.getRandomValues(buf);
      j = buf[0] % (i + 1);
    } else {
      j = Math.floor(Math.random() * (i + 1));
    }
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Loads the remaining unplayed cards from localStorage so back-to-back local matches
 * NEVER repeat a song until all cards in the catalog have been played!
 */
export function buildUniformNonRepeatingDeck(catalog: AnimeCard[]): AnimeCard[] {
  const byId = new Map(catalog.map((c) => [c.id, c]));
  let unplayedIds: string[] = [];

  try {
    const raw = localStorage.getItem(LOCAL_SHOE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        unplayedIds = parsed.filter((id: unknown): id is string => typeof id === 'string' && byId.has(id));
      }
    }
  } catch {
    unplayedIds = [];
  }

  // Remaining unplayed cards first (shuffled uniformly), then the rest if needed
  const unplayedSet = new Set(unplayedIds);
  const remainingCards =
    unplayedIds.length > 0
      ? shuffleDeck(unplayedIds.map((id) => byId.get(id)!))
      : shuffleDeck(catalog);

  const alreadyPlayedCards =
    unplayedIds.length > 0
      ? shuffleDeck(catalog.filter((c) => !unplayedSet.has(c.id)))
      : [];

  return [...remainingCards, ...alreadyPlayedCards];
}

export function saveLocalRemainingShoe(remainingDeck: AnimeCard[]): void {
  try {
    localStorage.setItem(LOCAL_SHOE_KEY, JSON.stringify(remainingDeck.map((c) => c.id)));
  } catch {
    // Ignore
  }
}

/**
 * Checks whether placing a card with `cardYear` at `slotIndex` on `timeline` is chronologically valid.
 * Tie rule (empate conta como acerto): equal years on either neighbor count as valid.
 */
export function isValidSlot(timeline: AnimeCard[], slotIndex: number, cardYear: number): boolean {
  const left = slotIndex > 0 ? timeline[slotIndex - 1] : null;
  const right = slotIndex < timeline.length ? timeline[slotIndex] : null;
  const geLeft = left === null || cardYear >= left.year;
  const leRight = right === null || cardYear <= right.year;
  return geLeft && leRight;
}

export function getAllValidSlotIndices(timeline: AnimeCard[], cardYear: number): number[] {
  const indices: number[] = [];
  for (let i = 0; i <= timeline.length; i++) {
    if (isValidSlot(timeline, i, cardYear)) {
      indices.push(i);
    }
  }
  return indices;
}

export function insertCardAtSlot(timeline: AnimeCard[], slotIndex: number, card: AnimeCard): AnimeCard[] {
  const next = [...timeline];
  const safeIndex = Math.max(0, Math.min(slotIndex, next.length));
  next.splice(safeIndex, 0, card);
  return next;
}

/**
 * Inserts a won/stolen card into any player's timeline maintaining ascending year order.
 */
export function insertCardChronologically(timeline: AnimeCard[], card: AnimeCard): AnimeCard[] {
  const next = [...timeline];
  const idx = next.findIndex((c) => c.year > card.year);
  if (idx === -1) {
    next.push(card);
  } else {
    next.splice(idx, 0, card);
  }
  return next;
}

export function formatSlotHint(timeline: AnimeCard[], slotIndex: number): string {
  const left = slotIndex > 0 ? timeline[slotIndex - 1] : null;
  const right = slotIndex < timeline.length ? timeline[slotIndex] : null;
  if (!left && !right) return 'QUALQUER ANO';
  if (!left && right) return `≤ ${right.year}`;
  if (left && !right) return `≥ ${left.year}`;
  if (left && right && left.year === right.year) return `= ${left.year}`;
  return `${left!.year} – ${right!.year}`;
}

/**
 * Resolves a turn once the card is revealed, strictly applying all user rules:
 * - Active player right -> keeps card + collects all coins staked by challengers.
 * - Active player wrong + a challenger right -> first valid challenger wins card, recovers own coin, AND takes all losing challengers' coins ("quem acertar leva tudo").
 * - Active player wrong + no challenger right -> card discarded AND all staked coins disappear ("tudo é descartado / a moeda some").
 */
export function resolveCardFlip(
  players: Player[],
  activePlayerIndex: number,
  selectedSlotIndex: number,
  card: AnimeCard,
  challenges: ChallengeBet[],
  isBoughtCard: boolean,
  opts?: { requireExactYear?: boolean; exactYearGuess?: number | null }
): { updatedPlayers: Player[]; resolution: TurnResolution; cardDiscarded: boolean } {
  const activePlayer = players[activePlayerIndex];
  const validSlotIndices = getAllValidSlotIndices(activePlayer.timeline, card.year);
  const requireExactYear = Boolean(opts?.requireExactYear && !isBoughtCard);
  const exactYearGuess = opts?.exactYearGuess ?? null;
  const activeWasRight = requireExactYear
    ? exactYearGuess === card.year
    : validSlotIndices.includes(selectedSlotIndex);

  const updatedPlayers = players.map((p) => ({ ...p, timeline: [...p.timeline] }));

  if (isBoughtCard) {
    if (activeWasRight) {
      updatedPlayers[activePlayerIndex].timeline = insertCardAtSlot(
        activePlayer.timeline,
        selectedSlotIndex,
        card
      );
      return {
        updatedPlayers,
        cardDiscarded: false,
        resolution: {
          outcome: 'bought_placed',
          cardWinnerId: activePlayer.id,
          activeWasRight: true,
          validSlotIndices,
          coinsAwardedToId: null,
          coinsAwardedAmount: 0,
          coinsBurned: 0,
          summary: `${activePlayer.name} encaixou a ficha comprada!`,
          detail: `${card.title} (${card.year}) entrou na linha do tempo.`,
        },
      };
    }

    return {
      updatedPlayers,
      cardDiscarded: true,
      resolution: {
        outcome: 'all_failed',
        cardWinnerId: null,
        activeWasRight: false,
        validSlotIndices,
        coinsAwardedToId: null,
        coinsAwardedAmount: 0,
        coinsBurned: 0,
        summary: `Posição incorreta!`,
        detail: `${card.title} é de ${card.year}. A ficha foi descartada.`,
      },
    };
  }

  const totalStaked = challenges.length;

  // Case 1: Active player nailed it!
  if (activeWasRight) {
    updatedPlayers[activePlayerIndex].timeline = requireExactYear
      ? insertCardChronologically(activePlayer.timeline, card)
      : insertCardAtSlot(activePlayer.timeline, selectedSlotIndex, card);
    if (totalStaked > 0) {
      updatedPlayers[activePlayerIndex].coins += totalStaked;
    }

    return {
      updatedPlayers,
      cardDiscarded: false,
      resolution: {
        outcome: 'active_won',
        cardWinnerId: activePlayer.id,
        activeWasRight: true,
        validSlotIndices,
        coinsAwardedToId: totalStaked > 0 ? activePlayer.id : null,
        coinsAwardedAmount: totalStaked,
        coinsBurned: 0,
        summary: requireExactYear
          ? `${activePlayer.name} CRAVOU O ANO EXATO (${card.year})!`
          : `${activePlayer.name} CRAVOU ${card.year}!`,
        detail:
          totalStaked > 0
            ? `Defendeu o desafio e levou a carta + ${totalStaked} ${totalStaked === 1 ? 'moeda' : 'moedas'} dos desafiantes.`
            : `A ficha foi adicionada à linha do tempo de ${activePlayer.name}.`,
      },
    };
  }

  // Case 2: Active player missed — check challengers in chronological bet order
  const sortedChallenges = [...challenges].sort((a, b) => a.timestamp - b.timestamp);
  const winningBet = sortedChallenges.find((c) => validSlotIndices.includes(c.slotIndex));

  if (winningBet) {
    const winnerIdx = updatedPlayers.findIndex((p) => p.id === winningBet.playerId);
    const challenger = updatedPlayers[winnerIdx];
    challenger.timeline = insertCardChronologically(challenger.timeline, card);
    // Recovers own staked coin + takes all other challengers' staked coins ("quem acertar leva tudo")
    challenger.coins += totalStaked;

    const othersLost = totalStaked - 1;
    return {
      updatedPlayers,
      cardDiscarded: false,
      resolution: {
        outcome: 'challenger_won',
        cardWinnerId: challenger.id,
        activeWasRight: false,
        validSlotIndices,
        coinsAwardedToId: challenger.id,
        coinsAwardedAmount: totalStaked,
        coinsBurned: 0,
        summary: `${challenger.name} ROUBOU A CARTA!`,
        detail:
          othersLost > 0
            ? `${activePlayer.name} errou (${card.year}). ${challenger.name} acertou o espaço, levou a carta, recuperou sua moeda e faturou +${othersLost} ${othersLost === 1 ? 'moeda' : 'moedas'}!`
            : `${activePlayer.name} errou (${card.year}). ${challenger.name} acertou o desafio, levou a carta e recuperou sua moeda.`,
      },
    };
  }

  // Case 3: Active player missed AND all challengers missed (or nobody challenged)
  const missDetail = requireExactYear && exactYearGuess
    ? `${activePlayer.name} chutou ${exactYearGuess}, mas ${card.title} estreou em ${card.year}.`
    : `${card.title} estreou em ${card.year}.`;

  return {
    updatedPlayers,
    cardDiscarded: true,
    resolution: {
      outcome: 'all_failed',
      cardWinnerId: null,
      activeWasRight: false,
      validSlotIndices,
      coinsAwardedToId: null,
      coinsAwardedAmount: 0,
      coinsBurned: totalStaked,
      summary:
        totalStaked > 0
          ? 'NINGUÉM ACERTOU — TUDO DESCARTADO!'
          : requireExactYear
          ? `${activePlayer.name} ERROU O ANO EXATO!`
          : `${activePlayer.name} ERROU O ANO!`,
      detail:
        totalStaked > 0
          ? `${missDetail} A carta foi descartada e ${totalStaked === 1 ? 'a moeda apostada sumiu' : `as ${totalStaked} moedas apostadas sumiram`}.`
          : `${missDetail} A carta foi descartada.`,
    },
  };
}

export function saveGameState(state: GameState): void {
  try {
    if (state.screen === 'lobby') return;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors
  }
}

export function loadGameState(): GameState | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GameState;
    if (!parsed || !Array.isArray(parsed.players) || parsed.players.length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearGameState(): void {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
