import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Bot,
  Check,
  Eye,
  HelpCircle,
  Layers,
  LogOut,
  MessageSquare,
  Music2,
  Search,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import CaboCard, { getRankPower } from './CaboCard';

const QUICK_EMOJIS = ['👋', '👀', '🔥', '😅', '🃏'];

export default function GameTable({
  state,
  chatMessages,
  muted,
  onToggleMute,
  onOpenRules,
  onOpenMusic,
  onLeave,
  onInitialPeek,
  onFinishInitialPeek,
  onDrawDeck,
  onDrawDiscardSwap,
  onDiscardDrawn,
  onSwapDrawn,
  onThrowMatch,
  onResolvePeek,
  onResolveSpy,
  onDismissReveal,
  onResolveSwap,
  onCallCabo,
  onSendChat,
}) {
  const [selectedOwnIndices, setSelectedOwnIndices] = useState([]);
  const [discardSwapMode, setDiscardSwapMode] = useState(false);
  const [snapMatchMode, setSnapMatchMode] = useState(false);
  const [swapOwnIndex, setSwapOwnIndex] = useState(null);
  const [confirmCabo, setConfirmCabo] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [unreadChat, setUnreadChat] = useState(0);
  const [lastSeenChatLen, setLastSeenChatLen] = useState(chatMessages.length);
  const [chatInput, setChatInput] = useState('');

  const viewerId = state.viewerId;
  const me = state.players.find((p) => p.id === viewerId);
  const myIndex = state.players.findIndex((p) => p.id === viewerId);
  const opponents =
    myIndex >= 0
      ? [...state.players.slice(myIndex + 1), ...state.players.slice(0, myIndex)]
      : state.players.filter((p) => p.id !== viewerId);

  const isMyTurn = state.phase === 'playing' && state.currentPlayerId === viewerId;
  const currentPlayer = state.players.find((p) => p.id === state.currentPlayerId);

  useEffect(() => {
    setSelectedOwnIndices([]);
    setDiscardSwapMode(false);
    setSnapMatchMode(false);
    setSwapOwnIndex(null);
    setConfirmCabo(false);
  }, [state.turnStep, state.currentPlayerId, state.phase, state.round]);

  useEffect(() => {
    if (chatOpen) {
      setUnreadChat(0);
      setLastSeenChatLen(chatMessages.length);
    } else if (chatMessages.length > lastSeenChatLen) {
      setUnreadChat((u) => u + (chatMessages.length - lastSeenChatLen));
      setLastSeenChatLen(chatMessages.length);
    }
  }, [chatMessages.length, chatOpen, lastSeenChatLen]);

  const toggleOwnSelection = (idx) => {
    setSelectedOwnIndices((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  const handleOwnCardClick = (card, idx) => {
    if (state.phase === 'initial_peek' && !me?.initialPeekDone) {
      onInitialPeek(idx);
      return;
    }

    if (snapMatchMode && state.phase === 'playing' && state.canMatchDiscard) {
      onThrowMatch(card.id);
      setSnapMatchMode(false);
      return;
    }

    if (!isMyTurn) return;

    if (state.turnStep === 'choose_action' && discardSwapMode) {
      onDrawDiscardSwap(idx);
      setDiscardSwapMode(false);
      return;
    }
    if (state.turnStep === 'drawn_decision') {
      toggleOwnSelection(idx);
      return;
    }
    if (state.turnStep === 'resolve_peek') {
      onResolvePeek(idx);
      return;
    }
    if (state.turnStep === 'resolve_swap') {
      setSwapOwnIndex(idx);
    }
  };

  const handleOpponentCardClick = (oppId, idx) => {
    if (!isMyTurn || snapMatchMode) return;
    if (state.turnStep === 'resolve_spy') {
      onResolveSpy(oppId, idx);
      return;
    }
    if (state.turnStep === 'resolve_swap' && swapOwnIndex !== null) {
      onResolveSwap(swapOwnIndex, oppId, idx);
    }
  };

  const drawnPower = state.drawnCard ? getRankPower(state.drawnCard.rank) : null;

  let promptText = '';
  let promptTone = 'neutral';
  if (snapMatchMode) {
    promptText = `SNAP MATCH: Tap a card in your hand matching ${state.discardTop?.rank}${state.discardTop?.suit}!`;
    promptTone = 'snap';
  } else if (state.phase === 'initial_peek') {
    if (!me?.initialPeekDone) {
      promptText = `Tap 2 of your cards to memorize (${me?.initialPeekCount ?? 0}/2)`;
      promptTone = 'gold';
    } else {
      promptText = 'Waiting for other players to memorize...';
    }
  } else if (state.phase === 'playing') {
    if (!isMyTurn) {
      promptText = `${currentPlayer?.name}'s turn${currentPlayer?.isBot ? ' (thinking...)' : ''}`;
    } else if (state.turnStep === 'choose_action') {
      if (discardSwapMode) {
        promptText = `Tap 1 of your cards to swap with ${state.discardTop?.rank}${state.discardTop?.suit}`;
        promptTone = 'gold';
      } else {
        promptText = 'Your Turn: Draw Deck, Take Discard, or CABO';
        promptTone = 'gold';
      }
    } else if (state.turnStep === 'drawn_decision') {
      promptText = drawnPower
        ? `Drew ${state.drawnCard?.rank}${state.drawnCard?.suit} (${drawnPower.label}) — Use power or swap`
        : `Drew ${state.drawnCard?.rank}${state.drawnCard?.suit} — Discard or swap`;
      promptTone = 'gold';
    } else if (state.turnStep === 'resolve_peek') {
      promptText = 'PEEK: Tap 1 of YOUR cards to inspect it';
      promptTone = 'power';
    } else if (state.turnStep === 'resolve_spy') {
      promptText = 'SPY: Tap 1 OPPONENT card to inspect it';
      promptTone = 'power';
    } else if (state.turnStep === 'resolve_swap') {
      promptText =
        swapOwnIndex === null
          ? 'SWAP: Tap 1 of YOUR cards first'
          : `SWAP: Tap 1 OPPONENT card to swap with #${swapOwnIndex + 1}`;
      promptTone = 'power';
    } else if (state.turnStep === 'viewing_peek') {
      promptText = 'Memorize the card, then tap "Got it"';
      promptTone = 'power';
    }
  }

  const canSelectOwn =
    snapMatchMode ||
    (state.phase === 'initial_peek' && !me?.initialPeekDone && (me?.initialPeekCount ?? 0) < 2) ||
    (isMyTurn &&
      ((state.turnStep === 'choose_action' && discardSwapMode) ||
        state.turnStep === 'drawn_decision' ||
        state.turnStep === 'resolve_peek' ||
        state.turnStep === 'resolve_swap'));

  const canSelectOpponent =
    !snapMatchMode &&
    isMyTurn &&
    (state.turnStep === 'resolve_spy' ||
      (state.turnStep === 'resolve_swap' && swapOwnIndex !== null));

  const canSnapThrow =
    state.phase === 'playing' &&
    state.canMatchDiscard &&
    state.discardTop &&
    (me?.hand?.length ?? 0) > 0 &&
    !discardSwapMode &&
    !(isMyTurn && state.turnStep === 'drawn_decision');

  const oppCardSize = opponents.length >= 4 ? 'xs' : 'xs';
  const myCardSize = (me?.hand?.length ?? 0) > 4 ? 'sm' : 'md';

  return (
    <div className="felt-bg table-shell">
      {/* Compact Header */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
          padding: '7px 12px',
          background: 'rgba(5, 18, 14, 0.78)',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          <span className="font-display" style={{ fontSize: 18, fontWeight: 900, color: '#f6c453', letterSpacing: '0.06em' }}>
            CABO
          </span>
          <span style={pillTag}>{state.code}</span>
          <span style={pillTag}>R{state.round}</span>
          {state.caboCallerId && (
            <span
              style={{
                background: '#dc2626',
                color: '#fff',
                fontWeight: 800,
                fontSize: 11,
                padding: '2px 8px',
                borderRadius: 99,
                whiteSpace: 'nowrap',
              }}
            >
              CABO! {state.finalTurnsRemaining} left
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          <button
            onClick={onOpenMusic}
            style={{
              ...iconBtnStyle,
              borderColor: state.music?.isPlaying ? 'rgba(52, 211, 153, 0.5)' : 'rgba(255,255,255,0.14)',
              color: state.music?.isPlaying ? '#6ee7b7' : '#f8fafc',
            }}
            title="Table Music DJ"
          >
            <Music2 size={15} />
            <span className="hide-mobile">
              {state.music?.isPlaying ? state.music.title.slice(0, 14) : 'Music'}
            </span>
          </button>

          <button
            onClick={() => setChatOpen((o) => !o)}
            style={{ ...iconBtnStyle, position: 'relative' }}
            title="Table Chat"
          >
            <MessageSquare size={15} />
            <span className="hide-mobile">Chat</span>
            {unreadChat > 0 && (
              <span
                style={{
                  position: 'absolute',
                  top: -5,
                  right: -5,
                  background: '#ef4444',
                  color: '#fff',
                  fontSize: 10,
                  fontWeight: 800,
                  minWidth: 16,
                  height: 16,
                  borderRadius: 99,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0 4px',
                }}
              >
                {unreadChat}
              </span>
            )}
          </button>

          <button onClick={onToggleMute} style={iconBtnStyle} title={muted ? 'Unmute SFX' : 'Mute SFX'}>
            {muted ? <VolumeX size={15} /> : <Volume2 size={15} />}
          </button>
          <button onClick={onOpenRules} style={iconBtnStyle} title="Rules">
            <HelpCircle size={15} />
          </button>
          <button onClick={onLeave} style={iconBtnStyle} title="Leave table">
            <LogOut size={15} />
          </button>
        </div>
      </header>

      {/* Main Fixed-Viewport Table */}
      <main className="table-main">
        {/* Opponents Grid (Always visible at top without scrolling) */}
        <div className="opponents-grid">
          {opponents.map((opp) => {
            const isTurn = state.phase === 'playing' && state.currentPlayerId === opp.id;
            const isCaller = state.caboCallerId === opp.id;
            return (
              <div
                key={opp.id}
                className={isTurn ? 'turn-pulse' : ''}
                style={{
                  background: isTurn ? 'rgba(246, 196, 83, 0.14)' : 'rgba(4, 18, 13, 0.58)',
                  border: isTurn
                    ? '1.5px solid #f6c453'
                    : '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: 12,
                  padding: '5px 8px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                  minWidth: 0,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0 }}>
                    {opp.isBot && <Bot size={12} color="#6ee7b7" style={{ flexShrink: 0 }} />}
                    <span
                      style={{
                        fontWeight: 700,
                        fontSize: 12,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {opp.name}
                    </span>
                    {isCaller && (
                      <span style={{ fontSize: 9, fontWeight: 800, background: '#dc2626', color: '#fff', padding: '1px 4px', borderRadius: 99 }}>
                        CABO
                      </span>
                    )}
                  </div>
                  <span style={{ fontSize: 11.5, fontWeight: 800, color: '#f6c453', flexShrink: 0 }}>
                    {opp.score}
                  </span>
                </div>

                <div style={{ display: 'flex', gap: 3, justifyContent: 'center', overflowX: 'auto' }}>
                  {opp.hand.map((card, idx) => {
                    const isPrivatelyRevealed =
                      state.privateReveal?.targetPlayerId === opp.id &&
                      state.privateReveal?.cardIndex === idx;
                    return (
                      <CaboCard
                        key={card.id}
                        rank={card.rank}
                        suit={card.suit}
                        revealed={card.revealed}
                        slotNumber={idx + 1}
                        size={oppCardSize}
                        selectable={canSelectOpponent}
                        highlighted={isPrivatelyRevealed}
                        onClick={() => handleOpponentCardClick(opp.id, idx)}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>

        {/* Center Felt */}
        <div className="center-felt">
          {/* 1-line last move ticker + prompt */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, maxWidth: '100%' }}>
            {state.lastAction?.summary && (
              <div
                style={{
                  fontSize: 11.5,
                  color: '#a7f3d0',
                  opacity: 0.9,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  maxWidth: '92vw',
                }}
              >
                {state.lastAction.summary}
              </div>
            )}

            {promptText && (
              <div
                style={{
                  background:
                    promptTone === 'snap'
                      ? 'rgba(234, 88, 12, 0.35)'
                      : promptTone === 'power'
                        ? 'rgba(124, 58, 237, 0.35)'
                        : promptTone === 'gold'
                          ? 'rgba(246, 196, 83, 0.2)'
                          : 'rgba(0, 0, 0, 0.36)',
                  border:
                    promptTone === 'snap'
                      ? '1px solid rgba(251, 146, 60, 0.65)'
                      : promptTone === 'power'
                        ? '1px solid rgba(196, 181, 253, 0.55)'
                        : promptTone === 'gold'
                          ? '1px solid rgba(246, 196, 83, 0.55)'
                          : '1px solid rgba(255, 255, 255, 0.12)',
                  color: '#f8fafc',
                  padding: '5px 12px',
                  borderRadius: 99,
                  fontSize: 12.5,
                  fontWeight: 700,
                  textAlign: 'center',
                  maxWidth: '94vw',
                }}
              >
                {promptText}
              </div>
            )}
          </div>

          {/* Public mismatch banner */}
          {state.publicReveal && (
            <div
              className="animate-in"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                background: 'rgba(153, 27, 27, 0.48)',
                border: '1px solid rgba(248, 113, 113, 0.55)',
                borderRadius: 12,
                padding: '5px 10px',
                maxWidth: '94vw',
              }}
            >
              <AlertTriangle size={15} color="#fca5a5" style={{ flexShrink: 0 }} />
              <span style={{ fontSize: 12, fontWeight: 700, color: '#fecaca' }}>
                {state.publicReveal.message}
              </span>
              <div style={{ display: 'flex', gap: 4 }}>
                {state.publicReveal.cards.map((c) => (
                  <CaboCard key={c.cardId} rank={c.rank} suit={c.suit} revealed size="xs" />
                ))}
              </div>
            </div>
          )}

          {/* Piles + Decision Spotlight */}
          <div className="piles-row">
            {/* Draw Pile */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              <CaboCard
                revealed={false}
                size="md"
                selectable={isMyTurn && state.turnStep === 'choose_action' && !discardSwapMode && !snapMatchMode}
                onClick={() => {
                  if (isMyTurn && state.turnStep === 'choose_action' && !discardSwapMode && !snapMatchMode) {
                    onDrawDeck();
                  }
                }}
                badgeText={
                  isMyTurn && state.turnStep === 'choose_action' && !discardSwapMode && !snapMatchMode ? 'DRAW' : null
                }
              />
              <span style={{ fontSize: 11, color: '#a7f3d0', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                <Layers size={12} /> Deck ({state.drawPileCount})
              </span>
            </div>

            {/* Discard Pile */}
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4 }}>
              {state.discardTop ? (
                <CaboCard
                  rank={state.discardTop.rank}
                  suit={state.discardTop.suit}
                  revealed
                  size="md"
                  selectable={isMyTurn && state.turnStep === 'choose_action' && !snapMatchMode}
                  selected={discardSwapMode}
                  onClick={() => {
                    if (isMyTurn && state.turnStep === 'choose_action' && !snapMatchMode) {
                      setDiscardSwapMode((m) => !m);
                    }
                  }}
                  badgeText={
                    isMyTurn && state.turnStep === 'choose_action' && !snapMatchMode
                      ? discardSwapMode
                        ? 'CANCEL'
                        : 'TAKE'
                      : null
                  }
                />
              ) : (
                <div
                  style={{
                    width: 74,
                    height: 106,
                    borderRadius: 11,
                    border: '2px dashed rgba(255,255,255,0.2)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 11,
                    color: 'rgba(255,255,255,0.4)',
                  }}
                >
                  Empty
                </div>
              )}
              <span style={{ fontSize: 11, color: '#a7f3d0', fontWeight: 700 }}>
                Discard ({state.discardCount})
              </span>
            </div>

            {/* Drawn Card Decision Dock */}
            {isMyTurn && state.turnStep === 'drawn_decision' && state.drawnCard && (
              <div
                className="animate-in"
                style={{
                  background: 'rgba(6, 22, 17, 0.92)',
                  border: '1.5px solid #f6c453',
                  borderRadius: 15,
                  padding: 10,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  boxShadow: '0 14px 32px rgba(0,0,0,0.5)',
                }}
              >
                <CaboCard
                  rank={state.drawnCard.rank}
                  suit={state.drawnCard.suit}
                  revealed
                  size="md"
                />

                <div style={{ display: 'flex', flexDirection: 'column', gap: 7, minWidth: 145 }}>
                  <button
                    onClick={onDiscardDrawn}
                    style={{
                      background: drawnPower
                        ? `linear-gradient(135deg, ${drawnPower.color}, #3b0764)`
                        : 'rgba(255,255,255,0.14)',
                      border: '1px solid rgba(255,255,255,0.2)',
                      color: '#fff',
                      borderRadius: 9,
                      padding: '8px 10px',
                      fontWeight: 800,
                      fontSize: 12.5,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                    }}
                  >
                    {drawnPower?.label === 'PEEK' && <Eye size={14} />}
                    {drawnPower?.label === 'SPY' && <Search size={14} />}
                    {drawnPower?.label === 'SWAP' && <ArrowLeftRight size={14} />}
                    {drawnPower ? `Throw (${drawnPower.label})` : 'Throw Card'}
                  </button>

                  <button
                    disabled={selectedOwnIndices.length === 0}
                    onClick={() => onSwapDrawn(selectedOwnIndices)}
                    style={{
                      background:
                        selectedOwnIndices.length > 0
                          ? 'linear-gradient(135deg, #f6c453, #eab308)'
                          : 'rgba(255,255,255,0.06)',
                      color: selectedOwnIndices.length > 0 ? '#111827' : 'rgba(255,255,255,0.4)',
                      border: 'none',
                      borderRadius: 9,
                      padding: '8px 10px',
                      fontWeight: 800,
                      fontSize: 12.5,
                    }}
                  >
                    {selectedOwnIndices.length === 0
                      ? 'Tap hand to swap'
                      : selectedOwnIndices.length === 1
                        ? `Swap #${selectedOwnIndices[0] + 1}`
                        : `Match Swap (${selectedOwnIndices.length})`}
                  </button>
                </div>
              </div>
            )}

            {/* Private Peek / Spy Reveal Dock */}
            {isMyTurn && state.turnStep === 'viewing_peek' && state.privateReveal && (
              <div
                className="animate-in"
                style={{
                  background: 'rgba(30, 18, 56, 0.94)',
                  border: '1.5px solid #c4b5fd',
                  borderRadius: 15,
                  padding: 10,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  boxShadow: '0 14px 32px rgba(0,0,0,0.5)',
                }}
              >
                <CaboCard
                  rank={state.privateReveal.rank}
                  suit={state.privateReveal.suit}
                  revealed
                  size="md"
                />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div>
                    <div style={{ fontSize: 10.5, fontWeight: 800, color: '#c4b5fd', textTransform: 'uppercase' }}>
                      {state.privateReveal.kind === 'peek' ? 'SECRET PEEK' : 'SECRET SPY'}
                    </div>
                    <div style={{ fontSize: 13, fontWeight: 700, marginTop: 2 }}>
                      {state.privateReveal.kind === 'peek'
                        ? `Your #${state.privateReveal.cardIndex + 1} is ${state.privateReveal.rank}${state.privateReveal.suit}`
                        : `${state.privateReveal.targetPlayerName}'s #${state.privateReveal.cardIndex + 1} is ${state.privateReveal.rank}${state.privateReveal.suit}`}
                    </div>
                  </div>
                  <button
                    onClick={onDismissReveal}
                    style={{
                      background: 'linear-gradient(135deg, #a78bfa, #7c3aed)',
                      border: 'none',
                      color: '#fff',
                      borderRadius: 9,
                      padding: '8px 12px',
                      fontWeight: 800,
                      fontSize: 12.5,
                    }}
                  >
                    Got it — End Turn
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Player Dock */}
        <div
          className={`my-hand-dock ${isMyTurn ? 'turn-pulse' : ''}`}
          style={{
            background: isMyTurn ? 'rgba(246, 196, 83, 0.12)' : 'rgba(4, 18, 13, 0.72)',
            border: isMyTurn
              ? '1.5px solid #f6c453'
              : '1px solid rgba(255, 255, 255, 0.12)',
          }}
        >
          <div style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontWeight: 800, fontSize: 13.5 }}>
                {me?.name}
              </span>
              <span style={{ fontSize: 12, fontWeight: 800, color: '#f6c453', background: 'rgba(246,196,83,0.15)', padding: '2px 8px', borderRadius: 99 }}>
                {me?.score ?? 0} pts
              </span>
              {state.caboCallerId === viewerId && (
                <span style={{ fontSize: 10.5, fontWeight: 800, background: '#dc2626', color: '#fff', padding: '2px 7px', borderRadius: 99 }}>
                  CALLED CABO
                </span>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              {canSnapThrow && (
                <button
                  onClick={() => setSnapMatchMode((s) => !s)}
                  style={{
                    background: snapMatchMode
                      ? 'rgba(234, 88, 12, 0.9)'
                      : 'rgba(251, 146, 60, 0.2)',
                    border: '1px solid rgba(251, 146, 60, 0.65)',
                    color: '#fff',
                    borderRadius: 9,
                    padding: '6px 10px',
                    fontWeight: 800,
                    fontSize: 12,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <Zap size={13} />
                  {snapMatchMode ? 'Cancel Snap' : `Snap ${state.discardTop.rank}${state.discardTop.suit}`}
                </button>
              )}

              {state.phase === 'initial_peek' && !me?.initialPeekDone && (
                <button
                  disabled={(me?.initialPeekCount ?? 0) < 2}
                  onClick={onFinishInitialPeek}
                  style={{
                    background:
                      (me?.initialPeekCount ?? 0) >= 2
                        ? 'linear-gradient(135deg, #34d399, #059669)'
                        : 'rgba(255,255,255,0.08)',
                    color: (me?.initialPeekCount ?? 0) >= 2 ? '#022c22' : 'rgba(255,255,255,0.4)',
                    border: 'none',
                    borderRadius: 9,
                    padding: '7px 12px',
                    fontWeight: 800,
                    fontSize: 12.5,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                  }}
                >
                  <Check size={14} /> Ready
                </button>
              )}

              {isMyTurn && state.turnStep === 'resolve_swap' && swapOwnIndex !== null && (
                <button onClick={() => setSwapOwnIndex(null)} style={iconBtnStyle}>
                  Reselect Mine
                </button>
              )}

              {isMyTurn && state.turnStep === 'choose_action' && state.caboCallerId === null && !snapMatchMode && (
                confirmCabo ? (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <button
                      onClick={onCallCabo}
                      style={{
                        background: 'linear-gradient(135deg, #ef4444, #b91c1c)',
                        color: '#fff',
                        border: 'none',
                        borderRadius: 9,
                        padding: '6px 11px',
                        fontWeight: 800,
                        fontSize: 12,
                      }}
                    >
                      Confirm CABO!
                    </button>
                    <button onClick={() => setConfirmCabo(false)} style={iconBtnStyle}>
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => setConfirmCabo(true)}
                    style={{
                      background: 'linear-gradient(135deg, #f59e0b, #dc2626)',
                      color: '#fff',
                      border: 'none',
                      borderRadius: 9,
                      padding: '6px 12px',
                      fontWeight: 800,
                      fontSize: 12.5,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <Sparkles size={13} /> CABO!
                  </button>
                )
              )}
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, justifyContent: 'center', width: '100%', overflowX: 'auto', padding: '2px 0' }}>
            {me?.hand.map((card, idx) => {
              const isSelected = selectedOwnIndices.includes(idx) || swapOwnIndex === idx;
              const isPrivatelyRevealed =
                state.privateReveal?.targetPlayerId === viewerId &&
                state.privateReveal?.cardIndex === idx;

              return (
                <CaboCard
                  key={card.id}
                  rank={card.rank}
                  suit={card.suit}
                  revealed={card.revealed}
                  slotNumber={idx + 1}
                  size={myCardSize}
                  selectable={canSelectOwn}
                  selected={isSelected}
                  highlighted={isPrivatelyRevealed}
                  onClick={() => handleOwnCardClick(card, idx)}
                />
              );
            })}
          </div>
        </div>
      </main>

      {/* Separate Floating Chat Drawer (never moves or pushes the table) */}
      {chatOpen && (
        <div
          className="animate-in"
          style={{
            position: 'fixed',
            top: 52,
            right: 10,
            bottom: 10,
            width: 'min(320px, calc(100vw - 20px))',
            zIndex: 75,
            background: 'rgba(6, 20, 15, 0.96)',
            backdropFilter: 'blur(12px)',
            border: '1px solid rgba(246, 196, 83, 0.35)',
            borderRadius: 16,
            padding: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            boxShadow: '0 20px 50px rgba(0,0,0,0.65)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 13, fontWeight: 800, color: '#f6c453' }}>
              Table Chat
            </span>
            <button
              onClick={() => setChatOpen(false)}
              style={{
                background: 'rgba(255,255,255,0.08)',
                border: 'none',
                color: '#fff',
                borderRadius: 8,
                padding: 5,
                display: 'flex',
              }}
            >
              <X size={15} />
            </button>
          </div>

          <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 7, fontSize: 13 }}>
            {chatMessages.length === 0 ? (
              <span style={{ color: 'rgba(255,255,255,0.4)', fontSize: 12.5 }}>
                No chat messages yet. Say hi!
              </span>
            ) : (
              chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  style={{
                    background: 'rgba(255,255,255,0.05)',
                    padding: '6px 9px',
                    borderRadius: 9,
                    lineHeight: 1.35,
                  }}
                >
                  <strong style={{ color: '#f6c453' }}>{msg.playerName}: </strong>
                  <span>{msg.text}</span>
                </div>
              ))
            )}
          </div>

          <div style={{ display: 'flex', gap: 5 }}>
            {QUICK_EMOJIS.map((em) => (
              <button
                key={em}
                onClick={() => onSendChat(em)}
                style={{
                  flex: 1,
                  background: 'rgba(255,255,255,0.07)',
                  border: '1px solid rgba(255,255,255,0.1)',
                  borderRadius: 8,
                  padding: '5px 0',
                  fontSize: 16,
                }}
              >
                {em}
              </button>
            ))}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (chatInput.trim()) {
                onSendChat(chatInput.trim());
                setChatInput('');
              }
            }}
            style={{ display: 'flex', gap: 6 }}
          >
            <input
              type="text"
              value={chatInput}
              maxLength={140}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Message table..."
              style={{
                flex: 1,
                background: 'rgba(0,0,0,0.45)',
                border: '1px solid rgba(255,255,255,0.16)',
                borderRadius: 9,
                padding: '8px 10px',
                color: '#fff',
                fontSize: 13,
                outline: 'none',
              }}
            />
            <button
              type="submit"
              style={{
                background: '#f6c453',
                color: '#111827',
                border: 'none',
                borderRadius: 9,
                padding: '0 12px',
                display: 'flex',
                alignItems: 'center',
              }}
            >
              <Send size={15} />
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

const pillTag = {
  background: 'rgba(255,255,255,0.08)',
  border: '1px solid rgba(255,255,255,0.12)',
  color: '#d1fae5',
  padding: '2px 7px',
  borderRadius: 99,
  fontSize: 11,
  fontWeight: 700,
  whiteSpace: 'nowrap',
};

const iconBtnStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  background: 'rgba(255,255,255,0.08)',
  border: '1px solid rgba(255,255,255,0.14)',
  color: '#f8fafc',
  borderRadius: 8,
  padding: '5px 8px',
  fontSize: 12,
  fontWeight: 700,
};
