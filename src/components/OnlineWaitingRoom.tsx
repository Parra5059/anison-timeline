import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Copy,
  Check,
  Crown,
  Disc3,
  LogOut,
  Play,
  Users,
  Wifi,
  Sparkles,
} from 'lucide-react';
import type { DifficultyId, OnlineRoomState } from '../types/game';
import { PLAYER_COLORS } from '../utils/decadeTheme';
import { getEffectivePlayerColor, getVinylSkinById } from '../utils/vinylSkins';
import { DIFFICULTY_CONFIGS, DIFFICULTY_LIST } from '../utils/gameLogic';
import { VinylDiscVisual } from './VinylDiscVisual';
import { MalModePanel } from './MalModePanel';
import { sfx } from '../utils/sfx';

interface OnlineWaitingRoomProps {
  room: OnlineRoomState;
  myPlayerId: string;
  totalCatalogCount: number;
  unlockedVinyls?: string[];
  equippedVinylId?: string | null;
  onEquipVinyl?: (vinylId: string | null) => void;
  onUpdateProfile: (data: { name?: string; color?: string }) => void;
  onUpdateSettings: (data: {
    winTarget?: number;
    difficulty?: DifficultyId;
    malUsernames?: string[];
    customTrackLimitSec?: number | null;
    customRequireExactYear?: boolean;
  }) => void;
  onStartGame: () => void;
  onLeaveRoom: () => void;
}

