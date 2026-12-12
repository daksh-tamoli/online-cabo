import React, { useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Crown,
  HelpCircle,
  LogOut,
  Music2,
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
  onOpenMusic,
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
          padding: '24px 14px',
        }}
      >
        <div
          className="animate-in"
          style={{
            width: '100%',
            maxWidth: 460,
            background: 'rgba(8, 28, 22, 0.86)',
            backdropFilter: 'blur(12px)',
            border: '1px solid rgba(246, 196, 83, 0.35)',
            borderRadius: 24,
            padding: 24,
            boxShadow: '0 24px 64px rgba(0, 0, 0, 0.5)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginBottom: 14 }}>
            <div style={{ transform: 'rotate(-8deg) translateY(4px)' }}>
              <CaboCard rank="A" suit="♠" revealed size="xs" />
            </div>
            <div style={{ transform: 'rotate(-2deg)' }}>
              <CaboCard rank="7" suit="♥" revealed size="xs" />
            </div>
            <div style={{ transform: 'rotate(3deg)' }}>
              <CaboCard rank="10" suit="♦" revealed size="xs" />
            </div>
            <div style={{ transform: 'rotate(9deg) translateY(4px)' }}>
              <CaboCard rank="K" suit="♥" revealed size="xs" />
            </div>
          </div>

          <div style={{ textAlign: 'center', marginBottom: 20 }}>
            <h1
              className="font-display"
              style={{
                margin: 0,
                fontSize: 42,
                letterSpacing: '0.08em',
                color: '#f6c453',
                lineHeight: 1.05,
              }}
            >
              CABO
            </h1>
            <p style={{ margin: '6px 0 0', fontSize: 13.5, color: '#a7f3d0' }}>
              Online multiplayer for 2–6 players · Real 52-card deck
            </p>
          </div>

          <div style={{ display: 'grid', gap: 12 }}>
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

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '2px 0' }}>
              <div style={{ flex: 1, height: 1, background: 'rgba(255,255,255,0.12)' }} />
              <span style={{ fontSize: 11.5, color: '#94a3b8', fontWeight: 700 }}>OR JOIN WITH CODE</span>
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
                {connected ? '● Server Connected' : '○ Connecting...'}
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
        padding: '20px 12px',
      }}
    >
      <div
        className="animate-in"
        style={{
          width: '100%',
          maxWidth: 720,
          background: 'rgba(8, 28, 22, 0.88)',
          backdropFilter: 'blur(12px)',
          border: '1px solid rgba(246, 196, 83, 0.35)',
          borderRadius: 22,
          padding: 20,
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.5)',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 16 }}>
          <div>
            <div style={{ fontSize: 11.5, color: '#a7f3d0', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              Table Lobby
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 2, flexWrap: 'wrap' }}>
              <span className="font-display" style={{ fontSize: 28, fontWeight: 900, color: '#f6c453', letterSpacing: '0.12em' }}>
                {roomState.code}
              </span>
              <button
                onClick={handleCopyInvite}
                style={{
                  background: copied ? 'rgba(52, 211, 153, 0.2)' : 'rgba(255,255,255,0.08)',
                  border: '1px solid rgba(255,255,255,0.16)',
                  color: copied ? '#6ee7b7' : '#f8fafc',
                  borderRadius: 10,
                  padding: '6px 11px',
                  fontSize: 12,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                {copied ? <Check size={14} /> : <Copy size={14} />}
                {copied ? 'Copied!' : 'Copy Invite'}
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
            <button onClick={onOpenMusic} style={ghostBtnStyle}>
              <Music2 size={15} color={roomState.music?.isPlaying ? '#34d399' : '#f6c453'} /> Music
            </button>
            <button onClick={onOpenRules} style={ghostBtnStyle}>
              <HelpCircle size={15} /> Rules
            </button>
            <button onClick={onLeaveRoom} style={ghostBtnStyle}>
              <LogOut size={15} /> Leave
            </button>
          </div>
        </div>

        {error && (
          <div
            style={{
              marginBottom: 12,
              background: 'rgba(220, 38, 38, 0.2)',
              border: '1px solid rgba(248, 113, 113, 0.4)',
              color: '#fecaca',
              padding: '9px 12px',
              borderRadius: 12,
              fontSize: 13,
            }}
          >
            {error}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
          {/* Players List */}
          <div style={panelStyle}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 800, color: '#f6c453', fontSize: 13.5 }}>
                <Users size={15} /> Players ({roomState.players.length}/{settings.maxPlayers})
              </span>
              {canAddBot && (
                <button
                  onClick={onAddBot}
                  style={{
                    background: 'rgba(52, 211, 153, 0.16)',
                    border: '1px solid rgba(52, 211, 153, 0.35)',
                    color: '#6ee7b7',
                    borderRadius: 8,
                    padding: '4px 9px',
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

            <div style={{ display: 'grid', gap: 7, maxHeight: 260, overflowY: 'auto' }}>
              {roomState.players.map((p) => (
                <div
                  key={p.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    background: 'rgba(255,255,255,0.06)',
                    padding: '8px 11px',
                    borderRadius: 11,
                    border: p.id === roomState.viewerId ? '1px solid rgba(246,196,83,0.4)' : '1px solid transparent',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    {p.isBot ? <Bot size={15} color="#6ee7b7" /> : <Crown size={14} color={p.id === roomState.hostId ? '#f6c453' : 'transparent'} />}
                    <span style={{ fontWeight: 700, fontSize: 13.5 }}>
                      {p.name} {p.id === roomState.viewerId ? '(You)' : ''}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    {p.id === roomState.hostId && (
                      <span style={{ fontSize: 10.5, fontWeight: 800, color: '#f6c453', background: 'rgba(246,196,83,0.14)', padding: '2px 6px', borderRadius: 99 }}>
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
                          padding: 3,
                          display: 'flex',
                        }}
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              ))}

              {Array.from({ length: settings.maxPlayers - roomState.players.length }).map((_, i) => (
                <div
                  key={`empty_${i}`}
                  style={{
                    padding: '8px 11px',
                    borderRadius: 11,
                    border: '1px dashed rgba(255,255,255,0.13)',
                    color: 'rgba(255,255,255,0.35)',
                    fontSize: 12.5,
                    fontWeight: 600,
                  }}
                >
                  Open Seat
                </div>
              ))}
            </div>
          </div>

          {/* House Rules / Settings */}
          <div style={panelStyle}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, color: '#f6c453', fontSize: 13.5, marginBottom: 10 }}>
              <Settings size={15} /> Match Rules {isHost ? '' : '(Host sets)'}
            </div>

            <div style={{ display: 'grid', gap: 11, fontSize: 13 }}>
              <div style={settingRow}>
                <span>Max Players</span>
                <select
                  disabled={!isHost}
                  value={settings.maxPlayers}
                  onChange={(e) => onUpdateSettings({ ...settings, maxPlayers: Number(e.target.value) })}
                  style={selectStyle}
                >
                  {[2, 3, 4, 5, 6].map((n) => (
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
                <span>Kamikaze (two Qs + two Black Ks)</span>
                <input
                  type="checkbox"
                  disabled={!isHost}
                  checked={settings.kamikazeEnabled}
                  onChange={(e) => onUpdateSettings({ ...settings, kamikazeEnabled: e.target.checked })}
                />
              </label>

              <label style={{ ...settingRow, cursor: isHost ? 'pointer' : 'default' }}>
                <span>Anyone can DJ table music</span>
                <input
                  type="checkbox"
                  disabled={!isHost}
                  checked={settings.anyoneCanDj !== false}
                  onChange={(e) => onUpdateSettings({ ...settings, anyoneCanDj: e.target.checked })}
                />
              </label>
            </div>
          </div>
        </div>

        <div style={{ marginTop: 18, display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 12 }}>
          {!isHost ? (
            <span style={{ color: '#a7f3d0', fontSize: 13.5, fontWeight: 600 }}>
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
  fontSize: 12,
  fontWeight: 700,
  color: '#a7f3d0',
  marginBottom: 5,
};

const inputStyle = {
  width: '100%',
  padding: '11px 13px',
  borderRadius: 12,
  border: '1px solid rgba(255, 255, 255, 0.16)',
  background: 'rgba(0, 0, 0, 0.35)',
  color: '#f8fafc',
  fontSize: 14.5,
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
  padding: '12px 18px',
  fontWeight: 800,
  fontSize: 14.5,
  boxShadow: '0 8px 20px rgba(234, 179, 8, 0.28)',
};

const secondaryBtnStyle = {
  background: 'rgba(52, 211, 153, 0.2)',
  border: '1px solid rgba(52, 211, 153, 0.45)',
  color: '#ecfdf5',
  borderRadius: 12,
  padding: '11px 18px',
  fontWeight: 800,
  fontSize: 14.5,
};

const ghostBtnStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 5,
  background: 'rgba(255,255,255,0.08)',
  border: '1px solid rgba(255,255,255,0.14)',
  color: '#f8fafc',
  borderRadius: 10,
  padding: '7px 11px',
  fontSize: 12.5,
  fontWeight: 700,
};

const panelStyle = {
  background: 'rgba(0, 0, 0, 0.28)',
  border: '1px solid rgba(255, 255, 255, 0.09)',
  borderRadius: 16,
  padding: 14,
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
  padding: '4px 8px',
  fontSize: 12.5,
  fontWeight: 600,
};
