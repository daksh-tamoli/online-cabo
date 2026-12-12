import React from 'react';
import { ArrowLeftRight, Eye, Search, Sparkles, Trophy, X } from 'lucide-react';

export default function RulesModal({ onClose, settings }) {
  const limit = settings?.scoreLimit ?? 100;
  const penalty = settings?.caboPenalty ?? 10;

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80,
        background: 'rgba(2, 12, 9, 0.78)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-in"
        style={{
          width: '100%',
          maxWidth: 660,
          maxHeight: '88vh',
          overflowY: 'auto',
          background: '#0d261e',
          border: '1px solid rgba(246, 196, 83, 0.35)',
          borderRadius: 20,
          padding: 24,
          boxShadow: '0 24px 60px rgba(0,0,0,0.6)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Sparkles color="#f6c453" size={22} />
            <h2 className="font-display" style={{ margin: 0, fontSize: 24, color: '#f6c453' }}>
              How to Play CABO
            </h2>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'rgba(255,255,255,0.08)',
              border: 'none',
              borderRadius: 10,
              padding: 8,
              color: '#e2e8f0',
              display: 'flex',
            }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'grid', gap: 14, fontSize: 14, lineHeight: 1.55, color: '#d1fae5' }}>
          <section style={boxStyle}>
            <strong style={{ color: '#f6c453' }}>Goal:</strong> End the game with the <strong>lowest total score</strong>.
            The deck has 52 cards valued <strong>0 to 13</strong> (two 0s, four of 1–12, two 13s).
            When any player passes <strong>{limit} points</strong>, the game ends!
          </section>

          <section style={boxStyle}>
            <strong style={{ color: '#f6c453' }}>Round Start (Initial Peek):</strong> Each player is dealt 4 face-down cards.
            Peek at <strong>2 of your own cards</strong>, memorize them, then click Ready!
          </section>

          <section style={boxStyle}>
            <strong style={{ color: '#f6c453' }}>On Your Turn, Choose ONE:</strong>
            <ul style={{ margin: '8px 0 0', paddingLeft: 18, display: 'grid', gap: 6 }}>
              <li>
                <strong>Draw from Deck:</strong> Look at it secretly, then either <strong>Discard</strong> it (triggering its power if it is 7–12) OR <strong>Swap</strong> it with 1 card in your hand.
              </li>
              <li>
                <strong>Multi-Discard Swap (Matching):</strong> When swapping with a card drawn from the Deck, you can select <strong>2+ cards in your hand</strong> if you believe they have the <em>exact same value</em>! If they match, all of them are discarded and your hand shrinks. If they don&apos;t match, you get a <strong>+1 penalty card</strong>!
              </li>
              <li>
                <strong>Take from Discard:</strong> Take the visible top discard card and swap it with 1 of your face-down cards (no special power triggers).
              </li>
              <li>
                <strong>Call CABO:</strong> Instead of drawing, call CABO when you think you have the lowest hand! Every other player gets <strong>1 final turn</strong>, then all cards are revealed.
              </li>
            </ul>
          </section>

          <section style={boxStyle}>
            <strong style={{ color: '#f6c453' }}>Special Action Cards</strong>{' '}
            <span style={{ fontSize: 12, opacity: 0.8 }}>(Only trigger when drawn from Deck &amp; immediately discarded)</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10, marginTop: 10 }}>
              <div style={powerCardStyle('#7c3aed')}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, color: '#c4b5fd' }}>
                  <Eye size={16} /> 7 &amp; 8 — PEEK
                </div>
                <div style={{ fontSize: 12.5, marginTop: 4 }}>Look secretly at 1 of your own cards.</div>
              </div>
              <div style={powerCardStyle('#c026d3')}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, color: '#f0abfc' }}>
                  <Search size={16} /> 9 &amp; 10 — SPY
                </div>
                <div style={{ fontSize: 12.5, marginTop: 4 }}>Look secretly at 1 opponent&apos;s card.</div>
              </div>
              <div style={powerCardStyle('#dc2626')}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, color: '#fca5a5' }}>
                  <ArrowLeftRight size={16} /> 11 &amp; 12 — SWAP
                </div>
                <div style={{ fontSize: 12.5, marginTop: 4 }}>Blindly swap 1 of your cards with 1 opponent&apos;s card.</div>
              </div>
            </div>
          </section>

          <section style={boxStyle}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, color: '#f6c453', marginBottom: 4 }}>
              <Trophy size={16} /> Scoring &amp; Bonuses
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 4 }}>
              <li>
                <strong>CABO Success:</strong> If the caller has the lowest (or tied-lowest) hand, they score <strong>0 points</strong>!
              </li>
              <li>
                <strong>CABO Failed:</strong> If someone else has a strictly lower hand, the caller scores their hand + <strong>{penalty} penalty points</strong>.
              </li>
              {settings?.resetOnExact100 !== false && (
                <li>
                  <strong>Exact 100 Reset:</strong> Hitting <em>exactly 100</em> total points resets your score back to <strong>50</strong>!
                </li>
              )}
              {settings?.kamikazeEnabled !== false && (
                <li>
                  <strong>Kamikaze:</strong> Finishing a round with <strong>two 12s &amp; two 13s</strong> gives you <strong>0 pts</strong> and every other player <strong>+50 pts</strong>!
                </li>
              )}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

const boxStyle = {
  background: 'rgba(0, 0, 0, 0.25)',
  border: '1px solid rgba(255, 255, 255, 0.08)',
  borderRadius: 14,
  padding: 14,
};

const powerCardStyle = (color) => ({
  background: 'rgba(255,255,255,0.04)',
  border: `1px solid ${color}66`,
  borderRadius: 10,
  padding: 10,
});
