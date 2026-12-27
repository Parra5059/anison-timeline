export type VinylRarityId = 'common' | 'uncommon' | 'rare';

export interface VinylRarityMeta {
  id: VinylRarityId;
  name: string;
  color: string;
  glow: string;
  badgeClass: string;
}

export const VINYL_RARITIES: Record<VinylRarityId, VinylRarityMeta> = {
  common: {
    id: 'common',
    name: 'Comum',
    color: '#F4A6C1',
    glow: 'rgba(244, 166, 193, 0.34)',
    badgeClass: 'bg-[#2C1B22] text-[#FBCFE8] border-[#F4A6C1]/60',
  },
  uncommon: {
    id: 'uncommon',
    name: 'Incomum',
    color: '#818CF8',
    glow: 'rgba(129, 140, 248, 0.42)',
    badgeClass: 'bg-[#191B3A] text-[#C7D2FE] border-[#818CF8]/70',
  },
  rare: {
    id: 'rare',
    name: 'Raro',
    color: '#FB923C',
    glow: 'rgba(251, 146, 60, 0.5)',
    badgeClass: 'bg-[#361A0B] text-[#FED7AA] border-[#FB923C]/80',
  },
};

export interface VinylSkin {
  id: string;
  character: string;
  franchise: string;
  name: string;
  jpTag: string;
  ramenMenuTag: string;
  rarity: VinylRarityId;
  price: number;
  accentHex: string;
  cardColorHex: string;
  secondaryHex: string;
  description: string;
  details: string[];
}

export const VINYL_SKINS: VinylSkin[] = [
  {
    id: 'vinyl-sakura',
    character: 'Sakura Haruno',
    franchise: 'Naruto',
    name: 'Pétala de Konoha',
    jpTag: '桜・春風',
    ramenMenuTag: 'Tigela Shio',
    rarity: 'common',
    price: 1200,
    accentHex: '#F472B6',
    cardColorHex: '#EC4899',
    secondaryHex: '#FDF2F8',
    description:
      'Prensagem rosa-quartzo translúcida com selo central creme e emblema minimalista de cerejeira.',
    details: [
      'Disco translúcido em rosa-sakura suave',
      'Selo central creme com flor de 5 pétalas',
      'Cartas sem skin acompanham o tom rosa-sakura',
    ],
  },
  {
    id: 'vinyl-sasuke',
    character: 'Sasuke Uchiha',
    franchise: 'Naruto',
    name: 'Eclipse Uchiha',
    jpTag: '佐助・雷光',
    ramenMenuTag: 'Tonkotsu Especial',
    rarity: 'uncommon',
    price: 5000,
    accentHex: '#6366F1',
    cardColorHex: '#4338CA',
    secondaryHex: '#DC2626',
    description:
      'Vinil marmorizado azul-noite com faíscas elétricas violeta nos sulcos, aro prateado e leque Uchiha girando no centro.',
    details: [
      'Marmorizado obsidiana & índigo com veios Chidori',
      'Aro metálico prateado com filete carmesim',
      'Cartas sem skin acompanham o azul-índigo Uchiha',
    ],
  },
  {
    id: 'vinyl-naruto',
    character: 'Naruto Uzumaki',
    franchise: 'Naruto',
    name: 'Selo das Nove Caudas',
    jpTag: '鳴人・九尾',
    ramenMenuTag: 'Miso Chashu Supremo',
    rarity: 'rare',
    price: 10000,
    accentHex: '#F97316',
    cardColorHex: '#EA580C',
    secondaryHex: '#FDE047',
    description:
      'Prensagem sunburst laranja-brasa com 9 caudas discretas gravadas ao redor dos sulcos e a espiral do Selo das Oito Trigramas no centro.',
    details: [
      'Sunburst âmbar-fogo com 9 caudas discretas nos sulcos',
      'Medalhão central com a espiral do selo da barriga do Naruto',
      'Cartas sem skin e seu perfil acompanham o laranja Konoha',
    ],
  },
];

export const VINYL_SKIN_BY_ID: Record<string, VinylSkin> = Object.fromEntries(
  VINYL_SKINS.map((v) => [v.id, v])
);

export function getVinylSkinById(id?: string | null): VinylSkin | null {
  if (!id) return null;
  return VINYL_SKIN_BY_ID[id] || null;
}

/**
 * Returns the equipped vinyl's signature card color when a vinyl skin is active,
 * falling back to the player's normal profile color otherwise.
 */
export function getEffectivePlayerColor(
  playerColor: string,
  equippedVinylId?: string | null
): string {
  const skin = getVinylSkinById(equippedVinylId);
  return skin ? skin.cardColorHex : playerColor;
}

export const YEN_EARN_GUIDE = [
  { label: 'Acertar o nome do anime', value: '+15 ¥', note: 'Por rodada' },
  { label: 'Encaixar ficha na linha do tempo', value: '+10 ¥', note: 'Cada acerto' },
  { label: 'Registrar OP nova no Catálogo', value: '+25 ¥', note: '1ª vez cada faixa' },
  { label: 'Roubar carta duvidando (Desafio)', value: '+40 ¥', note: 'Bônus de ousadia' },
  { label: 'Moedas que sobrarem no fim', value: '+20 ¥', note: 'Por moeda na mão' },
  { label: 'Completar / Vencer partida', value: '+50 / +150 ¥', note: 'Vitória soma os dois' },
  { label: 'Subir tier de Maestria (5→100)', value: '+75 a +1.500 ¥', note: 'Por marco batido' },
  { label: 'Arte repetida na Lootbox', value: '+50 a +2.000 ¥', note: 'Conforme raridade' },
];
