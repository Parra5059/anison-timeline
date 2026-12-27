import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Coins,
  Crosshair,
  Disc3,
  Filter,
  Flame,
  ListMusic,
  Loader2,
  Music,
  Plus,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type { DifficultyId, MalUserSummary } from '../types/game';
import { DIFFICULTY_CONFIGS, DIFFICULTY_LIST } from '../utils/gameLogic';
import { sfx } from '../utils/sfx';

export const DEFAULT_MAL_STATUSES: number[] = [1, 2, 3, 4];

export const MAL_STATUS_OPTIONS: {
  id: number;
  label: string;
  dotHex: string;
  activeBg: string;
  activeBorder: string;
  activeText: string;
}[] = [
  {
    id: 1,
    label: 'Assistindo',
    dotHex: '#38C172',
    activeBg: 'rgba(56,193,114,0.16)',
    activeBorder: 'rgba(56,193,114,0.55)',
    activeText: '#A8F5C8',
  },
  {
    id: 2,
    label: 'Completos',
    dotHex: '#5B8DEF',
    activeBg: 'rgba(91,141,239,0.18)',
    activeBorder: 'rgba(91,141,239,0.6)',
    activeText: '#CFE0FF',
  },
  {
    id: 3,
    label: 'On-Hold',
    dotHex: '#E5A93B',
    activeBg: 'rgba(229,169,59,0.16)',
    activeBorder: 'rgba(229,169,59,0.55)',
    activeText: '#FFE1A3',
  },
  {
    id: 4,
    label: 'Dropped',
    dotHex: '#E04F2E',
    activeBg: 'rgba(224,79,46,0.16)',
    activeBorder: 'rgba(224,79,46,0.55)',
    activeText: '#FFB6A5',
  },
  {
    id: 6,
    label: 'Plan to Watch',
    dotHex: '#A89E92',
    activeBg: 'rgba(168,158,146,0.18)',
    activeBorder: 'rgba(168,158,146,0.55)',
    activeText: '#EDE6DC',
  },
];

export const MAL_TIME_OPTIONS: { label: string; value: number | null }[] = [
  { label: 'Inteira', value: null },
  { label: '30s', value: 30 },
  { label: '20s', value: 20 },
  { label: '15s', value: 15 },
];

const MODE_META: Record<
  DifficultyId,
  { icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>; subtitle: string }
> = {
  easy: { icon: Sparkles, subtitle: 'Mais famosos' },
  medium: { icon: Disc3, subtitle: 'Populares MAL' },
  hard: { icon: Flame, subtitle: 'Catálogo inteiro' },
  mal: { icon: ListMusic, subtitle: 'Por usuário' },
};

interface DifficultyModeSelectorProps {
  value: DifficultyId;
  editable: boolean;
  onChange: (diff: DifficultyId) => void;
  opCountLabel?: string;
  headerRight?: React.ReactNode;
}

