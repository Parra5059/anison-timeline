import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Search, Check, SkipForward, X } from 'lucide-react';
import type { AnimeCard } from '../types/game';
import { sfx } from '../utils/sfx';

export function formatSpoilerFreeTitle(card: AnimeCard): string {
  // Handle the single year-disambiguated collision cleanly without revealing years
  if (card.malId === 40351) return 'Pokémon Journeys: The Series';
  if (card.malId === 527) return 'Pokémon (Série Clássica)';
  return card.title.replace(/\s*\((?:19|20)\d{2}\)/g, '').trim();
}

export function formatSpoilerFreeSubtitle(card: AnimeCard, primary: string): string | null {
  if (!card.titleEnglish) return null;
  const cleaned = card.titleEnglish.replace(/\s*\((?:19|20)\d{2}\)/g, '').trim();
  if (!cleaned) return null;
  if (cleaned.toLowerCase() === primary.toLowerCase()) return null;
  return cleaned;
}

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

interface SearchOption {
  card: AnimeCard;
  primary: string;
  subtitle: string | null;
  searchPrimary: string;
  searchSubtitle: string;
  searchCombined: string;
}

interface AnimeGuessInputProps {
  catalog: AnimeCard[];
  onSubmitGuess: (guessedCard: AnimeCard) => void;
  onSkip: () => void;
}

