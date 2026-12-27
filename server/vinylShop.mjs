// Authoritative Ichiraku Vinyl Shop catalog & Yen (¥) economy constants

export const VINYL_SHOP_ITEMS = {
  'vinyl-sakura': {
    id: 'vinyl-sakura',
    name: 'Pétala de Konoha (Sakura)',
    rarity: 'common',
    price: 1200,
  },
  'vinyl-sasuke': {
    id: 'vinyl-sasuke',
    name: 'Eclipse Uchiha (Sasuke)',
    rarity: 'uncommon',
    price: 5000,
  },
  'vinyl-naruto': {
    id: 'vinyl-naruto',
    name: 'Selo das Nove Caudas (Naruto)',
    rarity: 'rare',
    price: 10000,
  },
};

export const ALL_VINYL_IDS = new Set(Object.keys(VINYL_SHOP_ITEMS));

export const MATCH_YEN_REWARDS = {
  animeGuess: 15,
  cardPlaced: 10,
  newDiscovery: 25,
  challengeSteal: 40,
  matchFinish: 50,
  matchWin: 150,
  leftoverCoin: 20,
};

export const MASTERY_TIER_YEN_BONUS = {
  5: 75,
  10: 150,
  25: 350,
  50: 750,
  100: 1500,
};

export const DUPLICATE_YEN_BY_RARITY = {
  common: 50,
  uncommon: 100,
  rare: 200,
  epic: 400,
  legendary: 800,
  mythic: 2000,
};

export function getMasteryMilestoneBonus(previousWins, newWins) {
  let bonus = 0;
  for (const [milestoneStr, reward] of Object.entries(MASTERY_TIER_YEN_BONUS)) {
    const m = Number(milestoneStr);
    if (previousWins < m && newWins >= m) {
      bonus += reward;
    }
  }
  return bonus;
}
