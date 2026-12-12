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
  Search,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import CaboCard, { getCardMeta } from './CaboCard';

const QUICK_EMOJIS = ['👋', '👀', '🔥', '😅', '🃏'];

export default function GameTable({
  state,
  chatMessages,
  muted,
  onToggleMute,
  onOpenRules,
  onLeave,
  onInitialPeek,
  onFinishInitialPeek,
  onDrawDeck,
  onDrawDiscardSwap,
  onDiscardDrawn,
  onSwapDrawn,
  onResolvePeek,
  onResolveSpy,
  onDismissReveal,
  onResolveSwap,
  onCallCabo,
  onSendChat,
}) {
  const [selectedOwnIndices, setSelectedOwnIndices] = useState([]);
  const [discardSwapMode, setDiscardSwapMode] = useState(false);
  const [swapOwnIndex, setSwapOwnIndex] = useState(null);
  const [confirmCabo, setConfirmCabo] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [showSidebar, setShowSidebar] = useState(true);

  const viewerId = state.viewerId;
  const me = state.players.find((p) => p.id === viewerId);
  const myIndex = state.players.findIndex((p) => p.id === viewerId);
  // Order opponents clockwise starting after me
  const opponents =
    myIndex >= 0
      ? [...state.players.slice(myIndex + 1), ...state.players.slice(0, myIndex)]
      : state.players.filter((p) => p.id !== viewerId);

  const isMyTurn = state.phase === 'playing' && state.currentPlayerId === viewerId;
  const currentPlayer = state.players.find((p) => p.id === state.currentPlayerId);

  // Reset local selection helpers whenever turnStep or currentPlayer changes
  useEffect(() => {
    setSelectedOwnIndices([]);
    setDiscardSwapMode(false);
    setSwapOwnIndex(null);
    setConfirmCabo(false);
  }, [state.turnStep, state.currentPlayerId, state.phase, state.round]);

  const toggleOwnSelection = (idx) => {
    setSelectedOwnIndices((prev) =>
      prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]
    );
  };

  const handleOwnCardClick = (idx) => {
    if (state.phase === 'initial_peek' && !me?.initialPeekDone) {
      onInitialPeek(idx);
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
    if (!isMyTurn) return;
    if (state.turnStep === 'resolve_spy') {
      onResolveSpy(oppId, idx);
      return;
    }
    if (state.turnStep === 'resolve_swap' && swapOwnIndex !== null) {
      onResolveSwap(swapOwnIndex, oppId, idx);
    }
  };

  const drawnPower = state.drawnCard
    ? state.drawnCard.value === 7 || state.drawnCard.value === 8
      ? 'PEEK'
      : state.drawnCard.value === 9 || state.drawnCard.value === 10
        ? 'SPY'
        : state.drawnCard.value === 11 || state.drawnCard.value === 12
          ? 'SWAP'
          : null
    : null;

  // Determine clear prompt banner text
  let promptText = '';
  let promptTone = 'neutral';
  if (state.phase === 'initial_peek') {
    if (!me?.initialPeekDone) {
      promptText = `Initial Peek: Tap 2 of your cards to memorize them (${me?.initialPeekCount ?? 0}/2).`;
      promptTone = 'gold';
    } else {
      promptText = 'Waiting for other players to finish memorizing their 2 cards...';
    }
  } else if (state.phase === 'playing') {
    if (!isMyTurn) {
      promptText = `${currentPlayer?.name}'s turn${currentPlayer?.isBot ? ' (thinking...)' : '...'}`;
    } else if (state.turnStep === 'choose_action') {
      if (discardSwapMode) {
        promptText = `Tap 1 of YOUR cards to swap it with the Discard card (${state.discardTop?.value}).`;
        promptTone = 'gold';
      } else {
        promptText = 'Your Turn! Draw from the Deck, swap with Discard, or Call CABO.';
        promptTone = 'gold';
      }
    } else if (state.turnStep === 'drawn_decision') {
      promptText = drawnPower
        ? `You drew ${state.drawnCard?.value} (${drawnPower})! Discard it to use ${drawnPower}, or select 1+ hand cards to swap.`
        : `You drew ${state.drawnCard?.value}! Discard it or select 1+ hand cards to swap.`;
      promptTone = 'gold';
    } else if (state.turnStep === 'resolve_peek') {
      promptText = 'PEEK Power: Tap one of YOUR OWN cards to secretly inspect it.';
      promptTone = 'power';
    } else if (state.turnStep === 'resolve_spy') {
      promptText = 'SPY Power: Tap one of an OPPONENT’S cards to secretly inspect it.';
      promptTone = 'power';
    } else if (state.turnStep === 'resolve_swap') {
      promptText =
        swapOwnIndex === null
          ? 'SWAP Power: First, tap 1 of YOUR cards.'
          : `SWAP Power: Now tap 1 OPPONENT card to swap blindly with your #${swapOwnIndex + 1}.`;
      promptTone = 'power';
    } else if (state.turnStep === 'viewing_peek') {
      promptText = 'Memorize the revealed card, then click "Got it — End Turn".';
      promptTone = 'power';
    }
  }

  const canSelectOwn =
    (state.phase === 'initial_peek' && !me?.initialPeekDone && (me?.initialPeekCount ?? 0) < 2) ||
    (isMyTurn &&
      ((state.turnStep === 'choose_action' && discardSwapMode) ||
        state.turnStep === 'drawn_decision' ||
        state.turnStep === 'resolve_peek' ||
        state.turnStep === 'resolve_swap'));

  const canSelectOpponent =
    isMyTurn &&
    (state.turnStep === 'resolve_spy' ||
      (state.turnStep === 'resolve_swap' && swapOwnIndex !== null));

  return (
    <div className="felt-bg" style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      {/* Top Bar */}
      <header
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 10,
          padding: '10px 18px',
          background: 'rgba(5, 18, 14, 0.72)',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          backdropFilter: 'blur(8px)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <span className="font-display" style={{ fontSize: 22, fontWeight: 900, color: '#f6c453', letterSpacing: '0.08em' }}>
            CABO
          </span>
          <span style={pillTag}>Room {state.code}</span>
          <span style={pillTag}>Round {state.round}</span>
          <span style={pillTag}>Limit {state.settings.scoreLimit} pts</span>
          {state.caboCallerId && (
            <span
              style={{
                background: 'linear-gradient(135deg, #dc2626, #b91c1c)',
                color: '#fff',
                fontWeight: 800,
                fontSize: 12,
                padding: '4px 10px',
                borderRadius: 99,
                boxShadow: '0 0 14px rgba(220,38,38,0.55)',
              }}
            >
              CABO CALLED! {state.finalTurnsRemaining} final turn{state.finalTurnsRemaining === 1 ? '' : 's'} left
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button onClick={onToggleMute} style={iconBtnStyle} title={muted ? 'Unmute sounds' : 'Mute sounds'}>
            {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
          <button onClick={() => setShowSidebar((s) => !s)} style={iconBtnStyle} title="Toggle Log & Chat">
            <MessageSquare size={16} />
          </button>
          <button onClick={onOpenRules} style={iconBtnStyle}>
            <HelpCircle size={16} /> Rules
          </button>
          <button onClick={onLeave} style={iconBtnStyle}>
            <LogOut size={16} /> Leave
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        {/* Tabletop Play Area */}
        <main
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            padding: '14px 18px 18px',
            gap: 14,
            overflowY: 'auto',
          }}
        >
          {/* Opponents Row */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'center',
              flexWrap: 'wrap',
              gap: 14,
            }}
          >
            {opponents.map((opp) => {
              const isTurn = state.phase === 'playing' && state.currentPlayerId === opp.id;
              const isCaller = state.caboCallerId === opp.id;
              return (
                <div
                  key={opp.id}
                  className={isTurn ? 'turn-pulse' : ''}
                  style={{
                    background: isTurn ? 'rgba(246, 196, 83, 0.12)' : 'rgba(4, 18, 13, 0.52)',
                    border: isTurn
                      ? '1.5px solid #f6c453'
                      : '1px solid rgba(255, 255, 255, 0.1)',
                    borderRadius: 16,
                    padding: '10px 14px',
                    minWidth: 210,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      {opp.isBot && <Bot size={14} color="#6ee7b7" />}
                      <span style={{ fontWeight: 700, fontSize: 13.5 }}>
                        {opp.name}
                      </span>
                      {!opp.connected && (
                        <span style={{ fontSize: 10, color: '#fca5a5' }}>(offline)</span>
                      )}
                      {isCaller && (
                        <span style={{ fontSize: 10, fontWeight: 800, background: '#dc2626', color: '#fff', padding: '1px 6px', borderRadius: 99 }}>
                          CABO
                        </span>
                      )}
                    </div>
                    <span style={{ fontSize: 12.5, fontWeight: 800, color: '#f6c453' }}>
                      {opp.score} pts
                    </span>
                  </div>

                  <div style={{ display: 'flex', gap: 7, justifyContent: 'center', flexWrap: 'wrap' }}>
                    {opp.hand.map((card, idx) => {
                      const isPrivatelyRevealed =
                        state.privateReveal?.targetPlayerId === opp.id &&
                        state.privateReveal?.cardIndex === idx;
                      return (
                        <CaboCard
                          key={card.id}
                          value={card.value}
                          revealed={card.revealed}
                          slotNumber={idx + 1}
                          size="sm"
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

          {/* Center Felt: Prompt + Deck / Discard + Drawn Spotlight */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14 }}>
            {/* Status Prompt Banner */}
            {promptText && (
              <div
                style={{
                  background:
                    promptTone === 'power'
                      ? 'rgba(124, 58, 237, 0.35)'
                      : promptTone === 'gold'
                        ? 'rgba(246, 196, 83, 0.2)'
                        : 'rgba(0, 0, 0, 0.36)',
                  border:
                    promptTone === 'power'
                      ? '1px solid rgba(196, 181, 253, 0.55)'
                      : promptTone === 'gold'
                        ? '1px solid rgba(246, 196, 83, 0.55)'
                        : '1px solid rgba(255, 255, 255, 0.12)',
                  color: '#f8fafc',
                  padding: '9px 18px',
                  borderRadius: 99,
                  fontSize: 14,
                  fontWeight: 700,
                  textAlign: 'center',
                  maxWidth: 680,
                }}
              >
                {promptText}
              </div>
            )}

            {/* Public mismatch penalty banner */}
            {state.publicReveal && (
              <div
                className="animate-in"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  background: 'rgba(153, 27, 27, 0.45)',
                  border: '1px solid rgba(248, 113, 113, 0.55)',
                  borderRadius: 14,
                  padding: '8px 14px',
                }}
              >
                <AlertTriangle size={18} color="#fca5a5" />
                <span style={{ fontSize: 13, fontWeight: 700, color: '#fecaca' }}>
                  {state.publicReveal.message}
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  {state.publicReveal.cards.map((c) => (
                    <CaboCard key={c.cardId} value={c.value} revealed size="xs" />
                  ))}
                </div>
              </div>
            )}

            {/* Piles + Action Spotlight */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 28, flexWrap: 'wrap' }}>
              {/* Draw Pile */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                <CaboCard
                  revealed={false}
                  size="lg"
                  selectable={isMyTurn && state.turnStep === 'choose_action' && !discardSwapMode}
                  onClick={() => {
                    if (isMyTurn && state.turnStep === 'choose_action' && !discardSwapMode) {
                      onDrawDeck();
                    }
                  }}
                  badgeText={
                    isMyTurn && state.turnStep === 'choose_action' && !discardSwapMode ? 'DRAW' : null
                  }
                />
                <span style={{ fontSize: 12, color: '#a7f3d0', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Layers size={13} /> Deck ({state.drawPileCount})
                </span>
              </div>

              {/* Discard Pile */}
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                {state.discardTop ? (
                  <CaboCard
                    value={state.discardTop.value}
                    revealed
                    size="lg"
                    selectable={isMyTurn && state.turnStep === 'choose_action'}
                    selected={discardSwapMode}
                    onClick={() => {
                      if (isMyTurn && state.turnStep === 'choose_action') {
                        setDiscardSwapMode((m) => !m);
                      }
                    }}
                    badgeText={
                      isMyTurn && state.turnStep === 'choose_action'
                        ? discardSwapMode
                          ? 'CANCEL'
                          : 'TAKE'
                        : null
                    }
                  />
                ) : (
                  <div
                    style={{
                      width: 102,
                      height: 146,
                      borderRadius: 14,
                      border: '2px dashed rgba(255,255,255,0.2)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: 12,
                      color: 'rgba(255,255,255,0.4)',
                    }}
                  >
                    Empty
                  </div>
                )}
                <span style={{ fontSize: 12, color: '#a7f3d0', fontWeight: 700 }}>
                  Discard ({state.discardCount})
                </span>
              </div>

              {/* Drawn Card Decision Dock */}
              {isMyTurn && state.turnStep === 'drawn_decision' && state.drawnCard && (
                <div
                  className="animate-in"
                  style={{
                    background: 'rgba(6, 22, 17, 0.9)',
                    border: '1.5px solid #f6c453',
                    borderRadius: 18,
                    padding: 16,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 16,
                    boxShadow: '0 18px 40px rgba(0,0,0,0.5)',
                  }}
                >
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5 }}>
                    <span style={{ fontSize: 11, fontWeight: 800, color: '#f6c453', letterSpacing: '0.06em' }}>
                      DRAWN CARD
                    </span>
                    <CaboCard value={state.drawnCard.value} revealed size="md" />
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 9, minWidth: 190 }}>
                    <button
                      onClick={onDiscardDrawn}
                      style={{
                        background: drawnPower
                          ? `linear-gradient(135deg, ${getCardMeta(state.drawnCard.value).badgeBg}, #4c1d95)`
                          : 'rgba(255,255,255,0.12)',
                        border: '1px solid rgba(255,255,255,0.2)',
                        color: '#fff',
                        borderRadius: 11,
                        padding: '10px 14px',
                        fontWeight: 800,
                        fontSize: 13.5,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                      }}
                    >
                      {drawnPower === 'PEEK' && <Eye size={16} />}
                      {drawnPower === 'SPY' && <Search size={16} />}
                      {drawnPower === 'SWAP' && <ArrowLeftRight size={16} />}
                      {drawnPower ? `Discard & Use ${drawnPower}` : 'Discard Card'}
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
                        borderRadius: 11,
                        padding: '10px 14px',
                        fontWeight: 800,
                        fontSize: 13.5,
                      }}
                    >
                      {selectedOwnIndices.length === 0
                        ? 'Select hand card(s) to swap'
                        : selectedOwnIndices.length === 1
                          ? `Swap with Card #${selectedOwnIndices[0] + 1}`
                          : `Match & Swap (${selectedOwnIndices.length} cards)`}
                    </button>
                  </div>
                </div>
              )}

              {/* Private Peek / Spy Reveal Dock */}
              {isMyTurn && state.turnStep === 'viewing_peek' && state.privateReveal && (
                <div
                  className="animate-in"
                  style={{
                    background: 'rgba(30, 18, 56, 0.92)',
                    border: '1.5px solid #c4b5fd',
                    borderRadius: 18,
                    padding: 16,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 16,
                    boxShadow: '0 18px 40px rgba(0,0,0,0.5)',
                  }}
                >
                  <CaboCard value={state.privateReveal.value} revealed size="md" />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 800, color: '#c4b5fd', textTransform: 'uppercase' }}>
                        {state.privateReveal.kind === 'peek' ? 'PEEK RESULT (SECRET)' : 'SPY RESULT (SECRET)'}
                      </div>
                      <div style={{ fontSize: 14, fontWeight: 700, marginTop: 2 }}>
                        {state.privateReveal.kind === 'peek'
                          ? `Your card #${state.privateReveal.cardIndex + 1} is ${state.privateReveal.value}`
                          : `${state.privateReveal.targetPlayerName}'s card #${state.privateReveal.cardIndex + 1} is ${state.privateReveal.value}`}
                      </div>
                    </div>
                    <button
                      onClick={onDismissReveal}
                      style={{
                        background: 'linear-gradient(135deg, #a78bfa, #7c3aed)',
                        border: 'none',
                        color: '#fff',
                        borderRadius: 10,
                        padding: '9px 14px',
                        fontWeight: 800,
                        fontSize: 13.5,
                      }}
                    >
                      Got it — End Turn
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Your Hand & Controls */}
          <div
            className={isMyTurn ? 'turn-pulse' : ''}
            style={{
              background: isMyTurn ? 'rgba(246, 196, 83, 0.11)' : 'rgba(4, 18, 13, 0.68)',
              border: isMyTurn
                ? '1.5px solid #f6c453'
                : '1px solid rgba(255, 255, 255, 0.12)',
              borderRadius: 20,
              padding: '14px 18px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 12,
            }}
          >
            <div style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontWeight: 800, fontSize: 15, color: '#f8fafc' }}>
                  {me?.name} (You)
                </span>
                <span style={{ fontSize: 13, fontWeight: 800, color: '#f6c453', background: 'rgba(246,196,83,0.14)', padding: '3px 9px', borderRadius: 99 }}>
                  Total Score: {me?.score ?? 0} pts
                </span>
                {state.caboCallerId === viewerId && (
                  <span style={{ fontSize: 11, fontWeight: 800, background: '#dc2626', color: '#fff', padding: '3px 8px', borderRadius: 99 }}>
                    YOU CALLED CABO
                  </span>
                )}
              </div>

              {/* Action buttons: Initial Peek Ready OR Call CABO */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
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
                      borderRadius: 11,
                      padding: '9px 16px',
                      fontWeight: 800,
                      fontSize: 13.5,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <Check size={16} /> I&apos;ve Memorized Them
                  </button>
                )}

                {isMyTurn && state.turnStep === 'resolve_swap' && swapOwnIndex !== null && (
                  <button
                    onClick={() => setSwapOwnIndex(null)}
                    style={iconBtnStyle}
                  >
                    Change Selected Card
                  </button>
                )}

                {isMyTurn && state.turnStep === 'choose_action' && state.caboCallerId === null && (
                  confirmCabo ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <button
                        onClick={onCallCabo}
                        style={{
                          background: 'linear-gradient(135deg, #ef4444, #b91c1c)',
                          color: '#fff',
                          border: 'none',
                          borderRadius: 10,
                          padding: '8px 14px',
                          fontWeight: 800,
                          fontSize: 13,
                        }}
                      >
                        Confirm CABO!
                      </button>
                      <button onClick={() => setConfirmCabo(false)} style={iconBtnStyle}>
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={() => setConfirmCabo(true)}
                      style={{
                        background: 'linear-gradient(135deg, #f59e0b, #dc2626)',
                        color: '#fff',
                        border: 'none',
                        borderRadius: 11,
                        padding: '9px 16px',
                        fontWeight: 800,
                        fontSize: 13.5,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        boxShadow: '0 6px 18px rgba(220, 38, 38, 0.35)',
                      }}
                    >
                      <Sparkles size={15} /> CALL CABO!
                    </button>
                  )
                )}
              </div>
            </div>

            {/* Your Cards */}
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'center', padding: '4px 0' }}>
              {me?.hand.map((card, idx) => {
                const isSelected =
                  selectedOwnIndices.includes(idx) || swapOwnIndex === idx;
                const isPrivatelyRevealed =
                  state.privateReveal?.targetPlayerId === viewerId &&
                  state.privateReveal?.cardIndex === idx;

                return (
                  <CaboCard
                    key={card.id}
                    value={card.value}
                    revealed={card.revealed}
                    slotNumber={idx + 1}
                    size="lg"
                    selectable={canSelectOwn}
                    selected={isSelected}
                    highlighted={isPrivatelyRevealed}
                    onClick={() => handleOwnCardClick(idx)}
                  />
                );
              })}
            </div>
          </div>
        </main>

        {/* Right Sidebar: Activity Feed + Table Chat */}
        {showSidebar && (
          <aside
            style={{
              width: 290,
              background: 'rgba(4, 15, 11, 0.8)',
              borderLeft: '1px solid rgba(255,255,255,0.08)',
              display: 'flex',
              flexDirection: 'column',
              padding: 12,
              gap: 10,
            }}
          >
            <div style={{ fontSize: 12, fontWeight: 800, color: '#f6c453', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              Table Feed
            </div>
            <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5 }}>
              {state.logs.map((log) => (
                <div
                  key={log.id}
                  style={{
                    padding: '6px 9px',
                    borderRadius: 9,
                    background:
                      log.type === 'cabo'
                        ? 'rgba(220, 38, 38, 0.22)'
                        : log.type === 'power'
                          ? 'rgba(124, 58, 237, 0.22)'
                          : log.type === 'penalty'
                            ? 'rgba(217, 119, 6, 0.22)'
                            : 'rgba(255, 255, 255, 0.05)',
                    color: '#e2e8f0',
                    lineHeight: 1.4,
                  }}
                >
                  {log.text}
                </div>
              ))}
            </div>

            <div style={{ height: 1, background: 'rgba(255,255,255,0.1)' }} />

            <div style={{ fontSize: 12, fontWeight: 800, color: '#a7f3d0', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              Table Chat
            </div>

            <div style={{ height: 150, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12.5 }}>
              {chatMessages.length === 0 ? (
                <span style={{ color: 'rgba(255,255,255,0.35)', fontSize: 12 }}>No messages yet.</span>
              ) : (
                chatMessages.map((msg) => (
                  <div key={msg.id} style={{ lineHeight: 1.35 }}>
                    <strong style={{ color: '#f6c453' }}>{msg.playerName}: </strong>
                    <span>{msg.text}</span>
                  </div>
                ))
              )}
            </div>

            <div style={{ display: 'flex', gap: 4, justifyContent: 'space-between' }}>
              {QUICK_EMOJIS.map((em) => (
                <button
                  key={em}
                  onClick={() => onSendChat(em)}
                  style={{
                    flex: 1,
                    background: 'rgba(255,255,255,0.06)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    borderRadius: 8,
                    padding: '4px 0',
                    fontSize: 15,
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
                placeholder="Say something..."
                style={{
                  flex: 1,
                  background: 'rgba(0,0,0,0.4)',
                  border: '1px solid rgba(255,255,255,0.14)',
                  borderRadius: 9,
                  padding: '7px 10px',
                  color: '#fff',
                  fontSize: 12.5,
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
                  padding: '0 10px',
                  display: 'flex',
                  alignItems: 'center',
                }}
              >
                <Send size={14} />
              </button>
            </form>
          </aside>
        )}
      </div>
    </div>
  );
}

const pillTag = {
  background: 'rgba(255,255,255,0.08)',
  border: '1px solid rgba(255,255,255,0.12)',
  color: '#d1fae5',
  padding: '3px 10px',
  borderRadius: 99,
  fontSize: 12,
  fontWeight: 700,
};

const iconBtnStyle = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 5,
  background: 'rgba(255,255,255,0.08)',
  border: '1px solid rgba(255,255,255,0.14)',
  color: '#f8fafc',
  borderRadius: 9,
  padding: '6px 10px',
  fontSize: 12.5,
  fontWeight: 700,
};
