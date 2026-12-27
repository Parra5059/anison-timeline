import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');
const CATALOG_PATH = path.join(ROOT, 'src', 'data', 'catalog.json');
const AUDIO_CDN = 'https://naedist.animemusicquiz.com/';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const SEASON_PT = {
  WINTER: 'Inverno',
  SPRING: 'Primavera',
  SUMMER: 'Verão',
  FALL: 'Outono',
};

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
    [/danganronpa/, 'danganronpa'],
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
    [/noragami/, 'noragami'],
    [/dr\. stone/, 'dr-stone'],
    [/beastars/, 'beastars'],
    [/5-toubun|quintessential quintuplets/, '5-toubun'],
    [/yuru camp|laid-back camp/, 'yuru-camp'],
    [/yakusoku no neverland|promised neverland/, 'yakusoku-no-neverland'],
    [/komi-san|komi can't communicate/, 'komi-san'],
    [/mushoku tensei/, 'mushoku-tensei'],
    [/kanojo, okarishimasu|rent-a-girlfriend/, 'kanojo-okarishimasu'],
    [/youkoso jitsuryoku|classroom of the elite/, 'classroom-of-the-elite'],
    [/bleach/, 'bleach'],
    [/gintama/, 'gintama'],
    [/black clover/, 'black-clover'],
    [/fairy tail/, 'fairy-tail'],
    [/fullmetal alchemist/, 'fullmetal-alchemist'],
    [/tokyo ghoul/, 'tokyo-ghoul'],
    [/tokyo revengers/, 'tokyo-revengers'],
    [/spy x family|spy×family/, 'spy-x-family'],
    [/chainsaw man/, 'chainsaw-man'],
    [/solo leveling|ore dake level up/, 'solo-leveling'],
    [/frieren|sousou no frieren/, 'frieren'],
    [/oshi no ko/, 'oshi-no-ko'],
    [/blue lock/, 'blue-lock'],
    [/bungou stray dogs|bungo stray dogs/, 'bungou-stray-dogs'],
    [/kono subarashii|konosuba/, 'konosuba'],
    [/tensei shitara slime|that time i got reincarnated as a slime/, 'tensura'],
    [/overlord/, 'overlord'],
    [/tate no yuusha|rising of the shield hero/, 'shield-hero'],
    [/fire force|enen no shouboutai/, 'fire-force'],
    [/danmachi|dungeon ni deai/, 'danmachi'],
    [/fate\/stay|fate\/zero|fate\/apocrypha/, 'fate'],
    [/psycho-pass/, 'psycho-pass'],
    [/assassination classroom|ansatsu kyoushitsu/, 'ansatsu-kyoushitsu'],
    [/kuroko no basket/, 'kuroko-no-basket'],
    [/blue exorcist|ao no exorcist/, 'ao-no-exorcist'],
    [/made in abyss/, 'made-in-abyss'],
    [/fruits basket/, 'fruits-basket'],
    [/horimiya/, 'horimiya'],
    [/dandadan/, 'dandadan'],
    [/mashle/, 'mashle'],
    [/kaiju no\. 8|kaijuu 8-gou/, 'kaiju-no-8'],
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

async function aniListQuery(query, variables) {
  for (let attempt = 1; attempt <= 5; attempt++) {
    const res = await fetch('https://graphql.anilist.co', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query, variables }),
    });
    if (res.status === 429) {
      const wait = Math.max(Number(res.headers.get('Retry-After') || 8), 5) * 1000;
      console.log(`AniList 429, waiting ${wait}ms...`);
      await sleep(wait);
      continue;
    }
    if (!res.ok) {
      await sleep(1500 * attempt);
      continue;
    }
    const json = await res.json();
    return json.data;
  }
  throw new Error('AniList query failed after retries');
}

async function fetchAnisongDbBatch(anilistIds) {
  for (let attempt = 1; attempt <= 5; attempt++) {
    const res = await fetch('https://anisongdb.com/api/anilist_ids_request', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        anilist_ids: anilistIds,
        opening_filter: true,
        ending_filter: false,
        insert_filter: false,
        normal_broadcast: true,
        dub: false,
        rebroadcast: false,
      }),
    });
    if (res.status === 429) {
      await sleep(Math.max(Number(res.headers.get('Retry-After') || 4), 3) * 1000);
      continue;
    }
    if (!res.ok) {
      await sleep(1500 * attempt);
      continue;
    }
    return await res.json();
  }
  return [];
}

