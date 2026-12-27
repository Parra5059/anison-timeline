import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import {
  addAccountYen,
  buyAccountVinyl,
  equipAccountVinyl,
  getAccountByToken,
  getSoloLeaderboard,
  getStorageMode,
  loginAccount,
  logoutSession,
  openAccountLootbox,
  recordCardPlacement,
  recordMatchVictory,
  registerAccount,
  toggleAccountFranchiseArt,
  updateAccountColor,
} from './db.mjs';
import { MATCH_YEN_REWARDS } from './vinylShop.mjs';
import { normalizeMalStatuses, normalizeMalUsernames, resolveMalDeck } from './mal.mjs';
import {
  freeSwapBrokenSoloTrack,
  placeSoloCard,
  startSoloSession,
  timeoutSoloRun,
} from './solo.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT, 'dist');
const CATALOG_PATH = path.join(ROOT, 'src', 'data', 'catalog.json');
const SHOE_STATE_PATH = path.join(__dirname, '.shoe-state.json');

const PORT = Number(process.env.PORT || 8787);
const CHALLENGE_DURATION_MS = 10_000;
const BOUGHT_CARD_DURATION_MS = 20_000;
const VALID_DIFFICULTIES = new Set(['easy', 'medium', 'hard', 'mal']);
const VALID_CUSTOM_TIMERS = new Set([15, 20, 30]);

function sanitizeCustomTrackLimitSec(val) {
  const n = Number(val);
  return VALID_CUSTOM_TIMERS.has(n) ? n : null;
}

function getEffectiveTrackLimitSec(settings) {
  if (!settings) return null;
  if ('trackLimitSec' in settings) return sanitizeCustomTrackLimitSec(settings.trackLimitSec);
  if ('customTrackLimitSec' in settings) {
    return sanitizeCustomTrackLimitSec(settings.customTrackLimitSec);
  }
  return null;
}

function getEffectiveRequireExactYear(settings) {
  if (!settings) return false;
  if (typeof settings.requireExactYear === 'boolean') return settings.requireExactYear;
  if (typeof settings.customRequireExactYear === 'boolean') return settings.customRequireExactYear;
  return false;
}

function getEffectiveStartingCoins(settings) {
  return settings?.startingCoins === 1 ? 1 : 2;
}

function getEffectiveOp1Only(settings) {
  return Boolean(settings?.op1Only);
}

function getCatalogPoolKey(settings) {
  const diff = VALID_DIFFICULTIES.has(settings?.difficulty) ? settings.difficulty : 'medium';
  if (diff === 'mal') return 'mal';
  return getEffectiveOp1Only(settings) ? `${diff}_op1` : diff;
}

const CATALOG = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
const CATALOG_BY_ID = new Map(CATALOG.map((c) => [c.id, c]));
const CATALOG_BY_MAL_ID = new Map();
for (const c of CATALOG) {
  if (!CATALOG_BY_MAL_ID.has(c.malId)) CATALOG_BY_MAL_ID.set(c.malId, []);
  CATALOG_BY_MAL_ID.get(c.malId).push(c);
}

function buildDifficultyCatalogs(catalog) {
  const popByMal = new Map();
  for (const c of catalog) {
    const p = Number(c.popularity || 0);
    if (p > (popByMal.get(c.malId) || 0)) popByMal.set(c.malId, p);
  }
  const rankedMalIds = [...popByMal.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([malId]) => malId);
  const top150 = new Set(rankedMalIds.slice(0, 150));
  const top500 = new Set(rankedMalIds.slice(0, 500));
  const easyAll = catalog.filter((c) => top150.has(c.malId));
  const mediumAll = catalog.filter((c) => top500.has(c.malId));
  return {
    easy: easyAll,
    easy_op1: easyAll.filter((c) => c.themeSlug === 'OP1'),
    medium: mediumAll,
    medium_op1: mediumAll.filter((c) => c.themeSlug === 'OP1'),
    hard: catalog,
    hard_op1: catalog.filter((c) => c.themeSlug === 'OP1'),
  };
}

const CATALOG_BY_DIFFICULTY = buildDifficultyCatalogs(CATALOG);
const CATALOG_POOL_KEYS = Object.keys(CATALOG_BY_DIFFICULTY);
const PLAYER_COLORS = ['#E04F2E', '#E5A93B', '#3BA3B8', '#41B383', '#E06C88', '#6E7BF2'];

// --- Pure 100% Uniform Cryptographic Shuffle (every OP in the active pool has exact equal chance) ---
function shuffleDeck(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// Persistent per-pool shoes so songs don't repeat across back-to-back games
let unplayedShoeByDifficulty = Object.fromEntries(CATALOG_POOL_KEYS.map((k) => [k, []]));

function loadShoeState() {
  const pools = CATALOG_BY_DIFFICULTY;
  try {
    if (fs.existsSync(SHOE_STATE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(SHOE_STATE_PATH, 'utf8'));
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        for (const key of CATALOG_POOL_KEYS) {
          const validIds = new Set(pools[key].map((c) => c.id));
          const list = Array.isArray(parsed[key])
            ? parsed[key].filter((id) => validIds.has(id))
            : [];
          unplayedShoeByDifficulty[key] =
            list.length > 0 ? list : shuffleDeck(pools[key].map((c) => c.id));
        }
        saveShoeState();
        return;
      }
    }
  } catch {
    // Ignore corrupt state
  }
  for (const key of CATALOG_POOL_KEYS) {
    unplayedShoeByDifficulty[key] = shuffleDeck(pools[key].map((c) => c.id));
  }
  saveShoeState();
}

function saveShoeState() {
  try {
    fs.writeFileSync(SHOE_STATE_PATH, JSON.stringify(unplayedShoeByDifficulty), 'utf8');
  } catch {
    // Ignore disk write errors
  }
}

/**
 * Draws `count` uniformly random cards for `difficulty` without repeating
 * any card from recent matches until all openings in that tier are exhausted.
 */
function drawFromGlobalShoe(count, excludeIds = new Set(), poolKey = 'medium') {
  const key = CATALOG_BY_DIFFICULTY[poolKey] ? poolKey : 'medium';
  const pool = CATALOG_BY_DIFFICULTY[key] || CATALOG;
  let shoe = unplayedShoeByDifficulty[key] || [];
  const drawn = [];
  let safety = 0;

  while (drawn.length < count && safety < 2) {
    if (shoe.length === 0) {
      shoe = shuffleDeck(pool.map((c) => c.id).filter((id) => !excludeIds.has(id)));
      safety += 1;
      if (shoe.length === 0) break;
    }

    const nextId = shoe.shift();
    if (excludeIds.has(nextId)) continue;
    const card = CATALOG_BY_ID.get(nextId);
    if (card) {
      drawn.push(card);
      excludeIds.add(nextId);
    }
  }

  unplayedShoeByDifficulty[key] = shoe;
  saveShoeState();
  return drawn;
}

loadShoeState();

function findSlotIndexForYear(timeline, year) {
  const idx = timeline.findIndex((c) => c.year > year);
  return idx === -1 ? timeline.length : idx;
}

function isValidSlot(timeline, slotIndex, cardYear) {
  const left = slotIndex > 0 ? timeline[slotIndex - 1] : null;
  const right = slotIndex < timeline.length ? timeline[slotIndex] : null;
  const geLeft = left === null || cardYear >= left.year;
  const leRight = right === null || cardYear <= right.year;
  return geLeft && leRight;
}

function getAllValidSlotIndices(timeline, cardYear) {
  const indices = [];
  for (let i = 0; i <= timeline.length; i++) {
    if (isValidSlot(timeline, i, cardYear)) indices.push(i);
  }
  return indices;
}

function insertCardAtSlot(timeline, slotIndex, card) {
  const next = [...timeline];
  const safeIdx = Math.max(0, Math.min(slotIndex, next.length));
  next.splice(safeIdx, 0, card);
  return next;
}

function insertCardChronologically(timeline, card) {
  const next = [...timeline];
  const idx = next.findIndex((c) => c.year > card.year);
  if (idx === -1) next.push(card);
  else next.splice(idx, 0, card);
  return next;
}

