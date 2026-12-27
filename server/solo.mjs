// Server-authoritative Solo Infinito (Survival / Endless) engine
// Zero spoilers, instant arcade resolution, difficulty multipliers, reduced box milestones, and personal best tracking.

import crypto from 'node:crypto';
import {
  addAccountLootboxes,
  getAccountSoloBest,
  recordSoloCardHit,
  updateSoloBestStreak,
} from './db.mjs';

const SOLO_SESSION_TTL_MS = 35 * 60 * 1000;
const TIMER_GRACE_MS = 2000;
const MIN_MAL_REWARD_OPS = 40;

const soloSessions = new Map();

// Periodically purge stale solo runs
setInterval(() => {
  const cutoff = Date.now() - SOLO_SESSION_TTL_MS;
  for (const [id, run] of soloSessions.entries()) {
    if (run.lastActivity < cutoff) soloSessions.delete(id);
  }
}, 5 * 60 * 1000);

export function computeSoloMultiplier(config) {
  const deckM =
    config.difficulty === 'hard'
      ? 1.5
      : config.difficulty === 'medium'
      ? 1.2
      : 1.0;
  const timeM =
    config.trackLimitSec === 15
      ? 1.5
      : config.trackLimitSec === 20
      ? 1.3
      : config.trackLimitSec === 30
      ? 1.15
      : 1.0;
  const yearM = config.requireExactYear ? 2.0 : 1.0;
  const opM = config.op1Only ? 0.85 : 1.0;
  return Math.round(deckM * timeM * yearM * opM * 100) / 100;
}

/**
 * Reduced Lootbox milestone schedule:
 * - Normal timeline: 12, 24, 40, then every +20 (60, 80, ...)
 * - Exact year mode: 6, 12, 20, then every +10 (30, 40, ...)
 */
export function isSoloBoxMilestone(streak, requireExactYear) {
  if (streak <= 0) return false;
  if (requireExactYear) {
    if (streak === 6 || streak === 12 || streak === 20) return true;
    return streak > 20 && (streak - 20) % 10 === 0;
  }
  if (streak === 12 || streak === 24 || streak === 40) return true;
  return streak > 40 && (streak - 40) % 20 === 0;
}

export function getSoloBoxBounds(streak, requireExactYear) {
  const base = requireExactYear ? [0, 6, 12, 20] : [0, 12, 24, 40];
  const step = requireExactYear ? 10 : 20;
  const lastBase = base[base.length - 1];

  if (streak < lastBase) {
    for (let i = 0; i < base.length - 1; i++) {
      if (streak < base[i + 1]) {
        return { prevBoxAt: base[i], nextBoxAt: base[i + 1] };
      }
    }
  }
  const stepsPast = Math.floor((streak - lastBase) / step);
  const prevBoxAt = lastBase + stepsPast * step;
  return { prevBoxAt, nextBoxAt: prevBoxAt + step };
}

function isValidSlot(timeline, slotIndex, cardYear) {
  const left = slotIndex > 0 ? timeline[slotIndex - 1] : null;
  const right = slotIndex < timeline.length ? timeline[slotIndex] : null;
  const geLeft = left === null || cardYear >= left.year;
  const leRight = right === null || cardYear <= right.year;
  return geLeft && leRight;
}

function insertChronologically(timeline, card) {
  const next = [...timeline];
  const idx = next.findIndex((c) => c.year > card.year);
  if (idx === -1) next.push(card);
  else next.splice(idx, 0, card);
  return next;
}

