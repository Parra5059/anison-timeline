export type MasteryTierId = 'none' | 'unlocked' | 'bronze' | 'silver' | 'gold' | 'holo' | 'master';

export interface MasteryTierInfo {
  id: MasteryTierId;
  name: string;
  shortLabel: string;
  minWins: number;
  nextMilestone: number | null;
  badgeText: string;
  accentHex: string;
  cardClass: string;
  pillClass: string;
  description: string;
}

export const MASTERY_MILESTONES = [5, 10, 25, 50, 100] as const;

export function getMasteryTier(wins: number): MasteryTierInfo {
  if (wins >= 100) {
    return {
      id: 'master',
      name: 'Coroa Estelar 100',
      shortLabel: 'COROA',
      minWins: 100,
      nextMilestone: null,
      badgeText: '👑 100+',
      accentHex: '#FFD56B',
      cardClass: 'mastery-card-master',
      pillClass:
        'bg-gradient-to-r from-[#5A3A06] via-[#C8921F] to-[#5A3A06] text-[#FFFBEB] border-[#FFE89E]',
      description: 'Moldura Dourada Viva + Prisma Estelar cintilante (comba com qualquer arte!)',
    };
  }
  if (wins >= 50) {
    return {
      id: 'holo',
      name: 'Holográfica',
      shortLabel: 'HOLO',
      minWins: 50,
      nextMilestone: 100,
      badgeText: '✦ 50+',
      accentHex: '#A78BFA',
      cardClass: 'mastery-card-holo',
      pillClass: 'bg-[#2A1D3D] text-[#E9D5FF] border-[#C084FC]/70',
      description: 'Prensagem Holográfica furta-cor iridescente',
    };
  }
  if (wins >= 25) {
    return {
      id: 'gold',
      name: 'Ouro 24k',
      shortLabel: 'OURO',
      minWins: 25,
      nextMilestone: 50,
      badgeText: '★★★ 25+',
      accentHex: '#F2B94B',
      cardClass: 'mastery-card-gold',
      pillClass: 'bg-[#33240C] text-[#FDE68A] border-[#F2B94B]/70',
      description: 'Edição Disco de Ouro com shimmer metálico',
    };
  }
  if (wins >= 10) {
    return {
      id: 'silver',
      name: 'Prata Chrome',
      shortLabel: 'PRATA',
      minWins: 10,
      nextMilestone: 25,
      badgeText: '★★ 10+',
      accentHex: '#CBD5E1',
      cardClass: 'mastery-card-silver',
      pillClass: 'bg-[#222831] text-[#E2E8F0] border-[#CBD5E1]/65',
      description: 'Acabamento Prata Cromado espelhado',
    };
  }
  if (wins >= 5) {
    return {
      id: 'bronze',
      name: 'Bronze Foil',
      shortLabel: 'BRONZE',
      minWins: 5,
      nextMilestone: 10,
      badgeText: '★ 5+',
      accentHex: '#D98B5F',
      cardClass: 'mastery-card-bronze',
      pillClass: 'bg-[#2E1E16] text-[#F3B998] border-[#D98B5F]/65',
      description: 'Selagem Bronze Foil com brilho quente',
    };
  }
  if (wins >= 1) {
    return {
      id: 'unlocked',
      name: 'Registrada',
      shortLabel: '1+',
      minWins: 1,
      nextMilestone: 5,
      badgeText: `✓ ${wins}x`,
      accentHex: '#41B383',
      cardClass: '',
      pillClass: 'bg-[#172B23] text-[#8EE6C2] border-[#41B383]/50',
      description: 'Zerada! Chegue a 5 vitórias para evoluir para Bronze',
    };
  }
  return {
    id: 'none',
    name: 'Não zerada',
    shortLabel: '0',
    minWins: 0,
    nextMilestone: 1,
    badgeText: '0x',
    accentHex: '#7A7066',
    cardClass: '',
    pillClass: 'bg-[#1A1714] text-[#8F8579] border-[#F5EFE4]/15',
    description: 'Vença uma partida com esta faixa na estante para registrar',
  };
}

export function didCrossMilestone(previousWins: number, newWins: number): MasteryTierInfo | null {
  const prevTier = getMasteryTier(previousWins);
  const nextTier = getMasteryTier(newWins);
  if (prevTier.id !== nextTier.id) return nextTier;
  return null;
}