function estimateOpYear(media, opNum, totalOps) {
  const startYear = media.startDate?.year || media.seasonYear || 2010;
  const startMonth = media.startDate?.month || 1;
  const endYear = media.endDate?.year || (media.status === 'RELEASING' ? 2026 : startYear);
  const endMonth = media.endDate?.month || 12;

  if (opNum <= 1 || totalOps <= 1) return startYear;

  // Classic 2-cour Fall-start show (e.g. Oct 2020 -> Mar 2021): OP2 airs in Jan (startYear + 1)!
  if (totalOps === 2 && startMonth >= 9 && endYear > startYear) {
    return startYear + 1;
  }

  // Span interpolation across start..end
  const startTotalMonths = startYear * 12 + (startMonth - 1);
  const endTotalMonths = Math.max(startTotalMonths, endYear * 12 + (endMonth - 1));
  const spanMonths = endTotalMonths - startTotalMonths;
  if (spanMonths <= 2) return startYear;

  const fraction = (opNum - 1) / totalOps;
  const estMonths = startTotalMonths + Math.round(fraction * spanMonths);
  const estYear = Math.floor(estMonths / 12);
  return Math.max(startYear, Math.min(endYear, estYear));
}

function parseOpNumber(songType) {
  const m = String(songType || '').match(/Opening\s+(\d+)/i);
  return m ? Number(m[1]) : 1;
}

const existingCatalog = JSON.parse(fs.readFileSync(CATALOG_PATH, 'utf8'));
const existingMalIds = new Set(existingCatalog.map((c) => c.malId));
const existingCardIds = new Set(existingCatalog.map((c) => c.id));
console.log(`Loaded existing catalog: ${existingCatalog.length} OPs across ${existingMalIds.size} anime.`);

// Step 1: Fetch AniList popularity only for existing malIds missing popularity
const missingPopMalList = [...existingMalIds].filter((malId) => {
  const card = existingCatalog.find((c) => c.malId === malId);
  return !card || !card.popularity;
});
const popularityByMalId = new Map();
for (let i = 0; i < missingPopMalList.length; i += 50) {
  const batch = missingPopMalList.slice(i, i + 50);
  const data = await aniListQuery(
    `query ($ids: [Int]) {
      Page(page: 1, perPage: 50) {
        media(idMal_in: $ids, type: ANIME) {
          idMal
          popularity
        }
      }
    }`,
    { ids: batch }
  );
  for (const m of data?.Page?.media || []) {
    if (m.idMal) popularityByMalId.set(m.idMal, Number(m.popularity || 0));
  }
  await sleep(650);
}

for (const card of existingCatalog) {
  card.popularity = popularityByMalId.get(card.malId) || card.popularity || 0;
}
console.log(`Updated missing popularity for ${popularityByMalId.size} existing anime.`);

// Step 2: Fetch top popular TV / ONA anime NOT already in catalog (target: 220 new series so catalog > 580 anime!)
const TARGET_NEW_SERIES = 220;
const newMediaList = [];
const seenNewMal = new Set();

for (let page = 1; page <= 24 && newMediaList.length < TARGET_NEW_SERIES; page++) {
  const data = await aniListQuery(
    `query ($page: Int) {
      Page(page: $page, perPage: 50) {
        media(
          type: ANIME
          format_in: [TV, ONA]
          sort: POPULARITY_DESC
          status_not: NOT_YET_RELEASED
        ) {
          id
          idMal
          title { romaji english native }
          format
          status
          episodes
          season
          seasonYear
          startDate { year month day }
          endDate { year month day }
          coverImage { extraLarge large color }
          popularity
          genres
        }
      }
    }`,
    { page }
  );
  const items = data?.Page?.media || [];
  if (items.length === 0) break;

  for (const m of items) {
    if (newMediaList.length >= TARGET_NEW_SERIES) break;
    if (!m.idMal) continue;
    if (existingMalIds.has(m.idMal) || seenNewMal.has(m.idMal)) continue;
    if (m.episodes === 1) continue; // skip 1-ep OVAs/specials
    if (!m.startDate?.year) continue;
    seenNewMal.add(m.idMal);
    newMediaList.push(m);
  }
  console.log(`Page ${page}: collected ${newMediaList.length}/${TARGET_NEW_SERIES} new popular anime`);
  await sleep(700);
}

// Step 3: Fetch Openings from AnisongDB for all 200 new series
const mediaByAnilistId = new Map(newMediaList.map((m) => [m.id, m]));
const songsByAnilistId = new Map();
const anilistIds = newMediaList.map((m) => m.id);

