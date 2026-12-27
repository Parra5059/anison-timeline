export type DifficultyId = 'easy' | 'medium' | 'hard' | 'mal';

export interface MalUserSummary {
  username: string;
  ok: boolean;
  animeCount: number;
  opCount: number;
  error?: string;
}

export interface MalCatalogOption {
  id: string;
  malId: number;
  franchiseKey?: string;
  title: string;
  titleEnglish: string | null;
  titleNative: string | null;
}

export interface AnimeCard {
  id: string;
  malId: number;
  franchiseKey?: string;
  catalogCode: string;
  title: string;
  titleEnglish: string | null;
  titleNative: string | null;
  year: number;
  season: string | null;
  themeSlug: string;
  songTitle: string;
  artists: string[];
  audioUrl: string;
  videoUrl: string | null;
  coverUrl: string | null;
  accentColor: string | null;
  myStatus: string;
  myScore: number;
  popularity?: number;
  type: string;
  genres: string[];
}

export interface AccountProfile {
  id: string;
  username: string;
  favoriteColor: string;
  matchesWon: number;
  matchesPlayed: number;
  lootboxes: number;
  yen: number;
  bestSoloStreak?: number;
  unlockedArts: string[];
  disabledArts: string[];
  unlockedVinyls: string[];
  equippedVinylId: string | null;
  createdAt: string;
  mastery: Record<string, number>; // cardId -> placement count
}

export interface MasteryUpdateItem {
  cardId: string;
  previousWins: number;
  newWins: number;
  yenEarned?: number;
  playerId?: string;
}

export interface LootboxDropResult {
  artId: string;
  rarity: 'mythic' | 'legendary' | 'epic' | 'rare' | 'uncommon' | 'common';
  isDuplicate: boolean;
  duplicateYen?: number;
}

export interface Player {
  id: string;
  accountId?: string | null;
  name: string;
  color: string;
  coins: number;
  timeline: AnimeCard[];
  connected?: boolean;
  mastery?: Record<string, number>;
  unlockedArts?: string[];
  disabledArts?: string[];
  equippedVinylId?: string | null;
}

export interface ChallengeBet {
  playerId: string;
  slotIndex: number;
  timestamp: number;
}

export type TurnPhase =
  | 'turn_start'       // Escolhe: puxar disco (normal) ou comprar ficha já virada (3 moedas)
  | 'guess_anime'      // Ouvindo a OP + Passo 1: autocomplete sem spoiler (+1 moeda)
  | 'position_card'    // Ainda ouvindo a OP (ou 20s se ficha comprada) + Passo 2: escolher espaço na linha do tempo
  | 'challenge_window' // Janela de 10s para outros jogadores duvidarem em outros espaços
  | 'reveal'           // Carta virada + resolução de quem levou carta/moedas + vídeo opcional
  | 'timeout';         // Música / tempo acabou antes de posicionar — carta descartada

export interface TurnResolution {
  outcome: 'active_won' | 'challenger_won' | 'all_failed' | 'timeout' | 'bought_placed';
  cardWinnerId: string | null;
  activeWasRight: boolean;
  validSlotIndices: number[];
  coinsAwardedToId: string | null;
  coinsAwardedAmount: number;
  coinsBurned: number;
  summary: string;
  detail: string;
}

export interface GameSettings {
  winTarget: number;
  difficulty: DifficultyId;
  includeDropped: boolean;
  sfxEnabled: boolean;
  // Decoupled table rules (apply to ANY deck: Top 150, Top 500, Top 1000+, or Lista MAL)
  trackLimitSec?: number | null;
  requireExactYear?: boolean;
  startingCoins?: 1 | 2;
  op1Only?: boolean;
  // MyAnimeList deck configuration (when difficulty === 'mal')
  malUsernames?: string[];
  malStatuses?: number[];
  // Legacy aliases kept for backwards compatibility
  customTrackLimitSec?: number | null;
  customRequireExactYear?: boolean;
}

