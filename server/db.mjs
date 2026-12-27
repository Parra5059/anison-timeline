import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { ALL_ART_IDS, rollLootboxDrop } from './cardArts.mjs';
import {
  ALL_VINYL_IDS,
  DUPLICATE_YEN_BY_RARITY,
  getMasteryMilestoneBonus,
  MATCH_YEN_REWARDS,
  VINYL_SHOP_ITEMS,
} from './vinylShop.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const LOCAL_DB_PATH = path.join(__dirname, '.db-data.json');

const SUPABASE_URL = (process.env.SUPABASE_URL || '').replace(/\/+$/, '');
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY || '';
const USE_SUPABASE = Boolean(SUPABASE_URL && SUPABASE_SERVICE_KEY);

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password, storedHash) {
  const [salt, keyHex] = String(storedHash || '').split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function newId(prefix) {
  return `${prefix}-${crypto.randomBytes(8).toString('hex')}`;
}

function newToken() {
  return crypto.randomBytes(28).toString('hex');
}

// --- Local JSON Persistence (used automatically when Supabase env vars are not set) ---
let localStore = {
  accounts: [], // { id, username, username_lower, password_hash, favorite_color, matches_won, matches_played, created_at }
  sessions: {}, // token -> account_id
  mastery: {},  // account_id -> { [card_id]: { wins, last_won_at } }
};

function loadLocalStore() {
  if (USE_SUPABASE) return;
  try {
    if (fs.existsSync(LOCAL_DB_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(LOCAL_DB_PATH, 'utf8'));
      localStore = {
        accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
        sessions: parsed.sessions && typeof parsed.sessions === 'object' ? parsed.sessions : {},
        mastery: parsed.mastery && typeof parsed.mastery === 'object' ? parsed.mastery : {},
      };
    }
  } catch {
    // Keep default empty store
  }
}

function saveLocalStore() {
  if (USE_SUPABASE) return;
  try {
    fs.writeFileSync(LOCAL_DB_PATH, JSON.stringify(localStore, null, 2), 'utf8');
  } catch {
    // Ignore write errors
  }
}

loadLocalStore();

// --- Supabase REST Helper (zero extra npm dependencies!) ---
async function sbFetch(restPath, options = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${restPath}`, {
    ...options,
    headers: {
      apikey: SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_KEY}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Supabase ${res.status}: ${txt.slice(0, 200)}`);
  }
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

const SOLO_BEST_KEY = '__solo_best__';

function formatPublicAccount(acc, masteryMap = {}, bestSoloStreak = 0) {
  const unlockedArts = Array.isArray(acc.unlocked_arts) ? acc.unlocked_arts : [];
  const disabledArts = Array.isArray(acc.disabled_arts) ? acc.disabled_arts : [];
  const unlockedVinyls = Array.isArray(acc.unlocked_vinyls) ? acc.unlocked_vinyls : [];
  const equippedVinylId =
    acc.equipped_vinyl_id && unlockedVinyls.includes(acc.equipped_vinyl_id)
      ? acc.equipped_vinyl_id
      : null;
  return {
    id: acc.id,
    username: acc.username,
    favoriteColor: acc.favorite_color || '#E04F2E',
    matchesWon: Number(acc.matches_won || 0),
    matchesPlayed: Number(acc.matches_played || 0),
    lootboxes: Number(acc.lootboxes || 0),
    yen: Number(acc.yen || 0),
    bestSoloStreak: Number(bestSoloStreak || 0),
    unlockedArts,
    disabledArts,
    unlockedVinyls,
    equippedVinylId,
    createdAt: acc.created_at,
    mastery: masteryMap, // { [cardId]: wins }
  };
}

export function getStorageMode() {
  return USE_SUPABASE ? 'supabase' : 'local-json';
}

