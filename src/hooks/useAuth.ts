import { useCallback, useEffect, useState } from 'react';
import type { AccountProfile, LootboxDropResult, MasteryUpdateItem } from '../types/game';

const AUTH_TOKEN_KEY = 'anison_auth_token_v1';

function getStoredToken(): string {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

function storeToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(AUTH_TOKEN_KEY, token);
    else localStorage.removeItem(AUTH_TOKEN_KEY);
  } catch {
    // Ignore
  }
}

export function useAuth() {
  const [token, setToken] = useState<string>(() => getStoredToken());
  const [account, setAccount] = useState<AccountProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(() => Boolean(getStoredToken()));

  const refreshProfile = useCallback(
    async (explicitToken?: string) => {
      const t = explicitToken ?? token;
      if (!t) {
        setAccount(null);
        setLoading(false);
        return null;
      }
      try {
        const res = await fetch('/api/auth/me', {
          headers: { Authorization: `Bearer ${t}` },
        });
        if (res.status === 401) {
          storeToken(null);
          setToken('');
          setAccount(null);
          setLoading(false);
          return null;
        }
        if (!res.ok) {
          // Transient 502/503 during server restart — keep token intact!
          setLoading(false);
          return null;
        }
        const json = await res.json();
        setAccount(json.account || null);
        setLoading(false);
        return json.account as AccountProfile;
      } catch {
        setLoading(false);
        return null;
      }
    },
    [token]
  );

  useEffect(() => {
    if (token) {
      refreshProfile(token);
    } else {
      setLoading(false);
    }
  }, [token, refreshProfile]);

  const register = useCallback(
    async (
      username: string,
      password: string,
      favoriteColor: string
    ): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await fetch('/api/auth/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password, favoriteColor }),
        });
        const json = await res.json();
        if (!res.ok) return { ok: false, error: json.error || 'Erro ao criar conta.' };
        storeToken(json.token);
        setToken(json.token);
        setAccount(json.account);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Servidor indisponível no momento.' };
      }
    },
    []
  );

  const login = useCallback(
    async (username: string, password: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
        });
        const json = await res.json();
        if (!res.ok) return { ok: false, error: json.error || 'Erro ao entrar.' };
        storeToken(json.token);
        setToken(json.token);
        setAccount(json.account);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Servidor indisponível no momento.' };
      }
    },
    []
  );

  const logout = useCallback(async () => {
    const t = token;
    storeToken(null);
    setToken('');
    setAccount(null);
    if (t) {
      fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${t}` },
      }).catch(() => {});
    }
  }, [token]);

  const recordLocalGuess = useCallback(async (): Promise<void> => {
    if (!token) return;
    try {
      const res = await fetch('/api/local/record-guess', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({}),
      });
      if (!res.ok) return;
      const json = await res.json();
      if (json.account) setAccount(json.account);
    } catch {
      // Ignore
    }
  }, [token]);

  const recordLocalCard = useCallback(
    async (cardId: string, isChallengeSteal = false): Promise<MasteryUpdateItem | null> => {
      if (!token || !cardId) return null;
      try {
        const res = await fetch('/api/local/record-card', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ cardId, isChallengeSteal }),
        });
        if (!res.ok) return null;
        const json = await res.json();
        if (json.account) setAccount(json.account);
        return (json.update || null) as MasteryUpdateItem | null;
      } catch {
        return null;
      }
    },
    [token]
  );

  const recordLocalVictory = useCallback(
    async (
      leftoverCoins = 0,
      winTarget = 10,
      isWinner = true
    ): Promise<{ awarded: boolean; boxes: number }> => {
      if (!token) return { awarded: false, boxes: 0 };
      try {
        const res = await fetch('/api/local/record-victory', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ leftoverCoins, winTarget, isWinner }),
        });
        if (!res.ok) return { awarded: false, boxes: 0 };
        const json = await res.json();
        if (json.account) setAccount(json.account);
        return {
          awarded: Boolean(json.lootboxAwarded),
          boxes: Number(json.boxesAwarded || 0),
        };
      } catch {
        return { awarded: false, boxes: 0 };
      }
    },
    [token]
  );

  const openLootbox = useCallback(async (): Promise<{
    ok: boolean;
    drop?: LootboxDropResult;
    error?: string;
  }> => {
    if (!token) return { ok: false, error: 'Faça login para abrir caixas.' };
    try {
      const res = await fetch('/api/lootbox/open', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) return { ok: false, error: json.error || 'Erro ao abrir caixa.' };
      if (json.account) setAccount(json.account);
      return { ok: true, drop: json.drop as LootboxDropResult };
    } catch {
      return { ok: false, error: 'Erro de conexão com o servidor.' };
    }
  }, [token]);

  const toggleFranchiseArt = useCallback(
    async (artId: string, enabled: boolean): Promise<{ ok: boolean; error?: string }> => {
      if (!token) return { ok: false, error: 'Não autenticado.' };
      try {
        const res = await fetch('/api/auth/toggle-art', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ artId, enabled }),
        });
        const json = await res.json();
        if (!res.ok) return { ok: false, error: json.error || 'Erro ao atualizar arte.' };
        if (json.account) setAccount(json.account);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Erro de conexão.' };
      }
    },
    [token]
  );

  const buyVinyl = useCallback(
    async (vinylId: string): Promise<{ ok: boolean; error?: string }> => {
      if (!token) return { ok: false, error: 'Faça login para comprar na Loja Ichiraku.' };
      try {
        const res = await fetch('/api/shop/buy-vinyl', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ vinylId }),
        });
        const json = await res.json();
        if (!res.ok) return { ok: false, error: json.error || 'Erro ao comprar vinil.' };
        if (json.account) setAccount(json.account);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Erro de conexão.' };
      }
    },
    [token]
  );

  const equipVinyl = useCallback(
    async (vinylId: string | null): Promise<{ ok: boolean; error?: string }> => {
      if (!token) return { ok: false, error: 'Não autenticado.' };
      try {
        const res = await fetch('/api/shop/equip-vinyl', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ vinylId }),
        });
        const json = await res.json();
        if (!res.ok) return { ok: false, error: json.error || 'Erro ao equipar vinil.' };
        if (json.account) setAccount(json.account);
        return { ok: true };
      } catch {
        return { ok: false, error: 'Erro de conexão.' };
      }
    },
    [token]
  );

  return {
    token,
    account,
    loading,
    register,
    login,
    logout,
    refreshProfile,
    recordLocalGuess,
    recordLocalCard,
    recordLocalVictory,
    openLootbox,
    toggleFranchiseArt,
    buyVinyl,
    equipVinyl,
  };
}
