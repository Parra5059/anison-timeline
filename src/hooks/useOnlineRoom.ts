import { useCallback, useEffect, useRef, useState } from 'react';
import type { OnlineRoomEvent, OnlineRoomState } from '../types/game';

const SESSION_KEY = 'anison_online_session_v1';
const AUTH_TOKEN_KEY = 'anison_auth_token_v1';

function getStoredAuthToken(): string {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

interface StoredSession {
  roomCode: string;
  sessionToken: string;
  playerName: string;
  color: string;
}

function getWsUrl(): string {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws`;
}

function getOrCreateToken(): string {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredSession;
      if (parsed.sessionToken) return parsed.sessionToken;
    }
  } catch {
    // Ignore
  }
  return `tok-${Math.random().toString(36).slice(2, 12)}-${Date.now().toString(36)}`;
}

export function getRoomCodeFromUrl(): string {
  const params = new URLSearchParams(window.location.search);
  return (params.get('sala') || '').trim().toUpperCase().slice(0, 6);
}

export function setRoomCodeInUrl(code: string | null): void {
  const url = new URL(window.location.href);
  if (code) {
    url.searchParams.set('sala', code);
  } else {
    url.searchParams.delete('sala');
  }
  window.history.replaceState({}, '', url.toString());
}

export function useOnlineRoom() {
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimerRef = useRef<number | null>(null);
  const manualLeaveRef = useRef(false);

  const [room, setRoom] = useState<OnlineRoomState | null>(null);
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'connecting' | 'connected' | 'reconnecting'>('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastEvent, setLastEvent] = useState<(OnlineRoomEvent & { _seq: number }) | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState<number>(0);

  const clearError = useCallback(() => setErrorMessage(null), []);

  const connectAndSend = useCallback(
    (initialMessage: Record<string, unknown>, sessionMeta?: Partial<StoredSession>) => {
      manualLeaveRef.current = false;
      setErrorMessage(null);
      setStatus('connecting');

      if (reconnectTimerRef.current) {
        window.clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }

      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
        wsRef.current = null;
      }

      const ws = new WebSocket(getWsUrl());
      wsRef.current = ws;

      ws.onopen = () => {
        setStatus('connected');
        ws.send(JSON.stringify(initialMessage));
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(String(ev.data));
          if (msg.type === 'ROOM_JOINED') {
            setMyPlayerId(msg.playerId);
            setRoomCodeInUrl(msg.roomCode);
            const saved: StoredSession = {
              roomCode: msg.roomCode,
              sessionToken: msg.sessionToken,
              playerName: sessionMeta?.playerName || 'Jogador',
              color: sessionMeta?.color || '#E04F2E',
            };
            try {
              sessionStorage.setItem(SESSION_KEY, JSON.stringify(saved));
            } catch {
              // Ignore
            }
          } else if (msg.type === 'ROOM_STATE') {
            const incoming = msg.state as OnlineRoomState;
            setRoom(incoming);
            if (typeof incoming.serverNow === 'number') {
              setClockOffsetMs(incoming.serverNow - Date.now());
            }
            if (msg.event) {
              setLastEvent({ ...(msg.event as OnlineRoomEvent), _seq: Date.now() + Math.random() });
            }
          } else if (msg.type === 'ERROR') {
            setErrorMessage(msg.message || 'Erro na sala online.');
          }
        } catch {
          // Ignore malformed packet
        }
      };

      ws.onerror = () => {
        setErrorMessage('Não foi possível conectar ao servidor online. Verifique se o servidor está rodando.');
      };

      ws.onclose = () => {
        if (manualLeaveRef.current) {
          setStatus('idle');
          return;
        }
        // Try auto-reconnect if we have an active stored session
        try {
          const raw = sessionStorage.getItem(SESSION_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as StoredSession;
            if (parsed.roomCode && parsed.sessionToken) {
              setStatus('reconnecting');
              reconnectTimerRef.current = window.setTimeout(() => {
                connectAndSend(
                  {
                    type: 'JOIN_ROOM',
                    roomCode: parsed.roomCode,
                    playerName: parsed.playerName,
                    color: parsed.color,
                    authToken: getStoredAuthToken(),
                    sessionToken: parsed.sessionToken,
                  },
                  parsed
                );
              }, 1500);
              return;
            }
          }
        } catch {
          // Ignore
        }
        setStatus('idle');
      };
    },
    []
  );

  // Auto-reconnect on refresh if sessionStorage matches ?sala=CODE
  useEffect(() => {
    const urlCode = getRoomCodeFromUrl();
    if (!urlCode) return;
    try {
      const raw = sessionStorage.getItem(SESSION_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as StoredSession;
      if (parsed.roomCode === urlCode && parsed.sessionToken) {
        connectAndSend(
          {
            type: 'JOIN_ROOM',
            roomCode: parsed.roomCode,
            playerName: parsed.playerName,
            color: parsed.color,
            authToken: getStoredAuthToken(),
            sessionToken: parsed.sessionToken,
          },
          parsed
        );
      }
    } catch {
      // Ignore
    }
  }, [connectAndSend]);

  useEffect(() => {
    return () => {
      manualLeaveRef.current = true;
      if (reconnectTimerRef.current) window.clearTimeout(reconnectTimerRef.current);
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  const createRoom = useCallback(
    (opts: {
      playerName: string;
      color: string;
      winTarget: number;
      difficulty?: 'easy' | 'medium' | 'hard' | 'mal';
      includeDropped: boolean;
      malUsernames?: string[];
      customTrackLimitSec?: number | null;
      customRequireExactYear?: boolean;
      authToken?: string;
    }) => {
      const sessionToken = getOrCreateToken();
      connectAndSend(
        {
          type: 'CREATE_ROOM',
          playerName: opts.playerName,
          color: opts.color,
          winTarget: opts.winTarget,
          difficulty: opts.difficulty || 'medium',
          includeDropped: opts.includeDropped,
          malUsernames: opts.malUsernames || [],
          customTrackLimitSec: opts.customTrackLimitSec ?? null,
          customRequireExactYear: Boolean(opts.customRequireExactYear),
          authToken: opts.authToken || getStoredAuthToken(),
          sessionToken,
        },
        { playerName: opts.playerName, color: opts.color, sessionToken }
      );
    },
    [connectAndSend]
  );

  const joinRoom = useCallback(
    (opts: { roomCode: string; playerName: string; color: string; authToken?: string }) => {
      const sessionToken = getOrCreateToken();
      connectAndSend(
        {
          type: 'JOIN_ROOM',
          roomCode: opts.roomCode.trim().toUpperCase(),
          playerName: opts.playerName,
          color: opts.color,
          authToken: opts.authToken || getStoredAuthToken(),
          sessionToken,
        },
        { playerName: opts.playerName, color: opts.color, sessionToken }
      );
    },
    [connectAndSend]
  );

  const sendAction = useCallback((payload: Record<string, unknown>) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  }, []);

  const leaveRoom = useCallback(() => {
    manualLeaveRef.current = true;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'LEAVE_ROOM' }));
      wsRef.current.close();
    }
    wsRef.current = null;
    try {
      sessionStorage.removeItem(SESSION_KEY);
    } catch {
      // Ignore
    }
    setRoomCodeInUrl(null);
    setRoom(null);
    setMyPlayerId(null);
    setStatus('idle');
    setErrorMessage(null);
  }, []);

  return {
    room,
    myPlayerId,
    status,
    errorMessage,
    clearError,
    lastEvent,
    clockOffsetMs,
    createRoom,
    joinRoom,
    sendAction,
    leaveRoom,
  };
}