function shuffleUniform(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function projectMysteryCard(card, turnCounter) {
  if (!card) return null;
  return {
    id: `solo-mystery-${turnCounter}`,
    malId: 0,
    catalogCode: card.catalogCode,
    title: '???',
    titleEnglish: null,
    titleNative: null,
    year: 0,
    season: null,
    themeSlug: 'OP',
    songTitle: '???',
    artists: [],
    audioUrl: card.audioUrl,
    videoUrl: null,
    coverUrl: null,
    accentColor: null,
    myStatus: '',
    myScore: 0,
    type: '',
    genres: [],
  };
}

function serializeSoloRun(run) {
  const { prevBoxAt, nextBoxAt } = getSoloBoxBounds(run.streak, run.config.requireExactYear);
  return {
    sessionId: run.sessionId,
    config: run.config,
    status: run.status,
    streak: run.streak,
    bestBeforeRun: run.bestBeforeRun,
    isNewRecord: run.isNewRecord,
    multiplier: run.multiplier,
    rewardsEnabled: run.rewardsEnabled,
    deckTotal: run.deckTotal,
    remainingCount: run.deck.length,
    totalYenEarned: run.totalYenEarned,
    totalBoxesEarned: run.totalBoxesEarned,
    nextBoxAt,
    prevBoxAt,
    timeline: run.timeline,
    currentCard:
      run.status === 'playing' ? projectMysteryCard(run.currentCard, run.turnCounter) : null,
    trackEndsAt: run.status === 'playing' ? run.trackEndsAt : null,
    failedCard: run.failedCard,
    failReason: run.failReason,
    lastHitCard: run.lastHitCard,
    lastHitYen: run.lastHitYen,
    lastHitBoxes: run.lastHitBoxes,
    serverNow: Date.now(),
  };
}

function drawNextTrackForRun(run) {
  const next = run.deck.shift() || null;
  run.turnCounter += 1;
  run.currentCard = next;
  if (!next) {
    run.status = 'cleared';
    run.trackEndsAt = null;
    return;
  }
  run.trackEndsAt = run.config.trackLimitSec
    ? Date.now() + run.config.trackLimitSec * 1000
    : null;
}

export async function startSoloSession({ accountId, config, deckPool }) {
  if (!Array.isArray(deckPool) || deckPool.length < 3) {
    return { error: 'Baralho insuficiente para iniciar o Solo Infinito (mínimo 3 OPs).' };
  }

  const shuffled = shuffleUniform(deckPool);
  const starter = shuffled.shift();
  const multiplier = computeSoloMultiplier(config);
  const rewardsEnabled = !(config.difficulty === 'mal' && deckPool.length < MIN_MAL_REWARD_OPS);
  const bestBeforeRun = accountId ? await getAccountSoloBest(accountId).catch(() => 0) : 0;

  const sessionId = `solo-${crypto.randomBytes(10).toString('hex')}`;
  const run = {
    sessionId,
    accountId: accountId || null,
    config,
    status: 'playing',
    streak: 0,
    bestBeforeRun,
    isNewRecord: false,
    multiplier,
    rewardsEnabled,
    deckTotal: deckPool.length,
    deck: shuffled,
    timeline: [starter],
    currentCard: null,
    turnCounter: 0,
    trackEndsAt: null,
    totalYenEarned: 0,
    totalBoxesEarned: 0,
    failedCard: null,
    failReason: null,
    lastHitCard: null,
    lastHitYen: 0,
    lastHitBoxes: 0,
    lastActivity: Date.now(),
  };

  drawNextTrackForRun(run);
  soloSessions.set(sessionId, run);
  return { state: serializeSoloRun(run) };
}

export async function placeSoloCard({ sessionId, accountId, slotIndex, exactYearGuess }) {
  const run = soloSessions.get(sessionId);
  if (!run) return { error: 'Partida Solo expirada ou não encontrada.' };
  if (run.accountId && accountId && run.accountId !== accountId) {
    return { error: 'Sessão pertence a outra conta.' };
  }
  run.lastActivity = Date.now();
  if (run.status !== 'playing' || !run.currentCard) {
    return { state: serializeSoloRun(run) };
  }

  const card = run.currentCard;

  // Enforce server-side track time limit (with short network grace)
  if (run.trackEndsAt && Date.now() > run.trackEndsAt + TIMER_GRACE_MS) {
    run.status = 'gameover';
    run.failedCard = card;
    run.failReason = `Tempo esgotado! ${card.title} estreou em ${card.year}.`;
    run.trackEndsAt = null;
    if (run.accountId && run.rewardsEnabled && run.streak > 0) {
      const rec = await updateSoloBestStreak(run.accountId, run.streak).catch(() => null);
      if (rec?.isNewRecord) run.isNewRecord = true;
    }
    return { hit: false, timeout: true, revealedCard: card, state: serializeSoloRun(run) };
  }

  const requireExact = Boolean(run.config.requireExactYear);
  const parsedYear = Number(exactYearGuess);
  const slot = Number(slotIndex);

  let isHit = false;
  if (requireExact) {
    if (!Number.isInteger(parsedYear) || parsedYear < 1950 || parsedYear > 2030) {
      return { error: 'Digite um ano válido de 4 dígitos (ex: 2016).' };
    }
    isHit = parsedYear === card.year;
  } else {
    if (!Number.isInteger(slot) || slot < 0 || slot > run.timeline.length) {
      return { error: 'Posição inválida na estante.' };
    }
    isHit = isValidSlot(run.timeline, slot, card.year);
  }

  if (!isHit) {
    run.status = 'gameover';
    run.failedCard = card;
    run.trackEndsAt = null;
    run.failReason = requireExact
      ? `Você chutou ${parsedYear}, mas ${card.title} estreou em ${card.year}.`
      : `Posição incorreta — ${card.title} estreou em ${card.year}.`;
    if (run.accountId && run.rewardsEnabled && run.streak > 0) {
      const rec = await updateSoloBestStreak(run.accountId, run.streak).catch(() => null);
      if (rec?.isNewRecord) run.isNewRecord = true;
    }
    return { hit: false, timeout: false, revealedCard: card, state: serializeSoloRun(run) };
  }

  // HIT!
  run.timeline = insertChronologically(run.timeline, card);
  run.streak += 1;
  run.lastHitCard = card;

  const baseYen = 18 + Math.floor((run.streak - 1) / 5) * 5;
  const scaledYen = Math.round(baseYen * run.multiplier);
  let actualYenEarned = 0;
  let boxesNow = 0;

  if (run.rewardsEnabled) {
    if (run.accountId) {
      const hitRes = await recordSoloCardHit(run.accountId, card.id, scaledYen).catch(() => null);
      actualYenEarned = hitRes?.yenEarned ?? scaledYen;

      if (isSoloBoxMilestone(run.streak, requireExact)) {
        boxesNow = 1;
        await addAccountLootboxes(run.accountId, 1).catch(() => {});
      }

      if (run.streak > run.bestBeforeRun) {
        const rec = await updateSoloBestStreak(run.accountId, run.streak).catch(() => null);
        if (rec?.isNewRecord) run.isNewRecord = true;
      }
    } else {
      // Guest preview numbers (not persisted to an account)
      actualYenEarned = scaledYen;
      if (isSoloBoxMilestone(run.streak, requireExact)) boxesNow = 1;
    }
  }

  run.lastHitYen = actualYenEarned;
  run.lastHitBoxes = boxesNow;
  run.totalYenEarned += actualYenEarned;
  run.totalBoxesEarned += boxesNow;

  // Draw next track right away (track timer starts fresh!)
  drawNextTrackForRun(run);

  return {
    hit: true,
    revealedCard: card,
    yenEarned: actualYenEarned,
    boxesEarnedNow: boxesNow,
    state: serializeSoloRun(run),
  };
}

export async function timeoutSoloRun({ sessionId, accountId }) {
  const run = soloSessions.get(sessionId);
  if (!run) return { error: 'Partida Solo expirada ou não encontrada.' };
  if (run.accountId && accountId && run.accountId !== accountId) {
    return { error: 'Sessão pertence a outra conta.' };
  }
  run.lastActivity = Date.now();
  if (run.status !== 'playing' || !run.currentCard) {
    return { state: serializeSoloRun(run) };
  }

  const card = run.currentCard;
  run.status = 'gameover';
  run.failedCard = card;
  run.trackEndsAt = null;
  run.failReason = `Tempo esgotado! ${card.title} estreou em ${card.year}.`;
  if (run.accountId && run.rewardsEnabled && run.streak > 0) {
    const rec = await updateSoloBestStreak(run.accountId, run.streak).catch(() => null);
    if (rec?.isNewRecord) run.isNewRecord = true;
  }

  return { hit: false, timeout: true, revealedCard: card, state: serializeSoloRun(run) };
}

export function freeSwapBrokenSoloTrack({ sessionId, accountId }) {
  const run = soloSessions.get(sessionId);
  if (!run) return { error: 'Partida Solo expirada ou não encontrada.' };
  if (run.accountId && accountId && run.accountId !== accountId) {
    return { error: 'Sessão pertence a outra conta.' };
  }
  run.lastActivity = Date.now();
  if (run.status !== 'playing') return { state: serializeSoloRun(run) };
  drawNextTrackForRun(run);
  return { state: serializeSoloRun(run) };
}