function formatTitleWithYear(title, year) {
  return title.includes(`(${year})`) ? title : `${title} (${year})`;
}

function generateRoomCode(existingRooms) {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  for (let tries = 0; tries < 50; tries++) {
    let code = '';
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)];
    }
    if (!existingRooms.has(code)) return code;
  }
  return `R${Date.now().toString(36).slice(-3).toUpperCase()}`;
}

function resolveCardFlip(
  players,
  activePlayerIndex,
  selectedSlotIndex,
  card,
  challenges,
  isBoughtCard,
  opts = {}
) {
  const activePlayer = players[activePlayerIndex];
  const validSlotIndices = getAllValidSlotIndices(activePlayer.timeline, card.year);
  const requireExactYear = Boolean(opts.requireExactYear && !isBoughtCard);
  const exactYearGuess = opts.exactYearGuess ?? null;
  const activeWasRight = requireExactYear
    ? exactYearGuess === card.year
    : validSlotIndices.includes(selectedSlotIndex);

  if (isBoughtCard) {
    if (activeWasRight) {
      activePlayer.timeline = insertCardAtSlot(activePlayer.timeline, selectedSlotIndex, card);
      return {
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
          detail: `${formatTitleWithYear(card.title, card.year)} entrou na linha do tempo.`,
        },
      };
    }

    return {
      cardDiscarded: true,
      resolution: {
        outcome: 'all_failed',
        cardWinnerId: null,
        activeWasRight: false,
        validSlotIndices,
        coinsAwardedToId: null,
        coinsAwardedAmount: 0,
        coinsBurned: 0,
        summary: 'Posição incorreta!',
        detail: `${card.title} é de ${card.year}. A ficha foi descartada.`,
      },
    };
  }

  const totalStaked = challenges.length;

  // Case 1: Active player right
  if (activeWasRight) {
    activePlayer.timeline = requireExactYear
      ? insertCardChronologically(activePlayer.timeline, card)
      : insertCardAtSlot(activePlayer.timeline, selectedSlotIndex, card);
    if (totalStaked > 0) {
      activePlayer.coins += totalStaked;
    }

    return {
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
            ? `Defendeu o desafio e levou a carta + ${totalStaked} ${
                totalStaked === 1 ? 'moeda' : 'moedas'
              } dos desafiantes.`
            : `A ficha foi adicionada à linha do tempo de ${activePlayer.name}.`,
      },
    };
  }

  // Case 2: Active player wrong — check challengers by timestamp
  const sortedChallenges = [...challenges].sort((a, b) => a.timestamp - b.timestamp);
  const winningBet = sortedChallenges.find((c) => validSlotIndices.includes(c.slotIndex));

  if (winningBet) {
    const challenger = players.find((p) => p.id === winningBet.playerId);
    challenger.timeline = insertCardChronologically(challenger.timeline, card);
    challenger.coins += totalStaked;

    const othersLost = totalStaked - 1;
    return {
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
            ? `${activePlayer.name} errou (${card.year}). ${challenger.name} acertou o espaço, levou a carta, recuperou sua moeda e faturou +${othersLost} ${
                othersLost === 1 ? 'moeda' : 'moedas'
              }!`
            : `${activePlayer.name} errou (${card.year}). ${challenger.name} acertou o desafio, levou a carta e recuperou sua moeda.`,
      },
    };
  }

  // Case 3: Everyone wrong -> card & coins burned
  const missDetail =
    requireExactYear && exactYearGuess
      ? `${activePlayer.name} chutou ${exactYearGuess}, mas ${card.title} estreou em ${card.year}.`
      : `${card.title} estreou em ${card.year}.`;

  return {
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
          ? `${missDetail} A carta foi descartada e ${
              totalStaked === 1 ? 'a moeda apostada sumiu' : `as ${totalStaked} moedas apostadas sumiram`
            }.`
          : `${missDetail} A carta foi descartada.`,
    },
  };
}

// --- Room State Management ---
const rooms = new Map();

function clearRoomTimers(room) {
  if (room.challengeTimer) {
    clearTimeout(room.challengeTimer);
    room.challengeTimer = null;
  }
  if (room.boughtTimer) {
    clearTimeout(room.boughtTimer);
    room.boughtTimer = null;
  }
  if (room.trackTimer) {
    clearTimeout(room.trackTimer);
    room.trackTimer = null;
  }
}

function scheduleHardTrackTimer(room) {
  if (room.trackTimer) {
    clearTimeout(room.trackTimer);
    room.trackTimer = null;
  }
  const limitSec = getEffectiveTrackLimitSec(room.settings);
  if (limitSec && !room.isBoughtCard) {
    const durationMs = limitSec * 1000;
    room.trackEndsAt = Date.now() + durationMs;
    room.trackTimer = setTimeout(() => {
      triggerTimeout(room);
    }, durationMs);
  } else {
    room.trackEndsAt = null;
  }
}

function buildExtraGuessCatalog(malCards) {
  const seenMal = new Set();
  const extra = [];
  for (const c of malCards || []) {
    if (CATALOG_BY_MAL_ID.has(c.malId) || seenMal.has(c.malId)) continue;
    seenMal.add(c.malId);
    extra.push({
      id: c.id,
      malId: c.malId,
      franchiseKey: c.franchiseKey,
      title: c.title,
      titleEnglish: c.titleEnglish || null,
      titleNative: c.titleNative || null,
    });
  }
  return extra;
}

async function applyRoomMalUsers(room, rawUsernames, rawStatuses) {
  const clean = normalizeMalUsernames(rawUsernames);
  const statuses = normalizeMalStatuses(rawStatuses ?? room.settings.malStatuses);
  room.settings.malUsernames = clean;
  room.settings.malStatuses = statuses;
  if (clean.length === 0) {
    room.malCards = [];
    room.malUsersSummary = [];
    room.extraGuessCatalog = [];
    room.malShoe = [];
    return;
  }
  const resolved = await resolveMalDeck(clean, CATALOG_BY_MAL_ID, statuses);
  room.settings.malUsernames = resolved.usernames;
  room.settings.malStatuses = resolved.statuses;
  room.malCards = resolved.cards;
  room.malUsersSummary = resolved.users;
  room.extraGuessCatalog = buildExtraGuessCatalog(resolved.cards);
  room.malShoe = [];
}

function getActiveRoomCardIds(room) {
  const ids = new Set();
  for (const p of room.players) {
    for (const c of p.timeline) ids.add(c.id);
  }
  if (room.currentCard) ids.add(room.currentCard.id);
  for (const c of room.discardPile) ids.add(c.id);
  return ids;
}

function getFilteredMalCards(room) {
  const all = room.malCards || [];
  return getEffectiveOp1Only(room.settings)
    ? all.filter((c) => c.themeSlug === 'OP1')
    : all;
}

function drawNextCard(room) {
  const diff = room.settings?.difficulty || 'medium';
  const exclude = getActiveRoomCardIds(room);

  if (diff === 'mal') {
    if (!Array.isArray(room.malShoe) || room.malShoe.length === 0) {
      const pool = getFilteredMalCards(room).filter((c) => !exclude.has(c.id));
      room.malShoe = shuffleDeck(pool.length > 0 ? pool : room.discardPile || []);
      if (pool.length === 0) room.discardPile = [];
    }
    while (room.malShoe.length > 0) {
      const next = room.malShoe.shift();
      if (next && !exclude.has(next.id)) return next;
    }
    if (room.discardPile.length > 0) {
      const reshuffled = shuffleDeck(room.discardPile);
      room.discardPile = [];
      const next = reshuffled.shift();
      room.malShoe = reshuffled;
      return next || null;
    }
    return null;
  }

  const poolKey = getCatalogPoolKey(room.settings);
  const [card] = drawFromGlobalShoe(1, exclude, poolKey);
  if (card) return card;

  // Fallback only if literally all cards in this pool were used in a single marathon match
  if (room.discardPile.length > 0) {
    const reshuffled = shuffleDeck(room.discardPile);
    room.discardPile = [];
    const next = reshuffled.shift();
    unplayedShoeByDifficulty[poolKey] = reshuffled.map((c) => c.id);
    saveShoeState();
    return next || null;
  }
  return null;
}