export async function getMasteryMap(accountId) {
  if (!accountId) return {};
  if (USE_SUPABASE) {
    const rows = await sbFetch(
      `track_mastery?account_id=eq.${encodeURIComponent(accountId)}&select=card_id,wins`
    );
    const map = {};
    for (const r of rows || []) {
      if (r.card_id && !String(r.card_id).startsWith('__') && r.wins > 0) {
        map[r.card_id] = Number(r.wins);
      }
    }
    return map;
  }

  const raw = localStore.mastery[accountId] || {};
  const map = {};
  for (const [cardId, info] of Object.entries(raw)) {
    if (!cardId.startsWith('__') && info && info.wins > 0) map[cardId] = Number(info.wins);
  }
  return map;
}

export async function getAccountSoloBest(accountId) {
  if (!accountId) return 0;
  if (USE_SUPABASE) {
    const rows = await sbFetch(
      `track_mastery?account_id=eq.${encodeURIComponent(accountId)}&card_id=eq.${encodeURIComponent(
        SOLO_BEST_KEY
      )}&select=wins`
    );
    return Number(rows?.[0]?.wins || 0);
  }
  return Number(localStore.mastery[accountId]?.[SOLO_BEST_KEY]?.wins || 0);
}

export async function registerAccount(usernameRaw, passwordRaw, favoriteColor = '#E04F2E') {
  const username = String(usernameRaw || '').trim().slice(0, 20);
  const password = String(passwordRaw || '');
  if (username.length < 2) {
    return { error: 'O apelido precisa ter pelo menos 2 caracteres.' };
  }
  if (password.length < 4) {
    return { error: 'A senha precisa ter pelo menos 4 caracteres.' };
  }

  const usernameLower = username.toLowerCase();
  const passwordHash = hashPassword(password);
  const id = newId('acc');
  const token = newToken();
  const now = new Date().toISOString();

  if (USE_SUPABASE) {
    const existing = await sbFetch(
      `accounts?username_lower=eq.${encodeURIComponent(usernameLower)}&select=id`
    );
    if (existing && existing.length > 0) {
      return { error: 'Esse apelido já está em uso. Tente outro ou faça login!' };
    }
    await sbFetch('accounts', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        id,
        username,
        username_lower: usernameLower,
        password_hash: passwordHash,
        favorite_color: favoriteColor,
        matches_won: 0,
        matches_played: 0,
        lootboxes: 0,
        yen: 0,
        unlocked_arts: [],
        disabled_arts: [],
        unlocked_vinyls: [],
        equipped_vinyl_id: null,
        created_at: now,
      }),
    });
    await sbFetch('sessions', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ token, account_id: id, created_at: now }),
    });
    return {
      token,
      account: formatPublicAccount(
        {
          id,
          username,
          favorite_color: favoriteColor,
          matches_won: 0,
          matches_played: 0,
          lootboxes: 0,
          yen: 0,
          unlocked_arts: [],
          disabled_arts: [],
          unlocked_vinyls: [],
          equipped_vinyl_id: null,
          created_at: now,
        },
        {}
      ),
    };
  }

  if (localStore.accounts.some((a) => a.username_lower === usernameLower)) {
    return { error: 'Esse apelido já está em uso. Tente outro ou faça login!' };
  }

  const acc = {
    id,
    username,
    username_lower: usernameLower,
    password_hash: passwordHash,
    favorite_color: favoriteColor,
    matches_won: 0,
    matches_played: 0,
    lootboxes: 0,
    yen: 0,
    unlocked_arts: [],
    disabled_arts: [],
    unlocked_vinyls: [],
    equipped_vinyl_id: null,
    created_at: now,
  };
  localStore.accounts.push(acc);
  localStore.sessions[token] = id;
  localStore.mastery[id] = {};
  saveLocalStore();

  return { token, account: formatPublicAccount(acc, {}) };
}

