// MyAnimeList public list fetcher + AnisongDB on-the-fly opening resolver
// Zero API keys required: uses MAL public load.json + local catalog + AnisongDB fallback with in-memory cache.

const AUDIO_CDN = 'https://naedist.animemusicquiz.com/';
const USER_CACHE_TTL_MS = 10 * 60 * 1000; // 10 min
const MAX_USERS_PER_REQUEST = 10;
const MAX_PAGES_PER_USER = 5; // up to 1,500 entries per user

const SEASON_EN_TO_PT = {
  winter: 'Inverno',
  spring: 'Primavera',
  summer: 'Verão',
  fall: 'Outono',
  autumn: 'Outono',
};

const SKIP_MEDIA_TYPES = new Set(['movie', 'music', 'special', 'pv', 'cm', 'tv special']);

const VALID_MAL_STATUSES = new Set([1, 2, 3, 4, 6]);
export const DEFAULT_MAL_STATUSES = [1, 2, 3, 4];

export function normalizeMalStatuses(input) {
  if (!Array.isArray(input) || input.length === 0) return [...DEFAULT_MAL_STATUSES];
  const clean = [];
  const seen = new Set();
  for (const val of input) {
    const n = Number(val);
    if (VALID_MAL_STATUSES.has(n) && !seen.has(n)) {
      seen.add(n);
      clean.push(n);
    }
  }
  return clean.length > 0 ? clean.sort((a, b) => a - b) : [...DEFAULT_MAL_STATUSES];
}

// In-memory caches
const userListCache = new Map(); // lowerUsername -> { fetchedAt, ok, entries, error }
const dynamicOpsByMalId = new Map(); // malId -> AnimeCard[]

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

export function normalizeMalUsernames(input) {
  const rawList = Array.isArray(input)
    ? input.flatMap((x) => String(x || '').split(/[\s,;]+/))
    : String(input || '').split(/[\s,;]+/);

  const seen = new Set();
  const clean = [];
  for (let token of rawList) {
    token = token.trim();
    if (!token) continue;
    // Support pasting full MAL profile/animelist URLs
    const urlMatch = token.match(
      /myanimelist\.net\/(?:profile|animelist)\/([a-zA-Z0-9_-]{2,20})/i
    );
    if (urlMatch) {
      token = urlMatch[1];
    }
    token = token.replace(/^@+/, '').replace(/\/+$/, '');
    if (!/^[a-zA-Z0-9_-]{2,20}$/.test(token)) continue;
    const key = token.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    clean.push(token);
    if (clean.length >= MAX_USERS_PER_REQUEST) break;
  }
  return clean;
}