function projectCurrentCard(room) {
  if (!room.currentCard) return null;
  const shouldReveal =
    room.isBoughtCard || room.phase === 'reveal' || room.phase === 'timeout';
  if (shouldReveal) {
    return room.currentCard;
  }
  // Strict zero-spoiler payload while mystery track is active!
  return {
    id: `mystery-${room.roundNumber}-${room.turnCounter}`,
    malId: 0,
    catalogCode: room.currentCard.catalogCode,
    title: '???',
    titleEnglish: null,
    titleNative: null,
    year: 0,
    season: null,
    themeSlug: 'OP',
    songTitle: '???',
    artists: [],
    audioUrl: room.currentCard.audioUrl,
    videoUrl: null,
    coverUrl: null,
    accentColor: null,
    myStatus: '',
    myScore: 0,
    type: '',
    genres: [],
  };
}

function pickRelevantMastery(player, room) {
  if (!player.mastery) return {};
  const subset = {};
  for (const c of player.timeline) {
    if (player.mastery[c.id]) subset[c.id] = player.mastery[c.id];
  }
  const revealVisible =
    room.currentCard &&
    (room.isBoughtCard || room.phase === 'reveal' || room.phase === 'timeout');
  if (revealVisible && player.mastery[room.currentCard.id]) {
    subset[room.currentCard.id] = player.mastery[room.currentCard.id];
  }
  return subset;
}

function serializeRoom(room) {
  return {
    code: room.code,
    screen: room.screen, // 'waiting' | 'playing' | 'victory'
    hostId: room.hostId,
    settings: room.settings,
    players: room.players.map((p) => ({
      id: p.id,
      accountId: p.accountId || null,
      name: p.name,
      color: p.color,
      coins: p.coins,
      timeline: p.timeline,
      connected: p.connected,
      mastery: pickRelevantMastery(p, room),
      unlockedArts: p.unlockedArts || [],
      disabledArts: p.disabledArts || [],
      equippedVinylId: p.equippedVinylId || null,
    })),
    activePlayerIndex: room.activePlayerIndex,
    roundNumber: room.roundNumber,
    deckCount:
      room.settings?.difficulty === 'mal'
        ? (room.malShoe?.length || getFilteredMalCards(room).length || 0)
        : (unplayedShoeByDifficulty[getCatalogPoolKey(room.settings)] || []).length,
    phase: room.phase,
    currentCard: projectCurrentCard(room),
    isBoughtCard: room.isBoughtCard,
    swappedThisTurn: room.swappedThisTurn,
    animeGuessResult: room.animeGuessResult,
    guessedAnimeLabel: room.guessedAnimeLabel,
    selectedSlotIndex: room.selectedSlotIndex,
    exactYearGuess: room.exactYearGuess ?? null,
    challenges: room.challenges,
    passedChallengePlayerIds: room.passedChallengePlayerIds,
    challengeEndsAt: room.challengeEndsAt,
    boughtEndsAt: room.boughtEndsAt,
    trackStartedAt: room.trackStartedAt,
    trackEndsAt: room.trackEndsAt || null,
    resolution: room.resolution,
    winnerId: room.winnerId,
    victoryLootboxAwarded: Boolean(room.victoryLootboxAwarded),
    victoryWinnerBoxes: Number(room.victoryWinnerBoxes || 0),
    victoryLoserBoxes: Number(room.victoryLoserBoxes || 0),
    lastPlacedMasteryUpdate: room.lastPlacedMasteryUpdate || null,
    malUsersSummary: room.malUsersSummary || [],
    malPoolSize: getFilteredMalCards(room).length,
    extraGuessCatalog: room.extraGuessCatalog || [],
    serverNow: Date.now(),
  };
}

function sendJson(ws, payload) {
  if (ws && ws.readyState === 1) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room, extraEvent = null) {
  room.lastActivity = Date.now();
  const state = serializeRoom(room);
  for (const p of room.players) {
    if (p.ws && p.ws.readyState === 1) {
      sendJson(p.ws, {
        type: 'ROOM_STATE',
        state,
        event: extraEvent,
      });
    }
  }
}

function triggerReveal(room) {
  clearRoomTimers(room);
  if (!room.currentCard || room.selectedSlotIndex === null) return;
  if (room.phase === 'reveal' || room.phase === 'timeout') return;

  const requireExactYear = getEffectiveRequireExactYear(room.settings);
  const { cardDiscarded, resolution } = resolveCardFlip(
    room.players,
    room.activePlayerIndex,
    room.selectedSlotIndex,
    room.currentCard,
    room.challenges,
    room.isBoughtCard,
    {
      requireExactYear,
      exactYearGuess: room.exactYearGuess,
    }
  );

  if (cardDiscarded) {
    room.discardPile.push(room.currentCard);
  }

  const winner = room.players.find((p) => p.timeline.length >= room.settings.winTarget);
  room.resolution = resolution;
  room.winnerId = winner ? winner.id : null;
  room.challengeEndsAt = null;
  room.boughtEndsAt = null;
  room.trackEndsAt = null;
  room.lastPlacedMasteryUpdate = null;
  room.phase = 'reveal';

  // 1. Immediately register +1 mastery in catalog whenever ANY logged-in player places/steals a card!
  const cardWinner = resolution.cardWinnerId
    ? room.players.find((p) => p.id === resolution.cardWinnerId)
    : null;
  if (cardWinner && cardWinner.accountId && room.currentCard) {
    const placedCardId = room.currentCard.id;
    const isChallengeSteal = resolution.outcome === 'challenger_won';
    const yenMultiplier = getEffectiveRequireExactYear(room.settings) ? 1.5 : 1;
    recordCardPlacement(cardWinner.accountId, placedCardId, { isChallengeSteal, yenMultiplier })
      .then((upd) => {
        if (upd) {
          if (!cardWinner.mastery) cardWinner.mastery = {};
          cardWinner.mastery[placedCardId] = upd.newWins;
          room.lastPlacedMasteryUpdate = { ...upd, playerId: cardWinner.id };
          broadcastRoom(room, { kind: 'MASTERY_UPDATED', yenEarned: upd.yenEarned || 0 });
        }
      })
      .catch((err) => {
        console.error('Erro ao registrar carta no catálogo:', err);
      });
  }

  // 2. Award +1 LOOTBOX & end-of-match Yen (finish + victory + leftover coins)!
  if (winner && !room.victoryRecorded) {
    room.victoryRecorded = true;
    const participantAccountIds = room.players.map((p) => p.accountId).filter(Boolean);
    const participantCoinsByAccountId = {};
    for (const p of room.players) {
      if (p.accountId) participantCoinsByAccountId[p.accountId] = p.coins || 0;
    }
    recordMatchVictory({
      winnerAccountId: winner.accountId || null,
      participantAccountIds,
      participantCoinsByAccountId,
      winTarget: room.settings.winTarget,
    })
      .then((res) => {
        room.victoryLootboxAwarded = Boolean(res?.lootboxAwarded);
        room.victoryWinnerBoxes = Number(res?.winnerBoxes || 0);
        room.victoryLoserBoxes = Number(res?.loserBoxes || 0);
        broadcastRoom(room, { kind: 'MASTERY_UPDATED' });
      })
      .catch((err) => {
        console.error('Erro ao registrar vitória/lootbox:', err);
      });
  }

  broadcastRoom(room, { kind: 'REVEALED', outcome: resolution.outcome });
}

function triggerTimeout(room) {
  clearRoomTimers(room);
  if (room.phase !== 'guess_anime' && room.phase !== 'position_card') return;
  if (!room.currentCard) return;

  room.discardPile.push(room.currentCard);
  room.boughtEndsAt = null;
  room.challengeEndsAt = null;
  room.trackEndsAt = null;
  room.resolution = {
    outcome: 'timeout',
    cardWinnerId: null,
    activeWasRight: false,
    validSlotIndices: [],
    coinsAwardedToId: null,
    coinsAwardedAmount: 0,
    coinsBurned: 0,
    summary: 'TEMPO ESGOTADO — PERDEU A VEZ!',
    detail: `${formatTitleWithYear(
      room.currentCard.title,
      room.currentCard.year
    )} não foi posicionada a tempo e foi descartada.`,
  };
  room.phase = 'timeout';

  broadcastRoom(room, { kind: 'TIMEOUT' });
}