export async function loginAccount(usernameRaw, passwordRaw) {
  const usernameLower = String(usernameRaw || '').trim().toLowerCase();
  const password = String(passwordRaw || '');
  if (!usernameLower || !password) {
    return { error: 'Informe apelido e senha.' };
  }

  let acc = null;
  if (USE_SUPABASE) {
    const rows = await sbFetch(
      `accounts?username_lower=eq.${encodeURIComponent(usernameLower)}&select=*`
    );
    acc = rows?.[0] || null;
  } else {
    acc = localStore.accounts.find((a) => a.username_lower === usernameLower) || null;
  }

  if (!acc || !verifyPassword(password, acc.password_hash)) {
    return { error: 'Apelido ou senha incorretos.' };
  }

  const token = newToken();
  const now = new Date().toISOString();

  if (USE_SUPABASE) {
    await sbFetch('sessions', {
      method: 'POST',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ token, account_id: acc.id, created_at: now }),
    });
  } else {
    localStore.sessions[token] = acc.id;
    saveLocalStore();
  }

  const [mastery, soloBest] = await Promise.all([
    getMasteryMap(acc.id),
    getAccountSoloBest(acc.id),
  ]);
  return { token, account: formatPublicAccount(acc, mastery, soloBest) };
}

export async function getAccountByToken(token) {
  if (!token) return null;

  let accountId = null;
  if (USE_SUPABASE) {
    const rows = await sbFetch(
      `sessions?token=eq.${encodeURIComponent(token)}&select=account_id`
    );
    accountId = rows?.[0]?.account_id || null;
    if (!accountId) return null;
    const accRows = await sbFetch(
      `accounts?id=eq.${encodeURIComponent(accountId)}&select=*`
    );
    const acc = accRows?.[0];
    if (!acc) return null;
    const [mastery, soloBest] = await Promise.all([
      getMasteryMap(acc.id),
      getAccountSoloBest(acc.id),
    ]);
    return formatPublicAccount(acc, mastery, soloBest);
  }

  accountId = localStore.sessions[token] || null;
  if (!accountId) return null;
  const acc = localStore.accounts.find((a) => a.id === accountId);
  if (!acc) return null;
  const [mastery, soloBest] = await Promise.all([
    getMasteryMap(acc.id),
    getAccountSoloBest(acc.id),
  ]);
  return formatPublicAccount(acc, mastery, soloBest);
}

export async function logoutSession(token) {
  if (!token) return;
  if (USE_SUPABASE) {
    await sbFetch(`sessions?token=eq.${encodeURIComponent(token)}`, { method: 'DELETE' });
    return;
  }
  delete localStore.sessions[token];
  saveLocalStore();
}

export async function updateAccountColor(accountId, color) {
  if (!accountId || !color) return;
  if (USE_SUPABASE) {
    await sbFetch(`accounts?id=eq.${encodeURIComponent(accountId)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ favorite_color: color }),
    });
    return;
  }
  const acc = localStore.accounts.find((a) => a.id === accountId);
  if (acc) {
    acc.favorite_color = color;
    saveLocalStore();
  }
}

/**
 * Adds Yen (¥) currency to an account for the Ichiraku Vinyl Shop.
 */
export async function addAccountYen(accountId, delta) {
  const amount = Math.floor(Number(delta || 0));
  if (!accountId || amount <= 0) return 0;

  if (USE_SUPABASE) {
    const rows = await sbFetch(
      `accounts?id=eq.${encodeURIComponent(accountId)}&select=yen`
    );
    const cur = rows?.[0];
    if (!cur) return 0;
    const nextYen = Number(cur.yen || 0) + amount;
    await sbFetch(`accounts?id=eq.${encodeURIComponent(accountId)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ yen: nextYen }),
    });
    return nextYen;
  }

  const acc = localStore.accounts.find((a) => a.id === accountId);
  if (!acc) return 0;
  acc.yen = Number(acc.yen || 0) + amount;
  saveLocalStore();
  return acc.yen;
}

/**
 * Immediately increments +1 mastery whenever a logged-in player places/steals a card onto their timeline,
 * and awards Yen (¥) for placement, new discovery, challenge steal, and mastery tier-ups!
 */