function getFranchiseKey(title, english = '') {
  const t = `${title || ''} ${english || ''}`.toLowerCase();
  const rules = [
    [/one piece/, 'one-piece'],
    [/naruto/, 'naruto'],
    [/jojo|steel ball run/, 'jojo'],
    [/shingeki no kyojin|attack on titan/, 'shingeki-no-kyojin'],
    [/monogatari|bakemonogatari|nisemonogatari|owarimonogatari/, 'monogatari'],
    [/haikyuu/, 'haikyuu'],
    [/shokugeki no souma|food wars/, 'shokugeki'],
    [/boku no hero academia|my hero academia/, 'boku-no-hero'],
    [/pokemon/, 'pokemon'],
    [/kimetsu no yaiba|demon slayer/, 'kimetsu-no-yaiba'],
    [/jujutsu kaisen/, 'jujutsu-kaisen'],
    [/nanatsu no taizai|seven deadly sins/, 'nanatsu-no-taizai'],
    [/sword art online/, 'sword-art-online'],
    [/re:zero/, 're-zero'],
    [/kaguya-sama/, 'kaguya-sama'],
    [/hajime no ippo/, 'hajime-no-ippo'],
    [/dragon ball/, 'dragon-ball'],
    [/code geass/, 'code-geass'],
    [/mob psycho/, 'mob-psycho'],
    [/one punch man|one-punch man/, 'one-punch-man'],
    [/steins;gate/, 'steins-gate'],
    [/vinland saga/, 'vinland-saga'],
    [/ashita no joe/, 'ashita-no-joe'],
    [/kaiji/, 'kaiji'],
    [/cyberpunk: edgerunners/, 'cyberpunk-edgerunners'],
    [/houseki no kuni|land of the lustrous/, 'houseki-no-kuni'],
    [/shinseiki evangelion|neon genesis evangelion/, 'shinseiki-evangelion'],
    [/hunter x hunter|hunter×hunter/, 'hunter-x-hunter'],
    [/death note/, 'death-note'],
    [/tengen toppa gurren lagann|gurren lagann/, 'tengen-toppa-gurren-lagann'],
    [/baccano/, 'baccano'],
    [/ping pong the animation/, 'ping-pong-the-animation'],
    [/\bmonster\b/, 'monster'],
    [/bleach/, 'bleach'],
    [/gintama/, 'gintama'],
    [/black clover/, 'black-clover'],
    [/fairy tail/, 'fairy-tail'],
    [/fullmetal alchemist/, 'fullmetal-alchemist'],
  ];
  for (const [re, key] of rules) {
    if (re.test(t)) return key;
  }
  return String(title || '')
    .toLowerCase()
    .replace(/\s*\((?:19|20)\d{2}\)/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function parseVintage(vintageStr) {
  const m = String(vintageStr || '').match(/(Winter|Spring|Summer|Fall|Autumn)\s+(\d{4})/i);
  if (m) {
    return {
      season: SEASON_EN_TO_PT[m[1].toLowerCase()] || null,
      year: Number(m[2]),
    };
  }
  const y = String(vintageStr || '').match(/\b(19\d{2}|20\d{2})\b/);
  return { season: null, year: y ? Number(y[1]) : null };
}

function parseMalDateYear(dateStr) {
  // Format from MAL load.json: "MM-DD-YY"
  const m = String(dateStr || '').match(/^(\d{2})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  const yy = Number(m[3]);
  return yy >= 50 ? 1900 + yy : 2000 + yy;
}

function parseOpNumber(songType) {
  const m = String(songType || '').match(/Opening\s+(\d+)/i);
  return m ? Number(m[1]) : 1;
}

function estimateDynamicOpYear(startYear, endYear, seasonPt, opNum, totalOps) {
  const sYear = startYear || 2010;
  const eYear = endYear && endYear >= sYear ? endYear : sYear;
  if (opNum <= 1 || totalOps <= 1) return sYear;
  if (totalOps === 2 && seasonPt === 'Outono' && eYear > sYear) return sYear + 1;
  if (eYear <= sYear) return sYear;
  const span = eYear - sYear;
  const frac = (opNum - 1) / totalOps;
  return Math.max(sYear, Math.min(eYear, sYear + Math.round(frac * span)));
}

async function fetchSingleMalUserList(username) {
  const key = username.toLowerCase();
  const cached = userListCache.get(key);
  if (cached && Date.now() - cached.fetchedAt < USER_CACHE_TTL_MS) {
    return cached;
  }

  const entries = [];
  for (let page = 0; page < MAX_PAGES_PER_USER; page++) {
    const offset = page * 300;
    const url = `https://myanimelist.net/animelist/${encodeURIComponent(
      username
    )}/load.json?offset=${offset}&status=7`;

    let res;
    try {
      res = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(12_000),
      });
    } catch {
      const errObj = {
        fetchedAt: Date.now(),
        ok: false,
        entries: [],
        error: 'Tempo esgotado ao consultar o MyAnimeList',
      };
      return errObj;
    }

    if (res.status === 400 || res.status === 404) {
      const errObj = {
        fetchedAt: Date.now(),
        ok: false,
        entries: [],
        error: 'Usuário não encontrado no MAL',
      };
      userListCache.set(key, errObj);
      return errObj;
    }
    if (res.status === 403) {
      const errObj = {
        fetchedAt: Date.now(),
        ok: false,
        entries: [],
        error: 'Lista privada no MyAnimeList',
      };
      userListCache.set(key, errObj);
      return errObj;
    }
    if (!res.ok) {
      const errObj = {
        fetchedAt: Date.now(),
        ok: false,
        entries: [],
        error: `Erro MAL (${res.status})`,
      };
      return errObj;
    }

    let pageItems;
    try {
      pageItems = await res.json();
    } catch {
      const errObj = {
        fetchedAt: Date.now(),
        ok: false,
        entries: [],
        error: 'Resposta inválida do MAL',
      };
      return errObj;
    }

    if (!Array.isArray(pageItems) || pageItems.length === 0) break;
    entries.push(...pageItems);
    if (pageItems.length < 300) break;
    await sleep(250);
  }

  // Keep all valid statuses (1=Watching, 2=Completed, 3=On-Hold, 4=Dropped, 6=Plan to Watch)
  // so callers can toggle status filters dynamically without re-fetching MAL!
  // Still exclude movies, music videos, specials, and 1-episode OVAs.
  const filtered = [];
  const seenMal = new Set();
  for (const item of entries) {
    const status = Number(item.status);
    if (!VALID_MAL_STATUSES.has(status)) continue;
    const malId = Number(item.anime_id);
    if (!malId || seenMal.has(malId)) continue;
    const mediaType = String(item.anime_media_type_string || 'TV').toLowerCase();
    if (SKIP_MEDIA_TYPES.has(mediaType)) continue;
    const eps = Number(item.anime_num_episodes || 0);
    if (mediaType === 'ova' && eps === 1) continue;
    seenMal.add(malId);
    filtered.push({
      malId,
      status,
      title: String(item.anime_title || ''),
      titleEnglish: item.anime_title_eng ? String(item.anime_title_eng) : null,
      mediaType: String(item.anime_media_type_string || 'TV'),
      coverUrl: item.anime_image_path ? String(item.anime_image_path) : null,
      startYear: parseMalDateYear(item.anime_start_date_string),
      endYear: parseMalDateYear(item.anime_end_date_string),
      popularity: Number(item.anime_total_members || 0),
      genres: Array.isArray(item.genres)
        ? item.genres.map((g) => g?.name).filter(Boolean).slice(0, 4)
        : [],
    });
  }

  const result = { fetchedAt: Date.now(), ok: true, entries: filtered, error: null };
  userListCache.set(key, result);
  return result;
}

async function fetchAnisongDbByMalIds(malIds) {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch('https://anisongdb.com/api/mal_ids_request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({
          mal_ids: malIds,
          opening_filter: true,
          ending_filter: false,
          insert_filter: false,
          normal_broadcast: true,
          dub: false,
          rebroadcast: false,
        }),
        signal: AbortSignal.timeout(15_000),
      });
      if (res.status === 429) {
        await sleep(2500 * attempt);
        continue;
      }
      if (!res.ok) {
        await sleep(800 * attempt);
        continue;
      }
      const data = await res.json();
      return Array.isArray(data) ? data : [];
    } catch {
      await sleep(800 * attempt);
    }
  }
  return [];
}

