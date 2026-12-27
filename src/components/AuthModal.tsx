import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { X, User, Lock, Sparkles, AlertCircle, LogIn, UserPlus } from 'lucide-react';
import { PLAYER_COLORS } from '../utils/decadeTheme';
import { sfx } from '../utils/sfx';

interface AuthModalProps {
  defaultMode?: 'login' | 'register';
  onLogin: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  onRegister: (
    username: string,
    password: string,
    favoriteColor: string
  ) => Promise<{ ok: boolean; error?: string }>;
  onClose: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  defaultMode = 'login',
  onLogin,
  onRegister,
  onClose,
}) => {
  const [mode, setMode] = useState<'login' | 'register'>(defaultMode);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [color, setColor] = useState(PLAYER_COLORS[0].hex);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const res =
      mode === 'login'
        ? await onLogin(username, password)
        : await onRegister(username, password, color);

    setSubmitting(false);

    if (!res.ok) {
      sfx.fail();
      setError(res.error || 'Erro ao autenticar.');
      return;
    }

    sfx.success();
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-md rounded-2xl bg-[#1A1714] border border-[#F5EFE4]/18 p-6 shadow-[0_32px_90px_rgba(0,0,0,0.85)]"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-lg bg-[#26211D] text-[#B7AD9F] hover:text-[#FFF8EE] flex items-center justify-center cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="mb-5">
          <span className="font-mono-tech text-[10px] tracking-[0.22em] uppercase text-[#E5A93B] flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            CONTA ANISON · REGISTRO DE MAESTRIA
          </span>
          <h2 className="font-display font-extrabold text-2xl text-[#FFF8EE] mt-1">
            {mode === 'login' ? 'Entrar na sua Conta' : 'Criar Conta Grátis'}
          </h2>
          <p className="text-xs text-[#B7AD9F] mt-1">
            Toda partida que você vencer registra +1 em cada opening da sua estante e evolui o
            visual das cartas em 5, 10, 25, 50 e 100 vitórias!
          </p>
        </div>

        {/* Mode Tabs */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#12100E] border border-[#F5EFE4]/12 mb-5">
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setMode('login');
              setError(null);
            }}
            className={`py-2 rounded-lg font-mono-tech text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer transition ${
              mode === 'login'
                ? 'bg-[#F5EFE4] text-[#141210]'
                : 'text-[#A89E92] hover:text-[#FFF8EE]'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" />
            Entrar
          </button>
          <button
            type="button"
            onClick={() => {
              sfx.click();
              setMode('register');
              setError(null);
            }}
            className={`py-2 rounded-lg font-mono-tech text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer transition ${
              mode === 'register'
                ? 'bg-[#F5EFE4] text-[#141210]'
                : 'text-[#A89E92] hover:text-[#FFF8EE]'
            }`}
          >
            <UserPlus className="w-3.5 h-3.5" />
            Criar Conta
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-xl bg-[#E04F2E]/18 border border-[#E04F2E]/50 px-3.5 py-2.5 flex items-center gap-2 text-xs text-[#FFB3A1]">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="font-mono-tech text-[10px] uppercase tracking-wider text-[#A89E92] block mb-1.5">
              Apelido (único)
            </label>
            <div className="flex items-center gap-2.5 rounded-xl bg-[#12100E] border border-[#F5EFE4]/15 px-3.5 py-2.5 focus-within:border-[#E5A93B]">
              <User className="w-4 h-4 text-[#8F8579]" />
              <input
                type="text"
                required
                minLength={2}
                maxLength={20}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Ex: Parra"
                autoFocus
                className="flex-1 bg-transparent text-sm font-display font-semibold text-[#FFF8EE] placeholder-[#6B6157] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="font-mono-tech text-[10px] uppercase tracking-wider text-[#A89E92] block mb-1.5">
              Senha
            </label>
            <div className="flex items-center gap-2.5 rounded-xl bg-[#12100E] border border-[#F5EFE4]/15 px-3.5 py-2.5 focus-within:border-[#E5A93B]">
              <Lock className="w-4 h-4 text-[#8F8579]" />
              <input
                type="password"
                required
                minLength={4}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 4 caracteres"
                className="flex-1 bg-transparent text-sm font-mono-tech text-[#FFF8EE] placeholder-[#6B6157] focus:outline-none"
              />
            </div>
          </div>

          {mode === 'register' && (
            <div className="flex items-center justify-between rounded-xl bg-[#12100E] border border-[#F5EFE4]/12 px-3.5 py-2.5">
              <span className="font-mono-tech text-[10px] uppercase tracking-wider text-[#A89E92]">
                Cor favorita do vinil
              </span>
              <div className="flex items-center gap-2">
                {PLAYER_COLORS.map((c) => (
                  <button
                    key={c.hex}
                    type="button"
                    onClick={() => {
                      sfx.click();
                      setColor(c.hex);
                    }}
                    className={`w-5 h-5 rounded-full cursor-pointer transition-transform ${
                      color === c.hex
                        ? 'scale-120 ring-2 ring-[#FFF8EE] ring-offset-2 ring-offset-[#12100E]'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="te-btn w-full py-3.5 rounded-xl bg-[#E04F2E] hover:bg-[#EE5D3B] text-[#FFF8EE] font-display font-extrabold text-sm uppercase tracking-wider disabled:opacity-45 cursor-pointer"
          >
            {submitting
              ? 'Aguarde...'
              : mode === 'login'
              ? 'Entrar e Carregar Progresso'
              : 'Criar Conta e Começar a Registrar'}
          </button>
        </form>
      </motion.div>
    </div>
  );
};
