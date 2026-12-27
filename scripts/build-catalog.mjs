import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const DEFAULT_XML_PATH = 'c:\\Users\\parra\\Downloads\\animelist_1798250061_-_10242697.xml.gz';
const xmlPath = process.argv[2] || DEFAULT_XML_PATH;
const AUDIO_CDN = 'https://naedist.animemusicquiz.com/';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function extractTag(block, tag) {
  const re = new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`, 'i');
  const m = block.match(re);
  if (!m) return '';
  let val = m[1].trim();
  const cdata = val.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/);
  if (cdata) val = cdata[1];
  return val
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'");
}

function decodeHtml(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#039;/g, "'");
}

function parseMalXmlGz(filePath) {
  const raw = fs.readFileSync(filePath);
  const xml = zlib.gunzipSync(raw).toString('utf8');
  const blocks = xml.match(/<anime>[\s\S]*?<\/anime>/g) || [];

  return blocks.map((block) => ({
    malId: Number(extractTag(block, 'series_animedb_id')),
    title: extractTag(block, 'series_title'),
    type: extractTag(block, 'series_type'),
    episodes: Number(extractTag(block, 'series_episodes')) || 0,
    myStatus: extractTag(block, 'my_status'),
    myScore: Number(extractTag(block, 'my_score')) || 0,
  }));
}

function getFranchiseKey(title) {
  const t = String(title || '').toLowerCase();
  const rules = [
    [/one piece/, 'one-piece'],
    [/naruto/, 'naruto'],
    [/jojo|steel ball run/, 'jojo'],
    [/shingeki no kyojin/, 'shingeki-no-kyojin'],
    [/monogatari/, 'monogatari'],
    [/haikyuu/, 'haikyuu'],
    [/shokugeki no souma/, 'shokugeki'],
    [/boku no hero academia/, 'boku-no-hero'],
    [/pokemon/, 'pokemon'],
    [/kimetsu no yaiba/, 'kimetsu-no-yaiba'],
    [/jujutsu kaisen/, 'jujutsu-kaisen'],
    [/nanatsu no taizai/, 'nanatsu-no-taizai'],
    [/sword art online/, 'sword-art-online'],
    [/danganronpa/, 'danganronpa'],
    [/re:zero/, 're-zero'],
    [/kaguya-sama/, 'kaguya-sama'],
    [/hajime no ippo/, 'hajime-no-ippo'],
    [/dragon ball/, 'dragon-ball'],
    [/code geass/, 'code-geass'],
    [/mob psycho/, 'mob-psycho'],
    [/one punch man/, 'one-punch-man'],
    [/steins;gate/, 'steins-gate'],
    [/vinland saga/, 'vinland-saga'],
    [/ashita no joe/, 'ashita-no-joe'],
    [/kaiji/, 'kaiji'],
    [/cyberpunk: edgerunners/, 'cyberpunk-edgerunners'],
    [/noragami/, 'noragami'],
    [/dr\. stone/, 'dr-stone'],
    [/beastars/, 'beastars'],
    [/5-toubun/, '5-toubun'],
    [/yuru camp/, 'yuru-camp'],
    [/yakusoku no neverland/, 'yakusoku-no-neverland'],
    [/komi-san/, 'komi-san'],
    [/mushoku tensei/, 'mushoku-tensei'],
    [/kanojo, okarishimasu/, 'kanojo-okarishimasu'],
    [/youkoso jitsuryoku/, 'classroom-of-the-elite'],
    [/bleach/, 'bleach'],
    [/gintama/, 'gintama'],
    [/black clover/, 'black-clover'],
    [/fairy tail/, 'fairy-tail'],
    [/hunter x hunter/, 'hunter-x-hunter'],
    [/fullmetal alchemist/, 'fullmetal-alchemist'],
  ];
  for (const [re, key] of rules) {
    if (re.test(t)) return key;
  }
  return t
    .replace(/\s*\((?:19|20)\d{2}\)/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function fetchAniListBatch(malIds) {
  const query = `
    query ($ids: [Int]) {
      Page(page: 1, perPage: 50) {
        media(idMal_in: $ids, type: ANIME) {
          id
          idMal
          title {
            romaji
            english
            native
          }
          format
          episodes
          season
          seasonYear
          startDate {
            year
            month
            day
          }
          endDate {
            year
            month
            day
          }
          coverImage {
            extraLarge
            large
            color
          }
          popularity
          genres
        }
      }
    }
  `;

  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch('https://graphql.anilist.co', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ query, variables: { ids: malIds } }),
    });
    if (res.status === 429) {
      await sleep(Number(res.headers.get('Retry-After') || 5) * 1000);
      continue;
    }
    if (!res.ok) {
      if (attempt < 4) {
        await sleep(1500 * attempt);
        continue;
      }
      throw new Error(`AniList HTTP ${res.status}`);
    }
    const json = await res.json();
    return json?.data?.Page?.media || [];
  }
  return [];
}

async function fetchAnisongDbBatch(anilistIds) {
  for (let attempt = 1; attempt <= 4; attempt++) {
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
      await sleep(Math.max(Number(res.headers.get('Retry-After') || 4) * 1000, 3000));
      continue;
    }
    if (!res.ok) {
      if (attempt < 4) {
        await sleep(1500 * attempt);
        continue;
      }
      throw new Error(`AnisongDB HTTP ${res.status}`);
    }
    return await res.json();
  }
  return [];
}

/**
 * Fetches AnimeNewsNetwork XML for a batch of annIds to extract opening -> first episode number.
 */
async function fetchAnnEpisodeRanges(annIds) {
  const result = new Map(); // annId -> Map<opNum, firstEp>
  const uniqueIds = [...new Set(annIds.filter(Boolean))];

  for (let i = 0; i < uniqueIds.length; i += 8) {
    const batch = uniqueIds.slice(i, i + 8);
    const url = `https://cdn.animenewsnetwork.com/encyclopedia/api.xml?anime=${batch.join('/')}`;
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const xml = await res.text();
      const animeBlocks = xml.match(/<anime\s+id="\d+"[\s\S]*?<\/anime>/g) || [];
      for (const block of animeBlocks) {
        const idMatch = block.match(/<anime\s+id="(\d+)"/);
        if (!idMatch) continue;
        const annId = Number(idMatch[1]);
        const opMap = new Map();
        const opInfos = [...block.matchAll(/type="Opening Theme"[^>]*>([^<]+)</g)];
        for (const m of opInfos) {
          const text = decodeHtml(m[1]);
          if (/\(English Version\)|\(dub\)/i.test(text)) continue;
          const numMatch = text.match(/^#?(\d+):/);
          const epMatch = text.match(/\(eps?\s*(\d+)/i);
          if (numMatch && epMatch) {
            const opNum = Number(numMatch[1]);
            const firstEp = Number(epMatch[1]);
            if (!opMap.has(opNum) || firstEp < opMap.get(opNum)) {
              opMap.set(opNum, firstEp);
            }
          }
        }
        // Also extract max episode number if AniList episodes is null (e.g. One Piece ongoing)
        const epNums = [...block.matchAll(/<episode\s+num="(\d+)"/g)].map((m) => Number(m[1]));
        const maxEp = epNums.length > 0 ? Math.max(...epNums) : null;
        result.set(annId, { opMap, maxEp });
      }
    } catch {
      // Non-fatal
    }
    await sleep(600);
  }
  return result;
}