export const DifficultyModeSelector: React.FC<DifficultyModeSelectorProps> = ({
  value,
  editable,
  onChange,
  opCountLabel,
  headerRight,
}) => {
  const activeCfg = DIFFICULTY_CONFIGS[value] || DIFFICULTY_CONFIGS.medium;

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.18em] text-[#A89E92]">
          BARALHO (O QUE TOCA) {!editable && '(HOST)'}
        </span>
        {headerRight ||
          (opCountLabel ? (
            <span className="font-mono-tech text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#231F1B] border border-[#F5EFE4]/12 text-[#F7D78C]">
              {opCountLabel}
            </span>
          ) : null)}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {DIFFICULTY_LIST.map((d) => {
          const active = value === d.id;
          const meta = MODE_META[d.id];
          const Icon = meta.icon;
          return (
            <button
              key={d.id}
              type="button"
              disabled={!editable}
              onClick={() => {
                sfx.click();
                onChange(d.id);
              }}
              className={`group relative overflow-hidden rounded-xl px-2.5 py-2.5 text-left transition-all border ${
                active
                  ? 'bg-[#221D19] text-[#FFF8EE] shadow-[0_8px_24px_rgba(0,0,0,0.38)]'
                  : 'bg-[#171411] border-[#F5EFE4]/10 text-[#B7AD9F]'
              } ${
                editable
                  ? 'cursor-pointer hover:border-[#F5EFE4]/28 hover:bg-[#1E1A16]'
                  : 'opacity-85 cursor-default'
              }`}
              style={
                active
                  ? {
                      borderColor: `${d.accentHex}CC`,
                      backgroundImage: `radial-gradient(circle at 18% 0%, ${d.accentHex}24, transparent 72%)`,
                    }
                  : undefined
              }
            >
              {/* Top Illuminated LED Accent Bar */}
              <span
                className="absolute top-0 left-0 right-0 h-[2.5px] transition-opacity"
                style={{
                  backgroundColor: d.accentHex,
                  opacity: active ? 1 : 0.2,
                }}
              />

              <div className="flex items-center justify-between gap-1.5 mb-1">
                <Icon
                  className="w-3.5 h-3.5 shrink-0 transition-transform group-hover:scale-110"
                  style={{ color: active ? d.accentHex : '#8F8579' }}
                />
                {active && (
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: d.accentHex,
                      boxShadow: `0 0 8px ${d.accentHex}`,
                    }}
                  />
                )}
              </div>

              <span
                className="font-display text-xs font-extrabold block leading-tight tracking-tight"
                style={{ color: active ? '#FFF8EE' : '#D6CEC2' }}
              >
                {d.label}
              </span>
              <span
                className="font-mono-tech text-[9.5px] block mt-0.5 leading-tight"
                style={{ color: active ? d.accentHex : '#8E8479' }}
              >
                {meta.subtitle}
              </span>
            </button>
          );
        })}
      </div>

      {value !== 'mal' && (
        <p className="font-mono-tech text-[10.5px] text-[#BEB4A7] leading-snug px-0.5">
          {activeCfg.detail}
        </p>
      )}
    </div>
  );
};

interface MalModePanelProps {
  editable: boolean;
  usernames: string[];
  usersSummary: MalUserSummary[];
  statuses: number[];
  totalOps: number;
  isLoading: boolean;
  error: string | null;
  onAddUsernames: (rawInput: string) => void;
  onRemoveUsername: (username: string) => void;
  onToggleStatus: (statusId: number) => void;
}