export async function recordCardPlacement(accountId, cardId, opts = {}) {
  if (!accountId || !cardId) return null;
  const isChallengeSteal = Boolean(opts.isChallengeSteal);
  const yenMultiplier = Number(opts.yenMultiplier || 1);
  const now = new Date().toISOString();

  let previousWins = 0;
  let newWins = 1;

  if (USE_SUPABASE) {
    const rows = await sbFetch(
      `track_mastery?account_id=eq.${encodeURIComponent(accountId)}&card_id=eq.${encodeURIComponent(cardId)}&select=wins`
    );
    previousWins = Number(rows?.[0]?.wins || 0);
    newWins = previousWins + 1;
    await sbFetch('track_mastery?on_conflict=account_id,card_id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify([
        { account_id: accountId, card_id: cardId, wins: newWins, last_won_at: now },
      ]),
    });
  } else {
    if (!localStore.mastery[accountId]) {
      localStore.mastery[accountId] = {};
    }
    const bucket = localStore.mastery[accountId];
    previousWins = Number(bucket[cardId]?.wins || 0);
    newWins = previousWins + 1;
    bucket[cardId] = { wins: newWins, last_won_at: now };
    saveLocalStore();
  }

  let yenEarned = MATCH_YEN_REWARDS.cardPlaced;
  if (previousWins === 0) yenEarned += MATCH_YEN_REWARDS.newDiscovery;
  if (isChallengeSteal) yenEarned += MATCH_YEN_REWARDS.challengeSteal;
  yenEarned += getMasteryMilestoneBonus(previousWins, newWins);
  yenEarned = Math.round(yenEarned * yenMultiplier);

  await addAccountYen(accountId, yenEarned);
  return { cardId, previousWins, newWins, yenEarned };
}

/**
 * Registers a completed match:
 * - Increments `matches_played`, awards finish + leftover-coin Yen, and +1 LOOTBOX for every logged-in participant
 * - Winner gets +2 LOOTBOXES (10 or 15 cards) or +3 LOOTBOXES (20 cards) + victory Yen!
 */
export async function recordMatchVictory({
  winnerAccountId,
  participantAccountIds = [],
  participantCoinsByAccountId = {},
  winTarget = 10,
}) {
  const uniqueParticipants = [...new Set(participantAccountIds.filter(Boolean))];
  const winnerBoxes = Number(winTarget) >= 20 ? 3 : 2;
  const loserBoxes = 1;
  const lootboxesByAccountId = {};
  let lootboxAwarded = false;

  if (USE_SUPABASE) {
    for (const accId of uniqueParticipants) {
      const rows = await sbFetch(
        `accounts?id=eq.${encodeURIComponent(accId)}&select=matches_played,matches_won,lootboxes,yen`
      );
      const cur = rows?.[0];
      if (!cur) continue;
      const isWin = accId === winnerAccountId;
      const boxesGain = isWin ? winnerBoxes : loserBoxes;
      lootboxesByAccountId[accId] = boxesGain;
      lootboxAwarded = true;
      const leftoverCoins = Math.max(0, Number(participantCoinsByAccountId[accId] || 0));
      const yenGain =
        MATCH_YEN_REWARDS.matchFinish +
        (isWin ? MATCH_YEN_REWARDS.matchWin : 0) +
        leftoverCoins * MATCH_YEN_REWARDS.leftoverCoin;
      await sbFetch(`accounts?id=eq.${encodeURIComponent(accId)}`, {
        method: 'PATCH',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({
          matches_played: Number(cur.matches_played || 0) + 1,
          matches_won: Number(cur.matches_won || 0) + (isWin ? 1 : 0),
          lootboxes: Number(cur.lootboxes || 0) + boxesGain,
          yen: Number(cur.yen || 0) + yenGain,
        }),
      });
    }
    return { lootboxAwarded, winnerBoxes, loserBoxes, lootboxesByAccountId };
  }

  for (const accId of uniqueParticipants) {
    const acc = localStore.accounts.find((a) => a.id === accId);
    if (!acc) continue;
    acc.matches_played = Number(acc.matches_played || 0) + 1;
    const isWin = accId === winnerAccountId;
    const boxesGain = isWin ? winnerBoxes : loserBoxes;
    lootboxesByAccountId[accId] = boxesGain;
    lootboxAwarded = true;
    const leftoverCoins = Math.max(0, Number(participantCoinsByAccountId[accId] || 0));
    const yenGain =
      MATCH_YEN_REWARDS.matchFinish +
      (isWin ? MATCH_YEN_REWARDS.matchWin : 0) +
      leftoverCoins * MATCH_YEN_REWARDS.leftoverCoin;
    acc.yen = Number(acc.yen || 0) + yenGain;
    acc.lootboxes = Number(acc.lootboxes || 0) + boxesGain;
    if (isWin) {
      acc.matches_won = Number(acc.matches_won || 0) + 1;
    }
  }

  saveLocalStore();
  return { lootboxAwarded, winnerBoxes, loserBoxes, lootboxesByAccountId };
}