/**
 * Looks up earliest plausible track release year via Deezer API (ISRC + album release_date)
 * within [minYear, maxYear] and near estYear.
 */
async function lookupTrackReleaseYear(songName, artist, minYear, maxYear, estYear) {
  const cleanSong = String(songName || '')
    .replace(/\([^)]*\)/g, '')
    .replace(/~[^~]*~/g, '')
    .trim();
  const cleanArtist = String(artist || '')
    .split(/\s*(?:,|&|feat\.|×)\s*/i)[0]
    .trim();

  if (!cleanSong) return null;

  const candidates = [];

  try {
    const q = encodeURIComponent(`${cleanSong} ${cleanArtist}`.trim());
    const res = await fetch(`https://api.deezer.com/search?q=${q}&limit=5`);
    if (res.ok) {
      const json = await res.json();
      for (const track of json?.data || []) {
        const isrc = String(track.isrc || '');
        if (/^[A-Z]{2}[A-Z0-9]{3}(\d{2})\d{5}$/.test(isrc)) {
          const yy = Number(isrc.slice(5, 7));
          const fullYear = yy >= 60 ? 1900 + yy : 2000 + yy;
          if (fullYear >= minYear && fullYear <= maxYear) {
            candidates.push(fullYear);
          }
        }
      }
    }
  } catch {
    // Ignore
  }

  // Filter candidates close to episode-interpolated estYear (±2 years) to avoid re-recordings/remasters
  const plausible = candidates.filter((y) => Math.abs(y - estYear) <= 2);
  if (plausible.length > 0) {
    // Prefer closest to estYear, tie-break with earliest (original single release)
    plausible.sort((a, b) => Math.abs(a - estYear) - Math.abs(b - estYear) || a - b);
    return plausible[0];
  }
  return null;
}

