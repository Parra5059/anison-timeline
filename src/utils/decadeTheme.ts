export interface DecadePalette {
  label: string;
  jpEra: string;
  obiBg: string;
  obiText: string;
  accentHex: string;
  badgeBg: string;
  hankoText: string;
}

export function getDecadePalette(year: number): DecadePalette {
  if (year < 1980) {
    return {
      label: '70s',
      jpEra: '昭和七十',
      obiBg: '#B8472F',
      obiText: '#FFF6EB',
      accentHex: '#D8674A',
      badgeBg: 'rgba(184, 71, 47, 0.2)',
      hankoText: '七〇',
    };
  }
  if (year < 1990) {
    return {
      label: '80s',
      jpEra: '昭和八十',
      obiBg: '#CC8E24',
      obiText: '#1A1308',
      accentHex: '#E5A93B',
      badgeBg: 'rgba(204, 142, 36, 0.2)',
      hankoText: '八〇',
    };
  }
  if (year < 2000) {
    return {
      label: '90s',
      jpEra: '平成九十',
      obiBg: '#D13B2E',
      obiText: '#FFF8F0',
      accentHex: '#EC5949',
      badgeBg: 'rgba(209, 59, 46, 0.2)',
      hankoText: '九〇',
    };
  }
  if (year < 2010) {
    return {
      label: '00s',
      jpEra: '二〇〇〇',
      obiBg: '#2A7A8C',
      obiText: '#F4FBFD',
      accentHex: '#43A3B8',
      badgeBg: 'rgba(42, 122, 140, 0.22)',
      hankoText: '〇〇',
    };
  }
  if (year < 2020) {
    return {
      label: '10s',
      jpEra: '二〇一〇',
      obiBg: '#2B7F62',
      obiText: '#F2FBF7',
      accentHex: '#3EA882',
      badgeBg: 'rgba(43, 127, 98, 0.22)',
      hankoText: '一〇',
    };
  }
  return {
    label: '20s',
    jpEra: '令和時代',
    obiBg: '#E04F2E',
    obiText: '#FFF8EE',
    accentHex: '#F36E4B',
    badgeBg: 'rgba(224, 79, 46, 0.22)',
    hankoText: '二〇',
  };
}

export const PLAYER_COLORS = [
  { name: 'Vermilion', hex: '#E04F2E' },
  { name: 'Amber Gold', hex: '#E5A93B' },
  { name: 'Shibuya Teal', hex: '#3BA3B8' },
  { name: 'Matcha Mint', hex: '#41B383' },
  { name: 'Sakura Coral', hex: '#E06C88' },
  { name: 'Indigo Vinyl', hex: '#6E7BF2' },
];

export function getContrastInk(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#FFF8F0';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  // Relative luminance heuristic
  const yiq = (r * 299 + g * 587 + b * 114) / 1000;
  return yiq >= 158 ? '#171411' : '#FFF8F0';
}