function checkEarlyChallengeFinish(room) {
  if (room.phase !== 'challenge_window') return;
  const activePlayer = room.players[room.activePlayerIndex];

  const undecidedEligible = room.players.filter(
    (p) =>
      p.id !== activePlayer.id &&
      p.connected &&
      p.coins >= 1 &&
      !room.challenges.some((c) => c.playerId === p.id) &&
      !room.passedChallengePlayerIds.includes(p.id)
  );

  if (undecidedEligible.length === 0) {
    clearRoomTimers(room);
    room.challengeEndsAt = Date.now() + 550;
    room.challengeTimer = setTimeout(() => {
      triggerReveal(room);
    }, 550);
  }
}

function startMatchInRoom(room) {
  clearRoomTimers(room);
  const diff = room.settings?.difficulty || 'medium';
  const startingCoins = getEffectiveStartingCoins(room.settings);
  let starters = [];
  if (diff === 'mal') {
    room.malShoe = shuffleDeck(getFilteredMalCards(room));
    starters = room.malShoe.splice(0, room.players.length);
  } else {
    const usedInThisStart = new Set();
    starters = drawFromGlobalShoe(room.players.length, usedInThisStart, getCatalogPoolKey(room.settings));
  }

  room.players.forEach((p, idx) => {
    const starter = starters[idx];
    p.coins = startingCoins;
    p.timeline = starter ? [starter] : [];
  });

  room.deck = [];
  room.discardPile = [];
  room.activePlayerIndex = 0;
  room.roundNumber = 1;
  room.turnCounter = 0;
  room.screen = 'playing';
  room.phase = 'turn_start';
  room.currentCard = null;
  room.isBoughtCard = false;
  room.swappedThisTurn = false;
  room.animeGuessResult = 'pending';
  room.guessedAnimeLabel = null;
  room.selectedSlotIndex = null;
  room.exactYearGuess = null;
  room.challenges = [];
  room.passedChallengePlayerIds = [];
  room.challengeEndsAt = null;
  room.boughtEndsAt = null;
  room.trackStartedAt = null;
  room.trackEndsAt = null;
  room.resolution = null;
  room.winnerId = null;
  room.victoryRecorded = false;
  room.victoryLootboxAwarded = false;
  room.victoryWinnerBoxes = 0;
  room.victoryLoserBoxes = 0;
  room.lastPlacedMasteryUpdate = null;

  broadcastRoom(room, { kind: 'GAME_STARTED' });
}

