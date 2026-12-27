import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Gift,
  Sparkles,
  Lock,
  Palette,
  RotateCcw,
  Crown,
  Power,
} from 'lucide-react';
import type { AccountProfile, AnimeCard, LootboxDropResult } from '../types/game';
import {
  FRANCHISE_ARTS,
  getFranchiseArtById,
  RARITY_BY_ID,
  RARITY_TIERS,
  type FranchiseCardArt,
  type RarityId,
} from '../utils/cardArts';
import { VinylSleeveCard } from './VinylSleeveCard';
import { sfx } from '../utils/sfx';

interface LootboxModalProps {
  account: AccountProfile | null;
  catalog: AnimeCard[];
  initialTab?: 'open' | 'armory';
  onOpenAuth: () => void;
  onOpenLootbox: () => Promise<{ ok: boolean; drop?: LootboxDropResult; error?: string }>;
  onToggleFranchiseArt: (artId: string, enabled: boolean) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

const ITEM_WIDTH = 156;
const ITEM_GAP = 10;
const STRIP_STEP = ITEM_WIDTH + ITEM_GAP;
const WINNING_INDEX = 36;
const TOTAL_STRIP_ITEMS = 46;

function pickWeightedVisualArt(): FranchiseCardArt {
  // Visual-only reel filler (slightly boosted high-rarity appearances for exciting near-misses!)
  const r = Math.random() * 100;
  let rarity: RarityId = 'common';
  if (r < 4) rarity = 'mythic';
  else if (r < 12) rarity = 'legendary';
  else if (r < 24) rarity = 'epic';
  else if (r < 44) rarity = 'rare';
  else if (r < 70) rarity = 'uncommon';
  const pool = FRANCHISE_ARTS.filter((a) => a.rarity === rarity);
  return pool[Math.floor(Math.random() * pool.length)] || FRANCHISE_ARTS[0];
}

function findCardForFranchiseArt(art: FranchiseCardArt, catalog: AnimeCard[]): AnimeCard {
  return (
    catalog.find((c) => c.malId === art.sampleMalId && c.themeSlug === 'OP1') ||
    catalog.find((c) => c.malId === art.sampleMalId) ||
    catalog.find((c) => c.franchiseKey === art.franchiseKey) ||
    catalog[0]
  );
}

export const LootboxModal: React.FC<LootboxModalProps> = ({
  account,
  catalog,
  initialTab = 'open',
  onOpenAuth,
  onOpenLootbox,
  onToggleFranchiseArt,
  onClose,
}) => {
  const [tab, setTab] = useState<'open' | 'armory'>(initialTab);
  const [stage, setStage] = useState<'sealed' | 'charging' | 'spinning' | 'revealed'>('sealed');
  const [strip, setStrip] = useState<FranchiseCardArt[]>([]);
  const [targetOffset, setTargetOffset] = useState<number>(0);
  const [dropResult, setDropResult] = useState<LootboxDropResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [showFlash, setShowFlash] = useState(false);
  const [comboPreviewWins, setComboPreviewWins] = useState<0 | 50 | 100>(0);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const timersRef = useRef<number[]>([]);

  const clearTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  const franchiseTrackCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const c of catalog) {
      if (c.franchiseKey) {
        counts[c.franchiseKey] = (counts[c.franchiseKey] || 0) + 1;
      }
    }
    return counts;
  }, [catalog]);

  const wonArt = dropResult ? getFranchiseArtById(dropResult.artId) : null;
  const wonRarity = dropResult ? RARITY_BY_ID[dropResult.rarity] : null;
  const wonCard = useMemo(
    () => (wonArt ? findCardForFranchiseArt(wonArt, catalog) : catalog[0]),
    [wonArt, catalog]
  );

  const ownedSet = useMemo(() => new Set(account?.unlockedArts || []), [account?.unlockedArts]);
  const disabledSet = useMemo(() => new Set(account?.disabledArts || []), [account?.disabledArts]);

  // Burst sparks precomputed for reveal explosion
  const burstParticles = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => {
        const angle = (i / 28) * Math.PI * 2;
        const dist = 115 + (i % 4) * 52;
        return {
          x: Math.cos(angle) * dist,
          y: Math.sin(angle) * dist,
          size: i % 3 === 0 ? 8 : 5,
          delay: (i % 5) * 0.024,
        };
      }),
    []
  );

  const startOpeningSequence = async () => {
    if (!account) {
      onOpenAuth();
      return;
    }
    if (account.lootboxes < 1) {
      setErrorMsg('Você não tem caixas! Vença uma partida para ganhar 1 Caixa de Arte.');
      return;
    }

    clearTimers();
    setErrorMsg(null);
    setComboPreviewWins(0);
    setStage('charging');
    sfx.crateOpen();

    const res = await onOpenLootbox();
    if (!res.ok || !res.drop) {
      sfx.fail();
      setStage('sealed');
      setErrorMsg(res.error || 'Não foi possível abrir a caixa.');
      return;
    }

    const drop = res.drop;
    const winningArt = getFranchiseArtById(drop.artId) || FRANCHISE_ARTS[0];

    // Build dramatic 46-item roulette strip with teasing near-misses right beside WINNING_INDEX!
    const items: FranchiseCardArt[] = Array.from({ length: TOTAL_STRIP_ITEMS }, () =>
      pickWeightedVisualArt()
    );
    items[WINNING_INDEX] = winningArt;

    // Dramatic near-miss flavor (Hunter x Hunter 1% or One Piece 5% right next to the winning pointer!)
    if (drop.rarity !== 'mythic') {
      const hxhArt = FRANCHISE_ARTS.find((a) => a.id === 'art-hunter-x-hunter')!;
      const opArt = FRANCHISE_ARTS.find((a) => a.id === 'art-one-piece')!;
      items[WINNING_INDEX - 1] = Math.random() < 0.5 ? hxhArt : opArt;
      items[WINNING_INDEX + 1] = Math.random() < 0.5 ? opArt : items[WINNING_INDEX + 1];
    }

    setStrip(items);
    setDropResult(drop);

    const tStart = window.setTimeout(() => {
      const viewportW = viewportRef.current?.clientWidth || 680;
      const jitter = (Math.random() - 0.5) * (ITEM_WIDTH * 0.42);
      const centerPos = WINNING_INDEX * STRIP_STEP + ITEM_WIDTH / 2;
      const offset = centerPos - viewportW / 2 + jitter;

      setTargetOffset(0);
      setStage('spinning');

      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setTargetOffset(offset);
        });
      });

      // Synchronized decelerating mechanical ticks across the 4.7s spin
      const totalTicks = 30;
      for (let i = 0; i < totalTicks; i++) {
        const progress = i / (totalTicks - 1);
        const ms = Math.round(Math.pow(progress, 2.35) * 4550);
        const tid = window.setTimeout(() => {
          sfx.rouletteTick(0.9 + progress * 0.35);
        }, ms);
        timersRef.current.push(tid);
      }

      // Reveal explosion at 4.85s
      const tReveal = window.setTimeout(() => {
        setShowFlash(true);
        sfx.lootReveal(drop.rarity);
        setStage('revealed');
        const tFlashOff = window.setTimeout(() => setShowFlash(false), 450);
        timersRef.current.push(tFlashOff);
      }, 4850);
      timersRef.current.push(tReveal);
    }, 520);

    timersRef.current.push(tStart);
  };

  const handleToggleArt = async (artId: string, currentlyEnabled: boolean) => {
    sfx.coin();
    setTogglingId(artId);
    await onToggleFranchiseArt(artId, !currentlyEnabled);
    setTogglingId(null);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-5 bg-black/86 backdrop-blur-md"
      onClick={() => {
        if (stage !== 'spinning' && stage !== 'charging') onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-4xl max-h-[92vh] rounded-3xl bg-[#151210] border border-[#F5EFE4]/18 shadow-[0_36px_110px_rgba(0,0,0,0.92)] flex flex-col overflow-hidden"
      >
        {/* Screen flash on reveal */}
        <AnimatePresence>
          {showFlash && wonRarity && (
            <motion.div
              initial={{ opacity: 0.92 }}
              animate={{ opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.45 }}
              className="absolute inset-0 z-50 pointer-events-none"
              style={{
                background: `radial-gradient(circle at center, #FFFFFF 0%, ${wonRarity.color} 45%, transparent 80%)`,
              }}
            />
          )}
        </AnimatePresence>

        {/* Modal Top Header */}
        <div className="p-4 sm:p-5 border-b border-[#F5EFE4]/12 bg-[#1A1714] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FFD56B] to-[#D97706] flex items-center justify-center shadow-lg">
              <Gift className="w-5 h-5 text-[#1A1104]" />
            </div>
            <div>
              <span className="font-mono-tech text-[10px] tracking-[0.22em] uppercase text-[#FFD56B] block">
                EDIÇÕES EXCLUSIVAS POR FRANQUIA · COMBA COM HOLOGRAMA
              </span>
              <h2 className="font-display font-extrabold text-xl text-[#FFF8EE]">
                Caixas & Coleção de Artes
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Tabs */}
            <div className="inline-flex p-1 rounded-xl bg-[#110F0D] border border-[#F5EFE4]/12">
              <button
                type="button"
                disabled={stage === 'spinning' || stage === 'charging'}
                onClick={() => {
                  sfx.click();
                  setTab('open');
                }}
                className={`px-3 py-1.5 rounded-lg font-mono-tech text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition ${
                  tab === 'open'
                    ? 'bg-[#FFD56B] text-[#171105]'
                    : 'text-[#B7AD9F] hover:text-[#FFF8EE]'
                }`}
              >
                <Gift className="w-3.5 h-3.5" />
                Abrir ({account?.lootboxes || 0})
              </button>
              <button
                type="button"
                disabled={stage === 'spinning' || stage === 'charging'}
                onClick={() => {
                  sfx.click();
                  setTab('armory');
                }}
                className={`px-3 py-1.5 rounded-lg font-mono-tech text-[11px] font-bold uppercase tracking-wider flex items-center gap-1.5 cursor-pointer transition ${
                  tab === 'armory'
                    ? 'bg-[#F5EFE4] text-[#141210]'
                    : 'text-[#B7AD9F] hover:text-[#FFF8EE]'
                }`}
              >
                <Palette className="w-3.5 h-3.5" />
                Minhas Artes ({account?.unlockedArts.length || 0}/{FRANCHISE_ARTS.length})
              </button>
            </div>

            <button
              type="button"
              disabled={stage === 'spinning' || stage === 'charging'}
              onClick={onClose}
              className="w-9 h-9 rounded-xl bg-[#26211D] text-[#B7AD9F] hover:text-[#FFF8EE] flex items-center justify-center disabled:opacity-35 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* === TAB 1: OPEN LOOTBOX CEREMONY === */}
        {tab === 'open' ? (
          <div className="flex-1 overflow-y-auto p-5 sm:p-8 flex flex-col items-center justify-center gap-6 relative">
            {/* Ambient Spotlight */}
            <div
              className="absolute inset-0 pointer-events-none transition-all duration-700"
              style={{
                background:
                  stage === 'revealed' && wonRarity
                    ? `radial-gradient(circle at 50% 45%, ${wonRarity.glow}, transparent 68%)`
                    : 'radial-gradient(circle at 50% 42%, rgba(255, 213, 107, 0.14), transparent 65%)',
              }}
            />

            {/* STAGE: SEALED OR CHARGING */}
            {(stage === 'sealed' || stage === 'charging') && (
              <div className="relative z-10 flex flex-col items-center text-center max-w-lg w-full gap-5">
                {/* Physical Japanese Record Crate Graphic */}
                <motion.div
                  animate={
                    stage === 'charging'
                      ? { scale: [1, 1.07, 0.96, 1.1], rotate: [-2, 2, -3, 3, 0] }
                      : { y: [0, -7, 0] }
                  }
                  transition={
                    stage === 'charging'
                      ? { duration: 0.45, repeat: Infinity }
                      : { duration: 3.2, repeat: Infinity, ease: 'easeInOut' }
                  }
                  className={`relative w-52 h-52 rounded-3xl bg-gradient-to-br from-[#2B2219] via-[#1A1510] to-[#0E0B09] border-2 border-[#FFD56B]/65 shadow-[0_24px_70px_rgba(255,213,107,0.28)] flex flex-col items-center justify-center overflow-hidden ${
                    stage === 'charging' ? 'animate-crate-shake' : ''
                  }`}
                >
                  <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 h-9 bg-[#E04F2E] border-y-2 border-[#FFD56B]/85 shadow-lg" />
                  <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-3 bg-[#FFD56B]/20" />
                  <span className="relative z-10 font-jp font-black text-xs tracking-[0.35em] text-[#FFE89E] mb-2 drop-shadow">
                    限定音盤箱
                  </span>
                  <div className="relative z-10 w-16 h-16 rounded-full bg-[#17120C] border-2 border-[#FFD56B] shadow-[0_0_24px_rgba(255,213,107,0.65)] flex items-center justify-center">
                    <Crown className="w-8 h-8 text-[#FFD56B]" />
                  </div>
                  <span className="relative z-10 mt-2.5 font-mono-tech text-[10px] font-bold tracking-[0.22em] text-[#F7D78C]">
                    ANISON CRATE
                  </span>
                </motion.div>

                <div>
                  <h3 className="font-display font-extrabold text-2xl sm:text-3xl text-[#FFF8EE]">
                    {account
                      ? account.lootboxes > 0
                        ? `Você tem ${account.lootboxes} ${
                            account.lootboxes === 1 ? 'Caixa Pronta!' : 'Caixas Prontas!'
                          }`
                        : 'Nenhuma caixa disponível'
                      : 'Entre na sua conta para abrir!'}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#BEB4A7] mt-1.5 leading-relaxed">
                    Ganhe caixas jogando: <strong>+2 na vitória</strong> (<strong>+3</strong> no
                    modo 20 fichas) e <strong>+1 na derrota</strong>! Cada caixa traz uma{' '}
                    <strong className="text-[#FFD56B]">arte exclusiva para uma franquia</strong>{' '}
                    (duplicatas viram <strong>Ienes ¥</strong> para a Loja Ichiraku!).
                  </p>
                </div>

                {/* Drop Rates Strip */}
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  {RARITY_TIERS.map((tier) => (
                    <span
                      key={tier.id}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border font-mono-tech text-[10px] font-bold ${tier.badgeClass}`}
                    >
                      <span>{tier.rateLabel}</span>
                      <span className="opacity-85">{tier.name}</span>
                    </span>
                  ))}
                </div>

                {errorMsg && (
                  <p className="text-xs font-mono-tech text-[#FF9B85] bg-[#E04F2E]/15 border border-[#E04F2E]/40 px-3.5 py-2 rounded-xl">
                    {errorMsg}
                  </p>
                )}

                {account ? (
                  <button
                    type="button"
                    disabled={stage === 'charging' || account.lootboxes < 1}
                    onClick={startOpeningSequence}
                    className="te-btn px-8 py-4 rounded-2xl bg-gradient-to-r from-[#E04F2E] via-[#F28C28] to-[#E5A93B] text-[#171105] font-display font-extrabold text-base uppercase tracking-wider flex items-center gap-2.5 shadow-[0_14px_40px_rgba(229,169,59,0.35)] disabled:opacity-35 disabled:pointer-events-none cursor-pointer"
                  >
                    <Sparkles className="w-5 h-5" />
                    {stage === 'charging'
                      ? 'Rompendo selo...'
                      : account.lootboxes > 0
                      ? 'Romper Selo e Abrir Caixa!'
                      : 'Vença uma Partida para Ganhar +1'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="te-btn px-7 py-3.5 rounded-xl bg-[#E04F2E] text-[#FFF8EE] font-display font-extrabold text-sm uppercase tracking-wider cursor-pointer"
                  >
                    Criar Conta / Entrar
                  </button>
                )}
              </div>
            )}

            {/* STAGE: HIGH-SPEED ROULETTE REEL */}
            {stage === 'spinning' && (
              <div className="relative z-10 w-full flex flex-col items-center gap-5 py-6">
                <span className="font-mono-tech text-xs font-bold tracking-[0.28em] uppercase text-[#FFD56B] animate-pulse">
                  SORTEANDO EDIÇÃO ESPECIAL DE FRANQUIA...
                </span>

                {/* Roulette Frame */}
                <div
                  ref={viewportRef}
                  className="relative w-full h-[216px] rounded-2xl bg-[#0D0B09] border-2 border-[#FFD56B]/45 overflow-hidden shadow-[inset_0_0_40px_rgba(0,0,0,0.9),0_20px_60px_rgba(0,0,0,0.75)] flex items-center"
                >
                  {/* Side edge vignettes */}
                  <div className="absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-[#0D0B09] to-transparent z-20 pointer-events-none" />
                  <div className="absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-[#0D0B09] to-transparent z-20 pointer-events-none" />

                  {/* Central Golden Laser Pointer */}
                  <div className="absolute inset-y-0 left-1/2 -translate-x-1/2 w-[3px] bg-[#FFD56B] shadow-[0_0_16px_#FFD56B] z-30 pointer-events-none" />
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[9px] border-l-transparent border-r-[9px] border-r-transparent border-t-[12px] border-t-[#FFD56B] z-30" />
                  <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[9px] border-l-transparent border-r-[9px] border-r-transparent border-b-[12px] border-b-[#FFD56B] z-30" />

                  {/* Animated Strip (keeps unowned non-teaser franchises secret until won!) */}
                  <div
                    className="flex items-center will-change-transform"
                    style={{
                      gap: `${ITEM_GAP}px`,
                      transform: `translate3d(-${targetOffset}px, 0, 0)`,
                      transition:
                        targetOffset > 0
                          ? 'transform 4.65s cubic-bezier(0.08, 0.88, 0.16, 1)'
                          : 'none',
                    }}
                  >
                    {strip.map((art, idx) => {
                      const tier = RARITY_BY_ID[art.rarity];
                      const revealNameInReel =
                        idx === WINNING_INDEX || Boolean(art.lobbyTeaser) || ownedSet.has(art.id);

                      return (
                        <div
                          key={`${art.id}-${idx}`}
                          style={{
                            width: `${ITEM_WIDTH}px`,
                            backgroundColor: revealNameInReel ? art.paperBgHex : '#14110F',
                            color: revealNameInReel ? art.paperTextHex : '#E6DFD3',
                            borderColor: tier.color,
                            boxShadow:
                              art.rarity === 'mythic' || art.rarity === 'legendary'
                                ? `0 0 24px ${tier.glow}`
                                : undefined,
                          }}
                          className="h-[168px] shrink-0 rounded-xl border-2 p-3 flex flex-col justify-between relative overflow-hidden"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span
                              className={`font-mono-tech text-[9px] font-extrabold px-1.5 py-0.5 rounded border ${tier.badgeClass}`}
                            >
                              {tier.rateLabel}
                            </span>
                            <span className="font-jp text-[10px] font-bold opacity-80">
                              {revealNameInReel ? art.jpTag.slice(0, 2) : '秘密'}
                            </span>
                          </div>

                          <div className="my-auto text-center">
                            <p
                              className="font-mono-tech text-[9px] font-extrabold uppercase tracking-wider truncate"
                              style={{ color: tier.color }}
                            >
                              {revealNameInReel ? art.franchiseLabel : '??? · SECRETA'}
                            </p>
                            <p className="font-display font-extrabold text-sm leading-tight mt-1 line-clamp-2">
                              {revealNameInReel ? art.name : `Arte ${tier.name}`}
                            </p>
                          </div>

                          <div
                            className="h-1.5 w-full rounded-full"
                            style={{ backgroundColor: tier.color }}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* STAGE: EXPLOSIVE REVEAL */}
            {stage === 'revealed' && dropResult && wonArt && wonRarity && wonCard && (
              <div className="relative z-10 flex flex-col items-center text-center gap-4 py-1 w-full">
                {/* Expanding Shockwave + Radial Burst Particles */}
                <div className="relative flex items-center justify-center">
                  <motion.div
                    initial={{ scale: 0.3, opacity: 0.9 }}
                    animate={{ scale: 2.35, opacity: 0 }}
                    transition={{ duration: 0.9, ease: 'easeOut' }}
                    className="absolute w-52 h-52 rounded-full border-4 pointer-events-none"
                    style={{ borderColor: wonRarity.color }}
                  />
                  {burstParticles.map((p, i) => (
                    <motion.span
                      key={i}
                      initial={{ x: 0, y: 0, scale: 1, opacity: 1 }}
                      animate={{ x: p.x, y: p.y, scale: 0.2, opacity: 0 }}
                      transition={{ duration: 0.95, delay: p.delay, ease: 'easeOut' }}
                      className="absolute rounded-full pointer-events-none"
                      style={{
                        width: p.size,
                        height: p.size,
                        backgroundColor: i % 2 === 0 ? wonRarity.color : '#FFF8EE',
                      }}
                    />
                  ))}

                  <motion.div
                    initial={{ scale: 0.55, rotateY: -160, opacity: 0 }}
                    animate={{ scale: 1, rotateY: 0, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 170, damping: 16 }}
                  >
                    <VinylSleeveCard
                      card={wonCard}
                      size="large"
                      artId={wonArt.id}
                      masteryWins={comboPreviewWins}
                      obiColorOverride={account?.favoriteColor}
                    />
                  </motion.div>
                </div>

                {/* Live Hologram Combo Tester */}
                <div className="flex flex-wrap items-center justify-center gap-1.5">
                  <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#A89E92] mr-1">
                    Testar combo com holograma:
                  </span>
                  {(
                    [
                      [0, 'Base'],
                      [50, '✦ Holo 50+'],
                      [100, '👑 Master 100+'],
                    ] as const
                  ).map(([wins, label]) => (
                    <button
                      key={wins}
                      type="button"
                      onClick={() => {
                        sfx.click();
                        setComboPreviewWins(wins);
                      }}
                      className={`px-2.5 py-1 rounded-lg font-mono-tech text-[10px] font-bold border transition cursor-pointer ${
                        comboPreviewWins === wins
                          ? 'bg-[#FFD56B] text-[#171105] border-[#FFF3B0]'
                          : 'bg-[#201C18] text-[#C7BEB2] border-[#F5EFE4]/15 hover:text-[#FFF8EE]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div>
                  <span
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full border font-mono-tech text-xs font-extrabold uppercase tracking-widest ${wonRarity.badgeClass}`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {wonRarity.name} · {wonRarity.rateLabel}
                    {dropResult.isDuplicate ? ' · DUPLICATA' : ' · NOVA FRANQUIA!'}
                  </span>
                  {dropResult.isDuplicate && (dropResult.duplicateYen || 0) > 0 && (
                    <div className="mt-2">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[#E5A93B]/20 border border-[#FFD56B]/60 font-mono-tech text-xs font-extrabold text-[#FFE59E]">
                        🍜 Convertida em +{dropResult.duplicateYen?.toLocaleString('pt-BR')} ¥ para
                        a Loja Ichiraku!
                      </span>
                    </div>
                  )}
                  <h3 className="font-display font-extrabold text-2xl sm:text-3xl text-[#FFF8EE] mt-2">
                    {wonArt.franchiseLabel} — {wonArt.name}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#C7BEB2] mt-1 max-w-md mx-auto">
                    {wonArt.description}
                  </p>
                </div>

                {/* Post-Reveal Actions (auto-enabled by default!) */}
                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                  {account && account.lootboxes > 0 && (
                    <button
                      type="button"
                      onClick={startOpeningSequence}
                      className="te-btn inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#FFD56B] hover:bg-[#FFE396] text-[#171105] font-mono-tech text-xs font-extrabold uppercase tracking-wider cursor-pointer"
                    >
                      <Gift className="w-4 h-4" />
                      Abrir Outra ({account.lootboxes})
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      sfx.click();
                      setStage('sealed');
                    }}
                    className="te-btn inline-flex items-center gap-1.5 px-5 py-3 rounded-xl bg-[#24201C] border border-[#F5EFE4]/15 font-mono-tech text-xs font-bold text-[#E6DFD3] cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Voltar
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          /* === TAB 2: MY UNLOCKED FRANCHISE ARTS ARMORY (LOCKED STAY MYSTERIOUS ???) === */
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            {/* Franchise-wide + Hologram Combo Info & Live Preview Switch */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#1D1916] border border-[#F5EFE4]/14 p-4">
              <div className="max-w-lg">
                <p className="font-display font-bold text-sm sm:text-base text-[#FFF8EE]">
                  Artes Exclusivas por Franquia · Comba com Maestria
                </p>
                <p className="text-xs text-[#A89E92] mt-0.5">
                  Cada arte que você tira ativa automaticamente em{' '}
                  <strong className="text-[#F5EFE4]">todas as temporadas e OPs</strong> daquele
                  anime. O holograma de uso (5, 10, 25, 50, 100) soma por cima dela!
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-mono-tech text-[10px] text-[#9A9084] mr-1">Holograma:</span>
                {(
                  [
                    [0, 'Off'],
                    [50, '✦ 50+'],
                    [100, '👑 100+'],
                  ] as const
                ).map(([wins, label]) => (
                  <button
                    key={wins}
                    type="button"
                    onClick={() => {
                      sfx.click();
                      setComboPreviewWins(wins);
                    }}
                    className={`px-2.5 py-1.5 rounded-lg font-mono-tech text-[10px] font-bold border cursor-pointer transition ${
                      comboPreviewWins === wins
                        ? 'bg-[#FFD56B] text-[#171105] border-[#FFF3B0]'
                        : 'bg-[#13110F] text-[#B7AD9F] border-[#F5EFE4]/15 hover:text-[#FFF8EE]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Grouped by Rarity (1% Mythic -> 50% Common) */}
            {RARITY_TIERS.map((tier) => {
              const artsInTier = FRANCHISE_ARTS.filter((a) => a.rarity === tier.id);
              const unlockedInTier = artsInTier.filter((a) => ownedSet.has(a.id));

              return (
                <div key={tier.id} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex items-center gap-2 px-3 py-1 rounded-lg border font-mono-tech text-xs font-extrabold uppercase ${tier.badgeClass}`}
                    >
                      <span>{tier.rateLabel}</span>
                      <span>{tier.name}</span>
                    </span>
                    <span className="font-mono-tech text-[11px] text-[#9A9084]">
                      {unlockedInTier.length}/{artsInTier.length} desbloqueadas
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
                    {artsInTier.map((art) => {
                      const unlocked = ownedSet.has(art.id);
                      const isEnabled = unlocked && !disabledSet.has(art.id);

                      if (!unlocked) {
                        return (
                          <div
                            key={art.id}
                            className="rounded-2xl bg-[#110F0D] border border-dashed border-[#F5EFE4]/14 p-4 flex flex-col items-center justify-center text-center min-h-[168px] gap-2"
                          >
                            <Lock className="w-5 h-5" style={{ color: tier.color, opacity: 0.65 }} />
                            <p className="font-mono-tech text-xs font-bold text-[#8F8579]">
                              ??? · FRANQUIA SECRETA
                            </p>
                            <span className="font-mono-tech text-[10px] text-[#6B6157]">
                              Raridade {tier.name} ({tier.rateLabel})
                            </span>
                          </div>
                        );
                      }

                      const card = findCardForFranchiseArt(art, catalog);
                      const opCount = franchiseTrackCounts[art.franchiseKey] || 1;

                      return (
                        <div
                          key={art.id}
                          className={`rounded-2xl bg-[#1C1815] border p-3.5 flex flex-col items-center gap-3 ${
                            isEnabled
                              ? 'border-[#38A87E] ring-1 ring-[#38A87E]/35'
                              : 'border-[#F5EFE4]/14 opacity-80'
                          }`}
                        >
                          <VinylSleeveCard
                            card={card}
                            size="shelf"
                            artId={art.id}
                            masteryWins={comboPreviewWins}
                            obiColorOverride={account?.favoriteColor}
                          />
                          <div className="text-center w-full">
                            <p
                              className="font-mono-tech text-[10px] font-bold uppercase tracking-wider"
                              style={{ color: tier.color }}
                            >
                              {art.franchiseLabel} · {opCount} {opCount === 1 ? 'OP' : 'OPs'}
                            </p>
                            <p className="font-display font-bold text-sm text-[#FFF8EE] mt-0.5">
                              {art.name}
                            </p>
                            <p className="text-[11px] text-[#A89E92] line-clamp-2 mt-0.5">
                              {art.description}
                            </p>
                          </div>
                          {isEnabled ? (
                            <div className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#2B7F62]/20 border border-[#38A87E]/50">
                              <span className="font-mono-tech text-[11px] font-extrabold uppercase text-[#8CEAC2]">
                                ✓ Ativa
                              </span>
                              <button
                                type="button"
                                disabled={togglingId === art.id}
                                onClick={() => handleToggleArt(art.id, true)}
                                className="font-mono-tech text-[10px] text-[#9A9084] hover:text-[#FF9B85] underline cursor-pointer"
                              >
                                Desativar
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={togglingId === art.id}
                              onClick={() => handleToggleArt(art.id, false)}
                              className="te-btn w-full py-2 rounded-xl font-mono-tech text-[11px] font-extrabold uppercase inline-flex items-center justify-center gap-1.5 cursor-pointer bg-[#292420] hover:bg-[#36302B] text-[#E6DFD3] border border-[#F5EFE4]/15"
                            >
                              <Power className="w-3.5 h-3.5" />
                              Ativar na Franquia
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </motion.div>
    </div>
  );
};
