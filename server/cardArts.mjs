import crypto from 'node:crypto';

export const RARITY_WEIGHTS = [
  { id: 'mythic', weight: 1, rateLabel: '1%' },
  { id: 'legendary', weight: 5, rateLabel: '5%' },
  { id: 'epic', weight: 10, rateLabel: '10%' },
  { id: 'rare', weight: 15, rateLabel: '15%' },
  { id: 'uncommon', weight: 25, rateLabel: '25%' },
  { id: 'common', weight: 44, rateLabel: '50%' },
];

export const ARTS_BY_RARITY = {
  mythic: ['art-hunter-x-hunter', 'art-shinseiki-evangelion'],
  legendary: ['art-one-piece', 'art-naruto', 'art-dragon-ball', 'art-ashita-no-joe', 'art-kaiji'],
  epic: ['art-shingeki-no-kyojin', 'art-monogatari', 'art-steins-gate', 'art-monster'],
  rare: ['art-hajime-no-ippo', 'art-ping-pong', 'art-jojo', 'art-vinland-saga'],
  uncommon: [
    'art-jujutsu-kaisen',
    'art-kimetsu-no-yaiba',
    'art-death-note',
    'art-cyberpunk',
    'art-mob-psycho',
    'art-houseki-no-kuni',
  ],
  common: [
    'art-re-zero',
    'art-kaguya-sama',
    'art-one-punch-man',
    'art-gurren-lagann',
    'art-baccano',
  ],
};

export const ALL_ART_IDS = new Set(Object.values(ARTS_BY_RARITY).flat());

/**
 * Cryptographically fair rarity roll:
 * 1% Mythic, 5% Legendary, 10% Epic, 15% Rare, 25% Uncommon, rest Common.
 * Prefers unowned franchise arts inside the rolled rarity tier!
 */
export function rollLootboxDrop(ownedArtIds = []) {
  const ownedSet = new Set(ownedArtIds);
  const roll = crypto.randomInt(0, 100);

  let cumulative = 0;
  let chosenRarity = 'common';
  for (const tier of RARITY_WEIGHTS) {
    cumulative += tier.weight;
    if (roll < cumulative) {
      chosenRarity = tier.id;
      break;
    }
  }

  const pool = ARTS_BY_RARITY[chosenRarity] || ARTS_BY_RARITY.common;
  const unowned = pool.filter((id) => !ownedSet.has(id));
  const candidates = unowned.length > 0 ? unowned : pool;
  const artId = candidates[crypto.randomInt(0, candidates.length)];
  const isDuplicate = ownedSet.has(artId);

  return {
    artId,
    rarity: chosenRarity,
    isDuplicate,
  };
}