async function handleMessage(ws, raw) {
  let msg;
  try {
    msg = JSON.parse(String(raw));
  } catch {
    return;
  }

  const { type } = msg;

  // --- CREATE ROOM ---
  if (type === 'CREATE_ROOM') {
    const code = generateRoomCode(rooms);
    const playerId = `p-${Math.random().toString(36).slice(2, 9)}`;
    const sessionToken = msg.sessionToken || `tok-${Math.random().toString(36).slice(2, 12)}`;
    const account = msg.authToken ? await getAccountByToken(msg.authToken).catch(() => null) : null;
    const name =
      account?.username ||
      String(msg.playerName || 'Jogador 1').trim().slice(0, 20) ||
      'Jogador 1';
    const color = PLAYER_COLORS.includes(msg.color)
      ? msg.color
      : account?.favoriteColor || PLAYER_COLORS[0];

    const player = {
      id: playerId,
      accountId: account?.id || null,
      mastery: account?.mastery || {},
      unlockedArts: account?.unlockedArts || [],
      disabledArts: account?.disabledArts || [],
      equippedVinylId: account?.equippedVinylId || null,
      sessionToken,
      name,
      color,
      coins: 2,
      timeline: [],
      connected: true,
      ws,
    };

    const room = {
      code,
      screen: 'waiting',
      hostId: playerId,
      settings: {
        winTarget: [10, 15, 20].includes(msg.winTarget) ? msg.winTarget : 10,
        difficulty: VALID_DIFFICULTIES.has(msg.difficulty) ? msg.difficulty : 'medium',
        includeDropped: msg.includeDropped !== false,
        sfxEnabled: true,
        trackLimitSec: sanitizeCustomTrackLimitSec(
          'trackLimitSec' in msg ? msg.trackLimitSec : msg.customTrackLimitSec
        ),
        requireExactYear: Boolean(
          typeof msg.requireExactYear === 'boolean'
            ? msg.requireExactYear
            : msg.customRequireExactYear
        ),
        startingCoins: msg.startingCoins === 1 ? 1 : 2,
        op1Only: Boolean(msg.op1Only),
        malUsernames: normalizeMalUsernames(msg.malUsernames),
        malStatuses: normalizeMalStatuses(msg.malStatuses),
      },
      malCards: [],
      malUsersSummary: [],
      extraGuessCatalog: [],
      malShoe: [],
      players: [player],
      activePlayerIndex: 0,
      roundNumber: 1,
      turnCounter: 0,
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
      passedChallengePlayerIds: [],
      challengeEndsAt: null,
      boughtEndsAt: null,
      trackStartedAt: null,
      trackEndsAt: null,
      resolution: null,
      winnerId: null,
      victoryRecorded: false,
      victoryLootboxAwarded: false,
      victoryWinnerBoxes: 0,
      victoryLoserBoxes: 0,
      lastPlacedMasteryUpdate: null,
      challengeTimer: null,
      boughtTimer: null,
      trackTimer: null,
      lastActivity: Date.now(),
    };

    if (room.settings.malUsernames.length > 0) {
      await applyRoomMalUsers(room, room.settings.malUsernames, room.settings.malStatuses).catch(
        () => {}
      );
    }

    rooms.set(code, room);
    ws._roomCode = code;
    ws._playerId = playerId;

    sendJson(ws, {
      type: 'ROOM_JOINED',
      roomCode: code,
      playerId,
      sessionToken,
    });
    broadcastRoom(room);
    return;
  }

  // --- JOIN / RECONNECT ROOM ---
  if (type === 'JOIN_ROOM') {
    const code = String(msg.roomCode || '').trim().toUpperCase();
    const room = rooms.get(code);
    if (!room) {
      sendJson(ws, { type: 'ERROR', message: `Sala "${code}" não encontrada.` });
      return;
    }

    const account = msg.authToken ? await getAccountByToken(msg.authToken).catch(() => null) : null;

    // Attempt reconnect via sessionToken
    if (msg.sessionToken) {
      const existing = room.players.find((p) => p.sessionToken === msg.sessionToken);
      if (existing) {
        existing.ws = ws;
        existing.connected = true;
        if (account) {
          existing.accountId = account.id;
          existing.mastery = account.mastery || {};
          existing.unlockedArts = account.unlockedArts || [];
          existing.disabledArts = account.disabledArts || [];
          existing.equippedVinylId = account.equippedVinylId || null;
        }
        ws._roomCode = code;
        ws._playerId = existing.id;
        sendJson(ws, {
          type: 'ROOM_JOINED',
          roomCode: code,
          playerId: existing.id,
          sessionToken: existing.sessionToken,
        });
        broadcastRoom(room, { kind: 'PLAYER_RECONNECTED', playerName: existing.name });
        return;
      }
    }

    if (room.screen !== 'waiting') {
      sendJson(ws, { type: 'ERROR', message: 'Esta partida já está em andamento.' });
      return;
    }

    if (room.players.length >= 4) {
      sendJson(ws, { type: 'ERROR', message: 'Sala cheia (máximo de 4 jogadores).' });
      return;
    }

    const playerId = `p-${Math.random().toString(36).slice(2, 9)}`;
    const sessionToken = msg.sessionToken || `tok-${Math.random().toString(36).slice(2, 12)}`;
    const name =
      account?.username ||
      String(msg.playerName || `Jogador ${room.players.length + 1}`)
        .trim()
        .slice(0, 20) ||
      `Jogador ${room.players.length + 1}`;

    const usedColors = new Set(room.players.map((p) => p.color));
    const preferredColor = PLAYER_COLORS.includes(msg.color)
      ? msg.color
      : account?.favoriteColor || null;
    const color =
      preferredColor && !usedColors.has(preferredColor)
        ? preferredColor
        : PLAYER_COLORS.find((c) => !usedColors.has(c)) || PLAYER_COLORS[room.players.length % PLAYER_COLORS.length];

    room.players.push({
      id: playerId,
      accountId: account?.id || null,
      mastery: account?.mastery || {},
      unlockedArts: account?.unlockedArts || [],
      disabledArts: account?.disabledArts || [],
      equippedVinylId: account?.equippedVinylId || null,
      sessionToken,
      name,
      color,
      coins: 2,
      timeline: [],
      connected: true,
      ws,
    });

    ws._roomCode = code;
    ws._playerId = playerId;

    sendJson(ws, {
      type: 'ROOM_JOINED',
      roomCode: code,
      playerId,
      sessionToken,
    });
    broadcastRoom(room, { kind: 'PLAYER_JOINED', playerName: name });
    return;
  }

  // All remaining messages require an active room & player
  const room = ws._roomCode ? rooms.get(ws._roomCode) : null;
  if (!room) return;
  const playerIdx = room.players.findIndex((p) => p.id === ws._playerId);
  if (playerIdx === -1) return;
  const player = room.players[playerIdx];
  const isHost = room.hostId === player.id;
  const isActive = room.activePlayerIndex === playerIdx;

  if (type === 'SYNC_AUTH' && msg.authToken) {
    const account = await getAccountByToken(msg.authToken).catch(() => null);
    if (account) {
      player.accountId = account.id;
      player.mastery = account.mastery || {};
      player.unlockedArts = account.unlockedArts || [];
      player.disabledArts = account.disabledArts || [];
      player.equippedVinylId = account.equippedVinylId || null;
      broadcastRoom(room);
    }
    return;
  }

  if (type === 'UPDATE_PROFILE' && room.screen === 'waiting') {
    if (typeof msg.name === 'string' && msg.name.trim()) {
      player.name = msg.name.trim().slice(0, 20);
    }
    if (PLAYER_COLORS.includes(msg.color)) {
      player.color = msg.color;
      if (player.accountId) {
        updateAccountColor(player.accountId, msg.color).catch(() => {});
      }
    }
    broadcastRoom(room);
    return;
  }

  if (type === 'UPDATE_SETTINGS' && room.screen === 'waiting' && isHost) {
    if ([10, 15, 20].includes(msg.winTarget)) room.settings.winTarget = msg.winTarget;
    if (VALID_DIFFICULTIES.has(msg.difficulty)) room.settings.difficulty = msg.difficulty;
    if (typeof msg.includeDropped === 'boolean') room.settings.includeDropped = msg.includeDropped;
    if ('trackLimitSec' in msg) {
      room.settings.trackLimitSec = sanitizeCustomTrackLimitSec(msg.trackLimitSec);
    } else if ('customTrackLimitSec' in msg) {
      room.settings.trackLimitSec = sanitizeCustomTrackLimitSec(msg.customTrackLimitSec);
    }
    if (typeof msg.requireExactYear === 'boolean') {
      room.settings.requireExactYear = msg.requireExactYear;
    } else if (typeof msg.customRequireExactYear === 'boolean') {
      room.settings.requireExactYear = msg.customRequireExactYear;
    }
    if (msg.startingCoins === 1 || msg.startingCoins === 2) {
      room.settings.startingCoins = msg.startingCoins;
    }
    if (typeof msg.op1Only === 'boolean') {
      room.settings.op1Only = msg.op1Only;
    }
    const statusesChanged = Array.isArray(msg.malStatuses);
    if (statusesChanged) {
      room.settings.malStatuses = normalizeMalStatuses(msg.malStatuses);
    }
    if (Array.isArray(msg.malUsernames) || typeof msg.malUsernames === 'string') {
      await applyRoomMalUsers(room, msg.malUsernames, room.settings.malStatuses).catch(() => {});
    } else if (statusesChanged && (room.settings.malUsernames || []).length > 0) {
      await applyRoomMalUsers(room, room.settings.malUsernames, room.settings.malStatuses).catch(
        () => {}
      );
    }
    broadcastRoom(room);
    return;
  }

  if (type === 'START_GAME' && room.screen === 'waiting' && isHost) {
    if (room.settings.difficulty === 'mal') {
      if ((room.malCards || []).length === 0 && (room.settings.malUsernames || []).length > 0) {
        await applyRoomMalUsers(room, room.settings.malUsernames, room.settings.malStatuses).catch(
          () => {}
        );
      }
      const minNeeded = Math.max(6, room.players.length + 2);
      if (getFilteredMalCards(room).length < minNeeded) {
        sendJson(ws, {
          type: 'ERROR',
          message: `Carregue pelo menos ${minNeeded} openings válidas de usuários do MyAnimeList antes de iniciar!`,
        });
        return;
      }
    }
    startMatchInRoom(room);
    return;
  }

  if (type === 'LEAVE_ROOM') {
    handleDisconnect(ws, true);
    return;
  }

  // --- IN-GAME ACTIONS ---
  if (room.screen === 'playing') {
    if (type === 'DRAW_MYSTERY_CARD' && isActive && room.phase === 'turn_start') {
      const card = drawNextCard(room);
      if (!card) return;
      room.turnCounter += 1;
      room.currentCard = card;
      room.isBoughtCard = false;
      room.swappedThisTurn = false;
      room.animeGuessResult = 'pending';
      room.guessedAnimeLabel = null;
      room.selectedSlotIndex = null;
      room.exactYearGuess = null;
      room.challenges = [];
      room.passedChallengePlayerIds = [];
      room.resolution = null;
      room.trackStartedAt = Date.now();
      room.phase = 'guess_anime';
      scheduleHardTrackTimer(room);
      broadcastRoom(room, { kind: 'TRACK_DRAWN', playerName: player.name });
      return;
    }

    if (type === 'BUY_REVEALED_CARD' && isActive && room.phase === 'turn_start') {
      if (player.coins < 3) return;
      const card = drawNextCard(room);
      if (!card) return;
      player.coins -= 3;
      room.turnCounter += 1;
      room.currentCard = card;
      room.isBoughtCard = true;
      room.swappedThisTurn = true;
      room.animeGuessResult = 'skipped';
      room.guessedAnimeLabel = null;
      room.selectedSlotIndex = null;
      room.exactYearGuess = null;
      room.challenges = [];
      room.passedChallengePlayerIds = [];
      room.resolution = null;
      room.trackStartedAt = null;
      room.trackEndsAt = null;
      room.phase = 'position_card';
      room.boughtEndsAt = Date.now() + BOUGHT_CARD_DURATION_MS;
      clearRoomTimers(room);
      room.boughtTimer = setTimeout(() => triggerTimeout(room), BOUGHT_CARD_DURATION_MS);
      broadcastRoom(room, { kind: 'BOUGHT_CARD', playerName: player.name });
      return;
    }

    if (
      type === 'SWAP_SONG' &&
      isActive &&
      !room.isBoughtCard &&
      !room.swappedThisTurn &&
      (room.phase === 'guess_anime' || room.phase === 'position_card')
    ) {
      if (player.coins < 1) return;
      if (room.currentCard) room.discardPile.push(room.currentCard);
      const card = drawNextCard(room);
      if (!card) return;
      player.coins -= 1;
      room.turnCounter += 1;
      room.currentCard = card;
      room.swappedThisTurn = true;
      room.animeGuessResult = 'pending';
      room.guessedAnimeLabel = null;
      room.selectedSlotIndex = null;
      room.exactYearGuess = null;
      room.trackStartedAt = Date.now();
      room.phase = 'guess_anime';
      scheduleHardTrackTimer(room);
      broadcastRoom(room, { kind: 'SONG_SWAPPED', playerName: player.name });
      return;
    }

    if (
      type === 'FREE_SWAP_BROKEN_TRACK' &&
      isActive &&
      !room.isBoughtCard &&
      (room.phase === 'guess_anime' || room.phase === 'position_card')
    ) {
      if (room.currentCard) room.discardPile.push(room.currentCard);
      const card = drawNextCard(room);
      if (!card) return;
      room.turnCounter += 1;
      room.currentCard = card;
      room.animeGuessResult = 'pending';
      room.guessedAnimeLabel = null;
      room.selectedSlotIndex = null;
      room.exactYearGuess = null;
      room.trackStartedAt = Date.now();
      room.phase = 'guess_anime';
      scheduleHardTrackTimer(room);
      broadcastRoom(room);
      return;
    }

    if (type === 'SUBMIT_ANIME_GUESS' && isActive && room.phase === 'guess_anime' && room.currentCard) {
      const guessedCard = CATALOG_BY_ID.get(msg.guessedCardId);
      const guessedMalId = Number(msg.guessedMalId || guessedCard?.malId || 0);
      const label = String(msg.guessedLabel || guessedCard?.title || '').trim();
      const isCorrect =
        (guessedMalId > 0 && guessedMalId === room.currentCard.malId) ||
        Boolean(guessedCard && guessedCard.id === room.currentCard.id);
      if (isCorrect) {
        player.coins += 1;
        if (player.accountId) {
          await addAccountYen(player.accountId, MATCH_YEN_REWARDS.animeGuess).catch(() => {});
        }
      }
      room.animeGuessResult = isCorrect ? 'correct' : 'wrong';
      room.guessedAnimeLabel = label;
      room.phase = 'position_card';
      broadcastRoom(room, {
        kind: 'GUESS_FEEDBACK',
        status: isCorrect ? 'correct' : 'wrong',
        label,
        playerName: player.name,
        yenEarned: isCorrect && player.accountId ? MATCH_YEN_REWARDS.animeGuess : 0,
      });
      return;
    }

    if (type === 'SKIP_ANIME_GUESS' && isActive && room.phase === 'guess_anime') {
      room.animeGuessResult = 'skipped';
      room.guessedAnimeLabel = null;
      room.phase = 'position_card';
      broadcastRoom(room);
      return;
    }

    if (type === 'PREVIEW_SLOT' && isActive && room.phase === 'position_card') {
      const slot = Number(msg.slotIndex);
      if (Number.isInteger(slot) && slot >= 0 && slot <= player.timeline.length) {
        room.selectedSlotIndex = slot;
        broadcastRoom(room);
      }
      return;
    }

    if (type === 'SET_EXACT_YEAR' && isActive && room.phase === 'position_card') {
      const yr = Number(msg.year);
      if (Number.isInteger(yr) && yr >= 1960 && yr <= 2030) {
        room.exactYearGuess = yr;
        room.selectedSlotIndex = findSlotIndexForYear(player.timeline, yr);
        broadcastRoom(room);
      } else if (msg.year === null) {
        room.exactYearGuess = null;
        broadcastRoom(room);
      }
      return;
    }

    if (
      type === 'CONFIRM_POSITION' &&
      isActive &&
      room.phase === 'position_card' &&
      room.selectedSlotIndex !== null
    ) {
      if (getEffectiveRequireExactYear(room.settings) && !room.isBoughtCard && !room.exactYearGuess) {
        sendJson(ws, { type: 'ERROR', message: 'Digite o ano exato de estreia (4 dígitos, ex: 2016)!' });
        return;
      }
      clearRoomTimers(room);
      room.boughtEndsAt = null;
      room.trackEndsAt = null;

      // Bought card or solo game -> resolve right away
      if (room.isBoughtCard || room.players.length <= 1) {
        triggerReveal(room);
        return;
      }

      // Check if any other connected player has coins to challenge
      const hasEligible = room.players.some(
        (p, idx) => idx !== room.activePlayerIndex && p.connected && p.coins >= 1
      );

      if (!hasEligible) {
        triggerReveal(room);
        return;
      }

      room.phase = 'challenge_window';
      room.challenges = [];
      room.passedChallengePlayerIds = [];
      room.challengeEndsAt = Date.now() + CHALLENGE_DURATION_MS;
      room.challengeTimer = setTimeout(() => {
        triggerReveal(room);
      }, CHALLENGE_DURATION_MS);

      broadcastRoom(room, { kind: 'CHALLENGE_OPENED', activePlayerName: player.name });
      return;
    }

    if (
      type === 'SONG_ENDED' &&
      isActive &&
      !room.isBoughtCard &&
      (room.phase === 'guess_anime' || room.phase === 'position_card')
    ) {
      triggerTimeout(room);
      return;
    }

    // --- DYNAMIC 10-SECOND CHALLENGE WINDOW ---
    if (type === 'PLACE_CHALLENGE' && !isActive && room.phase === 'challenge_window') {
      const slot = Number(msg.slotIndex);
      const activePlayer = room.players[room.activePlayerIndex];
      if (!Number.isInteger(slot) || slot < 0 || slot > activePlayer.timeline.length) return;

      if (player.coins < 1) {
        sendJson(ws, { type: 'ERROR', message: 'Você não tem moedas suficientes para duvidar.' });
        return;
      }
      if (room.challenges.some((c) => c.playerId === player.id)) {
        sendJson(ws, { type: 'ERROR', message: 'Você já apostou nesta rodada.' });
        return;
      }
      if (slot === room.selectedSlotIndex) {
        sendJson(ws, { type: 'ERROR', message: 'Não pode duvidar no mesmo espaço do jogador da vez!' });
        return;
      }
      const takenBy = room.challenges.find((c) => c.slotIndex === slot);
      if (takenBy) {
        const taker = room.players.find((p) => p.id === takenBy.playerId);
        sendJson(ws, {
          type: 'ERROR',
          message: `Espaço já tomado por ${taker?.name || 'outro jogador'}! Escolha outro espaço!`,
        });
        return;
      }

      player.coins -= 1;
      room.challenges.push({
        playerId: player.id,
        slotIndex: slot,
        timestamp: Date.now(),
      });
      room.passedChallengePlayerIds = room.passedChallengePlayerIds.filter((id) => id !== player.id);

      checkEarlyChallengeFinish(room);
      broadcastRoom(room, {
        kind: 'CHALLENGE_PLACED',
        playerName: player.name,
        slotIndex: slot,
      });
      return;
    }

    if (type === 'PASS_CHALLENGE' && !isActive && room.phase === 'challenge_window') {
      if (room.challenges.some((c) => c.playerId === player.id)) return;
      if (!room.passedChallengePlayerIds.includes(player.id)) {
        room.passedChallengePlayerIds.push(player.id);
      }
      checkEarlyChallengeFinish(room);
      broadcastRoom(room);
      return;
    }

    if (
      type === 'NEXT_TURN' &&
      (isActive || isHost) &&
      (room.phase === 'reveal' || room.phase === 'timeout')
    ) {
      if (room.winnerId) {
        room.screen = 'victory';
        broadcastRoom(room, { kind: 'VICTORY' });
        return;
      }

      const nextIdx = (room.activePlayerIndex + 1) % room.players.length;
      const nextRound = nextIdx === 0 ? room.roundNumber + 1 : room.roundNumber;
      room.activePlayerIndex = nextIdx;
      room.roundNumber = nextRound;
      room.phase = 'turn_start';
      room.currentCard = null;
      room.isBoughtCard = false;
      room.swappedThisTurn = false;
      room.animeGuessResult = 'pending';
      room.guessedAnimeLabel = null;
      room.selectedSlotIndex = null;
      room.exactYearGuess = null;
      room.challenges = [];
      room.passedChallengePlayerIds = [];
      room.challengeEndsAt = null;
      room.boughtEndsAt = null;
      room.trackStartedAt = null;
      room.trackEndsAt = null;
      room.resolution = null;

      broadcastRoom(room);
      return;
    }
  }

  // --- VICTORY ACTIONS ---
  if (room.screen === 'victory' && isHost) {
    if (type === 'REMATCH') {
      startMatchInRoom(room);
      return;
    }
    if (type === 'BACK_TO_WAITING') {
      clearRoomTimers(room);
      room.screen = 'waiting';
      room.winnerId = null;
      room.resolution = null;
      room.currentCard = null;
      room.players.forEach((p) => {
        p.coins = 2;
        p.timeline = [];
      });
      broadcastRoom(room);
      return;
    }
  }
}