export async function openAccountLootbox(accountId) {
  if (!accountId) return { error: 'Não autenticado.' };

  if (USE_SUPABASE) {
    const rows = await sbFetch(
      `accounts?id=eq.${encodeURIComponent(accountId)}&select=*`
    );
    const acc = rows?.[0];
    if (!acc) return { error: 'Conta não encontrada.' };
    if (Number(acc.lootboxes || 0) < 1) {
      return { error: 'Você não tem caixas disponíveis. Vença uma partida para ganhar 1 caixa!' };
    }

    const owned = Array.isArray(acc.unlocked_arts) ? acc.unlocked_arts : [];
    const drop = rollLootboxDrop(owned);
    const nextUnlocked = owned.includes(drop.artId) ? owned : [...owned, drop.artId];
    const nextBoxes = Math.max(0, Number(acc.lootboxes || 0) - 1);
    const duplicateYen = drop.isDuplicate ? Number(DUPLICATE_YEN_BY_RARITY[drop.rarity] || 50) : 0;
    const nextYen = Number(acc.yen || 0) + duplicateYen;

    await sbFetch(`accounts?id=eq.${encodeURIComponent(accountId)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        lootboxes: nextBoxes,
        unlocked_arts: nextUnlocked,
        yen: nextYen,
      }),
    });

    const mastery = await getMasteryMap(accountId);
    return {
      drop: { ...drop, duplicateYen },
      account: formatPublicAccount(
        { ...acc, lootboxes: nextBoxes, unlocked_arts: nextUnlocked, yen: nextYen },
        mastery
      ),
    };
  }

  const acc = localStore.accounts.find((a) => a.id === accountId);
  if (!acc) return { error: 'Conta não encontrada.' };
  if (Number(acc.lootboxes || 0) < 1) {
    return { error: 'Você não tem caixas disponíveis. Vença uma partida para ganhar 1 caixa!' };
  }

  const owned = Array.isArray(acc.unlocked_arts) ? acc.unlocked_arts : [];
  const drop = rollLootboxDrop(owned);
  if (!owned.includes(drop.artId)) {
    acc.unlocked_arts = [...owned, drop.artId];
  } else {
    acc.unlocked_arts = owned;
  }
  const duplicateYen = drop.isDuplicate ? Number(DUPLICATE_YEN_BY_RARITY[drop.rarity] || 50) : 0;
  acc.yen = Number(acc.yen || 0) + duplicateYen;
  acc.lootboxes = Math.max(0, Number(acc.lootboxes || 0) - 1);
  saveLocalStore();

  const mastery = await getMasteryMap(accountId);
  return { drop: { ...drop, duplicateYen }, account: formatPublicAccount(acc, mastery) };
}

/**
 * Buys a Vinyl Skin from the Ichiraku Vinyl Shop using Yen (¥) and auto-equips it!
 */
export async function buyAccountVinyl(accountId, vinylId) {
  if (!accountId) return { error: 'Faça login para comprar na Loja Ichiraku.' };
  const item = VINYL_SHOP_ITEMS[String(vinylId || '')];
  if (!item) return { error: 'Vinil não encontrado na loja.' };

  if (USE_SUPABASE) {
    const rows = await sbFetch(
      `accounts?id=eq.${encodeURIComponent(accountId)}&select=*`
    );
    const acc = rows?.[0];
    if (!acc) return { error: 'Conta não encontrada.' };
    const owned = Array.isArray(acc.unlocked_vinyls) ? acc.unlocked_vinyls : [];
    if (owned.includes(item.id)) {
      return { error: 'Você já possui este vinil!' };
    }
    const currentYen = Number(acc.yen || 0);
    if (currentYen < item.price) {
      return { error: `Ienes insuficientes! Faltam ${item.price - currentYen} ¥.` };
    }
    const nextYen = currentYen - item.price;
    const nextOwned = [...owned, item.id];
    await sbFetch(`accounts?id=eq.${encodeURIComponent(accountId)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        yen: nextYen,
        unlocked_vinyls: nextOwned,
        equipped_vinyl_id: item.id,
      }),
    });
    const mastery = await getMasteryMap(accountId);
    return {
      account: formatPublicAccount(
        { ...acc, yen: nextYen, unlocked_vinyls: nextOwned, equipped_vinyl_id: item.id },
        mastery
      ),
    };
  }

  const acc = localStore.accounts.find((a) => a.id === accountId);
  if (!acc) return { error: 'Conta não encontrada.' };
  const owned = Array.isArray(acc.unlocked_vinyls) ? acc.unlocked_vinyls : [];
  if (owned.includes(item.id)) {
    return { error: 'Você já possui este vinil!' };
  }
  const currentYen = Number(acc.yen || 0);
  if (currentYen < item.price) {
    return { error: `Ienes insuficientes! Faltam ${item.price - currentYen} ¥.` };
  }
  acc.yen = currentYen - item.price;
  acc.unlocked_vinyls = [...owned, item.id];
  acc.equipped_vinyl_id = item.id;
  saveLocalStore();

  const mastery = await getMasteryMap(accountId);
  return { account: formatPublicAccount(acc, mastery) };
}

