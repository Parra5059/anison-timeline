import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  X,
  Check,
  Sparkles,
  Lock,
  HelpCircle,
  Disc3,
  ShoppingBag,
  AlertCircle,
  RotateCcw,
} from 'lucide-react';
import type { AccountProfile } from '../types/game';
import {
  VINYL_RARITIES,
  VINYL_SKINS,
  YEN_EARN_GUIDE,
  type VinylSkin,
} from '../utils/vinylSkins';
import { VinylDiscVisual } from './VinylDiscVisual';
import { sfx } from '../utils/sfx';

interface VinylShopModalProps {
  account: AccountProfile | null;
  onOpenAuth: () => void;
  onBuyVinyl: (vinylId: string) => Promise<{ ok: boolean; error?: string }>;
  onEquipVinyl: (vinylId: string | null) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

const NOREN_KANJI = ['一', '楽', '音', '盤', '店'];

function formatYen(amount: number): string {
  return amount.toLocaleString('pt-BR');
}

export const VinylShopModal: React.FC<VinylShopModalProps> = ({
  account,
  onOpenAuth,
  onBuyVinyl,
  onEquipVinyl,
  onClose,
}) => {
  const [selectedId, setSelectedId] = useState<string>(
    account?.equippedVinylId || VINYL_SKINS[0].id
  );
  const [showEarnGuide, setShowEarnGuide] = useState<boolean>(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const ownedSet = new Set(account?.unlockedVinyls || []);
  const currentYen = account?.yen || 0;
  const selectedVinyl: VinylSkin =
    VINYL_SKINS.find((v) => v.id === selectedId) || VINYL_SKINS[0];
  const selectedRarity = VINYL_RARITIES[selectedVinyl.rarity];
  const isSelectedOwned = ownedSet.has(selectedVinyl.id);
  const isSelectedEquipped = account?.equippedVinylId === selectedVinyl.id;
  const canAffordSelected = currentYen >= selectedVinyl.price;

  const handleBuy = async (vinyl: VinylSkin) => {
    if (!account) {
      onOpenAuth();
      return;
    }
    setFeedback(null);
    setBusyId(vinyl.id);
    const res = await onBuyVinyl(vinyl.id);
    setBusyId(null);
    if (!res.ok) {
      sfx.fail();
      setFeedback({ kind: 'err', text: res.error || 'Não foi possível concluir a compra.' });
      return;
    }
    sfx.victory();
    setFeedback({
      kind: 'ok',
      text: `Pedido servido! "${vinyl.name}" comprado e já equipado no seu toca-discos!`,
    });
  };

  const handleEquip = async (vinylId: string | null) => {
    if (!account) {
      onOpenAuth();
      return;
    }
    setFeedback(null);
    setBusyId(vinylId || 'classic');
    const res = await onEquipVinyl(vinylId);
    setBusyId(null);
    if (!res.ok) {
      sfx.fail();
      setFeedback({ kind: 'err', text: res.error || 'Erro ao trocar vinil.' });
      return;
    }
    sfx.needleDrop();
    setFeedback({
      kind: 'ok',
      text: vinylId
        ? 'Vinil colocado no prato! Todos na sala verão na sua vez.'
        : 'Voltando ao Vinil Clássico na cor do seu perfil.',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 bg-black/86 backdrop-blur-md"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-4xl max-h-[93vh] rounded-3xl bg-[#1A110C] border-2 border-[#C97B3A]/45 shadow-[0_38px_110px_rgba(0,0,0,0.94)] flex flex-col overflow-hidden"
      >
        {/* === ICHIRAKU RAMEN NOREN CURTAIN HEADER (一楽音盤店) === */}
        <div className="relative bg-gradient-to-b from-[#2C1A11] to-[#1D120C] border-b border-[#D98E47]/30 shrink-0">
          {/* Bamboo Rod across top */}
          <div className="h-2.5 w-full bg-gradient-to-r from-[#5D3A1A] via-[#A6713C] to-[#5D3A1A] border-b border-black/50" />

          {/* Hanging Split Noren Cloth Banners */}
          <div className="px-4 sm:px-6 pt-0 pb-4 flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              {/* Left Glowing Red Paper Chōchin Lantern */}
              <div className="hidden sm:flex flex-col items-center pt-1 shrink-0" aria-hidden="true">
                <span className="w-4 h-1.5 rounded-t bg-[#261710]" />
                <div className="w-9 h-12 rounded-full bg-gradient-to-b from-[#EF4444] via-[#DC2626] to-[#991B1B] border border-[#FCA5A5]/45 shadow-[0_0_24px_rgba(239,68,68,0.55)] flex items-center justify-center">
                  <span className="font-jp font-black text-[11px] text-[#FEF3C7] leading-none">
                    一楽
                  </span>
                </div>
                <span className="w-3.5 h-1.5 rounded-b bg-[#261710]" />
              </div>

              {/* 5 Classic Ichiraku Cream Noren Panels */}
              <div>
                <div className="flex items-start gap-1.5">
                  {NOREN_KANJI.map((kanji, idx) => (
                    <div
                      key={idx}
                      className="w-9 sm:w-11 h-12 sm:h-14 rounded-b-lg bg-[#F5ECD9] border-x border-b border-[#C7B391] shadow-[0_6px_14px_rgba(0,0,0,0.45)] flex items-center justify-center relative"
                    >
                      <span
                        className={`font-jp font-black text-lg sm:text-xl ${
                          idx < 2 ? 'text-[#B91C1C]' : 'text-[#1F150E]'
                        }`}
                      >
                        {kanji}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <span className="font-mono-tech text-[10px] tracking-[0.22em] uppercase text-[#F5B971] font-bold">
                    ICHIRAKU RAMEN · LOJA DE VINIS
                  </span>
                </div>
              </div>
            </div>

            {/* Right: Yen Wallet + How to Earn + Close */}
            <div className="flex items-center gap-2 pt-3">
              {/* Wallet Wooden Plaque */}
              <div className="rounded-xl bg-[#120B07] border border-[#E5A93B]/55 px-3.5 py-2 flex items-center gap-2 shadow-inner">
                <span className="w-6 h-6 rounded-full bg-gradient-to-br from-[#FFE082] to-[#D97706] text-[#1A1004] font-mono-tech font-black text-xs flex items-center justify-center shadow">
                  ¥
                </span>
                <div className="leading-tight">
                  <span className="font-mono-tech text-[9px] uppercase tracking-wider text-[#B79B7A] block">
                    SEU SALDO
                  </span>
                  <span className="font-mono-tech font-extrabold text-sm text-[#FFE59E] tabular-nums">
                    {formatYen(currentYen)} ¥
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  sfx.click();
                  setShowEarnGuide((v) => !v);
                }}
                className={`te-btn inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl border font-mono-tech text-[11px] font-bold cursor-pointer transition ${
                  showEarnGuide
                    ? 'bg-[#E5A93B] text-[#171006] border-[#FFF3B0]'
                    : 'bg-[#2B1B12] text-[#F5DCBA] border-[#C97B3A]/40 hover:border-[#E5A93B]'
                }`}
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Como ganhar ¥</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="w-9 h-9 rounded-xl bg-[#2B1B12] hover:bg-[#3A2519] text-[#D8BFA3] hover:text-[#FFF8EE] border border-[#C97B3A]/30 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* === SCROLLABLE ICHIRAKU COUNTER CONTENT === */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 relative">
          {/* Warm lantern ambient wash */}
          <div
            className="absolute inset-0 pointer-events-none opacity-45"
            style={{
              background:
                'radial-gradient(ellipse 60% 40% at 25% 15%, rgba(234, 88, 12, 0.16), transparent 70%), radial-gradient(ellipse 50% 40% at 85% 80%, rgba(229, 169, 59, 0.12), transparent 70%)',
            }}
          />

          {/* Collapsible "Como Ganhar ¥" Receipt Board */}
          {showEarnGuide && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="relative z-10 rounded-2xl bg-[#F5ECD9] text-[#1F150E] border-2 border-[#C7A97C] p-4 shadow-xl"
            >
              <div className="flex items-center justify-between border-b border-[#1F150E]/15 pb-2 mb-3">
                <div>
                  <span className="font-mono-tech text-[10px] font-bold uppercase tracking-[0.2em] text-[#9A3412]">
                    お品書き · TABELA DE RECOMPENSAS DO BALCÃO
                  </span>
                  <h3 className="font-display font-extrabold text-base text-[#1F150E]">
                    Como acumular Ienes (¥) jogando
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setShowEarnGuide(false)}
                  className="font-mono-tech text-[11px] font-bold text-[#7C4A19] hover:text-[#1F150E] cursor-pointer"
                >
                  Fechar
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {YEN_EARN_GUIDE.map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#EAE0CA]/85 border border-[#C7B391]"
                  >
                    <div className="min-w-0">
                      <p className="font-display font-bold text-xs text-[#1F150E] truncate">
                        {item.label}
                      </p>
                      <p className="font-mono-tech text-[10px] text-[#6B543E]">{item.note}</p>
                    </div>
                    <span className="font-mono-tech font-extrabold text-xs text-[#9A3412] shrink-0">
                      {item.value}
                    </span>
                  </div>
                ))}
              </div>
            </motion.div>
          )}

          {/* Feedback Banner */}
          {feedback && (
            <div
              className={`relative z-10 rounded-xl px-4 py-2.5 border flex items-center gap-2 text-xs font-mono-tech font-bold ${
                feedback.kind === 'ok'
                  ? 'bg-[#2B7F62]/20 border-[#38A87E]/60 text-[#9CF2CE]'
                  : 'bg-[#E04F2E]/20 border-[#E04F2E]/60 text-[#FFB3A1]'
              }`}
            >
              {feedback.kind === 'ok' ? (
                <Sparkles className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* === LIVE ICHIRAKU TURNTABLE COUNTER PREVIEW === */}
          <div className="relative z-10 rounded-2xl bg-gradient-to-br from-[#261810] via-[#1C120C] to-[#140D09] border border-[#D98E47]/35 p-4 sm:p-6 shadow-[0_20px_50px_rgba(0,0,0,0.65)]">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
              {/* Spinning Preview Platter */}
              <div className="md:col-span-5 flex flex-col items-center justify-center">
                <div className="relative w-[196px] h-[196px] sm:w-[216px] sm:h-[216px] flex items-center justify-center">
                  <div className="absolute inset-0 rounded-full bg-gradient-to-br from-[#3B2619] via-[#1E140E] to-[#0E0907] p-3 border border-[#E5A93B]/25 shadow-[inset_0_2px_8px_rgba(255,230,190,0.1),0_18px_40px_rgba(0,0,0,0.75)]">
                    <VinylDiscVisual
                      vinylId={selectedVinyl.id}
                      playerColor={account?.favoriteColor || '#E04F2E'}
                      spinning
                    />
                  </div>
                  {/* Tonearm resting on the preview vinyl */}
                  <div
                    className="absolute -right-1 top-2 w-12 h-32 pointer-events-none origin-[72%_14%]"
                    style={{ transform: 'rotate(23deg)' }}
                  >
                    <div className="absolute right-1.5 top-1 w-7 h-7 rounded-full bg-gradient-to-br from-[#634832] to-[#1D140E] border border-[#F5DCBA]/30 shadow-lg flex items-center justify-center">
                      <div className="w-2.5 h-2.5 rounded-full bg-[#E5A93B]" />
                    </div>
                    <div className="absolute right-[17px] top-6 w-[4px] h-[86px] bg-gradient-to-b from-[#E5D3B8] via-[#9E8464] to-[#E5D3B8] rounded-full shadow" />
                    <div
                      className="absolute right-[13px] top-[104px] w-3 h-5 rounded-sm border border-[#FFF8EE]/40 rotate-[14deg] shadow-md"
                      style={{ backgroundColor: selectedVinyl.accentHex }}
                    />
                  </div>
                </div>
                <span className="mt-3 font-mono-tech text-[10px] tracking-[0.2em] uppercase text-[#C9A884]">
                  PRÉVIA AO VIVO NO PRATO · {selectedVinyl.jpTag}
                </span>
              </div>

              {/* Selected Vinyl Wooden Plaque Details */}
              <div className="md:col-span-7 flex flex-col justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 mb-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg border font-mono-tech text-[10px] font-extrabold uppercase tracking-wider ${selectedRarity.badgeClass}`}
                    >
                      {selectedRarity.name}
                    </span>
                    <span className="font-mono-tech text-[10px] px-2.5 py-0.5 rounded-lg bg-[#2E1C12] border border-[#D98E47]/30 text-[#F5C689]">
                      🍜 {selectedVinyl.ramenMenuTag}
                    </span>
                  </div>

                  <p className="font-mono-tech text-xs uppercase tracking-widest text-[#D8B894]">
                    {selectedVinyl.character} · {selectedVinyl.franchise}
                  </p>
                  <h3 className="font-display font-extrabold text-2xl sm:text-3xl text-[#FFF8EE] mt-0.5">
                    {selectedVinyl.name}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#D6C3AE] mt-1.5 leading-relaxed">
                    {selectedVinyl.description}
                  </p>

                  <ul className="mt-3 space-y-1">
                    {selectedVinyl.details.map((d) => (
                      <li
                        key={d}
                        className="font-mono-tech text-[11px] text-[#E6D4BF] flex items-center gap-2"
                      >
                        <span
                          className="w-1.5 h-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: selectedVinyl.accentHex }}
                        />
                        {d}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Action Row */}
                <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#D98E47]/20">
                  {!account ? (
                    <button
                      type="button"
                      onClick={onOpenAuth}
                      className="te-btn px-5 py-3 rounded-xl bg-[#E04F2E] hover:bg-[#EE5D3B] text-[#FFF8EE] font-display font-extrabold text-xs sm:text-sm uppercase tracking-wider cursor-pointer"
                    >
                      Entrar na Conta para Comprar ({formatYen(selectedVinyl.price)} ¥)
                    </button>
                  ) : isSelectedOwned ? (
                    <button
                      type="button"
                      disabled={isSelectedEquipped || busyId === selectedVinyl.id}
                      onClick={() => handleEquip(selectedVinyl.id)}
                      className={`te-btn inline-flex items-center gap-2 px-5 py-3 rounded-xl font-mono-tech text-xs font-extrabold uppercase tracking-wider cursor-pointer ${
                        isSelectedEquipped
                          ? 'bg-[#2B7F62] text-[#F2FBF7] opacity-90 cursor-default'
                          : 'bg-[#FFD56B] hover:bg-[#FFE396] text-[#171006]'
                      }`}
                    >
                      {isSelectedEquipped ? (
                        <>
                          <Check className="w-4 h-4" /> Equipado no Toca-Discos
                        </>
                      ) : (
                        <>
                          <Disc3 className="w-4 h-4" /> Equipar este Vinil
                        </>
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!canAffordSelected || busyId === selectedVinyl.id}
                      onClick={() => handleBuy(selectedVinyl)}
                      className={`te-btn inline-flex items-center gap-2 px-6 py-3 rounded-xl font-display font-extrabold text-sm uppercase tracking-wider cursor-pointer ${
                        canAffordSelected
                          ? 'bg-gradient-to-r from-[#E04F2E] via-[#F28C28] to-[#E5A93B] text-[#171006] shadow-[0_10px_28px_rgba(229,169,59,0.3)]'
                          : 'bg-[#2A1C14] text-[#9E856B] border border-[#C97B3A]/25 opacity-70 cursor-not-allowed'
                      }`}
                    >
                      {canAffordSelected ? (
                        <ShoppingBag className="w-4 h-4" />
                      ) : (
                        <Lock className="w-4 h-4" />
                      )}
                      {canAffordSelected
                        ? `Comprar por ${formatYen(selectedVinyl.price)} ¥`
                        : `Faltam ${formatYen(selectedVinyl.price - currentYen)} ¥`}
                    </button>
                  )}

                  {account && account.equippedVinylId && (
                    <button
                      type="button"
                      disabled={busyId === 'classic'}
                      onClick={() => handleEquip(null)}
                      className="te-btn inline-flex items-center gap-1.5 px-3.5 py-3 rounded-xl bg-[#261810] hover:bg-[#342116] border border-[#D98E47]/30 font-mono-tech text-[11px] font-bold text-[#E6D4BF] cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Usar Vinil Clássico
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* === ICHIRAKU RAMEN 3-ITEM MENU SHELF (SAKURA / SASUKE / NARUTO) === */}
          <div className="relative z-10">
            <div className="flex items-center justify-between mb-3">
              <span className="font-mono-tech text-[11px] font-bold uppercase tracking-[0.2em] text-[#F5B971]">
                お品書き · CARDÁPIO DE VINIS (TEMPORADA KONOHA)
              </span>
              <span className="font-mono-tech text-[10px] text-[#B79B7A]">
                Clique em um disco para testar no prato
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              {VINYL_SKINS.map((vinyl) => {
                const rarity = VINYL_RARITIES[vinyl.rarity];
                const isOwned = ownedSet.has(vinyl.id);
                const isEquipped = account?.equippedVinylId === vinyl.id;
                const isSelected = selectedId === vinyl.id;
                const progressPct = Math.min(100, Math.round((currentYen / vinyl.price) * 100));

                return (
                  <button
                    key={vinyl.id}
                    type="button"
                    onClick={() => {
                      sfx.click();
                      setSelectedId(vinyl.id);
                      setFeedback(null);
                    }}
                    className={`group text-left rounded-2xl p-4 transition-all cursor-pointer relative overflow-hidden border-2 flex flex-col items-center gap-3 ${
                      isSelected
                        ? 'bg-[#2B1B12] border-[#E5A93B] shadow-[0_14px_34px_rgba(229,169,59,0.22)]'
                        : 'bg-[#1F140E] border-[#C97B3A]/28 hover:border-[#E5A93B]/65'
                    }`}
                  >
                    {/* Top Row: Rarity & Owned/Equipped Pill */}
                    <div className="w-full flex items-center justify-between gap-2">
                      <span
                        className={`font-mono-tech text-[9px] font-extrabold uppercase px-2 py-0.5 rounded border ${rarity.badgeClass}`}
                      >
                        {rarity.name}
                      </span>
                      {isEquipped ? (
                        <span className="font-mono-tech text-[9px] font-extrabold uppercase px-2 py-0.5 rounded bg-[#2B7F62]/25 text-[#8CEAC2] border border-[#38A87E]/50">
                          ✓ Equipado
                        </span>
                      ) : isOwned ? (
                        <span className="font-mono-tech text-[9px] font-bold uppercase px-2 py-0.5 rounded bg-[#F5EFE4]/12 text-[#F5EFE4]">
                          Na Estante
                        </span>
                      ) : (
                        <span className="font-mono-tech text-[9px] text-[#C9A884]">
                          🍜 {vinyl.ramenMenuTag}
                        </span>
                      )}
                    </div>

                    {/* Mini Vinyl Preview */}
                    <div className="w-28 h-28 rounded-full p-1.5 bg-[#120B07] border border-[#D98E47]/25 shadow-lg group-hover:scale-105 transition-transform">
                      <VinylDiscVisual vinylId={vinyl.id} spinning={isSelected} />
                    </div>

                    {/* Title & Wooden Menu Price Plaque */}
                    <div className="text-center w-full">
                      <p className="font-mono-tech text-[10px] uppercase tracking-wider text-[#C9A884]">
                        {vinyl.character}
                      </p>
                      <p className="font-display font-extrabold text-base text-[#FFF8EE] leading-tight mt-0.5">
                        {vinyl.name}
                      </p>

                      {/* Wooden Oshinagaki Price Tag */}
                      <div className="mt-3 rounded-xl bg-[#F5ECD9] text-[#1F150E] border border-[#C7A97C] px-3 py-1.5 flex items-center justify-between shadow-sm">
                        <span className="font-jp text-[10px] font-bold text-[#8A4A1F]">
                          {vinyl.jpTag}
                        </span>
                        <span className="font-mono-tech font-extrabold text-xs text-[#9A3412] tabular-nums">
                          {isOwned ? 'COMPRADO' : `${formatYen(vinyl.price)} ¥`}
                        </span>
                      </div>

                      {/* Subtle progress bar if not owned yet */}
                      {!isOwned && (
                        <div className="mt-2 h-1 w-full rounded-full bg-black/40 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all"
                            style={{
                              width: `${progressPct}%`,
                              backgroundColor:
                                progressPct >= 100 ? '#41B383' : vinyl.accentHex,
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Warm Wooden Counter Rail Footer */}
          <div className="relative z-10 rounded-xl bg-gradient-to-r from-[#4E2F17] via-[#6D4422] to-[#4E2F17] border border-[#E5A93B]/25 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-tech text-[#FCE7C6]">
            <span>🍜 Obrigado por visitar a Loja Ichiraku!</span>
            <span className="text-[#F5C689]">
              Raridades Épica, Lendária e Mítica chegam em breve...
            </span>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
