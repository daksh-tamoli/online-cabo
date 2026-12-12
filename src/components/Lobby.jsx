import React, { useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Crown,
  HelpCircle,
  LogOut,
  Play,
  Plus,
  Settings,
  Trash2,
  Users,
} from 'lucide-react';
import CaboCard from './CaboCard';

export default function Lobby({
  connected,
  playerName,
  setPlayerName,
  initialCode,
  roomState,
  error,
  onCreateRoom,
  onJoinRoom,
  onLeaveRoom,
  onAddBot,
  onRemovePlayer,
  onUpdateSettings,
  onStartGame,
  onOpenRules,
}) {
  const [joinCode, setJoinCode] = useState(initialCode || '');
  const [copied, setCopied] = useState(false);

  const handleCopyInvite = () => {
    if (!roomState) return;
    const url = `${window.location.origin}?room=${roomState.code}`;
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (!roomState) {
    return (
      <div
        className="felt-bg"
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '32px 16px',
        }}
      >
        <div
          className="animate-in"
          style={{
            width: '100%',
            maxWidth: 480,
            background: 'rgba(8, 28, 22, 0.85)',
            backdropFilter: 'blur(12px)',
            border: '1px solid rgba(246, 196, 83, 0.35)',
            borderRadius: 24,
            padding: 28,
            boxShadow: '0 24px 64px rgba(0, 0, 0, 0.5)',
          }}
        >
          {/* Fanned mini cards */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 16 }}>
            <div style={{ transform: 'rotate(-8deg) translateY(4px)' }}>
              <CaboCard value={0} revealed size="xs" />
            </div>
            <div style={{ transform: 'rotate(-2deg)' }}>
              <CaboCard value={7} revealed size="xs" />
            </div>
            <div style={{ transform: 'rotate(3deg)' }}>
              <CaboCard value={10} revealed size="xs" />
            </div>
            <div style={{ transform: 'rotate(9deg) translateY(4px)' }}>
              <CaboCard value={12} revealed size="xs" />
            </div>
          </div>

          <div style={{ textAlign: 'center', marginBottom: 22 }}>
            <h1
              className="font-display"
              style={{
                margin: 0,
                fontSize: 44,
                letterSpacing: '0.08em',
                color: '#f6c453',
                lineHeight: 1.05,
              }}
            >
              CABO
            </h1>
            <p style={{ margin: '6px 0 0', fontSize: 14, color: '#a7f3d0' }}>
              Memory, bluffing &amp; deduction — online multiplayer for 2–4 players
            </p>
          </div>

          <div style={{ display: 'grid', gap: 14 }}>
            <div>
              <label style={labelStyle}>Your Display Name</label>
              <input
                type="text"
                value={playerName}
                maxLength={18}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Enter your name..."
                style={inputStyle}
              />
            </div>

            {error && (
              <div
                style={{
                  background: 'rgba(220, 38, 38, 0.18)',
                  border: '1px solid rgba(248, 113, 113, 0.45)',
                  color: '#fecaca',
                  padding: '10px 12px',
                  borderRadius: 12,
                  fontSize: 13.5,
                  fontWeight: 600,
                }}
              >
                {error}
              </div>
            )}

            <button
              disabled={!connected || !playerName.trim()}
              onClick={onCreateRoom}
              style={{
                ...primaryBtnStyle,
                opacity: !connected || !playerName.trim() ? 0.55 : 1,
              }}
            >
              <Plus size={18} /> Create Online Table
            </button>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '4px 0' }}>
              <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.12)' }} />
              <span style={{ fontSize: 12, color: '#94a3b8', fontWeight: 700 }}>OR JOIN WITH CODE</span>
              <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.12)' }} />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (joinCode.trim() && playerName.trim()) {
                  onJoinRoom(joinCode.trim().toUpperCase());
                }
              }}
              style={{ display: 'flex', gap: 8 }}
            >
              <input
                type="text"
                value={joinCode}
                maxLength={6}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="ROOM CODE"
                style={{
                  ...inputStyle,
                  flex: 1,
                  textTransform: 'uppercase',
                  letterSpacing: '0.16em',
                  fontWeight: 800,
                  textAlign: 'center',
                }}
              />
              <button
                type="submit"
                disabled={!connected || !playerName.trim() || !joinCode.trim()}
                style={{
                  ...secondaryBtnStyle,
                  opacity: !connected || !playerName.trim() || !joinCode.trim() ? 0.55 : 1,
                }}
              >
                Join
              </button>
            </form>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
              <span style={{ fontSize: 12, color: connected ? '#34d399' : '#fbbf24', fontWeight: 600 }}>
                {connected ? '● Server Connected' : '○ Connecting to server...'}
              </span>
              <button
                type="button"
                onClick={onOpenRules}
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#f6c453',
                  fontSize: 13.5,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <HelpCircle size={16} /> How to Play
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Waiting Room inside a created/joined room
  const isHost = roomState.hostId === roomState.viewerId;
  const { settings } = roomState;
  const canStart = isHost && roomState.players.length >= 2;
  const canAddBot = isHost && roomState.players.length < settings.maxPlayers;

  return (
    <div
      className="felt-bg"
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '28px 16px',
      }}
    >
      <div
        className="animate-in"
        style={{
          width: '100%',
          maxWidth: 680,
          background: 'rgba(8, 28, 22, 0.88)',
          backdropFilter: 'blur(12px)',
          border: '1px solid rgba(246, 196, 83, 0.35)',
          borderRadius: 24,
          padding: 26,
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.5)',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 20 }}>
          <div>
            <div style={{ fontSize: 12, color: '#a7f3d0', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              Table Lobby
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 2 }}>
              <span className="font-display" style={{ fontSize: 30, fontWeight: 900, color: '#f6c453', letterSpacing: '0.12em' }}>
                {roomState.code}
              </span>
              <button
                onClick={handleCopyInvite}
                style={{
                  background: copied ? 'rgba(52, 211, 153, 0.2)' : 'rgba(255,255,255,0.08)',
                  border: '1px solid rgba(255,255,255,0.16)',
                  color: copied ? '#6ee7b7' : '#f8fafc',
                  borderRadius: 10,
                  padding: '6px 12px',
                  fontSize: 12.5,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Invite Link Copied!' : 'Copy Invite Link'}
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={onOpenRules} style={ghostBtnStyle}>
              <HelpCircle size={16} /> Rules
            </button>
            <button onClick={onLeaveRoom} style={ghostBtnStyle}>
              <LogOut size={16} /> Leave
            </button>
          </div>
        </div>

        {error && (
          <div
            style={{
              marginBottom: 14,
              background: 'rgba(220, 38, 38, 0.2)',
              border: '1px solid rgba(248, 113, 113, 0.4)',
              color: '#fecaca',
              padding: '10px 12px',
              borderRadius: 12,
              fontSize: 13.5,
            }}
          >
            {error}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 18 }}>
          {/* Players List */}
          <div style={panelStyle}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 800, color: '#f6c453', fontSize: 14 }}>
                <Users size={16} /> Players ({roomState.players.length}/{settings.maxPlayers})
              </span>
              {canAddBot && (
                <button
                  onClick={onAddBot}
                  style={{
                    background: 'rgba(52, 211, 153, 0.16)',
                    border: '1px solid rgba(52, 211, 153, 0.35)',
                    color: '#6ee7b7',
                    borderRadius: 8,
                    padding: '4px 10px',
                    fontSize: 12,
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <Bot size={14} /> + AI Bot
                </button>
              )}
            </div>

            <div style={{ display: 'grid', gap: 8 }}>
              {roomState.players.map((p) => (
                <div
                  key={p.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    background: 'rgba(255,255,255,0.06)',
                    padding: '10px 12px',
                    borderRadius: 12,
                    border: p.id === roomState.viewerId ? '1px solid rgba(246,196,83,0.4)' : '1px solid transparent',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {p.isBot ? <Bot size={16} color="#6ee7b7" /> : <Crown size={15} color={p.id === roomState.hostId ? '#f6c453' : 'transparent'} />}
                    <span style={{ fontWeight: 700, fontSize: 14 }}>
                      {p.name} {p.id === roomState.viewerId ? '(You)' : ''}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {p.id === roomState.hostId && (
                      <span style={{ fontSize: 11, fontWeight: 800, color: '#f6c453', background: 'rgba(246,196,83,0.14)', padding: '2px 7px', borderRadius: 99 }}>
                        HOST
                      </span>
                    )}
                    {isHost && p.id !== roomState.viewerId && (
                      <button
                        onClick={() => onRemovePlayer(p.id)}
                        title="Remove player"
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: '#fca5a5',
                          padding: 4,
                          display: 'flex',
                        }}
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {Array.from({ length: settings.maxPlayers - roomState.players.length }).map((_, i) => (
                <div
                  key={`empty_${i}`}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 12,
                    border: '1px dashed rgba(255,255,255,0.14)',
                    color: 'rgba(255,255,255,0.35)',
                    fontSize: 13,
                    fontWeight: 600,
                  }}
                >
                  Open Seat — share invite link or add a bot
                </div>
              ))}
            </div>
          </div>

          {/* House Rules / Settings */}
          <div style={panelStyle}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, color: '#f6c453', fontSize: 14, marginBottom: 12 }}>
              <Settings size={16} /> Match Rules {isHost ? '' : '(Host sets)'}
            </div>

            <div style={{ display: 'grid', gap: 12, fontSize: 13.5 }}>
              <div style={settingRow}>
                <span>Max Players</span>
                <select
                  disabled={!isHost}
                  value={settings.maxPlayers}
                  onChange={(e) => onUpdateSettings({ ...settings, maxPlayers: Number(e.target.value) })}
                  style={selectStyle}
                >
                  {[2, 3, 4].map((n) => (
                    <option key={n} value={n} disabled={n < roomState.players.length}>
                      {n} Players
                    </option>
                  ))}
                </select>
              </div>

              <div style={settingRow}>
                <span>Target Score Limit</span>
                <select
                  disabled={!isHost}
                  value={settings.scoreLimit}
                  onChange={(e) => onUpdateSettings({ ...settings, scoreLimit: Number(e.target.value) })}
                  style={selectStyle}
                >
                  <option value={100}>100 pts (Standard)</option>
                  <option value={50}>50 pts (Quick)</option>
                </select>
              </div>

              <div style={settingRow}>
                <span>Failed CABO Penalty</span>
                <select
                  disabled={!isHost}
                  value={settings.caboPenalty}
                  onChange={(e) => onUpdateSettings({ ...settings, caboPenalty: Number(e.target.value) })}
                  style={selectStyle}
                >
                  <option value={10}>+10 pts (Official)</option>
                  <option value={5}>+5 pts (Light)</option>
                </select>
              </div>

              <label style={{ ...settingRow, cursor: isHost ? 'pointer' : 'default' }}>
                <span>Reset to 50 on exact 100</span>
                <input
                  type="checkbox"
                  disabled={!isHost || settings.scoreLimit !== 100}
                  checked={settings.resetOnExact100}
                  onChange={(e) => onUpdateSettings({ ...settings, resetOnExact100: e.target.checked })}
                />
              </label>

              <label style={{ ...settingRow, cursor: isHost ? 'pointer' : 'default' }}>
                <span>Kamikaze (two 12s + two 13s)</span>
                <input
                  type="checkbox"
                  disabled={!isHost}
                  checked={settings.kamikazeEnabled}
                  onChange={(e) => onUpdateSettings({ ...settings, kamikazeEnabled: e.target.checked })}
                />
              </label>
            </div>
          </div>
        </div>

        <div style={{ marginTop: 22, display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 12 }}>
          {!isHost ? (
            <span style={{ color: '#a7f3d0', fontSize: 14, fontWeight: 600 }}>
              Waiting for host to start the game...
            </span>
          ) : (
            <button
              disabled={!canStart}
              onClick={onStartGame}
              style={{
                ...primaryBtnStyle,
                opacity: canStart ? 1 : 0.5,
              }}
            >
              <Play size={18} /> Start Game
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

const labelStyle = {
  display: 'block',
  fontSize: 12.5,
  fontWeight: 700,
  color: '#a7f3d0',
  marginBottom: 6,
};

const inputStyle = {
  width: '100%',
  padding: '12px 14px',
  borderRadius: 12,
  border: '1px solid rgba(255, 255, 255, 0.16)',
  background: 'rgba(0, 0, 0, 0.35)',
  color: '#f8fafc',
  fontSize: 15,
  outline: 'none',
};

const primaryBtnStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
  background: 'linear-gradient(135deg, #f6c453 0%, #eab308 100%)',
  color: '#111827',
  border: 'none',
  borderRadius: 12,
  padding: '13px 20px',
  fontWeight: 800,
  fontSize: 15,
  boxShadow: '0 8px 20px rgba(234, 179, 8, 0.28)',
};

const secondaryBtnStyle = {
  background: 'rgba(52, 211, 153, 0.2)',
  border: '1px solid rgba(52, 211, 153, 0.45)',
  color: '#ecfdf5',
  borderRadius: 12,
  padding: '12px 20px',
  fontWeight: 800,
  fontSize: 15,
};

const ghostBtnStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  background: 'rgba(255,255,255,0.08)',
  border: '1px solid rgba(255,255,255,0.14)',
  color: '#f8fafc',
  borderRadius: 10,
  padding: '8px 12px',
  fontSize: 13,
  fontWeight: 700,
};

const panelStyle = {
  background: 'rgba(0, 0, 0, 0.28)',
  border: '1px solid rgba(255, 255, 255, 0.09)',
  borderRadius: 16,
  padding: 16,
};

const settingRow = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 10,
};

const selectStyle = {
  background: 'rgba(0,0,0,0.45)',
  color: '#f8fafc',
  border: '1px solid rgba(255,255,255,0.16)',
  borderRadius: 8,
  padding: '5px 8px',
  fontSize: 12.5,
  fontWeight: 600,
};