export const MalModePanel: React.FC<MalModePanelProps> = ({
  editable,
  usernames,
  usersSummary,
  statuses,
  totalOps,
  isLoading,
  error,
  onAddUsernames,
  onRemoveUsername,
  onToggleStatus,
}) => {
  const [inputValue, setInputValue] = useState('');
  const activeStatusSet = new Set(statuses.length > 0 ? statuses : DEFAULT_MAL_STATUSES);

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed || isLoading) return;
    sfx.click();
    onAddUsernames(trimmed);
    setInputValue('');
  };

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-b from-[#131929] via-[#101522] to-[#0D111B] border border-[#5B8DEF]/45 shadow-[0_14px_36px_rgba(12,24,54,0.5)]">
      {/* Subtle MAL Cobalt Top Accent Line */}
      <div className="h-[2.5px] w-full bg-gradient-to-r from-[#2E51A2] via-[#7EA6FF] to-[#2E51A2]" />

      <div className="p-3.5 sm:p-4 space-y-3">
        {/* Section 1: MAL Usernames */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-bold uppercase tracking-[0.16em] text-[#9BC0FF]">
              <Users className="w-3.5 h-3.5 text-[#5B8DEF]" />
              LISTAS DO MYANIMELIST {!editable && '(HOST)'}
            </span>
            {isLoading ? (
              <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-bold text-[#9BC0FF]">
                <Loader2 className="w-3 h-3 animate-spin" />
                Buscando no MAL...
              </span>
            ) : totalOps > 0 ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#1C3B31] border border-[#38C172]/45 font-mono-tech text-[10px] font-bold text-[#8CEAC2]">
                <Check className="w-3 h-3" />
                {totalOps} OPs prontas
              </span>
            ) : (
              <span className="font-mono-tech text-[10px] text-[#7D8BA8]">
                Perfis públicos · funciona com qualquer ranking
              </span>
            )}
          </div>

          {editable && (
            <div className="flex items-center gap-2">
              <input
                id="mal-usernames-input"
                type="text"
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSubmit();
                  }
                }}
                placeholder="Ex: Parra5059, amigo2 (ou link do MAL)"
                className="flex-1 min-w-0 rounded-xl bg-[#0A0E17] border border-[#5B8DEF]/35 px-3.5 py-2.5 font-mono-tech text-xs text-[#FFF8EE] placeholder-[#5F6D8A] focus:outline-none focus:border-[#7EA6FF] focus:ring-1 focus:ring-[#5B8DEF]/40 transition"
              />
              <button
                type="button"
                disabled={isLoading || !inputValue.trim()}
                onClick={() => handleSubmit()}
                className="te-btn shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#2E51A2] hover:bg-[#3A63C2] border border-[#7EA6FF]/35 text-[#FFF8EE] font-mono-tech text-[11px] font-extrabold uppercase tracking-wider disabled:opacity-40 cursor-pointer shadow-md"
              >
                {isLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                Carregar
              </button>
            </div>
          )}

          {/* User Chips */}
          {(usersSummary.length > 0 || usernames.length > 0) && (
            <div className="flex flex-wrap gap-1.5">
              {(usersSummary.length > 0
                ? usersSummary
                : usernames.map(
                    (u): MalUserSummary => ({ username: u, ok: true, animeCount: 0, opCount: 0 })
                  )
              ).map((u) => (
                <span
                  key={u.username.toLowerCase()}
                  title={u.ok ? `${u.animeCount} animes · ${u.opCount} OPs` : u.error}
                  className={`inline-flex items-center gap-1.5 pl-2.5 pr-2 py-1 rounded-full border font-mono-tech text-[10.5px] font-bold transition ${
                    u.ok
                      ? 'bg-[#1A2540] border-[#5B8DEF]/50 text-[#E5EEFF]'
                      : 'bg-[#2E1614] border-[#E04F2E]/55 text-[#FFB3A1]'
                  }`}
                >
                  {u.ok ? (
                    <CheckCircle2 className="w-3 h-3 text-[#5EE2AE] shrink-0" />
                  ) : (
                    <AlertCircle className="w-3 h-3 text-[#FF7E61] shrink-0" />
                  )}
                  <span>{u.username}</span>
                  {u.ok && (
                    <span className="px-1.5 py-0.2 rounded-full bg-black/30 text-[9.5px] text-[#9BC0FF] font-semibold">
                      {u.opCount} OPs
                    </span>
                  )}
                  {!u.ok && u.error && (
                    <span className="text-[9.5px] text-[#FF9B85] font-normal">· {u.error}</span>
                  )}
                  {editable && (
                    <button
                      type="button"
                      onClick={() => {
                        sfx.click();
                        onRemoveUsername(u.username);
                      }}
                      title={`Remover ${u.username}`}
                      className="p-0.5 rounded-full hover:bg-white/15 text-[#9FB2D8] hover:text-white cursor-pointer transition"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </span>
              ))}
            </div>
          )}

          {error && (
            <p className="font-mono-tech text-[10.5px] text-[#FF9B85] flex items-center gap-1.5 bg-[#E04F2E]/10 border border-[#E04F2E]/30 rounded-lg px-2.5 py-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              {error}
            </p>
          )}
        </div>

        {/* Section 2: MAL Status Filter */}
        <div className="pt-2.5 border-t border-[#5B8DEF]/18 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-bold uppercase tracking-[0.15em] text-[#9FB2D8]">
              <Filter className="w-3 h-3 text-[#7EA6FF]" />
              INCLUIR DA LISTA
            </span>
            <span className="font-mono-tech text-[9.5px] text-[#7382A1]">
              {activeStatusSet.size} {activeStatusSet.size === 1 ? 'status ativo' : 'status ativos'}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {MAL_STATUS_OPTIONS.map((st) => {
              const active = activeStatusSet.has(st.id);
              const isOnlyActive = active && activeStatusSet.size === 1;
              return (
                <button
                  key={st.id}
                  type="button"
                  disabled={!editable || isOnlyActive}
                  onClick={() => {
                    sfx.click();
                    onToggleStatus(st.id);
                  }}
                  title={
                    isOnlyActive
                      ? 'Mantenha pelo menos 1 status selecionado'
                      : active
                      ? `Remover ${st.label}`
                      : `Incluir ${st.label}`
                  }
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border font-mono-tech text-[10.5px] font-bold transition-all ${
                    active ? '' : 'bg-[#121826] border-[#5B8DEF]/15 text-[#7483A3]'
                  } ${
                    editable && !isOnlyActive
                      ? 'cursor-pointer hover:brightness-115'
                      : 'cursor-default opacity-80'
                  }`}
                  style={
                    active
                      ? {
                          backgroundColor: st.activeBg,
                          borderColor: st.activeBorder,
                          color: st.activeText,
                        }
                      : undefined
                  }
                >
                  <span
                    className="w-2 h-2 rounded-full shrink-0 transition-opacity"
                    style={{
                      backgroundColor: st.dotHex,
                      opacity: active ? 1 : 0.35,
                      boxShadow: active ? `0 0 6px ${st.dotHex}` : undefined,
                    }}
                  />
                  <span>{st.label}</span>
                  {active && <Check className="w-3 h-3 opacity-85" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

interface TableRulesPanelProps {
  editable: boolean;
  soloMode?: boolean;
  trackLimitSec: number | null;
  requireExactYear: boolean;
  op1Only: boolean;
  startingCoins?: 1 | 2;
  winTarget?: number;
  onChangeTrackLimitSec: (sec: number | null) => void;
  onChangeRequireExactYear: (exact: boolean) => void;
  onChangeOp1Only: (op1Only: boolean) => void;
  onChangeStartingCoins?: (coins: 1 | 2) => void;
  onChangeWinTarget?: (target: number) => void;
}

export const TableRulesPanel: React.FC<TableRulesPanelProps> = ({
  editable,
  soloMode = false,
  trackLimitSec,
  requireExactYear,
  op1Only,
  startingCoins = 2,
  winTarget = 10,
  onChangeTrackLimitSec,
  onChangeRequireExactYear,
  onChangeOp1Only,
  onChangeStartingCoins,
  onChangeWinTarget,
}) => {
  return (
    <div className="rounded-2xl bg-[#13110F] border border-[#F5EFE4]/12 p-3.5 sm:p-4 space-y-3.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.18em] text-[#A89E92]">
          REGRAS DA MESA {!editable && '(HOST)'}
        </span>
        <span className="font-mono-tech text-[9.5px] text-[#7D746A]">
          Combine livremente com qualquer baralho
        </span>
      </div>

      {/* Row 1: Tempo da Música + Regra do Ano */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-bold uppercase tracking-[0.14em] text-[#B7AD9F]">
            <Clock className="w-3 h-3 text-[#E5A93B]" />
            TEMPO DA MÚSICA
          </span>
          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#0C0A09] border border-[#F5EFE4]/10">
            {MAL_TIME_OPTIONS.map((opt) => {
              const active = trackLimitSec === opt.value;
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  disabled={!editable}
                  onClick={() => {
                    sfx.click();
                    onChangeTrackLimitSec(opt.value);
                  }}
                  className={`py-1.5 px-1 rounded-lg font-mono-tech text-[10.5px] font-bold transition-all ${
                    active
                      ? 'bg-[#E5A93B] text-[#17120A] shadow'
                      : 'text-[#9A9084] hover:text-[#FFF8EE]'
                  } ${editable ? 'cursor-pointer' : 'cursor-default opacity-85'}`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-bold uppercase tracking-[0.14em] text-[#B7AD9F]">
            <Crosshair className="w-3 h-3 text-[#E04F2E]" />
            REGRA DO ANO
          </span>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0C0A09] border border-[#F5EFE4]/10">
            <button
              type="button"
              disabled={!editable}
              onClick={() => {
                sfx.click();
                onChangeRequireExactYear(false);
              }}
              className={`py-1.5 px-2 rounded-lg font-mono-tech text-[10.5px] font-bold transition-all border ${
                !requireExactYear
                  ? 'bg-[#213B31] border-[#41B383]/55 text-[#A8F5D4]'
                  : 'border-transparent text-[#9A9084] hover:text-[#FFF8EE]'
              } ${editable ? 'cursor-pointer' : 'cursor-default opacity-85'}`}
            >
              Linha do Tempo
            </button>
            <button
              type="button"
              disabled={!editable}
              onClick={() => {
                sfx.click();
                onChangeRequireExactYear(true);
              }}
              className={`py-1.5 px-2 rounded-lg font-mono-tech text-[10.5px] font-bold transition-all border ${
                requireExactYear
                  ? 'bg-[#421C15] border-[#E04F2E]/60 text-[#FFD0C4]'
                  : 'border-transparent text-[#9A9084] hover:text-[#FFF8EE]'
              } ${editable ? 'cursor-pointer' : 'cursor-default opacity-85'}`}
            >
              Ano Exato +50%¥
            </button>
          </div>
        </div>
      </div>

      {/* Row 2: Openings (+ Moedas Iniciais + Meta when not soloMode) */}
      <div className={`grid grid-cols-1 ${soloMode ? '' : 'sm:grid-cols-3'} gap-3`}>
        <div className="space-y-1.5">
          <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-bold uppercase tracking-[0.14em] text-[#B7AD9F]">
            <Music className="w-3 h-3 text-[#5B8DEF]" />
            OPENINGS
          </span>
          <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0C0A09] border border-[#F5EFE4]/10">
            <button
              type="button"
              disabled={!editable}
              onClick={() => {
                sfx.click();
                onChangeOp1Only(false);
              }}
              className={`py-1.5 px-2 rounded-lg font-mono-tech text-[10.5px] font-bold transition-all ${
                !op1Only ? 'bg-[#F5EFE4] text-[#141210] shadow' : 'text-[#9A9084] hover:text-[#FFF8EE]'
              } ${editable ? 'cursor-pointer' : 'cursor-default opacity-85'}`}
            >
              Todas
            </button>
            <button
              type="button"
              disabled={!editable}
              onClick={() => {
                sfx.click();
                onChangeOp1Only(true);
              }}
              className={`py-1.5 px-2 rounded-lg font-mono-tech text-[10.5px] font-bold transition-all ${
                op1Only ? 'bg-[#F5EFE4] text-[#141210] shadow' : 'text-[#9A9084] hover:text-[#FFF8EE]'
              } ${editable ? 'cursor-pointer' : 'cursor-default opacity-85'}`}
            >
              Só OP1
            </button>
          </div>
        </div>

        {!soloMode && (
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-bold uppercase tracking-[0.14em] text-[#B7AD9F]">
              <Coins className="w-3 h-3 text-[#F7D78C]" />
              MOEDAS INICIAIS
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#0C0A09] border border-[#F5EFE4]/10">
              {([2, 1] as const).map((c) => {
                const active = startingCoins === c;
                return (
                  <button
                    key={c}
                    type="button"
                    disabled={!editable}
                    onClick={() => {
                      sfx.click();
                      onChangeStartingCoins?.(c);
                    }}
                    className={`py-1.5 px-2 rounded-lg font-mono-tech text-[10.5px] font-bold transition-all ${
                      active ? 'bg-[#F5EFE4] text-[#141210] shadow' : 'text-[#9A9084] hover:text-[#FFF8EE]'
                    } ${editable ? 'cursor-pointer' : 'cursor-default opacity-85'}`}
                  >
                    {c} {c === 1 ? 'moeda' : 'moedas'}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {!soloMode && (
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-bold uppercase tracking-[0.14em] text-[#B7AD9F]">
              <Trophy className="w-3 h-3 text-[#41B383]" />
              META P/ VENCER
            </span>
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#0C0A09] border border-[#F5EFE4]/10">
              {[10, 15, 20].map((target) => {
                const active = winTarget === target;
                return (
                  <button
                    key={target}
                    type="button"
                    disabled={!editable}
                    onClick={() => {
                      sfx.click();
                      onChangeWinTarget?.(target);
                    }}
                    className={`py-1.5 px-1 rounded-lg font-mono-tech text-[10.5px] font-bold whitespace-nowrap transition-all ${
                      active ? 'bg-[#F5EFE4] text-[#141210] shadow' : 'text-[#9A9084] hover:text-[#FFF8EE]'
                    } ${editable ? 'cursor-pointer' : 'cursor-default opacity-85'}`}
                  >
                    {target}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
