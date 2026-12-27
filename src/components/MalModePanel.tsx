import React, { useState } from 'react';
import { Clock, Crosshair, Loader2, Plus, Users, X, AlertCircle, CheckCircle2 } from 'lucide-react';
import type { MalUserSummary } from '../types/game';
import { sfx } from '../utils/sfx';

export const MAL_TIME_OPTIONS: { label: string; value: number | null }[] = [
  { label: 'Inteira', value: null },
  { label: '30s', value: 30 },
  { label: '20s', value: 20 },
  { label: '15s', value: 15 },
];

interface MalModePanelProps {
  editable: boolean;
  usernames: string[];
  usersSummary: MalUserSummary[];
  totalOps: number;
  isLoading: boolean;
  error: string | null;
  trackLimitSec: number | null;
  requireExactYear: boolean;
  onAddUsernames: (rawInput: string) => void;
  onRemoveUsername: (username: string) => void;
  onChangeTrackLimitSec: (sec: number | null) => void;
  onChangeRequireExactYear: (exact: boolean) => void;
}

export const MalModePanel: React.FC<MalModePanelProps> = ({
  editable,
  usernames,
  usersSummary,
  totalOps,
  isLoading,
  error,
  trackLimitSec,
  requireExactYear,
  onAddUsernames,
  onRemoveUsername,
  onChangeTrackLimitSec,
  onChangeRequireExactYear,
}) => {
  const [inputValue, setInputValue] = useState('');

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed || isLoading) return;
    sfx.click();
    onAddUsernames(trimmed);
    setInputValue('');
  };

  return (
    <div className="mt-2.5 rounded-xl bg-[#111521] border border-[#5B8DEF]/40 p-3 space-y-3">
      {/* Header + Total OPs */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-bold uppercase tracking-wider text-[#90B4FF]">
          <Users className="w-3.5 h-3.5" />
          USUÁRIOS DO MYANIMELIST {!editable && '(HOST)'}
        </span>
        {totalOps > 0 ? (
          <span className="font-mono-tech text-[10px] font-bold text-[#7CE3B8]">
            ✓ {totalOps} OPs carregadas
          </span>
        ) : (
          <span className="font-mono-tech text-[10px] text-[#8F99B2]">
            Listas públicas do MAL
          </span>
        )}
      </div>

      {/* Paste / Add usernames input (editable only) */}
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
            placeholder="Ex: Parra5059, amigo2 (ou link MAL)"
            className="flex-1 min-w-0 rounded-lg bg-[#1A2030] border border-[#5B8DEF]/35 px-3 py-2 font-mono-tech text-xs text-[#FFF8EE] placeholder-[#6E7A96] focus:outline-none focus:border-[#7EA6FF]"
          />
          <button
            type="button"
            disabled={isLoading || !inputValue.trim()}
            onClick={() => handleSubmit()}
            className="te-btn shrink-0 inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-[#2E51A2] hover:bg-[#3A63C2] text-[#FFF8EE] font-mono-tech text-[11px] font-bold uppercase tracking-wide disabled:opacity-40 cursor-pointer"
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

      {/* Loaded MAL User Chips */}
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
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border font-mono-tech text-[10px] font-bold ${
                u.ok
                  ? 'bg-[#1B2742] border-[#5B8DEF]/45 text-[#DCE8FF]'
                  : 'bg-[#2E1614] border-[#E04F2E]/50 text-[#FFB3A1]'
              }`}
            >
              {u.ok ? (
                <CheckCircle2 className="w-3 h-3 text-[#5EE2AE] shrink-0" />
              ) : (
                <AlertCircle className="w-3 h-3 text-[#FF7E61] shrink-0" />
              )}
              <span>{u.username}</span>
              {u.ok && u.opCount > 0 && (
                <span className="text-[9px] text-[#90B4FF] font-normal">
                  ({u.opCount} OPs)
                </span>
              )}
              {!u.ok && u.error && (
                <span className="text-[9px] text-[#FF9B85] font-normal">
                  · {u.error}
                </span>
              )}
              {editable && (
                <button
                  type="button"
                  onClick={() => {
                    sfx.click();
                    onRemoveUsername(u.username);
                  }}
                  title={`Remover ${u.username}`}
                  className="ml-0.5 p-0.5 rounded hover:bg-white/10 text-[#9FB2D8] hover:text-white cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </span>
          ))}
        </div>
      )}

      {error && (
        <p className="font-mono-tech text-[10px] text-[#FF9B85] flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          {error}
        </p>
      )}

      {/* Custom Sub-Options: Track Time Limit + Exact Year Mode */}
      <div className="pt-2 border-t border-[#5B8DEF]/20 space-y-2.5">
        {/* Tempo da Música */}
        <div>
          <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] uppercase tracking-wider text-[#9FB2D8] mb-1.5">
            <Clock className="w-3 h-3 text-[#5B8DEF]" />
            TEMPO DA MÚSICA
          </span>
          <div className="grid grid-cols-4 gap-1.5">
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
                  className={`py-1.5 px-2 rounded-lg font-mono-tech text-[11px] font-bold transition border ${
                    active
                      ? 'bg-[#2E51A2] border-[#7EA6FF] text-[#FFF8EE] shadow'
                      : 'bg-[#192033] border-transparent text-[#9FB2D8]'
                  } ${editable ? 'cursor-pointer hover:text-white' : 'opacity-85 cursor-default'}`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Regra do Ano (Exato ou Linha do Tempo) */}
        <div>
          <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] uppercase tracking-wider text-[#9FB2D8] mb-1.5">
            <Crosshair className="w-3 h-3 text-[#E5A93B]" />
            REGRA DO ANO
          </span>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={!editable}
              onClick={() => {
                sfx.click();
                onChangeRequireExactYear(false);
              }}
              className={`py-1.5 px-2.5 rounded-lg text-center transition border ${
                !requireExactYear
                  ? 'bg-[#1F2D28] border-[#41B383] text-[#FFF8EE]'
                  : 'bg-[#192033] border-transparent text-[#9FB2D8]'
              } ${editable ? 'cursor-pointer hover:text-white' : 'opacity-85 cursor-default'}`}
            >
              <span className="font-mono-tech text-[11px] font-bold block">
                Linha do Tempo
              </span>
              <span className="font-mono-tech text-[9px] opacity-80 block">
                Empate conta acerto
              </span>
            </button>

            <button
              type="button"
              disabled={!editable}
              onClick={() => {
                sfx.click();
                onChangeRequireExactYear(true);
              }}
              className={`py-1.5 px-2.5 rounded-lg text-center transition border ${
                requireExactYear
                  ? 'bg-[#2E1A16] border-[#E04F2E] text-[#FFF8EE]'
                  : 'bg-[#192033] border-transparent text-[#9FB2D8]'
              } ${editable ? 'cursor-pointer hover:text-white' : 'opacity-85 cursor-default'}`}
            >
              <span className="font-mono-tech text-[11px] font-bold block">
                Ano Exato
              </span>
              <span className="font-mono-tech text-[9px] opacity-80 block">
                Digitar 4 dígitos · +50% ¥
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
