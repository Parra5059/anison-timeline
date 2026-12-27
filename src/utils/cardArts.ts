export type RarityId = 'mythic' | 'legendary' | 'epic' | 'rare' | 'uncommon' | 'common';

export interface RarityTier {
  id: RarityId;
  name: string;
  rateLabel: string;
  weight: number;
  color: string;
  glow: string;
  badgeClass: string;
}

export const RARITY_TIERS: RarityTier[] = [
  {
    id: 'mythic',
    name: 'Mítica',
    rateLabel: '1%',
    weight: 1,
    color: '#FFD56B',
    glow: 'rgba(255, 213, 107, 0.58)',
    badgeClass:
      'bg-gradient-to-r from-[#231906] via-[#573B0A] to-[#231906] text-[#FFE9A3] border-[#FFD56B]',
  },
  {
    id: 'legendary',
    name: 'Lendária',
    rateLabel: '5%',
    weight: 5,
    color: '#FF5C8A',
    glow: 'rgba(255, 92, 138, 0.52)',
    badgeClass: 'bg-[#361020] text-[#FF9EBA] border-[#FF5C8A]/80',
  },
  {
    id: 'epic',
    name: 'Épica',
    rateLabel: '10%',
    weight: 10,
    color: '#B37BFF',
    glow: 'rgba(179, 123, 255, 0.48)',
    badgeClass: 'bg-[#25153B] text-[#DEC4FF] border-[#B37BFF]/75',
  },
  {
    id: 'rare',
    name: 'Rara',
    rateLabel: '15%',
    weight: 15,
    color: '#38BDF8',
    glow: 'rgba(56, 189, 248, 0.42)',
    badgeClass: 'bg-[#0E2838] text-[#9BE2FF] border-[#38BDF8]/70',
  },
  {
    id: 'uncommon',
    name: 'Incomum',
    rateLabel: '25%',
    weight: 25,
    color: '#41B383',
    glow: 'rgba(65, 179, 131, 0.36)',
    badgeClass: 'bg-[#112A20] text-[#8CEAC2] border-[#41B383]/65',
  },
  {
    id: 'common',
    name: 'Comum',
    rateLabel: '50%',
    weight: 44,
    color: '#C7BEB2',
    glow: 'rgba(199, 190, 178, 0.25)',
    badgeClass: 'bg-[#231F1B] text-[#E6DFD3] border-[#F5EFE4]/30',
  },
];

export const RARITY_BY_ID: Record<RarityId, RarityTier> = Object.fromEntries(
  RARITY_TIERS.map((r) => [r.id, r])
) as Record<RarityId, RarityTier>;

export type ArtMotif =
  | 'hxh-nen'
  | 'eva-atfield'
  | 'op-compass'
  | 'joe-ring'
  | 'kaiji-stakes'
  | 'aot-wings'
  | 'mono-avant'
  | 'sg-nixie'
  | 'monster-noir'
  | 'ippo-belt'
  | 'pingpong-bauhaus'
  | 'naruto-spiral'
  | 'jojo-baroque'
  | 'vinland-aurora'
  | 'jjk-domain'
  | 'kimetsu-washi'
  | 'dn-gothic'
  | 'cp-glitch'
  | 'mob-prism'
  | 'houseki-gem'
  | 'db-solar'
  | 'rezero-amethyst'
  | 'kaguya-velvet'
  | 'opm-impact'
  | 'ttgl-galaxy'
  | 'baccano-deco';

export interface FranchiseCardArt {
  id: string;
  franchiseKey: string;
  franchiseLabel: string;
  sampleMalId: number;
  name: string;
  jpTag: string;
  rarity: RarityId;
  description: string;
  lobbyTeaser?: boolean;
  cssClass: string;
  paperBgHex: string;
  paperTextHex: string;
  mutedTextHex: string;
  yearBarBgHex: string;
  yearBarTextHex: string;
  obiOverrideBg: string;
  obiOverrideText: string;
  altCoverUrl?: string;
  coverFilter?: string;
  motif: ArtMotif;
}