export const AnimeGuessInput: React.FC<AnimeGuessInputProps> = ({
  catalog,
  onSubmitGuess,
  onSkip,
}) => {
  const [query, setQuery] = useState('');
  const [selectedOption, setSelectedOption] = useState<SearchOption | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const options = useMemo<SearchOption[]>(() => {
    // Deduplicate by malId (anime/season) so multi-OP shows like One Piece appear ONCE!
    const seenMalIds = new Set<number>();
    const uniqueSeries: AnimeCard[] = [];
    for (const card of catalog) {
      if (seenMalIds.has(card.malId)) continue;
      seenMalIds.add(card.malId);
      uniqueSeries.push(card);
    }

    return uniqueSeries
      .map((card) => {
        const primary = formatSpoilerFreeTitle(card);
        const subtitle = formatSpoilerFreeSubtitle(card, primary);
        const searchPrimary = normalizeSearch(primary);
        const searchSubtitle = subtitle ? normalizeSearch(subtitle) : '';
        return {
          card,
          primary,
          subtitle,
          searchPrimary,
          searchSubtitle,
          searchCombined: `${searchPrimary} ${searchSubtitle}`.trim(),
        };
      })
      .sort((a, b) => a.primary.localeCompare(b.primary));
  }, [catalog]);

  const filtered = useMemo(() => {
    const q = normalizeSearch(query);
    if (!q) return [];

    const tokens = q.split(' ').filter(Boolean);

    const scored = options
      .map((opt) => {
        const allTokensMatch = tokens.every((t) => opt.searchCombined.includes(t));
        if (!allTokensMatch) return null;

        let score = 0;
        if (opt.searchPrimary === q || opt.searchSubtitle === q) score += 100;
        else if (opt.searchPrimary.startsWith(q) || opt.searchSubtitle.startsWith(q)) score += 60;
        else if (opt.searchPrimary.includes(q) || opt.searchSubtitle.includes(q)) score += 30;
        else score += 10;

        // Slight tie-breaker for shorter/closer matches
        score -= opt.primary.length * 0.05;
        return { opt, score };
      })
      .filter((x): x is { opt: SearchOption; score: number } => x !== null)
      .sort((a, b) => b.score - a.score || a.opt.primary.localeCompare(b.opt.primary))
      .slice(0, 8)
      .map((x) => x.opt);

    return scored;
  }, [options, query]);

  useEffect(() => {
    setHighlightedIdx(0);
  }, [query]);

  // Keep active dropdown option scrolled into view
  useEffect(() => {
    if (!listRef.current) return;
    const item = listRef.current.children[highlightedIdx] as HTMLElement | undefined;
    item?.scrollIntoView({ block: 'nearest' });
  }, [highlightedIdx]);

  const handleSelectOption = (opt: SearchOption) => {
    sfx.click();
    setSelectedOption(opt);
    setQuery(opt.primary);
    setIsOpen(false);
    inputRef.current?.focus();
  };

  const handleConfirm = () => {
    if (selectedOption) {
      onSubmitGuess(selectedOption.card);
      return;
    }
    // If user typed and pressed Enter without clicking, pick highlighted option if exact/single
    if (filtered.length > 0 && isOpen) {
      handleSelectOption(filtered[highlightedIdx] || filtered[0]);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen && filtered.length > 0) setIsOpen(true);
      setHighlightedIdx((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) =>
        filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (isOpen && filtered.length > 0 && !selectedOption) {
        handleSelectOption(filtered[highlightedIdx] || filtered[0]);
      } else if (selectedOption) {
        onSubmitGuess(selectedOption.card);
      }
    } else if (e.key === 'Escape') {
      setIsOpen(false);
    }
  };

  return (
    <div className="space-y-3">
      {/* Search Box + Dropdown */}
      <div className="relative">
        <div
          className={`flex items-center gap-2.5 rounded-xl bg-[#12100E] border px-3.5 py-2.5 transition-colors ${
            selectedOption
              ? 'border-[#38A87E]/70 ring-1 ring-[#38A87E]/30'
              : 'border-[#F5EFE4]/18 focus-within:border-[#E5A93B]/75'
          }`}
        >
          <Search
            className={`w-4 h-4 shrink-0 ${
              selectedOption ? 'text-[#7CE3B8]' : 'text-[#8F8579]'
            }`}
          />

          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedOption(null);
              setIsOpen(true);
            }}
            onFocus={() => {
              if (query.trim() && !selectedOption) setIsOpen(true);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Digite o anime ou temporada (ex: Shingeki, JoJo, Frieren)..."
            autoComplete="off"
            spellCheck={false}
            className="flex-1 bg-transparent text-sm font-display font-semibold text-[#FFF8EE] placeholder-[#6F665D] focus:outline-none min-w-0"
          />

          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSelectedOption(null);
                setIsOpen(false);
                inputRef.current?.focus();
              }}
              className="p-1 rounded-md text-[#8F8579] hover:text-[#FFF8EE] hover:bg-white/5 cursor-pointer"
              title="Limpar busca"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Autocomplete Dropdown (Spoiler-Free: NO years, NO covers) */}
        {isOpen && query.trim().length > 0 && (
          <div
            ref={listRef}
            className="absolute left-0 right-0 top-full mt-1.5 z-40 rounded-xl bg-[#1F1B18] border border-[#F5EFE4]/20 shadow-[0_20px_50px_rgba(0,0,0,0.85)] max-h-[248px] overflow-y-auto py-1"
          >
            {filtered.length > 0 ? (
              filtered.map((opt, idx) => {
                const isHighlighted = idx === highlightedIdx;
                return (
                  <button
                    key={opt.card.id}
                    type="button"
                    onMouseEnter={() => setHighlightedIdx(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelectOption(opt);
                    }}
                    className={`w-full text-left px-3.5 py-2.5 flex flex-col gap-0.5 transition-colors cursor-pointer ${
                      isHighlighted ? 'bg-[#E04F2E]/22 text-[#FFF8EE]' : 'text-[#E6DFD3]'
                    }`}
                  >
                    <span className="font-display font-bold text-sm leading-snug">
                      {opt.primary}
                    </span>
                    {opt.subtitle && (
                      <span className="font-mono-tech text-[10px] text-[#A89E92] truncate">
                        {opt.subtitle}
                      </span>
                    )}
                  </button>
                );
              })
            ) : (
              <div className="px-3.5 py-3 text-xs font-mono-tech text-[#8F8579]">
                Nenhum anime encontrado para “{query}”. Tente o nome em japonês ou inglês.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Selected indicator */}
      {selectedOption && (
        <div className="flex items-center justify-between gap-2 rounded-lg bg-[#38A87E]/12 border border-[#38A87E]/35 px-3 py-1.5">
          <span className="font-mono-tech text-[11px] text-[#7CE3B8] truncate">
            Selecionado: <strong>{selectedOption.primary}</strong>
          </span>
          <span className="font-mono-tech text-[10px] text-[#7CE3B8]/80 shrink-0">
            Enter p/ confirmar
          </span>
        </div>
      )}

      {/* Submit & Skip buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
        <button
          type="button"
          disabled={!selectedOption}
          onClick={handleConfirm}
          className="sm:col-span-7 te-btn py-3 px-4 rounded-xl bg-[#2B7F62] hover:bg-[#359473] text-[#F2FBF7] font-mono-tech text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
        >
          <Check className="w-4 h-4" />
          Confirmar Palpite (+1🪙)
        </button>

        <button
          type="button"
          onClick={() => {
            sfx.click();
            onSkip();
          }}
          className="sm:col-span-5 te-btn py-3 px-3 rounded-xl bg-[#27221E] hover:bg-[#322C27] border border-[#F5EFE4]/15 text-[#D6CEC2] font-mono-tech text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <SkipForward className="w-3.5 h-3.5 text-[#E5A93B]" />
          Não sei / Pular
        </button>
      </div>
    </div>
  );
};