/**
 * Equips an owned Vinyl Skin (or null to return to classic player-colored vinyl).
 */
export async function equipAccountVinyl(accountId, vinylId) {
  if (!accountId) return { error: 'Não autenticado.' };
  const target = vinylId ? String(vinylId) : null;
  if (target && !ALL_VINYL_IDS.has(target)) {
    return { error: 'Vinil inválido.' };
  }

  if (USE_SUPABASE) {
    const rows = await sbFetch(
      `accounts?id=eq.${encodeURIComponent(accountId)}&select=*`
    );
    const acc = rows?.[0];
    if (!acc) return { error: 'Conta não encontrada.' };
    const owned = Array.isArray(acc.unlocked_vinyls) ? acc.unlocked_vinyls : [];
    if (target && !owned.includes(target)) {
      return { error: 'Você ainda não comprou este vinil.' };
    }
    await sbFetch(`accounts?id=eq.${encodeURIComponent(accountId)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ equipped_vinyl_id: target }),
    });
    const mastery = await getMasteryMap(accountId);
    return {
      account: formatPublicAccount({ ...acc, equipped_vinyl_id: target }, mastery),
    };
  }

  const acc = localStore.accounts.find((a) => a.id === accountId);
  if (!acc) return { error: 'Conta não encontrada.' };
  const owned = Array.isArray(acc.unlocked_vinyls) ? acc.unlocked_vinyls : [];
  if (target && !owned.includes(target)) {
    return { error: 'Você ainda não comprou este vinil.' };
  }
  acc.equipped_vinyl_id = target;
  saveLocalStore();

  const mastery = await getMasteryMap(accountId);
  return { account: formatPublicAccount(acc, mastery) };
}

/**
 * Toggles a specific unlocked franchise art ON or OFF (enabled by default as soon as unlocked!).
 */
export async function toggleAccountFranchiseArt(accountId, artId, enabled) {
  if (!accountId) return { error: 'Não autenticado.' };
  const target = String(artId || '');
  if (!ALL_ART_IDS.has(target)) {
    return { error: 'Arte inválida.' };
  }

  if (USE_SUPABASE) {
    const rows = await sbFetch(
      `accounts?id=eq.${encodeURIComponent(accountId)}&select=*`
    );
    const acc = rows?.[0];
    if (!acc) return { error: 'Conta não encontrada.' };
    const owned = Array.isArray(acc.unlocked_arts) ? acc.unlocked_arts : [];
    if (!owned.includes(target)) {
      return { error: 'Você ainda não desbloqueou essa arte.' };
    }
    const prevDisabled = Array.isArray(acc.disabled_arts) ? acc.disabled_arts : [];
    const nextDisabled = enabled
      ? prevDisabled.filter((id) => id !== target)
      : [...new Set([...prevDisabled, target])];

    await sbFetch(`accounts?id=eq.${encodeURIComponent(accountId)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ disabled_arts: nextDisabled }),
    });
    const mastery = await getMasteryMap(accountId);
    return { account: formatPublicAccount({ ...acc, disabled_arts: nextDisabled }, mastery) };
  }

  const acc = localStore.accounts.find((a) => a.id === accountId);
  if (!acc) return { error: 'Conta não encontrada.' };
  const owned = Array.isArray(acc.unlocked_arts) ? acc.unlocked_arts : [];
  if (!owned.includes(target)) {
    return { error: 'Você ainda não desbloqueou essa arte.' };
  }
  const prevDisabled = Array.isArray(acc.disabled_arts) ? acc.disabled_arts : [];
  acc.disabled_arts = enabled
    ? prevDisabled.filter((id) => id !== target)
    : [...new Set([...prevDisabled, target])];
  saveLocalStore();
  const mastery = await getMasteryMap(accountId);
  return { account: formatPublicAccount(acc, mastery) };
}