function getOpeningNumber(songType) {
  const m = String(songType || '').match(/^Opening\s*(\d+)?/i);
  if (!m) return null;
  return m[1] ? Number(m[1]) : 1;
}

function collectAllDistinctOps(songs = []) {
  const byOpNum = new Map();

  for (const s of songs) {
    const opNum = getOpeningNumber(s.songType);
    if (opNum === null || !s.audio || s.isDub || s.isRebroadcast) continue;

    if (!byOpNum.has(opNum)) {
      byOpNum.set(opNum, []);
    }
    byOpNum.get(opNum).push(s);
  }

  const results = [];
  const sortedNums = [...byOpNum.keys()].sort((a, b) => a - b);

  for (const opNum of sortedNums) {
    const group = byOpNum.get(opNum);
    group.sort((a, b) => {
      // Prefer Standard category, HQ video available, lowest amqSongId
      const stdA = a.songCategory === 'Standard' ? 0 : 1;
      const stdB = b.songCategory === 'Standard' ? 0 : 1;
      if (stdA !== stdB) return stdA - stdB;
      const hqA = a.HQ ? 0 : 1;
      const hqB = b.HQ ? 0 : 1;
      if (hqA !== hqB) return hqA - hqB;
      return (a.amqSongId || 0) - (b.amqSongId || 0);
    });

    const chosen = group[0];
    const videoFile = chosen.HQ || chosen.MQ || null;
    results.push({
      opNum,
      annId: chosen.annId || null,
      themeSlug: `OP${opNum}`,
      songTitle: chosen.songName || `Opening ${opNum}`,
      artistDisplay: chosen.songArtist || 'Artista desconhecido',
      audioUrl: `${AUDIO_CDN}${chosen.audio}`,
      videoUrl: videoFile ? `${AUDIO_CDN}${videoFile}` : null,
      animeVintage: chosen.animeVintage || null,
    });
  }

  // Deduplicate identical audioUrl within the same anime (e.g. reused theme)
  const seenAudio = new Set();
  return results.filter((op) => {
    if (seenAudio.has(op.audioUrl)) return false;
    seenAudio.add(op.audioUrl);
    return true;
  });
}

const SEASON_PT = {
  WINTER: 'Inverno',
  SPRING: 'Primavera',
  SUMMER: 'Verão',
  FALL: 'Outono',
};

function monthToSeasonPt(month) {
  if (!month) return null;
  if (month <= 3) return 'Inverno';
  if (month <= 6) return 'Primavera';
  if (month <= 9) return 'Verão';
  return 'Outono';
}

function dateToMs(d, fallbackYear, fallbackMonth = 1) {
  const y = d?.year || fallbackYear;
  const m = (d?.month || fallbackMonth) - 1;
  const day = d?.day || 15;
  return Date.UTC(y, m, day);
}

// Verified exact debut years for One Piece OPs (famous hiatuses make pure interpolation drift by 1y)
const ONE_PIECE_OP_YEARS = {
  1: 1999, 2: 2000, 3: 2002, 4: 2003, 5: 2004, 6: 2006, 7: 2006, 8: 2006,
  9: 2007, 10: 2008, 11: 2009, 12: 2009, 13: 2010, 14: 2011, 15: 2011,
  16: 2013, 17: 2014, 18: 2015, 19: 2016, 20: 2017, 21: 2018, 22: 2019,
  23: 2020, 24: 2022, 25: 2023, 26: 2024, 27: 2025, 28: 2025, 29: 2026,
};

