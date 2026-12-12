import React, { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import Lobby from './components/Lobby';
import GameTable from './components/GameTable';
import RulesModal from './components/RulesModal';
import RoundSummaryModal from './components/RoundSummaryModal';
import TableMusic from './components/MusicPlayerModal';
import {
  isMuted,
  playCabo,
  playCardFlip,
  playPenalty,
  playPower,
  playYourTurn,
  setMuted,
} from './utils/sound';

function getOrCreatePlayerId() {
  let id = sessionStorage.getItem('cabo_player_id');
  if (!id) {
    id = `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
    sessionStorage.setItem('cabo_player_id', id);
  }
  return id;
}

export default function App() {
  const [playerId] = useState(() => getOrCreatePlayerId());
  const [playerName, setPlayerName] = useState(
    () => localStorage.getItem('cabo_player_name') || ''
  );
  const [initialCode] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return (params.get('room') || '').toUpperCase().slice(0, 6);
  });

  const [connected, setConnected] = useState(false);
  const [roomState, setRoomState] = useState(null);
  const [error, setError] = useState('');
  const [showRules, setShowRules] = useState(false);
  const [showMusic, setShowMusic] = useState(false);
  const [chatMessages, setChatMessages] = useState([]);
  const [muted, setMutedState] = useState(() => isMuted());

  const socketRef = useRef(null);
  const prevStateRef = useRef(null);

  useEffect(() => {
    localStorage.setItem('cabo_player_name', playerName);
  }, [playerName]);

  useEffect(() => {
    const serverUrl = import.meta.env.VITE_SERVER_URL || undefined;
    const socket = io(serverUrl, {
      transports: ['websocket', 'polling'],
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      const savedRoom = sessionStorage.getItem('cabo_active_room');
      const savedName = localStorage.getItem('cabo_player_name') || 'Player';
      if (savedRoom) {
        socket.emit(
          'room:join',
          { code: savedRoom, playerId, playerName: savedName },
          (res) => {
            if (!res?.ok) {
              sessionStorage.removeItem('cabo_active_room');
            }
          }
        );
      }
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('room:state', (nextState) => {
      setError('');
      sessionStorage.setItem('cabo_active_room', nextState.code);

      const prev = prevStateRef.current;
      if (prev) {
        if (
          nextState.phase === 'playing' &&
          nextState.currentPlayerId === playerId &&
          (prev.currentPlayerId !== playerId || prev.phase !== 'playing')
        ) {
          playYourTurn();
        }
        if (nextState.lastAction?.timestamp !== prev.lastAction?.timestamp) {
          const type = nextState.lastAction?.type;
          if (type === 'call_cabo') playCabo();
          else if (type === 'mismatch_penalty') playPenalty();
          else if (type?.startsWith('power_')) playPower();
          else if (type) playCardFlip();
        }
      }
      prevStateRef.current = nextState;
      setRoomState(nextState);
    });

    socket.on('room:music', (music) => {
      setRoomState((prev) => (prev ? { ...prev, music } : prev));
    });

    socket.on('room:chat_msg', (msg) => {
      setChatMessages((prev) => [...prev.slice(-49), msg]);
    });

    socket.on('room:kicked', () => {
      sessionStorage.removeItem('cabo_active_room');
      setRoomState(null);
      setError('You were removed from the room by the host.');
    });

    return () => {
      socket.disconnect();
    };
  }, [playerId]);

  const emitAck = (event, payload = {}) => {
    setError('');
    socketRef.current?.emit(event, payload, (res) => {
      if (res && !res.ok && res.error) {
        setError(res.error);
      }
    });
  };

  const handleCreateRoom = () => {
    setChatMessages([]);
    emitAck('room:create', { playerId, playerName });
  };

  const handleJoinRoom = (code) => {
    setChatMessages([]);
    emitAck('room:join', { code, playerId, playerName });
  };

  const handleLeaveRoom = () => {
    sessionStorage.removeItem('cabo_active_room');
    emitAck('room:leave');
    setRoomState(null);
    setChatMessages([]);
    setShowMusic(false);
    prevStateRef.current = null;
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    setMutedState(next);
  };

  const showLobby = !roomState || roomState.phase === 'lobby';
  const canControlMusic =
    !!roomState && (roomState.settings?.anyoneCanDj !== false || roomState.hostId === roomState.viewerId);

  return (
    <>
      {showLobby ? (
        <Lobby
          connected={connected}
          playerName={playerName}
          setPlayerName={setPlayerName}
          initialCode={initialCode}
          roomState={roomState}
          error={error}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onLeaveRoom={handleLeaveRoom}
          onAddBot={() => emitAck('room:add_bot')}
          onRemovePlayer={(targetPlayerId) => emitAck('room:remove_player', { targetPlayerId })}
          onUpdateSettings={(settings) => emitAck('room:settings', { settings })}
          onStartGame={() => emitAck('game:start')}
          onOpenRules={() => setShowRules(true)}
          onOpenMusic={() => setShowMusic(true)}
        />
      ) : (
        <GameTable
          state={roomState}
          chatMessages={chatMessages}
          muted={muted}
          onToggleMute={toggleMute}
          onOpenRules={() => setShowRules(true)}
          onOpenMusic={() => setShowMusic(true)}
          onLeave={handleLeaveRoom}
          onInitialPeek={(cardIndex) => emitAck('game:initial_peek', { cardIndex })}
          onFinishInitialPeek={() => emitAck('game:finish_initial_peek')}
          onDrawDeck={() => emitAck('game:draw_deck')}
          onDrawDiscardSwap={(handIndex) => emitAck('game:draw_discard_swap', { handIndex })}
          onDiscardDrawn={() => emitAck('game:discard_drawn')}
          onSwapDrawn={(handIndices) => emitAck('game:swap_drawn', { handIndices })}
          onThrowMatch={(cardId) => emitAck('game:throw_match', { cardId })}
          onResolvePeek={(handIndex) => emitAck('game:resolve_peek', { handIndex })}
          onResolveSpy={(targetPlayerId, targetIndex) =>
            emitAck('game:resolve_spy', { targetPlayerId, targetIndex })
          }
          onDismissReveal={() => emitAck('game:dismiss_reveal')}
          onResolveSwap={(myIndex, targetPlayerId, targetIndex) =>
            emitAck('game:resolve_swap', { myIndex, targetPlayerId, targetIndex })
          }
          onCallCabo={() => emitAck('game:call_cabo')}
          onSendChat={(text) => emitAck('room:chat', { text })}
        />
      )}

      {(roomState?.phase === 'round_end' || roomState?.phase === 'game_end') && (
        <RoundSummaryModal
          state={roomState}
          onReadyNextRound={() => emitAck('game:ready_next_round')}
          onPlayAgain={() => emitAck('game:play_again')}
          onLeave={handleLeaveRoom}
        />
      )}

      {roomState && (
        <TableMusic
          music={roomState.music}
          canControl={canControlMusic}
          isOpen={showMusic}
          onClose={() => setShowMusic(false)}
          onSetMusic={(url, title) => emitAck('music:set', { url, title })}
          onControlMusic={(action, positionSec) => emitAck('music:control', { action, positionSec })}
        />
      )}

      {showRules && (
        <RulesModal
          onClose={() => setShowRules(false)}
          settings={roomState?.settings}
        />
      )}
    </>
  );
}