function handleDisconnect(ws, explicitLeave = false) {
  const code = ws._roomCode;
  const playerId = ws._playerId;
  if (!code || !playerId) return;

  ws._roomCode = null;
  ws._playerId = null;

  const room = rooms.get(code);
  if (!room) return;

  const idx = room.players.findIndex((p) => p.id === playerId);
  if (idx === -1) return;

  if (room.screen === 'waiting' || explicitLeave) {
    const leaving = room.players[idx];
    if (room.screen === 'waiting') {
      room.players.splice(idx, 1);
      if (room.players.length === 0) {
        clearRoomTimers(room);
        rooms.delete(code);
        return;
      }
      if (room.hostId === playerId) {
        room.hostId = room.players[0].id;
      }
      broadcastRoom(room, { kind: 'PLAYER_LEFT', playerName: leaving.name });
      return;
    }
  }

  // Mid-game disconnect: keep seat so they can reconnect cleanly!
  room.players[idx].connected = false;
  room.players[idx].ws = null;
  if (room.phase === 'challenge_window') {
    checkEarlyChallengeFinish(room);
  }
  broadcastRoom(room);
}

// Periodically clean up rooms inactive for > 45 minutes
setInterval(() => {
  const cutoff = Date.now() - 45 * 60 * 1000;
  for (const [code, room] of rooms.entries()) {
    const anyConnected = room.players.some((p) => p.connected);
    if (!anyConnected && room.lastActivity < cutoff) {
      clearRoomTimers(room);
      rooms.delete(code);
    }
  }
}, 5 * 60 * 1000);