export async function addAccountLootboxes(accountId, delta) {
  const amount = Math.floor(Number(delta || 0));
  if (!accountId || amount <= 0) return 0;

  if (USE_SUPABASE) {
    const rows = await sbFetch(
      `accounts?id=eq.${encodeURIComponent(accountId)}&select=lootboxes`
    );
    const cur = rows?.[0];
    if (!cur) return 0;
    const nextBoxes = Number(cur.lootboxes || 0) + amount;
    await sbFetch(`accounts?id=eq.${encodeURIComponent(accountId)}`, {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({ lootboxes: nextBoxes }),
    });
    return nextBoxes;
  }

  const acc = localStore.accounts.find((a) => a.id === accountId);
  if (!acc) return 0;
  acc.lootboxes = Number(acc.lootboxes || 0) + amount;
  saveLocalStore();
  return acc.lootboxes;
}

/**
 * Records a Solo Infinito card hit: increments song mastery, awards custom solo Yen + discovery/mastery bonus.
 */
export async function recordSoloCardHit(accountId, cardId, baseSoloYen) {
  if (!accountId || !cardId) return null;
  const now = new Date().toISOString();
  let previousWins = 0;
  let newWins = 1;

  if (USE_SUPABASE) {
    const rows = await sbFetch(
      `track_mastery?account_id=eq.${encodeURIComponent(accountId)}&card_id=eq.${encodeURIComponent(
        cardId
      )}&select=wins`
    );
    previousWins = Number(rows?.[0]?.wins || 0);
    newWins = previousWins + 1;
    await sbFetch('track_mastery?on_conflict=account_id,card_id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify([
        { account_id: accountId, card_id: cardId, wins: newWins, last_won_at: now },
      ]),
    });
  } else {
    if (!localStore.mastery[accountId]) localStore.mastery[accountId] = {};
    const bucket = localStore.mastery[accountId];
    previousWins = Number(bucket[cardId]?.wins || 0);
    newWins = previousWins + 1;
    bucket[cardId] = { wins: newWins, last_won_at: now };
    saveLocalStore();
  }

  let yenEarned = Math.max(0, Math.round(Number(baseSoloYen || 0)));
  if (previousWins === 0) yenEarned += MATCH_YEN_REWARDS.newDiscovery;
  yenEarned += getMasteryMilestoneBonus(previousWins, newWins);

  await addAccountYen(accountId, yenEarned);
  return { cardId, previousWins, newWins, yenEarned };
}

