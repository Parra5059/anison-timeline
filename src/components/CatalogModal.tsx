import React, { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  X,
  Search,
  Disc3,
  Trophy,
  Lock,
  Sparkles,
  LogIn,
  ChevronDown,
} from 'lucide-react';
import type { AccountProfile, AnimeCard } from '../types/game';
import { getMasteryTier, MASTERY_MILESTONES } from '../utils/mastery';
import { resolveActiveFranchiseArt } from '../utils/cardArts';
import { getEffectivePlayerColor } from '../utils/vinylSkins';
import { VinylSleeveCard } from './VinylSleeveCard';
import { sfx } from '../utils/sfx';

type FilterMode = 'all' | 'unlocked' | 'missing' | '5' | '10' | '25' | '50' | '100';
type SortMode = 'wins_desc' | 'year_asc' | 'year_desc' | 'alpha';

interface CatalogModalProps {
  catalog: AnimeCard[];
  account: AccountProfile | null;
  onClose: () => void;
  onOpenAuth: () => void;
  onInspectCard: (card: AnimeCard, masteryWins: number, ownerColor?: string) => void;
}

function normalize(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

export const CatalogModal: React.FC<CatalogModalProps> = ({
  catalog,
  account,
  onClose,
  onOpenAuth,
  onInspectCard,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<FilterMode>('all');
  const [sort, setSort] = useState<SortMode>('wins_desc');
  const [visibleLimit, setVisibleLimit] = useState(48);

  const masteryMap = account?.mastery || {};

  const summary = useMemo(() => {
    let unlocked = 0;
    let totalTrackWins = 0;
    const tiers = { 5: 0, 10: 0, 25: 0, 50: 0, 100: 0 };

    for (const c of catalog) {
      const w = masteryMap[c.id] || 0;
      if (w >= 1) unlocked += 1;
      totalTrackWins += w;
      if (w >= 100) tiers[100] += 1;
      else if (w >= 50) tiers[50] += 1;
      else if (w >= 25) tiers[25] += 1;
      else if (w >= 10) tiers[10] += 1;
      else if (w >= 5) tiers[5] += 1;
    }

    return { unlocked, totalTrackWins, tiers };
  }, [catalog, masteryMap]);

  const filteredCards = useMemo(() => {
    const q = normalize(query.trim());

    const list = catalog.filter((card) => {
      const w = masteryMap[card.id] || 0;
      if (filter === 'unlocked' && w < 1) return false;
      if (filter === 'missing' && w >= 1) return false;
      if (filter === '5' && w < 5) return false;
      if (filter === '10' && w < 10) return false;
      if (filter === '25' && w < 25) return false;
      if (filter === '50' && w < 50) return false;
      if (filter === '100' && w < 100) return false;

      if (!q) return true;
      const hay = normalize(
        `${card.title} ${card.titleEnglish || ''} ${card.songTitle} ${card.artists.join(' ')} ${card.year} ${card.themeSlug}`
      );
      return hay.includes(q);
    });

    list.sort((a, b) => {
      const wa = masteryMap[a.id] || 0;
      const wb = masteryMap[b.id] || 0;
      if (sort === 'wins_desc') {
        if (wb !== wa) return wb - wa;
        return a.year - b.year || a.title.localeCompare(b.title);
      }
      if (sort === 'year_asc') return a.year - b.year || a.title.localeCompare(b.title);
      if (sort === 'year_desc') return b.year - a.year || a.title.localeCompare(b.title);
      return a.title.localeCompare(b.title) || a.id.localeCompare(b.id);
    });

    return list;
  }, [catalog, masteryMap, query, filter, sort]);

  const displayed = filteredCards.slice(0, visibleLimit);
  const pct = catalog.length > 0 ? Math.round((summary.unlocked / catalog.length) * 100) : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 bg-black/82 backdrop-blur-md"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-6xl h-[92vh] rounded-3xl bg-[#161311] border border-[#F5EFE4]/18 shadow-[0_36px_100px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden"
      >
        {/* Top Sticky Header */}
        <div className="p-4 sm:p-6 border-b border-[#F5EFE4]/12 bg-[#1A1714] space-y-4 shrink-0">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <span className="font-mono-tech text-[10px] tracking-[0.24em] uppercase text-[#E5A93B] flex items-center gap-1.5">
                <Disc3 className="w-3.5 h-3.5" />
                DISCOTECA & MAESTRIA · TODAS AS {catalog.length} FAIXAS
              </span>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-[#FFF8EE] mt-0.5">
                {account ? `Catálogo de ${account.username}` : 'Catálogo Completo de Openings'}
              </h2>
            </div>

            <div className="flex items-center gap-2.5">
              {!account && (
                <button
                  type="button"
                  onClick={() => {
                    sfx.click();
                    onOpenAuth();
                  }}
                  className="te-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#E04F2E] text-[#FFF8EE] font-mono-tech text-xs font-bold uppercase tracking-wider cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Entrar para Registrar
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  onClose();
                }}
                className="w-9 h-9 rounded-xl bg-[#26211D] hover:bg-[#322C27] text-[#D6CEC2] hover:text-[#FFF8EE] flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Progress & Milestone Legend */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center">
            {/* Unlocked progress */}
            <div className="lg:col-span-5 rounded-xl bg-[#12100E] border border-[#F5EFE4]/12 p-3">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="font-mono-tech font-bold text-[#FFF8EE] flex items-center gap-1.5">
                  <Trophy className="w-3.5 h-3.5 text-[#E5A93B]" />
                  {summary.unlocked} / {catalog.length} faixas zeradas ({pct}%)
                </span>
                {account && (
                  <span className="font-mono-tech text-[10px] text-[#B7AD9F]">
                    {account.matchesWon} {account.matchesWon === 1 ? 'vitória' : 'vitórias'}
                  </span>
                )}
              </div>
              <div className="h-2 rounded-full bg-[#F5EFE4]/10 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#E04F2E] via-[#E5A93B] to-[#41B383] transition-all"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>

            {/* Milestones summary pills */}
            <div className="lg:col-span-7 flex flex-wrap items-center gap-1.5">
              {MASTERY_MILESTONES.map((m) => {
                const tier = getMasteryTier(m);
                const count = summary.tiers[m];
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      sfx.click();
                      setFilter(filter === String(m) ? 'all' : (String(m) as FilterMode));
                      setVisibleLimit(48);
                    }}
                    title={`${tier.name}: ${tier.description}`}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-mono-tech text-[10px] font-bold transition cursor-pointer ${
                      filter === String(m)
                        ? 'ring-2 ring-[#FFF8EE] ' + tier.pillClass
                        : tier.pillClass + ' opacity-85 hover:opacity-100'
                    }`}
                  >
                    <span>{tier.badgeText}</span>
                    <span className="opacity-85">{tier.shortLabel}</span>
                    <span className="px-1.5 py-0.2 rounded bg-black/35 text-[9px]">{count}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Search + Filter + Sort Toolbar */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex-1 min-w-[220px] flex items-center gap-2 rounded-xl bg-[#12100E] border border-[#F5EFE4]/15 px-3 py-2 focus-within:border-[#E5A93B]">
              <Search className="w-4 h-4 text-[#8F8579]" />
              <input
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setVisibleLimit(48);
                }}
                placeholder="Buscar anime, música, artista ou ano..."
                className="flex-1 bg-transparent text-xs sm:text-sm font-display text-[#FFF8EE] placeholder-[#6F665D] focus:outline-none"
              />
              {query && (
                <button
                  type="button"
                  onClick={() => setQuery('')}
                  className="text-[#8F8579] hover:text-[#FFF8EE] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Quick filter pills */}
            <div className="flex items-center gap-1.5">
              {(
                [
                  ['all', `Todas (${catalog.length})`],
                  ['unlocked', `Zeradas (${summary.unlocked})`],
                  ['missing', `Faltam (${catalog.length - summary.unlocked})`],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    sfx.click();
                    setFilter(id);
                    setVisibleLimit(48);
                  }}
                  className={`px-3 py-2 rounded-xl font-mono-tech text-[11px] font-bold transition cursor-pointer ${
                    filter === id
                      ? 'bg-[#F5EFE4] text-[#141210]'
                      : 'bg-[#231F1B] text-[#B7AD9F] hover:text-[#FFF8EE]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortMode)}
              className="rounded-xl bg-[#231F1B] border border-[#F5EFE4]/15 px-3 py-2 font-mono-tech text-[11px] font-bold text-[#F5EFE4] focus:outline-none cursor-pointer"
            >
              <option value="wins_desc">Ordenar: Mais vitórias</option>
              <option value="year_asc">Ordenar: Ano (1970 → 2026)</option>
              <option value="year_desc">Ordenar: Ano (2026 → 1970)</option>
              <option value="alpha">Ordenar: A–Z</option>
            </select>
          </div>
        </div>

        {/* Scrollable Grid of All Tracks */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {!account && (
            <div className="mb-5 rounded-2xl bg-[#E5A93B]/10 border border-[#E5A93B]/35 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-[#F7D78C]">
                <Sparkles className="w-4 h-4 shrink-0" />
                <span>
                  Crie ou entre na sua conta para registrar cada faixa colocada na sua estante e
                  evoluir o visual em <strong>5, 10, 25, 50 e 100</strong>!
                </span>
              </div>
              <button
                type="button"
                onClick={onOpenAuth}
                className="te-btn px-3.5 py-1.5 rounded-lg bg-[#E5A93B] text-[#171411] font-mono-tech text-[11px] font-extrabold uppercase cursor-pointer"
              >
                Criar / Entrar
              </button>
            </div>
          )}

          {displayed.length === 0 ? (
            <div className="py-16 text-center text-[#8F8579] font-mono-tech text-sm">
              Nenhuma faixa encontrada com esse filtro.
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4 justify-items-center">
                {displayed.map((card) => {
                  const wins = masteryMap[card.id] || 0;
                  const tier = getMasteryTier(wins);
                  const isLocked = wins === 0;
                  const nextGoal = tier.nextMilestone;
                  const barPct = nextGoal
                    ? Math.min(100, Math.round((wins / nextGoal) * 100))
                    : 100;

                  return (
                    <div
                      key={card.id}
                      className="flex flex-col items-center gap-2 w-[156px] sm:w-[168px]"
                    >
                      <div className={`relative transition ${isLocked ? 'opacity-50 grayscale-[65%] hover:opacity-85 hover:grayscale-0' : ''}`}>
                        <VinylSleeveCard
                          card={card}
                          size="shelf"
                          obiColorOverride={
                            !isLocked && account
                              ? getEffectivePlayerColor(
                                  account.favoriteColor,
                                  account.equippedVinylId
                                )
                              : undefined
                          }
                          masteryWins={wins}
                          artId={
                            account
                              ? resolveActiveFranchiseArt(
                                  card.franchiseKey,
                                  account.unlockedArts,
                                  account.disabledArts
                                )?.id
                              : null
                          }
                          onClick={() => {
                            sfx.click();
                            onInspectCard(
                              card,
                              wins,
                              !isLocked && account
                                ? getEffectivePlayerColor(
                                    account.favoriteColor,
                                    account.equippedVinylId
                                  )
                                : undefined
                            );
                          }}
                        />
                        {isLocked && (
                          <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/75 border border-[#F5EFE4]/20 flex items-center justify-center pointer-events-none">
                            <Lock className="w-3 h-3 text-[#B7AD9F]" />
                          </span>
                        )}
                      </div>

                      {/* Per-track mastery progress bar */}
                      <div className="w-full px-1">
                        <div className="flex items-center justify-between font-mono-tech text-[10px]">
                          <span
                            className="font-bold"
                            style={{ color: isLocked ? '#8A8074' : tier.accentHex }}
                          >
                            {wins === 0
                              ? '0 vitórias'
                              : `${wins} ${wins === 1 ? 'vitória' : 'vitórias'}`}
                          </span>
                          <span className="text-[#8A8074]">
                            {nextGoal ? `→ ${nextGoal}` : 'MAX'}
                          </span>
                        </div>
                        <div className="mt-1 h-1 rounded-full bg-[#F5EFE4]/10 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${barPct}%`,
                              backgroundColor: tier.accentHex,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {visibleLimit < filteredCards.length && (
                <div className="mt-8 flex justify-center">
                  <button
                    type="button"
                    onClick={() => {
                      sfx.click();
                      setVisibleLimit((v) => v + 60);
                    }}
                    className="te-btn inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#24201C] hover:bg-[#2F2A25] border border-[#F5EFE4]/16 font-mono-tech text-xs font-bold text-[#F5EFE4] cursor-pointer"
                  >
                    <ChevronDown className="w-4 h-4 text-[#E5A93B]" />
                    Mostrar mais ({filteredCards.length - visibleLimit} restantes)
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
};