export const FRANCHISE_ARTS: FranchiseCardArt[] = [
  // =========================================================================
  // 1% · MÍTICA (2 obras-primas 10/10 — só Hunter x Hunter revelada no lobby!)
  // =========================================================================
  {
    id: 'art-hunter-x-hunter',
    franchiseKey: 'hunter-x-hunter',
    franchiseLabel: 'Hunter x Hunter',
    sampleMalId: 11061,
    name: 'Nen Prismático · Licença',
    jpTag: '神話・念閃',
    rarity: 'mythic',
    description:
      'Capa exclusiva em gravura de colecionador, aura esmeralda & raio ciano em movimento, naipes dourados gravados e faixa Obi em jade, carmesim e ouro.',
    lobbyTeaser: true,
    cssClass: 'art-fx-mythic-hxh',
    paperBgHex: '#060E0B',
    paperTextHex: '#F0FFF7',
    mutedTextHex: '#7DE2C4',
    yearBarBgHex: '#0A1C16',
    yearBarTextHex: '#FFE082',
    obiOverrideBg:
      'linear-gradient(180deg, #08120E 0%, #0D4B34 38%, #9F1239 74%, #D9A436 100%)',
    obiOverrideText: '#FFFDF7',
    altCoverUrl: '/art-covers/hxh-mythic.jpg',
    coverFilter: 'contrast(1.06) saturate(1.1)',
    motif: 'hxh-nen',
  },
  {
    id: 'art-shinseiki-evangelion',
    franchiseKey: 'shinseiki-evangelion',
    franchiseLabel: 'Neon Genesis Evangelion',
    sampleMalId: 30,
    name: 'Gênese · Campo A.T.',
    jpTag: '神話・初号',
    rarity: 'mythic',
    description:
      'Capa exclusiva modernista com mar escarlate e barreiras octogonais âmbar sobre preto de estúdio e faixa Obi violeta-sinal.',
    cssClass: 'art-fx-mythic-eva',
    paperBgHex: '#0E0A14',
    paperTextHex: '#FFF1E6',
    mutedTextHex: '#D8A4FF',
    yearBarBgHex: '#1C1129',
    yearBarTextHex: '#FF7B29',
    obiOverrideBg: 'linear-gradient(180deg, #FF6A00 0%, #6D28D9 60%, #1E1033 100%)',
    obiOverrideText: '#FFF8F0',
    altCoverUrl: '/art-covers/eva-mythic.jpg',
    coverFilter: 'contrast(1.06) saturate(1.12)',
    motif: 'eva-atfield',
  },

  // =========================================================================
  // 5% · LENDÁRIA (5 obras icônicas — só One Piece revelada no lobby!)
  // =========================================================================
  {
    id: 'art-one-piece',
    franchiseKey: 'one-piece',
    franchiseLabel: 'One Piece',
    sampleMalId: 21,
    name: 'Horizonte Dourado',
    jpTag: '伝説・航海',
    rarity: 'legendary',
    description:
      'Capa exclusiva Gear 5 sob a lua cheia dourada, azul abissal noturno e faixa Obi em ouro e lacre carmesim.',
    lobbyTeaser: true,
    cssClass: 'art-fx-legend-op',
    paperBgHex: '#0A1626',
    paperTextHex: '#FFF6E0',
    mutedTextHex: '#E8C57B',
    yearBarBgHex: '#122640',
    yearBarTextHex: '#FFD56B',
    obiOverrideBg: 'linear-gradient(180deg, #EAB308 0%, #B91C1C 68%, #450A0A 100%)',
    obiOverrideText: '#FFFBF0',
    altCoverUrl: '/art-covers/op-legend.jpg?v=2',
    coverFilter: 'contrast(1.05) saturate(1.1)',
    motif: 'op-compass',
  },
  {
    id: 'art-naruto',
    franchiseKey: 'naruto',
    franchiseLabel: 'Naruto',
    sampleMalId: 20,
    name: 'Eclipse Sharingan · Akatsuki',
    jpTag: '伝説・写輪',
    rarity: 'legendary',
    description:
      'Capa exclusiva do Itachi sob nuvens de tempestade, brilho carmesim-brasa e faixa Obi em laranja e escarlate — vale para todas as 29 OPs!',
    cssClass: 'art-fx-legend-naruto',
    paperBgHex: '#110B09',
    paperTextHex: '#FFF5EB',
    mutedTextHex: '#FDBA74',
    yearBarBgHex: '#21120E',
    yearBarTextHex: '#FF8C3B',
    obiOverrideBg: 'linear-gradient(180deg, #F97316 0%, #B91C1C 58%, #1C0B08 100%)',
    obiOverrideText: '#FFF8F0',
    altCoverUrl: '/art-covers/naruto-legend.jpg?v=2',
    coverFilter: 'contrast(1.14)',
    motif: 'naruto-spiral',
  },
  {
    id: 'art-dragon-ball',
    franchiseKey: 'dragon-ball',
    franchiseLabel: 'Dragon Ball',
    sampleMalId: 223,
    name: 'Instinto Superior · Ki Cósmico',
    jpTag: '伝説・極意',
    rarity: 'legendary',
    description:
      'Capa exclusiva Goku Instinto Superior em aura cósmica sobre azul profundo e faixa Obi em ouro líquido e laranja solar.',
    cssClass: 'art-fx-legend-db',
    paperBgHex: '#0B1020',
    paperTextHex: '#FFF9E6',
    mutedTextHex: '#FCD34D',
    yearBarBgHex: '#161F3B',
    yearBarTextHex: '#FACC15',
    obiOverrideBg: 'linear-gradient(180deg, #FACC15 0%, #EA580C 58%, #1E1B4B 100%)',
    obiOverrideText: '#FFFBEB',
    altCoverUrl: '/art-covers/db-legend.jpg?v=2',
    coverFilter: 'contrast(1.08) saturate(1.15)',
    motif: 'db-solar',
  },
  {
    id: 'art-ashita-no-joe',
    franchiseKey: 'ashita-no-joe',
    franchiseLabel: 'Ashita no Joe',
    sampleMalId: 2921,
    name: 'Cinzas Brancas · Fim de Luta',
    jpTag: '伝説・白灰',
    rarity: 'legendary',
    description:
      'Capa exclusiva da cena lendária das cinzas brancas no córner em nanquim puro, holofote dramático e faixa Obi carmesim.',
    cssClass: 'art-fx-legend-joe',
    paperBgHex: '#171412',
    paperTextHex: '#F7EFE4',
    mutedTextHex: '#D4B59E',
    yearBarBgHex: '#281A17',
    yearBarTextHex: '#FF6B4A',
    obiOverrideBg: 'linear-gradient(180deg, #DC2626 0%, #7F1D1D 100%)',
    obiOverrideText: '#FFF5F0',
    altCoverUrl: '/art-covers/joe-legend.jpg?v=2',
    coverFilter: 'contrast(1.08)',
    motif: 'joe-ring',
  },
  {
    id: 'art-kaiji',
    franchiseKey: 'kaiji',
    franchiseLabel: 'Kaiji',
    sampleMalId: 3002,
    name: 'Aposta da Meia-Noite',
    jpTag: '伝説・勝負',
    rarity: 'legendary',
    description:
      'Capa exclusiva noir de Kaiji sob fumaça branca em preto absoluto, veludo de cassino e brilho dourado de alto risco.',
    cssClass: 'art-fx-legend-kaiji',
    paperBgHex: '#0C0C10',
    paperTextHex: '#FFFBE0',
    mutedTextHex: '#E8C84A',
    yearBarBgHex: '#181820',
    yearBarTextHex: '#FACC15',
    obiOverrideBg: 'linear-gradient(180deg, #FACC15 0%, #CA8A04 58%, #18181B 100%)',
    obiOverrideText: '#141106',
    altCoverUrl: '/art-covers/kaiji-legend.jpg?v=2',
    coverFilter: 'contrast(1.06)',
    motif: 'kaiji-stakes',
  },

  // =========================================================================
  // 10% · ÉPICA (4 obras 9/10 — só Shingeki no Kyojin revelada no lobby!)
  // =========================================================================
  {
    id: 'art-shingeki-no-kyojin',
    franchiseKey: 'shingeki-no-kyojin',
    franchiseLabel: 'Shingeki no Kyojin',
    sampleMalId: 16498,
    name: 'Muralha de Cinzas',
    jpTag: '極上・自由',
    rarity: 'epic',
    description:
      'Ardósia escura desgastada com feixe prateado cortando a névoa, asas minimalistas gravadas e Obi verde-tropa.',
    lobbyTeaser: true,
    cssClass: 'art-fx-epic-aot',
    paperBgHex: '#131618',
    paperTextHex: '#F1F5F9',
    mutedTextHex: '#A7B6C2',
    yearBarBgHex: '#1E2528',
    yearBarTextHex: '#E5C57B',
    obiOverrideBg: 'linear-gradient(180deg, #1E4D3A 0%, #16302A 58%, #7F1D1D 100%)',
    obiOverrideText: '#F8FAFC',
    coverFilter: 'contrast(1.12) saturate(0.95)',
    motif: 'aot-wings',
  },
  {
    id: 'art-monogatari',
    franchiseKey: 'monogatari',
    franchiseLabel: 'Monogatari Series',
    sampleMalId: 5081,
    name: 'Vanguarda Tipográfica',
    jpTag: '極上・物語',
    rarity: 'epic',
    description:
      'Composição modernista japonesa com cortes assimétricos em verniz escarlate, preto absoluto e papel creme.',
    cssClass: 'art-fx-epic-mono',
    paperBgHex: '#140B0D',
    paperTextHex: '#FFF5F5',
    mutedTextHex: '#F4A3A8',
    yearBarBgHex: '#B91C1C',
    yearBarTextHex: '#FFF8F0',
    obiOverrideBg: 'linear-gradient(180deg, #DC2626 0%, #111111 72%)',
    obiOverrideText: '#FFF8F0',
    coverFilter: 'contrast(1.14) saturate(1.16)',
    motif: 'mono-avant',
  },
  {
    id: 'art-steins-gate',
    franchiseKey: 'steins-gate',
    franchiseLabel: 'Steins;Gate',
    sampleMalId: 9253,
    name: 'Divergência · Nixie',
    jpTag: '極上・世界',
    rarity: 'epic',
    description:
      'Chassi analógico de laboratório com brilho quente de tubo Nixie âmbar e linhas finas de circuito em cobre.',
    cssClass: 'art-fx-epic-sg',
    paperBgHex: '#140E0A',
    paperTextHex: '#FFEBD6',
    mutedTextHex: '#E59D63',
    yearBarBgHex: '#23160D',
    yearBarTextHex: '#FF8A2B',
    obiOverrideBg: 'linear-gradient(180deg, #EA580C 0%, #7C2D12 100%)',
    obiOverrideText: '#FFF7ED',
    motif: 'sg-nixie',
  },
  {
    id: 'art-monster',
    franchiseKey: 'monster',
    franchiseLabel: 'Monster',
    sampleMalId: 19,
    name: 'Noir de Praga',
    jpTag: '極上・怪物',
    rarity: 'epic',
    description:
      'Editorial literário europeu em preto fosco profundo, filetes de ouro pálido e vinheta cinematográfica.',
    cssClass: 'art-fx-epic-monster',
    paperBgHex: '#11100E',
    paperTextHex: '#F0E6D2',
    mutedTextHex: '#B8A88A',
    yearBarBgHex: '#1F1C17',
    yearBarTextHex: '#E2C98F',
    obiOverrideBg: 'linear-gradient(180deg, #2C251C 0%, #120F0B 100%)',
    obiOverrideText: '#E2C98F',
    coverFilter: 'contrast(1.15) saturate(0.75)',
    motif: 'monster-noir',
  },

  // =========================================================================
  // 15% · RARA (5 obras 9/10 & 8/10)
  // =========================================================================
  {
    id: 'art-hajime-no-ippo',
    franchiseKey: 'hajime-no-ippo',
    franchiseLabel: 'Hajime no Ippo',
    sampleMalId: 263,
    name: 'Cinturão de Ouro',
    jpTag: '希少・一歩',
    rarity: 'rare',
    description:
      'Azul-marinho de arena iluminada com anéis concêntricos de impacto dourados e faixa campeã.',
    cssClass: 'art-fx-rare-blue',
    paperBgHex: '#0E1729',
    paperTextHex: '#F0F7FF',
    mutedTextHex: '#93C5FD',
    yearBarBgHex: '#172847',
    yearBarTextHex: '#FBBF24',
    obiOverrideBg: 'linear-gradient(180deg, #2563EB 0%, #1E3A8A 100%)',
    obiOverrideText: '#FEF3C7',
    motif: 'ippo-belt',
  },
  {
    id: 'art-ping-pong',
    franchiseKey: 'ping-pong-the-animation',
    franchiseLabel: 'Ping Pong the Animation',
    sampleMalId: 22135,
    name: 'Cinética Bauhaus',
    jpTag: '希少・卓球',
    rarity: 'rare',
    description:
      'Design suíço cinético em papel branco vivo, traço geométrico escarlate e arcos de velocidade.',
    cssClass: 'art-fx-rare-bauhaus',
    paperBgHex: '#F7F4EC',
    paperTextHex: '#141414',
    mutedTextHex: '#52525B',
    yearBarBgHex: '#141414',
    yearBarTextHex: '#FFF8EE',
    obiOverrideBg: '#E11D48',
    obiOverrideText: '#FFFFFF',
    coverFilter: 'contrast(1.16) saturate(1.15)',
    motif: 'pingpong-bauhaus',
  },
  {
    id: 'art-jojo',
    franchiseKey: 'jojo',
    franchiseLabel: 'JoJo no Kimyou na Bouken',
    sampleMalId: 14719,
    name: 'Barroco Estelar',
    jpTag: '希少・奇妙',
    rarity: 'rare',
    description:
      'Estética Art-Nouveau extravagante em violeta imperial, magenta vibrante e filigrana barroca dourada.',
    cssClass: 'art-fx-rare-jojo',
    paperBgHex: '#1B0E26',
    paperTextHex: '#FDF2FF',
    mutedTextHex: '#E879F9',
    yearBarBgHex: '#2E1442',
    yearBarTextHex: '#FDE047',
    obiOverrideBg: 'linear-gradient(180deg, #C026D3 0%, #6B21A8 100%)',
    obiOverrideText: '#FEF9C3',
    coverFilter: 'saturate(1.22) contrast(1.08)',
    motif: 'jojo-baroque',
  },
  {
    id: 'art-vinland-saga',
    franchiseKey: 'vinland-saga',
    franchiseLabel: 'Vinland Saga',
    sampleMalId: 37521,
    name: 'Aurora Nórdica',
    jpTag: '希少・北欧',
    rarity: 'rare',
    description:
      'Ferro escovado e azul polar atravessados por um véu sutil de aurora boreal esmeralda.',
    cssClass: 'art-fx-rare-vinland',
    paperBgHex: '#0D191E',
    paperTextHex: '#E8F8F7',
    mutedTextHex: '#7DD3C8',
    yearBarBgHex: '#142930',
    yearBarTextHex: '#5EEAD4',
    obiOverrideBg: 'linear-gradient(180deg, #0F766E 0%, #164E63 100%)',
    obiOverrideText: '#ECFEFF',
    motif: 'vinland-aurora',
  },

  // =========================================================================
  // 25% · INCOMUM (6 obras 8/10)
  // =========================================================================
  {
    id: 'art-jujutsu-kaisen',
    franchiseKey: 'jujutsu-kaisen',
    franchiseLabel: 'Jujutsu Kaisen',
    sampleMalId: 40748,
    name: 'Domínio Índigo',
    jpTag: '特別・領域',
    rarity: 'uncommon',
    description: 'Índigo abissal com eclipse ciano elétrico e linhas modernas de nanquim.',
    cssClass: 'art-fx-uncommon',
    paperBgHex: '#0E1222',
    paperTextHex: '#E8F0FF',
    mutedTextHex: '#818CF8',
    yearBarBgHex: '#181E38',
    yearBarTextHex: '#38BDF8',
    obiOverrideBg: 'linear-gradient(180deg, #1D4ED8 0%, #312E81 100%)',
    obiOverrideText: '#E0F2FE',
    motif: 'jjk-domain',
  },
  {
    id: 'art-kimetsu-no-yaiba',
    franchiseKey: 'kimetsu-no-yaiba',
    franchiseLabel: 'Kimetsu no Yaiba',
    sampleMalId: 38000,
    name: 'Washi Esmeralda',
    jpTag: '特別・鬼滅',
    rarity: 'uncommon',
    description: 'Padronagem tradicional japonesa em verde-jade escuro e preto sobre papel washi.',
    cssClass: 'art-fx-uncommon',
    paperBgHex: '#0F1B17',
    paperTextHex: '#E8FAF2',
    mutedTextHex: '#6EE7B7',
    yearBarBgHex: '#152B23',
    yearBarTextHex: '#34D399',
    obiOverrideBg: '#047857',
    obiOverrideText: '#ECFDF5',
    motif: 'kimetsu-washi',
  },
  {
    id: 'art-death-note',
    franchiseKey: 'death-note',
    franchiseLabel: 'Death Note',
    sampleMalId: 1535,
    name: 'Manuscrito Gótico',
    jpTag: '特別・黒書',
    rarity: 'uncommon',
    description: 'Carvão gótico fosco com filigrana prata e acento escarlate editorial.',
    cssClass: 'art-fx-uncommon',
    paperBgHex: '#121214',
    paperTextHex: '#F4F4F5',
    mutedTextHex: '#A1A1AA',
    yearBarBgHex: '#1E1E22',
    yearBarTextHex: '#E4E4E7',
    obiOverrideBg: '#27272A',
    obiOverrideText: '#F87171',
    coverFilter: 'contrast(1.18) saturate(0.75)',
    motif: 'dn-gothic',
  },
  {
    id: 'art-cyberpunk',
    franchiseKey: 'cyberpunk-edgerunners',
    franchiseLabel: 'Cyberpunk: Edgerunners',
    sampleMalId: 42310,
    name: 'Night City · Glitch',
    jpTag: '特別・電脳',
    rarity: 'uncommon',
    description: 'Amarelo industrial de alta voltagem com ciano elétrico e varredura CRT.',
    cssClass: 'art-fx-uncommon',
    paperBgHex: '#14130B',
    paperTextHex: '#FEFCE8',
    mutedTextHex: '#FDE047',
    yearBarBgHex: '#FACC15',
    yearBarTextHex: '#11110A',
    obiOverrideBg: '#EAB308',
    obiOverrideText: '#11110A',
    motif: 'cp-glitch',
  },
  {
    id: 'art-mob-psycho',
    franchiseKey: 'mob-psycho',
    franchiseLabel: 'Mob Psycho 100',
    sampleMalId: 32182,
    name: 'Espectro 100%',
    jpTag: '特別・超能',
    rarity: 'uncommon',
    description: 'Ondas psíquicas policromáticas em neon sobre fundo noturno minimalista.',
    cssClass: 'art-fx-uncommon',
    paperBgHex: '#12101D',
    paperTextHex: '#F5F3FF',
    mutedTextHex: '#C4B5FD',
    yearBarBgHex: '#1E1B33',
    yearBarTextHex: '#F472B6',
    obiOverrideBg: 'linear-gradient(180deg, #EC4899 0%, #6366F1 100%)',
    obiOverrideText: '#FFFFFF',
    motif: 'mob-prism',
  },
  {
    id: 'art-houseki-no-kuni',
    franchiseKey: 'houseki-no-kuni',
    franchiseLabel: 'Houseki no Kuni',
    sampleMalId: 35557,
    name: 'Cristal Fosforescente',
    jpTag: '特別・宝石',
    rarity: 'uncommon',
    description: 'Facetas geométricas de gema turquesa com reflexo cristalino translúcido.',
    cssClass: 'art-fx-uncommon',
    paperBgHex: '#0D1E1E',
    paperTextHex: '#E6FFFA',
    mutedTextHex: '#5EEAD4',
    yearBarBgHex: '#133030',
    yearBarTextHex: '#99F6E4',
    obiOverrideBg: 'linear-gradient(180deg, #2DD4BF 0%, #0F766E 100%)',
    obiOverrideText: '#042F2E',
    motif: 'houseki-gem',
  },

  // =========================================================================
  // 50% · COMUM (5 obras 8/10)
  // =========================================================================
  {
    id: 'art-re-zero',
    franchiseKey: 're-zero',
    franchiseLabel: 'Re:Zero',
    sampleMalId: 31240,
    name: 'Crepúsculo Ametista',
    jpTag: '定番・紫宵',
    rarity: 'common',
    description: 'Tom ametista noturno suave com flocos prateados minimalistas.',
    cssClass: 'art-fx-common',
    paperBgHex: '#1A1324',
    paperTextHex: '#F3E8FF',
    mutedTextHex: '#C4B5FD',
    yearBarBgHex: '#261C36',
    yearBarTextHex: '#DDD6FE',
    obiOverrideBg: '#7C3AED',
    obiOverrideText: '#F5F3FF',
    motif: 'rezero-amethyst',
  },
  {
    id: 'art-kaguya-sama',
    franchiseKey: 'kaguya-sama',
    franchiseLabel: 'Kaguya-sama',
    sampleMalId: 37999,
    name: 'Veludo da Academia',
    jpTag: '定番・紅玉',
    rarity: 'common',
    description: 'Bordô aveludado clássico com filete dourado elegante.',
    cssClass: 'art-fx-common',
    paperBgHex: '#221015',
    paperTextHex: '#FFEBF0',
    mutedTextHex: '#E8A5B4',
    yearBarBgHex: '#33151D',
    yearBarTextHex: '#FDE68A',
    obiOverrideBg: '#9F1239',
    obiOverrideText: '#FFF1F2',
    motif: 'kaguya-velvet',
  },
  {
    id: 'art-one-punch-man',
    franchiseKey: 'one-punch-man',
    franchiseLabel: 'One Punch Man',
    sampleMalId: 30276,
    name: 'Impacto Pop-Art',
    jpTag: '定番・一撃',
    rarity: 'common',
    description: 'Amarelo editorial pop-art com linhas radiais de impacto escarlate.',
    cssClass: 'art-fx-common',
    paperBgHex: '#FCF4D9',
    paperTextHex: '#1F170A',
    mutedTextHex: '#785719',
    yearBarBgHex: '#F5E09B',
    yearBarTextHex: '#B91C1C',
    obiOverrideBg: '#DC2626',
    obiOverrideText: '#FEF9C3',
    motif: 'opm-impact',
  },
  {
    id: 'art-gurren-lagann',
    franchiseKey: 'tengen-toppa-gurren-lagann',
    franchiseLabel: 'Gurren Lagann',
    sampleMalId: 2001,
    name: 'Espiral Celeste',
    jpTag: '定番・紅蓮',
    rarity: 'common',
    description: 'Carmesim estelar intenso com espiral dourada apontando para o céu.',
    cssClass: 'art-fx-common',
    paperBgHex: '#1E0D10',
    paperTextHex: '#FFF0EC',
    mutedTextHex: '#FCA5A5',
    yearBarBgHex: '#331218',
    yearBarTextHex: '#FBBF24',
    obiOverrideBg: '#B91C1C',
    obiOverrideText: '#FEF08A',
    motif: 'ttgl-galaxy',
  },
  {
    id: 'art-baccano',
    franchiseKey: 'baccano',
    franchiseLabel: 'Baccano!',
    sampleMalId: 2251,
    name: 'Jazz Proibição 1930',
    jpTag: '定番・爵士',
    rarity: 'common',
    description: 'Art-Déco dourado sobre tom café-expresso de clube de jazz anos 30.',
    cssClass: 'art-fx-common',
    paperBgHex: '#1C1611',
    paperTextHex: '#F8ECD9',
    mutedTextHex: '#C8AE86',
    yearBarBgHex: '#2B2118',
    yearBarTextHex: '#EAB308',
    obiOverrideBg: '#92400E',
    obiOverrideText: '#FEF3C7',
    motif: 'baccano-deco',
  },
];

export const FRANCHISE_ART_BY_ID: Record<string, FranchiseCardArt> = Object.fromEntries(
  FRANCHISE_ARTS.map((a) => [a.id, a])
);

export const FRANCHISE_ART_BY_KEY: Record<string, FranchiseCardArt> = Object.fromEntries(
  FRANCHISE_ARTS.map((a) => [a.franchiseKey, a])
);

export function getFranchiseArtById(artId?: string | null): FranchiseCardArt | null {
  if (!artId) return null;
  return FRANCHISE_ART_BY_ID[artId] || null;
}

/**
 * Resolves the active special Franchise Art for a given card, based on a player's
 * unlocked & enabled arts (automatically applies across ALL seasons/OPs of that franchise!).
 */
export function resolveActiveFranchiseArt(
  franchiseKey: string | undefined,
  unlockedArts?: string[],
  disabledArts?: string[]
): FranchiseCardArt | null {
  if (!franchiseKey || !unlockedArts || unlockedArts.length === 0) return null;
  const art = FRANCHISE_ART_BY_KEY[franchiseKey];
  if (!art) return null;
  if (!unlockedArts.includes(art.id)) return null;
  if (disabledArts && disabledArts.includes(art.id)) return null;
  return art;
}