/**
 * Updates an account's personal best Solo Infinito streak (stored cleanly in track_mastery under __solo_best__).
 */
export async function updateSoloBestStreak(accountId, streak) {
  const val = Math.max(0, Math.floor(Number(streak || 0)));
  if (!accountId) return { previousBest: 0, newBest: val, isNewRecord: false };

  const previousBest = await getAccountSoloBest(accountId);
  if (val <= previousBest) {
    return { previousBest, newBest: previousBest, isNewRecord: false };
  }

  const now = new Date().toISOString();
  if (USE_SUPABASE) {
    await sbFetch('track_mastery?on_conflict=account_id,card_id', {
      method: 'POST',
      headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: JSON.stringify([
        { account_id: accountId, card_id: SOLO_BEST_KEY, wins: val, last_won_at: now },
      ]),
    });
  } else {
    if (!localStore.mastery[accountId]) localStore.mastery[accountId] = {};
    localStore.mastery[accountId][SOLO_BEST_KEY] = { wins: val, last_won_at: now };
    saveLocalStore();
  }

  return { previousBest, newBest: val, isNewRecord: true };
}

/**
 * Returns Top N global Solo Infinito records across all accounts.
 */
export async function getSoloLeaderboard(limit = 10) {
  const cap = Math.max(1, Math.min(25, Number(limit) || 10));

  if (USE_SUPABASE) {
    const rows = await sbFetch(
      `track_mastery?card_id=eq.${encodeURIComponent(
        SOLO_BEST_KEY
      )}&wins=gt.0&order=wins.desc,last_won_at.asc&limit=${cap}&select=account_id,wins,last_won_at`
    );
    if (!rows || rows.length === 0) return [];
    const accIds = rows.map((r) => r.account_id);
    const inClause = accIds.map((id) => `"${id}"`).join(',');
    const accRows = await sbFetch(
      `accounts?id=in.(${encodeURIComponent(inClause)})&select=id,username,favorite_color,equipped_vinyl_id`
    ).catch(async () => {
      const list = [];
      for (const id of accIds) {
        const one = await sbFetch(
          `accounts?id=eq.${encodeURIComponent(id)}&select=id,username,favorite_color,equipped_vinyl_id`
        );
        if (one?.[0]) list.push(one[0]);
      }
      return list;
    });
    const byId = new Map((accRows || []).map((a) => [a.id, a]));
    return rows
      .map((r) => {
        const acc = byId.get(r.account_id);
        if (!acc) return null;
        return {
          username: acc.username,
          favoriteColor: acc.favorite_color || '#E04F2E',
          equippedVinylId: acc.equipped_vinyl_id || null,
          bestStreak: Number(r.wins || 0),
        };
      })
      .filter(Boolean);
  }

  const list = [];
  for (const acc of localStore.accounts) {
    const rec = localStore.mastery[acc.id]?.[SOLO_BEST_KEY];
    if (rec && rec.wins > 0) {
      list.push({
        username: acc.username,
        favoriteColor: acc.favorite_color || '#E04F2E',
        equippedVinylId: acc.equipped_vinyl_id || null,
        bestStreak: Number(rec.wins),
        lastWonAt: rec.last_won_at || '',
      });
    }
  }
  list.sort((a, b) => b.bestStreak - a.bestStreak || a.lastWonAt.localeCompare(b.lastWonAt));
  return list.slice(0, cap).map(({ username, favoriteColor, equippedVinylId, bestStreak }) => ({
    username,
    favoriteColor,
    equippedVinylId,
    bestStreak,
  }));
}