async function main() {
  console.log(`Lendo MAL XML: ${xmlPath}`);
  const allEntries = parseMalXmlGz(xmlPath);
  console.log(`Total no XML: ${allEntries.length}`);

  const excluded = [];
  const eligible = [];

  for (const entry of allEntries) {
    if (entry.type === 'Movie') {
      excluded.push({ ...entry, reason: 'Movie' });
    } else if (entry.type === 'OVA' && entry.episodes === 1) {
      excluded.push({ ...entry, reason: 'OVA de 1 ep' });
    } else if (entry.type === 'TV Special' || entry.type === 'Special') {
      excluded.push({ ...entry, reason: entry.type });
    } else {
      eligible.push(entry);
    }
  }

  console.log(`Elegíveis: ${eligible.length}`);

  // 1. Fetch AniList metadata
  const anilistByMal = new Map();
  for (let i = 0; i < eligible.length; i += 45) {
    const batch = eligible.slice(i, i + 45).map((e) => e.malId);
    console.log(`AniList lote ${Math.floor(i / 45) + 1}/${Math.ceil(eligible.length / 45)}...`);
    const media = await fetchAniListBatch(batch);
    for (const m of media) {
      if (m.idMal) anilistByMal.set(Number(m.idMal), m);
    }
    await sleep(450);
  }

  // 2. Fetch AnisongDB ALL openings
  const anilistIds = [...anilistByMal.values()].map((m) => m.id).filter(Boolean);
  const songsByAnilistId = new Map();
  const songsByMalId = new Map();

  for (let i = 0; i < anilistIds.length; i += 40) {
    const batch = anilistIds.slice(i, i + 40);
    console.log(`AnisongDB lote ${Math.floor(i / 40) + 1}/${Math.ceil(anilistIds.length / 40)}...`);
    const rows = await fetchAnisongDbBatch(batch);
    for (const row of rows) {
      const alId = row?.linked_ids?.anilist ? Number(row.linked_ids.anilist) : null;
      const malId = row?.linked_ids?.myanimelist ? Number(row.linked_ids.myanimelist) : null;
      if (alId) {
        if (!songsByAnilistId.has(alId)) songsByAnilistId.set(alId, []);
        songsByAnilistId.get(alId).push(row);
      }
      if (malId) {
        if (!songsByMalId.has(malId)) songsByMalId.set(malId, []);
        songsByMalId.get(malId).push(row);
      }
    }
    await sleep(400);
  }

  // 3. Identify multi-year multi-OP anime to fetch exact episode ranges from ANN XML
  const multiYearAnnIds = [];
  const opsByEntry = new Map();

  for (const entry of eligible) {
    const al = anilistByMal.get(entry.malId);
    const songs = (al?.id ? songsByAnilistId.get(al.id) : null) || songsByMalId.get(entry.malId) || [];
    const ops = collectAllDistinctOps(songs);
    opsByEntry.set(entry.malId, ops);

    const startY = al?.startDate?.year || al?.seasonYear;
    const endY = al?.endDate?.year || null;
    if (ops.length > 1 && startY && (!endY || endY !== startY)) {
      const annId = ops[0]?.annId;
      if (annId) multiYearAnnIds.push(annId);
    }
  }

  console.log(`Consultando episódios exatos na ANN para ${multiYearAnnIds.length} séries multi-ano...`);
  const annRanges = await fetchAnnEpisodeRanges(multiYearAnnIds);

  // 4. Build final cards with exact debut year per opening
  const cards = [];
  const skipped = [];
  let deezerChecks = 0;

  for (const entry of eligible) {
    const al = anilistByMal.get(entry.malId);
    const ops = opsByEntry.get(entry.malId) || [];

    if (ops.length === 0) {
      skipped.push({
        malId: entry.malId,
        title: entry.title,
        status: entry.myStatus,
        reason: 'Sem OP com áudio na AnisongDB',
      });
      continue;
    }

    const startYear = al?.startDate?.year || al?.seasonYear || null;
    if (!startYear) {
      skipped.push({
        malId: entry.malId,
        title: entry.title,
        status: entry.myStatus,
        reason: 'Sem ano confirmado',
      });
      continue;
    }

    const endYear = al?.endDate?.year || 2026;
    const isMultiYear = ops.length > 1 && endYear > startYear;
    const annData = ops[0]?.annId ? annRanges.get(ops[0].annId) : null;
    const totalEps = al?.episodes || entry.episodes || annData?.maxEp || 12;
    const startMs = dateToMs(al?.startDate, startYear, 1);
    const endMs = al?.endDate?.year
      ? dateToMs(al.endDate, endYear, 12)
      : Date.UTC(2026, 2, 1);

    const franchiseKey = getFranchiseKey(entry.title);
    let prevOpYear = startYear;

    for (let idx = 0; idx < ops.length; idx++) {
      const op = ops[idx];
      let opYear = startYear;
      let opSeason = SEASON_PT[String(al?.season || '').toUpperCase()] || monthToSeasonPt(al?.startDate?.month);

      if (entry.malId === 21 && ONE_PIECE_OP_YEARS[op.opNum]) {
        opYear = ONE_PIECE_OP_YEARS[op.opNum];
        opSeason = op.opNum === 1 ? 'Outono' : null;
      } else if (isMultiYear && idx > 0) {
        // Standard Fall (Sep/Oct/Nov) -> Winter (Mar-Jul) 2-cour anime: OP2 always debuts in Jan of endYear!
        if (
          ops.length === 2 &&
          endYear === startYear + 1 &&
          (al?.startDate?.month || 1) >= 9 &&
          (al?.endDate?.month || 1) >= 3
        ) {
          opYear = endYear;
          opSeason = 'Inverno';
        } else {
          // Compute episode-interpolated debut date from ANN range (or uniform split)
          const firstEp = annData?.opMap?.get(op.opNum);
          const ratio =
            firstEp && totalEps > 1
              ? Math.min(1, Math.max(0, (firstEp - 1) / Math.max(totalEps - 1, 1)))
              : idx / ops.length;
          const estMs = startMs + ratio * Math.max(0, endMs - startMs);
          const estDate = new Date(estMs);
          const estYear = estDate.getUTCFullYear();
          opSeason = monthToSeasonPt(estDate.getUTCMonth() + 1);

          // For long shows spanning >= 2 years, cross-verify against Deezer ISRC year!
          if (endYear - startYear >= 2) {
            deezerChecks += 1;
            const verifiedYear = await lookupTrackReleaseYear(
              op.songTitle,
              op.artistDisplay,
              startYear,
              endYear,
              estYear
            );
            opYear = verifiedYear || estYear;
            if (deezerChecks % 15 === 0) await sleep(350);
          } else {
            opYear = estYear;
          }
        }

        // Enforce monotonic non-decreasing year across sequential OPs of same anime
        if (opYear < prevOpYear) opYear = prevOpYear;
        if (opYear > endYear) opYear = endYear;
      }

      prevOpYear = opYear;

      cards.push({
        id: `mal-${entry.malId}-op${op.opNum}`,
        malId: entry.malId,
        franchiseKey,
        catalogCode: '',
        title: entry.title,
        titleEnglish: al?.title?.english || null,
        titleNative: al?.title?.native || null,
        year: Number(opYear),
        season: opSeason,
        themeSlug: op.themeSlug,
        songTitle: op.songTitle,
        artists: op.artistDisplay ? [op.artistDisplay] : [],
        audioUrl: op.audioUrl,
        videoUrl: op.videoUrl,
        coverUrl: al?.coverImage?.extraLarge || al?.coverImage?.large || null,
        accentColor: al?.coverImage?.color || null,
        myStatus: entry.myStatus,
        myScore: entry.myScore,
        type: entry.type,
        genres: (al?.genres || []).slice(0, 3),
      });
    }
  }

  // Global dedupe by audioUrl just in case two entries share the exact same audio file
  const seenGlobalAudio = new Set();
  const dedupedCards = cards.filter((c) => {
    if (seenGlobalAudio.has(c.audioUrl)) return false;
    seenGlobalAudio.add(c.audioUrl);
    return true;
  });

  dedupedCards.sort(
    (a, b) => a.year - b.year || a.title.localeCompare(b.title) || a.id.localeCompare(b.id)
  );
  dedupedCards.forEach((c, idx) => {
    c.catalogCode = `AN-${String(idx + 1).padStart(3, '0')}`;
  });

  const dataDir = path.join(ROOT, 'src', 'data');
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(path.join(dataDir, 'catalog.json'), JSON.stringify(dedupedCards, null, 2), 'utf8');

  const years = dedupedCards.map((c) => c.year);
  const franchises = new Set(dedupedCards.map((c) => c.franchiseKey));
  const report = {
    generatedAt: new Date().toISOString(),
    xmlTotal: allEntries.length,
    excludedByType: excluded.length,
    eligible: eligible.length,
    matchedCards: dedupedCards.length,
    uniqueAnimes: new Set(dedupedCards.map((c) => c.malId)).size,
    uniqueFranchises: franchises.size,
    deezerYearVerifications: deezerChecks,
    minYear: years.length ? Math.min(...years) : null,
    maxYear: years.length ? Math.max(...years) : null,
    skippedCount: skipped.length,
    skipped,
  };

  fs.writeFileSync(path.join(dataDir, 'catalog-report.json'), JSON.stringify(report, null, 2), 'utf8');

  console.log('\n=== RESUMO DO CATÁLOGO COMPLETO (TODAS AS OPENINGS) ===');
  console.log(
    `Cartas geradas: ${report.matchedCards} (${report.uniqueAnimes} séries · ${report.uniqueFranchises} franquias únicas · ${report.minYear}–${report.maxYear})`
  );
  console.log(`Verificações de ano via Deezer ISRC: ${deezerChecks}`);
  console.log(`Puladas: ${skipped.length}`);
}

main().catch((err) => {
  console.error('Erro ao gerar catálogo:', err);
  process.exit(1);
});