// --- HTTP + Static File Server (for single-port production deploy!) ---
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 100_000) {
        reject(new Error('Body too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', reject);
  });
}

function getBearerToken(req) {
  const auth = String(req.headers.authorization || '');
  if (auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  return '';
}

function writeJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/api/health') {
    writeJson(res, 200, {
      ok: true,
      rooms: rooms.size,
      catalog: CATALOG.length,
      storage: getStorageMode(),
    });
    return;
  }

  if (urlPath === '/api/mal/fetch' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const usernames = normalizeMalUsernames(body.usernames);
      if (usernames.length === 0) {
        writeJson(res, 400, {
          error: 'Informe pelo menos um nome de usuário válido do MyAnimeList.',
        });
        return;
      }
      const resolved = await resolveMalDeck(usernames, CATALOG_BY_MAL_ID, body.statuses);
      writeJson(res, 200, { ok: true, ...resolved });
    } catch (err) {
      console.error('MAL fetch error:', err);
      writeJson(res, 500, { error: 'Erro ao consultar listas do MyAnimeList.' });
    }
    return;
  }

  // --- SOLO INFINITO (SURVIVAL / ENDLESS) API ---
  if (urlPath === '/api/solo/leaderboard' && req.method === 'GET') {
    try {
      const leaderboard = await getSoloLeaderboard(10);
      writeJson(res, 200, { leaderboard });
    } catch (err) {
      console.error('Solo leaderboard error:', err);
      writeJson(res, 500, { error: 'Erro ao carregar ranking Solo.' });
    }
    return;
  }

  if (urlPath === '/api/solo/start' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const token = getBearerToken(req);
      const account = token ? await getAccountByToken(token).catch(() => null) : null;

      const difficulty = VALID_DIFFICULTIES.has(body.difficulty) ? body.difficulty : 'medium';
      const trackLimitSec = sanitizeCustomTrackLimitSec(body.trackLimitSec);
      const requireExactYear = Boolean(body.requireExactYear);
      const op1Only = Boolean(body.op1Only);
      const malUsernames = normalizeMalUsernames(body.malUsernames);
      const malStatuses = normalizeMalStatuses(body.malStatuses);

      let deckPool;
      if (difficulty === 'mal') {
        if (malUsernames.length === 0) {
          writeJson(res, 400, {
            error: 'Carregue pelo menos um usuário do MyAnimeList antes de iniciar.',
          });
          return;
        }
        const resolved = await resolveMalDeck(malUsernames, CATALOG_BY_MAL_ID, malStatuses);
        deckPool = op1Only
          ? resolved.cards.filter((c) => c.themeSlug === 'OP1')
          : resolved.cards;
      } else {
        const poolKey = op1Only ? `${difficulty}_op1` : difficulty;
        deckPool = CATALOG_BY_DIFFICULTY[poolKey] || CATALOG;
      }

      const result = await startSoloSession({
        accountId: account?.id || null,
        config: {
          difficulty,
          trackLimitSec,
          requireExactYear,
          op1Only,
          malUsernames: difficulty === 'mal' ? malUsernames : undefined,
          malStatuses: difficulty === 'mal' ? malStatuses : undefined,
        },
        deckPool,
      });

      if (result.error) {
        writeJson(res, 400, { error: result.error });
        return;
      }
      writeJson(res, 200, result);
    } catch (err) {
      console.error('Solo start error:', err);
      writeJson(res, 500, { error: 'Erro ao iniciar o modo Solo Infinito.' });
    }
    return;
  }

  if (urlPath === '/api/solo/place' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const token = getBearerToken(req);
      const account = token ? await getAccountByToken(token).catch(() => null) : null;
      const result = await placeSoloCard({
        sessionId: String(body.sessionId || ''),
        accountId: account?.id || null,
        slotIndex: body.slotIndex,
        exactYearGuess: body.exactYearGuess,
      });
      if (result.error) {
        writeJson(res, 400, { error: result.error });
        return;
      }
      writeJson(res, 200, result);
    } catch (err) {
      console.error('Solo place error:', err);
      writeJson(res, 500, { error: 'Erro ao validar jogada Solo.' });
    }
    return;
  }

  if (urlPath === '/api/solo/timeout' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const token = getBearerToken(req);
      const account = token ? await getAccountByToken(token).catch(() => null) : null;
      const result = await timeoutSoloRun({
        sessionId: String(body.sessionId || ''),
        accountId: account?.id || null,
      });
      if (result.error) {
        writeJson(res, 400, { error: result.error });
        return;
      }
      writeJson(res, 200, result);
    } catch (err) {
      console.error('Solo timeout error:', err);
      writeJson(res, 500, { error: 'Erro ao encerrar tempo no Solo.' });
    }
    return;
  }

  if (urlPath === '/api/solo/free-swap' && req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const token = getBearerToken(req);
      const account = token ? await getAccountByToken(token).catch(() => null) : null;
      const result = freeSwapBrokenSoloTrack({
        sessionId: String(body.sessionId || ''),
        accountId: account?.id || null,
      });
      if (result.error) {
        writeJson(res, 400, { error: result.error });
        return;
      }
      writeJson(res, 200, result);
    } catch (err) {
      console.error('Solo swap error:', err);
      writeJson(res, 500, { error: 'Erro ao trocar faixa no Solo.' });
    }
    return;
  }

  // --- AUTH & MASTERY API ---
  if (urlPath.startsWith('/api/')) {
    try {
      if (urlPath === '/api/auth/register' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const result = await registerAccount(body.username, body.password, body.favoriteColor);
        if (result.error) {
          writeJson(res, 400, { error: result.error });
          return;
        }
        writeJson(res, 200, result);
        return;
      }

      if (urlPath === '/api/auth/login' && req.method === 'POST') {
        const body = await readJsonBody(req);
        const result = await loginAccount(body.username, body.password);
        if (result.error) {
          writeJson(res, 401, { error: result.error });
          return;
        }
        writeJson(res, 200, result);
        return;
      }

      if (urlPath === '/api/auth/me' && req.method === 'GET') {
        const token = getBearerToken(req);
        const account = await getAccountByToken(token);
        if (!account) {
          writeJson(res, 401, { error: 'Sessão inválida ou expirada.' });
          return;
        }
        writeJson(res, 200, { account });
        return;
      }

      if (urlPath === '/api/auth/logout' && req.method === 'POST') {
        const token = getBearerToken(req);
        await logoutSession(token);
        writeJson(res, 200, { ok: true });
        return;
      }

      if (urlPath === '/api/auth/color' && req.method === 'POST') {
        const token = getBearerToken(req);
        const account = await getAccountByToken(token);
        if (!account) {
          writeJson(res, 401, { error: 'Não autenticado.' });
          return;
        }
        const body = await readJsonBody(req);
        if (PLAYER_COLORS.includes(body.color)) {
          await updateAccountColor(account.id, body.color);
        }
        writeJson(res, 200, { ok: true });
        return;
      }

      if (urlPath === '/api/local/record-guess' && req.method === 'POST') {
        const token = getBearerToken(req);
        const account = await getAccountByToken(token);
        if (!account) {
          writeJson(res, 401, { error: 'Não autenticado.' });
          return;
        }
        await addAccountYen(account.id, MATCH_YEN_REWARDS.animeGuess);
        const refreshed = await getAccountByToken(token);
        writeJson(res, 200, { account: refreshed, yenEarned: MATCH_YEN_REWARDS.animeGuess });
        return;
      }

      if (urlPath === '/api/local/record-card' && req.method === 'POST') {
        const token = getBearerToken(req);
        const account = await getAccountByToken(token);
        if (!account) {
          writeJson(res, 401, { error: 'Não autenticado.' });
          return;
        }
        const body = await readJsonBody(req);
        if (!body.cardId || !CATALOG_BY_ID.has(body.cardId)) {
          writeJson(res, 400, { error: 'Carta inválida.' });
          return;
        }
        const update = await recordCardPlacement(account.id, body.cardId, {
          isChallengeSteal: Boolean(body.isChallengeSteal),
        });
        const refreshed = await getAccountByToken(token);
        writeJson(res, 200, { account: refreshed, update });
        return;
      }

      if (urlPath === '/api/local/record-victory' && req.method === 'POST') {
        const token = getBearerToken(req);
        const account = await getAccountByToken(token);
        if (!account) {
          writeJson(res, 401, { error: 'Não autenticado.' });
          return;
        }
        const body = await readJsonBody(req);
        const leftoverCoins = Math.max(0, Number(body.leftoverCoins || 0));
        const winTarget = Number(body.winTarget || 10);
        const isWinner = body.isWinner !== false;
        const result = await recordMatchVictory({
          winnerAccountId: isWinner ? account.id : null,
          participantAccountIds: [account.id],
          participantCoinsByAccountId: { [account.id]: leftoverCoins },
          winTarget,
        });
        const refreshed = await getAccountByToken(token);
        writeJson(res, 200, {
          account: refreshed,
          lootboxAwarded: result.lootboxAwarded,
          boxesAwarded: isWinner ? result.winnerBoxes : result.loserBoxes,
        });
        return;
      }

      if (urlPath === '/api/shop/buy-vinyl' && req.method === 'POST') {
        const token = getBearerToken(req);
        const account = await getAccountByToken(token);
        if (!account) {
          writeJson(res, 401, { error: 'Faça login para comprar na Loja Ichiraku.' });
          return;
        }
        const body = await readJsonBody(req);
        const result = await buyAccountVinyl(account.id, body.vinylId);
        if (result.error) {
          writeJson(res, 400, { error: result.error });
          return;
        }
        for (const r of rooms.values()) {
          let touched = false;
          for (const p of r.players) {
            if (p.accountId === account.id) {
              p.equippedVinylId = result.account.equippedVinylId;
              touched = true;
            }
          }
          if (touched) broadcastRoom(r);
        }
        writeJson(res, 200, result);
        return;
      }

      if (urlPath === '/api/shop/equip-vinyl' && req.method === 'POST') {
        const token = getBearerToken(req);
        const account = await getAccountByToken(token);
        if (!account) {
          writeJson(res, 401, { error: 'Não autenticado.' });
          return;
        }
        const body = await readJsonBody(req);
        const result = await equipAccountVinyl(account.id, body.vinylId || null);
        if (result.error) {
          writeJson(res, 400, { error: result.error });
          return;
        }
        for (const r of rooms.values()) {
          let touched = false;
          for (const p of r.players) {
            if (p.accountId === account.id) {
              p.equippedVinylId = result.account.equippedVinylId;
              touched = true;
            }
          }
          if (touched) broadcastRoom(r);
        }
        writeJson(res, 200, result);
        return;
      }

      if (urlPath === '/api/lootbox/open' && req.method === 'POST') {
        const token = getBearerToken(req);
        const account = await getAccountByToken(token);
        if (!account) {
          writeJson(res, 401, { error: 'Faça login para abrir caixas.' });
          return;
        }
        const result = await openAccountLootbox(account.id);
        if (result.error) {
          writeJson(res, 400, { error: result.error });
          return;
        }
        // Sync newly unlocked art live for any active room the player is in
        for (const r of rooms.values()) {
          let touched = false;
          for (const p of r.players) {
            if (p.accountId === account.id) {
              p.unlockedArts = result.account.unlockedArts;
              p.disabledArts = result.account.disabledArts;
              touched = true;
            }
          }
          if (touched) broadcastRoom(r);
        }
        writeJson(res, 200, result);
        return;
      }

      if (urlPath === '/api/auth/toggle-art' && req.method === 'POST') {
        const token = getBearerToken(req);
        const account = await getAccountByToken(token);
        if (!account) {
          writeJson(res, 401, { error: 'Não autenticado.' });
          return;
        }
        const body = await readJsonBody(req);
        const result = await toggleAccountFranchiseArt(account.id, body.artId, Boolean(body.enabled));
        if (result.error) {
          writeJson(res, 400, { error: result.error });
          return;
        }
        // Sync toggled art live for any active room the player is in
        for (const r of rooms.values()) {
          let touched = false;
          for (const p of r.players) {
            if (p.accountId === account.id) {
              p.unlockedArts = result.account.unlockedArts;
              p.disabledArts = result.account.disabledArts;
              touched = true;
            }
          }
          if (touched) broadcastRoom(r);
        }
        writeJson(res, 200, result);
        return;
      }

      writeJson(res, 404, { error: 'Endpoint não encontrado.' });
      return;
    } catch (err) {
      console.error('API error:', err);
      writeJson(res, 500, { error: 'Erro interno no servidor.' });
      return;
    }
  }

  // Serve built frontend from dist/ with gzip compression & asset caching
  if (fs.existsSync(DIST_DIR)) {
    const safePath = path.normalize(urlPath).replace(/^(\.\.[/\\])+/, '');
    let filePath = path.join(DIST_DIR, safePath === '/' ? 'index.html' : safePath);
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(DIST_DIR, 'index.html');
    }
    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    const isHashedAsset = safePath.startsWith('assets') || safePath.startsWith('/assets');
    const cacheHeader = isHashedAsset ? 'public, max-age=31536000, immutable' : 'no-cache';
    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    const compressible = ['.html', '.js', '.css', '.json', '.svg'].includes(ext);

    if (compressible && acceptEncoding.includes('gzip')) {
      const raw = fs.readFileSync(filePath);
      const gz = zlib.gzipSync(raw);
      res.writeHead(200, {
        'Content-Type': contentType,
        'Content-Encoding': 'gzip',
        'Cache-Control': cacheHeader,
        'Content-Length': gz.length,
      });
      res.end(gz);
      return;
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Cache-Control': cacheHeader,
    });
    fs.createReadStream(filePath).pipe(res);
    return;
  }

  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('ANISON Online Room Server running. Start Vite dev server or run npm run build.');
});

const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws) => {
  ws.isAlive = true;
  ws.on('pong', () => {
    ws.isAlive = true;
  });

  ws.on('message', (data) => {
    handleMessage(ws, data).catch((err) => {
      console.error('WS handleMessage error:', err);
    });
  });
  ws.on('close', () => handleDisconnect(ws, false));
});

// Keepalive ping to prevent proxies/tunnels from dropping idle WebSockets
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) {
      ws.terminate();
      continue;
    }
    ws.isAlive = false;
    ws.ping();
  }
}, 25_000);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`ANISON Room Server pronto em http://127.0.0.1:${PORT} (WS: /ws) · ${CATALOG.length} OPs`);
});