/**
 * Resolves a playable AnimeCard[] deck from 1..10 public MyAnimeList usernames.
 * Uses local catalog first (instant), then fetches missing anime openings via AnisongDB with caching.
 */
export async function resolveMalDeck(rawUsernames, catalogByMalId, rawStatuses) {
  const usernames = normalizeMalUsernames(rawUsernames);
  const statuses = normalizeMalStatuses(rawStatuses);
  const statusSet = new Set(statuses);
  if (usernames.length === 0) {
    return {
      usernames: [],
      statuses,
      users: [],
      totalUniqueAnime: 0,
      totalOps: 0,
      cards: [],
    };
  }

  // Fetch all user lists in parallel (limited to <=10 users)
  const fetchedLists = await Promise.all(
    usernames.map(async (u) => ({ username: u, data: await fetchSingleMalUserList(u) }))
  );

  // Collect union of all MAL entries matching selected statuses + identify missing malIds
  const malMetaById = new Map();
  for (const { data } of fetchedLists) {
    if (!data.ok) continue;
    for (const entry of data.entries) {
      if (!statusSet.has(entry.status)) continue;
      if (!malMetaById.has(entry.malId)) {
        malMetaById.set(entry.malId, entry);
      }
    }
  }

  const missingMalIds = [];
  for (const malId of malMetaById.keys()) {
    if (catalogByMalId.has(malId)) continue;
    if (dynamicOpsByMalId.has(malId)) continue;
    missingMalIds.push(malId);
  }

  // Fetch missing anime openings from AnisongDB in batches of 45 (cap to 250 missing per request for fast UX)
  const cappedMissing = missingMalIds.slice(0, 250);
  const songsByMal = new Map();
  for (let i = 0; i < cappedMissing.length; i += 45) {
    const batch = cappedMissing.slice(i, i + 45);
    const songs = await fetchAnisongDbByMalIds(batch);
    for (const s of songs) {
      const mid = Number(s.linked_ids?.myanimelist);
      if (!mid || !s.audio) continue;
      if (!songsByMal.has(mid)) songsByMal.set(mid, []);
      songsByMal.get(mid).push(s);
    }
    if (i + 45 < cappedMissing.length) await sleep(350);
  }

  for (const malId of cappedMissing) {
    const rawSongs = songsByMal.get(malId) || [];
    if (rawSongs.length === 0) {
      dynamicOpsByMalId.set(malId, []);
      continue;
    }

    const meta = malMetaById.get(malId);
    const byOpNum = new Map();
    for (const s of rawSongs) {
      const opNum = parseOpNumber(s.songType);
      const existing = byOpNum.get(opNum);
      const score = (s.audio ? 2 : 0) + (s.HQ || s.MQ ? 1 : 0);
      const prevScore = existing ? (existing.audio ? 2 : 0) + (existing.HQ || existing.MQ ? 1 : 0) : -1;
      if (!existing || score > prevScore) byOpNum.set(opNum, s);
    }

    const sortedOps = [...byOpNum.entries()].sort((a, b) => a[0] - b[0]);
    const totalOps = sortedOps.length;
    const built = [];

    for (const [opNum, s] of sortedOps) {
      const vintage = parseVintage(s.animeVintage);
      const startYear = vintage.year || meta?.startYear || 2010;
      const year = estimateDynamicOpYear(startYear, meta?.endYear, vintage.season, opNum, totalOps);
      const videoFile = s.HQ || s.MQ || null;
      const artists = (s.artists || []).map((a) => a?.names?.[0]).filter(Boolean);
      if (artists.length === 0 && s.songArtist) artists.push(s.songArtist);

      const title = meta?.title || s.animeJPName || s.animeENName || `Anime #${malId}`;
      const titleEnglish = meta?.titleEnglish || s.animeENName || null;

      built.push({
        id: `mal-${malId}-op${opNum}`,
        malId,
        franchiseKey: getFranchiseKey(title, titleEnglish || ''),
        catalogCode: `MAL-${malId}`,
        title,
        titleEnglish,
        titleNative: null,
        year,
        season: opNum === 1 ? vintage.season : null,
        themeSlug: `OP${opNum}`,
        songTitle: s.songName || `Opening ${opNum}`,
        artists,
        audioUrl: `${AUDIO_CDN}${s.audio}`,
        videoUrl: videoFile ? `${AUDIO_CDN}${videoFile}` : null,
        coverUrl: meta?.coverUrl || null,
        accentColor: '#5B8DEF',
        myStatus: 'MAL',
        myScore: 0,
        popularity: meta?.popularity || 0,
        type: meta?.mediaType || s.animeType || 'TV',
        genres: meta?.genres || [],
      });
    }

    dynamicOpsByMalId.set(malId, built);
  }

  // Assemble union of playable cards + per-user stats
  const cardById = new Map();
  const playableAnimeIds = new Set();
  const usersSummary = [];

  for (const { username, data } of fetchedLists) {
    if (!data.ok) {
      usersSummary.push({
        username,
        ok: false,
        animeCount: 0,
        opCount: 0,
        error: data.error || 'Erro ao buscar lista',
      });
      continue;
    }

    let userPlayableAnime = 0;
    let userOps = 0;
    for (const entry of data.entries) {
      if (!statusSet.has(entry.status)) continue;
      const ops = catalogByMalId.get(entry.malId) || dynamicOpsByMalId.get(entry.malId) || [];
      if (ops.length === 0) continue;
      userPlayableAnime += 1;
      userOps += ops.length;
      playableAnimeIds.add(entry.malId);
      for (const card of ops) {
        if (!cardById.has(card.id)) {
          cardById.set(card.id, card);
        }
      }
    }

    usersSummary.push({
      username,
      ok: true,
      animeCount: userPlayableAnime,
      opCount: userOps,
    });
  }

  const cards = [...cardById.values()];
  return {
    usernames,
    statuses,
    users: usersSummary,
    totalUniqueAnime: playableAnimeIds.size,
    totalOps: cards.length,
    cards,
  };
}