for (let i = 0; i < anilistIds.length; i += 35) {
  const batch = anilistIds.slice(i, i + 35);
  const songs = await fetchAnisongDbBatch(batch);
  for (const s of songs || []) {
    const aid = Number(s.linked_ids?.anilist);
    if (!aid || !mediaByAnilistId.has(aid)) continue;
    if (!s.audio) continue; // must have playable MP3!
    if (!songsByAnilistId.has(aid)) songsByAnilistId.set(aid, []);
    songsByAnilistId.get(aid).push(s);
  }
  console.log(`AnisongDB batch ${i + 1}..${Math.min(i + 35, anilistIds.length)} fetched`);
  await sleep(900);
}

// Step 4: Build new AnimeCard entries cleanly
let nextCodeNum = existingCatalog.reduce((max, c) => {
  const m = String(c.catalogCode || '').match(/AN-(\d+)/);
  return m ? Math.max(max, Number(m[1])) : max;
}, existingCatalog.length);

const addedCards = [];
let seriesWithOps = 0;

for (const m of newMediaList) {
  const rawSongs = songsByAnilistId.get(m.id) || [];
  if (rawSongs.length === 0) continue;

  // Deduplicate by OP number (keep best entry with audio + video)
  const byOpNum = new Map();
  for (const s of rawSongs) {
    const opNum = parseOpNumber(s.songType);
    const existing = byOpNum.get(opNum);
    const score = (s.audio ? 2 : 0) + (s.MQ || s.HQ ? 1 : 0);
    const prevScore = existing ? (existing.audio ? 2 : 0) + (existing.MQ || existing.HQ ? 1 : 0) : -1;
    if (!existing || score > prevScore) {
      byOpNum.set(opNum, s);
    }
  }

  const sortedOps = [...byOpNum.entries()].sort((a, b) => a[0] - b[0]);
  const totalOps = sortedOps.length;
  seriesWithOps += 1;

  for (const [opNum, s] of sortedOps) {
    const cardId = `mal-${m.idMal}-op${opNum}`;
    if (existingCardIds.has(cardId)) continue;
    existingCardIds.add(cardId);

    nextCodeNum += 1;
    const year = estimateOpYear(m, opNum, totalOps);
    const videoFile = s.HQ || s.MQ || null;
    const artists = (s.artists || []).map((a) => a.names?.[0]).filter(Boolean);
    if (artists.length === 0 && s.songArtist) artists.push(s.songArtist);

    addedCards.push({
      id: cardId,
      malId: m.idMal,
      franchiseKey: getFranchiseKey(m.title?.romaji, m.title?.english),
      catalogCode: `AN-${String(nextCodeNum).padStart(3, '0')}`,
      title: m.title?.romaji || m.title?.english || `Anime #${m.idMal}`,
      titleEnglish: m.title?.english || null,
      titleNative: m.title?.native || null,
      year,
      season: opNum === 1 && m.season ? SEASON_PT[m.season] || null : null,
      themeSlug: `OP${opNum}`,
      songTitle: s.songName || `Opening ${opNum}`,
      artists,
      audioUrl: `${AUDIO_CDN}${s.audio}`,
      videoUrl: videoFile ? `${AUDIO_CDN}${videoFile}` : null,
      coverUrl: m.coverImage?.extraLarge || m.coverImage?.large || null,
      accentColor: m.coverImage?.color || null,
      myStatus: 'Popular',
      myScore: 0,
      popularity: Number(m.popularity || 0),
      type: m.format || 'TV',
      genres: Array.isArray(m.genres) ? m.genres.slice(0, 4) : [],
    });
  }
}

const merged = [...existingCatalog, ...addedCards];
fs.writeFileSync(CATALOG_PATH, JSON.stringify(merged, null, 2), 'utf8');

// Compute tier stats
const seriesPop = new Map();
for (const c of merged) {
  const prev = seriesPop.get(c.malId) || 0;
  if ((c.popularity || 0) > prev) seriesPop.set(c.malId, c.popularity || 0);
}
const rankedMalIds = [...seriesPop.entries()]
  .sort((a, b) => b[1] - a[1])
  .map(([id]) => id);
const top150 = new Set(rankedMalIds.slice(0, 150));
const top500 = new Set(rankedMalIds.slice(0, 500));

const easyCount = merged.filter((c) => top150.has(c.malId) && c.themeSlug === 'OP1').length;
const mediumCount = merged.filter((c) => top500.has(c.malId)).length;
const hardCount = merged.length;

console.log('=====================================');
console.log(`Added ${addedCards.length} new OPs from ${seriesWithOps} popular anime!`);
console.log(`TOTAL CATALOG: ${merged.length} OPs across ${seriesPop.size} unique anime.`);
console.log(`Fácil  (Top 150 · só OP1): ${easyCount} OPs`);
console.log(`Médio  (Top 500 · todas OPs): ${mediumCount} OPs`);
console.log(`Difícil (Catálogo inteiro): ${hardCount} OPs`);
console.log('=====================================');