export const OnlineWaitingRoom: React.FC<OnlineWaitingRoomProps> = ({
  room,
  myPlayerId,
  totalCatalogCount,
  unlockedVinyls = [],
  equippedVinylId = null,
  onEquipVinyl,
  onUpdateProfile,
  onUpdateSettings,
  onStartGame,
  onLeaveRoom,
}) => {
  const [copiedType, setCopiedType] = useState<'none' | 'link' | 'code'>('none');
  const [malLoading, setMalLoading] = useState(false);
  const isHost = room.hostId === myPlayerId;
  const activeDifficulty = room.settings.difficulty || 'medium';
  const malUsernames = room.settings.malUsernames || [];
  const malUsersSummary = room.malUsersSummary || [];
  const malPoolSize = room.malPoolSize || 0;
  const malMinNeeded = Math.max(6, room.players.length + 2);
  const malNotReady = activeDifficulty === 'mal' && malPoolSize < malMinNeeded;

  useEffect(() => {
    setMalLoading(false);
  }, [room.malUsersSummary, room.malPoolSize]);

  const parseExtraUsernames = (raw: string): string[] => {
    const tokens = raw.split(/[\s,;]+/).map((t) => {
      const m = t.trim().match(/myanimelist\.net\/(?:profile|animelist)\/([a-zA-Z0-9_-]{2,20})/i);
      return (m ? m[1] : t.trim()).replace(/^@+/, '').replace(/\/+$/, '');
    });
    const merged = [...malUsernames];
    const seen = new Set(merged.map((u) => u.toLowerCase()));
    for (const t of tokens) {
      if (!/^[a-zA-Z0-9_-]{2,20}$/.test(t)) continue;
      if (!seen.has(t.toLowerCase())) {
        seen.add(t.toLowerCase());
        merged.push(t);
      }
    }
    return merged.slice(0, 10);
  };

  const handleAddMalUsers = (raw: string) => {
    const next = parseExtraUsernames(raw);
    if (next.length === malUsernames.length) return;
    setMalLoading(true);
    onUpdateSettings({ malUsernames: next });
    window.setTimeout(() => setMalLoading(false), 1800);
  };

  const handleRemoveMalUser = (username: string) => {
    const next = malUsernames.filter((u) => u.toLowerCase() !== username.toLowerCase());
    setMalLoading(true);
    onUpdateSettings({ malUsernames: next });
    window.setTimeout(() => setMalLoading(false), 800);
  };

  const inviteUrl = `${window.location.origin}${window.location.pathname}?sala=${room.code}`;

  const copyText = async (text: string, kind: 'link' | 'code') => {
    sfx.click();
    try {
      await navigator.clipboard.writeText(text);
      setCopiedType(kind);
      window.setTimeout(() => setCopiedType('none'), 2200);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <div className="min-h-screen flex flex-col justify-between px-4 py-6 sm:px-8 max-w-4xl mx-auto">
      {/* Header */}
      <header className="flex items-center justify-between gap-4 pb-4 border-b border-[#F5EFE4]/12">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-[#E04F2E] flex items-center justify-center shadow">
            <Disc3 className="w-5 h-5 text-[#FFF8EE]" />
          </div>
          <div>
            <span className="font-mono-tech text-[10px] tracking-[0.22em] uppercase text-[#7CE3B8] flex items-center gap-1.5">
              <Wifi className="w-3 h-3" />
              SALA ONLINE CONECTADA
            </span>
            <span className="font-display font-extrabold text-lg text-[#FFF8EE]">
              ANISON<span className="text-[#E04F2E]">.</span>
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            sfx.click();
            onLeaveRoom();
          }}
          className="te-btn inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#1F1B18] border border-[#F5EFE4]/15 font-mono-tech text-xs font-bold text-[#D6CEC2] hover:text-[#FFF8EE] cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5 text-[#E04F2E]" />
          Sair da Sala
        </button>
      </header>

      {/* Main Waiting Room Card */}
      <motion.main
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="my-6 rounded-3xl bg-[#1A1714] border border-[#F5EFE4]/16 p-5 sm:p-8 shadow-[0_28px_80px_rgba(0,0,0,0.65)] space-y-6"
      >
        {/* Room Code & Invite Strip */}
        <div className="rounded-2xl bg-[#13110F] border border-[#F5EFE4]/14 p-5 flex flex-col sm:flex-row items-center justify-between gap-5">
          <div className="text-center sm:text-left">
            <span className="font-mono-tech text-[10px] tracking-[0.22em] uppercase text-[#A89E92]">
              CÓDIGO DA SALA · COMPARTILHE COM OS AMIGOS
            </span>
            <div className="flex items-center justify-center sm:justify-start gap-3 mt-1">
              <span className="font-mono-tech font-extrabold text-4xl sm:text-5xl tracking-[0.24em] text-[#FFF8EE]">
                {room.code}
              </span>
              <button
                type="button"
                onClick={() => copyText(room.code, 'code')}
                title="Copiar código"
                className="p-2 rounded-xl bg-[#24201C] border border-[#F5EFE4]/15 text-[#D6CEC2] hover:text-[#FFF8EE] cursor-pointer"
              >
                {copiedType === 'code' ? (
                  <Check className="w-4 h-4 text-[#7CE3B8]" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => copyText(inviteUrl, 'link')}
            className="te-btn w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#F5EFE4] hover:bg-white text-[#141210] font-mono-tech text-xs font-extrabold uppercase tracking-wider cursor-pointer"
          >
            {copiedType === 'link' ? (
              <>
                <Check className="w-4 h-4 text-[#2B7F62]" />
                Link Copiado!
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                Copiar Link de Convite
              </>
            )}
          </button>
        </div>

        {/* Players Roster (up to 4) */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display font-bold text-lg text-[#FFF8EE] flex items-center gap-2">
              <Users className="w-4 h-4 text-[#E5A93B]" />
              Na Mesa ({room.players.length}/4)
            </h2>
            <span className="font-mono-tech text-[11px] text-[#A89E92]">
              Clique na sua cor de vinil para trocar
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {room.players.map((p) => {
              const isMe = p.id === myPlayerId;
              const isPlayerHost = p.id === room.hostId;
              const displayColor = getEffectivePlayerColor(p.color, p.equippedVinylId);
              return (
                <div
                  key={p.id}
                  className={`relative overflow-hidden rounded-2xl p-4 border transition ${
                    isMe
                      ? 'bg-[#231F1B] border-[#F5EFE4]/30 shadow-lg'
                      : 'bg-[#151210] border-[#F5EFE4]/12'
                  }`}
                >
                  <div
                    className="absolute top-0 left-0 right-0 h-[3px]"
                    style={{ backgroundColor: displayColor }}
                  />

                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {/* Mini vinyl avatar (shows equipped Ichiraku vinyl!) */}
                      <div className="w-10 h-10 rounded-full shrink-0">
                        <VinylDiscVisual
                          vinylId={p.equippedVinylId || null}
                          playerColor={p.color}
                          spinning={false}
                          centerSubtext="音"
                        />
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="font-display font-bold text-base text-[#FFF8EE] truncate">
                            {p.name}
                          </span>
                          {isMe && (
                            <span className="font-mono-tech text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-[#F5EFE4]/12 text-[#E6DFD3]">
                              VOCÊ
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="w-2 h-2 rounded-full bg-[#38A87E]" />
                          <span className="font-mono-tech text-[10px] text-[#A89E92]">
                            Pronto na sala
                          </span>
                        </div>
                      </div>
                    </div>

                    {isPlayerHost && (
                      <span className="inline-flex items-center gap-1 font-mono-tech text-[10px] font-bold uppercase px-2 py-1 rounded-lg bg-[#E5A93B]/18 text-[#F7D78C] border border-[#E5A93B]/35 shrink-0">
                        <Crown className="w-3 h-3" />
                        HOST
                      </span>
                    )}
                  </div>

                  {/* Color swatches + owned Ichiraku Vinyl Skins picker on your own card */}
                  {isMe && (
                    <div className="mt-3 pt-3 border-t border-[#F5EFE4]/10 space-y-2.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono-tech text-[10px] text-[#9A9084] uppercase mr-1">
                          Cores:
                        </span>
                        {PLAYER_COLORS.map((c) => {
                          const selected = !equippedVinylId && p.color === c.hex;
                          return (
                            <button
                              key={c.hex}
                              type="button"
                              onClick={() => {
                                sfx.click();
                                if (equippedVinylId && onEquipVinyl) {
                                  onEquipVinyl(null);
                                }
                                onUpdateProfile({ color: c.hex });
                              }}
                              title={`${c.name} (Vinil Clássico)`}
                              className={`w-6 h-6 rounded-full cursor-pointer transition-transform ${
                                selected
                                  ? 'scale-115 ring-2 ring-[#FFF8EE] ring-offset-2 ring-offset-[#231F1B]'
                                  : 'opacity-70 hover:opacity-100 hover:scale-105'
                              }`}
                              style={{ backgroundColor: c.hex }}
                            />
                          );
                        })}
                      </div>

                      {unlockedVinyls.length > 0 && onEquipVinyl && (
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono-tech text-[10px] text-[#F5B971] uppercase mr-1">
                            Meus Vinis:
                          </span>
                          {unlockedVinyls.map((vId) => {
                            const skin = getVinylSkinById(vId);
                            if (!skin) return null;
                            const isEquipped = equippedVinylId === vId;
                            return (
                              <button
                                key={vId}
                                type="button"
                                onClick={() => {
                                  sfx.needleDrop();
                                  onEquipVinyl(vId);
                                }}
                                title={`${skin.character} — ${skin.name}`}
                                className={`inline-flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full border font-mono-tech text-[10px] font-bold transition cursor-pointer ${
                                  isEquipped
                                    ? 'bg-[#2E1C12] border-[#FFD56B] text-[#FFE59E] ring-1 ring-[#FFD56B]/50'
                                    : 'bg-[#171310] border-[#F5EFE4]/15 text-[#D6CEC2] hover:border-[#E5A93B]/65 hover:text-[#FFF8EE]'
                                }`}
                              >
                                <span className="w-5 h-5 rounded-full shrink-0">
                                  <VinylDiscVisual vinylId={vId} spinning={false} />
                                </span>
                                <span>{skin.character.split(' ')[0]}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Empty seats */}
            {Array.from({ length: Math.max(0, 4 - room.players.length) }, (_, idx) => (
              <div
                key={`empty-${idx}`}
                className="rounded-2xl border border-dashed border-[#F5EFE4]/12 bg-[#13110F]/45 p-4 flex items-center justify-center text-center min-h-[82px]"
              >
                <span className="font-mono-tech text-xs text-[#6F665D]">
                  Aguardando jogador...
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Settings Row (Editable by Host, visible to everyone) */}
        <div className="pt-2 border-t border-[#F5EFE4]/10 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#13110F] border border-[#F5EFE4]/12 p-3.5">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#9A9084]">
                  MODO / DIFICULDADE {isHost ? '' : '(HOST)'}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {DIFFICULTY_LIST.map((d) => {
                  const active = activeDifficulty === d.id;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      disabled={!isHost}
                      onClick={() => {
                        sfx.click();
                        onUpdateSettings({ difficulty: d.id });
                      }}
                      className={`py-2 px-1.5 rounded-lg text-center transition border ${
                        active
                          ? 'bg-[#26201B] text-[#FFF8EE]'
                          : 'bg-[#1D1916] border-transparent text-[#B7AD9F]'
                      } ${isHost ? 'cursor-pointer hover:text-[#FFF8EE]' : 'opacity-85 cursor-default'}`}
                      style={active ? { borderColor: d.accentHex } : undefined}
                    >
                      <span
                        className="font-mono-tech text-[11px] font-extrabold block"
                        style={{ color: active ? d.accentHex : undefined }}
                      >
                        {d.label}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="font-mono-tech text-[10px] text-[#B7AD9F] mt-2 leading-snug">
                {DIFFICULTY_CONFIGS[activeDifficulty].detail}
              </p>
            </div>

            <div className="rounded-xl bg-[#13110F] border border-[#F5EFE4]/12 p-3.5">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#9A9084]">
                  META PARA VENCER {isHost ? '' : '(HOST)'}
                </span>
                <span className="font-mono-tech text-[10px] text-[#B7AD9F]">
                  {activeDifficulty === 'mal'
                    ? `${malPoolSize} OPs da lista MAL`
                    : `${totalCatalogCount} OPs no catálogo`}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[10, 15, 20].map((target) => (
                  <button
                    key={target}
                    type="button"
                    disabled={!isHost}
                    onClick={() => {
                      sfx.click();
                      onUpdateSettings({ winTarget: target });
                    }}
                    className={`py-2 px-2 rounded-lg font-mono-tech text-xs font-bold whitespace-nowrap transition ${
                      room.settings.winTarget === target
                        ? 'bg-[#F5EFE4] text-[#141210]'
                        : 'bg-[#1D1916] text-[#B7AD9F]'
                    } ${isHost ? 'cursor-pointer hover:text-[#FFF8EE]' : 'opacity-80 cursor-default'}`}
                  >
                    {target} fichas
                  </button>
                ))}
              </div>
            </div>
          </div>

          {activeDifficulty === 'mal' && (
            <MalModePanel
              editable={isHost}
              usernames={malUsernames}
              usersSummary={malUsersSummary}
              totalOps={malPoolSize}
              isLoading={malLoading}
              error={
                malNotReady && malUsernames.length > 0 && !malLoading
                  ? `Precisa de pelo menos ${malMinNeeded} OPs válidas para iniciar.`
                  : null
              }
              trackLimitSec={room.settings.customTrackLimitSec ?? null}
              requireExactYear={Boolean(room.settings.customRequireExactYear)}
              onAddUsernames={handleAddMalUsers}
              onRemoveUsername={handleRemoveMalUser}
              onChangeTrackLimitSec={(sec) => onUpdateSettings({ customTrackLimitSec: sec })}
              onChangeRequireExactYear={(exact) =>
                onUpdateSettings({ customRequireExactYear: exact })
              }
            />
          )}
        </div>

        {/* Start Button (Host) or Waiting Indicator (Guests) */}
        {isHost ? (
          <button
            type="button"
            disabled={malNotReady}
            onClick={() => {
              sfx.needleDrop();
              onStartGame();
            }}
            className="te-btn w-full py-4 rounded-xl bg-[#E04F2E] hover:bg-[#EE5D3B] text-[#FFF8EE] font-display font-extrabold text-base sm:text-lg tracking-wide uppercase flex items-center justify-center gap-2.5 disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
          >
            <Play className="w-5 h-5 fill-current" />
            {malNotReady
              ? 'Carregue usuários do MAL acima para iniciar'
              : `Soltar a Agulha e Iniciar Partida (${room.players.length} ${
                  room.players.length === 1 ? 'jogador' : 'jogadores'
                })`}
          </button>
        ) : (
          <div className="rounded-xl bg-[#231F1B] border border-[#E5A93B]/35 py-4 px-5 flex items-center justify-center gap-2.5 text-sm font-mono-tech text-[#F7D78C]">
            <Sparkles className="w-4 h-4 animate-pulse" />
            Aguardando o host iniciar a partida...
          </div>
        )}
      </motion.main>

      <footer className="pt-3 border-t border-[#F5EFE4]/10 flex items-center justify-between font-mono-tech text-[10px] text-[#7D746A]">
        <span>ANISON ONLINE // SALA {room.code}</span>
        <span>RECONEXÃO AUTOMÁTICA EM CASO DE F5</span>
      </footer>
    </div>
  );
};