export interface GameState {
  screen: 'lobby' | 'playing' | 'victory';
  settings: GameSettings;
  players: Player[];
  activePlayerIndex: number;
  roundNumber: number;
  deck: AnimeCard[];
  discardPile: AnimeCard[];
  phase: TurnPhase;
  currentCard: AnimeCard | null;
  isBoughtCard: boolean;
  swappedThisTurn: boolean;
  animeGuessResult: 'pending' | 'correct' | 'wrong' | 'skipped';
  guessedAnimeLabel: string | null;
  selectedSlotIndex: number | null;
  exactYearGuess: number | null;
  challenges: ChallengeBet[];
  resolution: TurnResolution | null;
  winnerId: string | null;
}

export interface OnlineRoomEvent {
  kind:
    | 'PLAYER_JOINED'
    | 'PLAYER_LEFT'
    | 'PLAYER_RECONNECTED'
    | 'GAME_STARTED'
    | 'TRACK_DRAWN'
    | 'BOUGHT_CARD'
    | 'SONG_SWAPPED'
    | 'GUESS_FEEDBACK'
    | 'CHALLENGE_OPENED'
    | 'CHALLENGE_PLACED'
    | 'REVEALED'
    | 'MASTERY_UPDATED'
    | 'TIMEOUT'
    | 'VICTORY';
  playerName?: string;
  activePlayerName?: string;
  status?: 'correct' | 'wrong';
  label?: string;
  slotIndex?: number;
  outcome?: TurnResolution['outcome'];
  yenEarned?: number;
}

export interface OnlineRoomState {
  code: string;
  screen: 'waiting' | 'playing' | 'victory';
  hostId: string;
  settings: GameSettings;
  players: Player[];
  activePlayerIndex: number;
  roundNumber: number;
  deckCount: number;
  phase: TurnPhase;
  currentCard: AnimeCard | null;
  isBoughtCard: boolean;
  swappedThisTurn: boolean;
  animeGuessResult: 'pending' | 'correct' | 'wrong' | 'skipped';
  guessedAnimeLabel: string | null;
  selectedSlotIndex: number | null;
  exactYearGuess?: number | null;
  challenges: ChallengeBet[];
  passedChallengePlayerIds: string[];
  challengeEndsAt: number | null;
  boughtEndsAt: number | null;
  trackStartedAt: number | null;
  trackEndsAt?: number | null;
  resolution: TurnResolution | null;
  winnerId: string | null;
  victoryLootboxAwarded?: boolean;
  victoryWinnerBoxes?: number;
  victoryLoserBoxes?: number;
  lastPlacedMasteryUpdate?: MasteryUpdateItem | null;
  malUsersSummary?: MalUserSummary[];
  malPoolSize?: number;
  extraGuessCatalog?: MalCatalogOption[];
  serverNow: number;
}

export interface SoloLeaderboardEntry {
  username: string;
  favoriteColor: string;
  equippedVinylId: string | null;
  bestStreak: number;
}

export interface SoloConfig {
  difficulty: DifficultyId;
  trackLimitSec: number | null;
  requireExactYear: boolean;
  op1Only: boolean;
  malUsernames?: string[];
  malStatuses?: number[];
}

export interface SoloRunState {
  sessionId: string;
  config: SoloConfig;
  status: 'playing' | 'gameover' | 'cleared';
  streak: number;
  bestBeforeRun: number;
  isNewRecord: boolean;
  multiplier: number;
  rewardsEnabled: boolean;
  deckTotal: number;
  remainingCount: number;
  totalYenEarned: number;
  totalBoxesEarned: number;
  nextBoxAt: number;
  prevBoxAt: number;
  timeline: AnimeCard[];
  currentCard: AnimeCard | null;
  trackEndsAt: number | null;
  failedCard: AnimeCard | null;
  failReason: string | null;
  lastHitCard: AnimeCard | null;
  lastHitYen: number;
  lastHitBoxes: number;
  serverNow: number;
}
