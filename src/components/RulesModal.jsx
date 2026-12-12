import React from 'react';
import { ArrowLeftRight, Eye, Search, Sparkles, Trophy, X, Zap } from 'lucide-react';

export default function RulesModal({ onClose, settings }) {
  const limit = settings?.scoreLimit ?? 100;
  const penalty = settings?.caboPenalty ?? 10;

  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 90,
        background: 'rgba(2, 12, 9, 0.8)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 14,
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="animate-in"
        style={{
          width: '100%',
          maxWidth: 660,
          maxHeight: '88dvh',
          overflowY: 'auto',
          background: '#0d261e',
          border: '1px solid rgba(246, 196, 83, 0.35)',
          borderRadius: 20,
          padding: 20,
          boxShadow: '0 24px 60px rgba(0,0,0,0.6)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles color="#f6c453" size={20} />
            <h2 className="font-display" style={{ margin: 0, fontSize: 22, color: '#f6c453' }}>
              How to Play CABO (Real Deck)
            </h2>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'rgba(255,255,255,0.08)',
              border: 'none',
              borderRadius: 10,
              padding: 7,
              color: '#e2e8f0',
              display: 'flex',
            }}
          >
            <X size={18} />
          </button>
        </div>

        <div style={{ display: 'grid', gap: 12, fontSize: 13.5, lineHeight: 1.5, color: '#d1fae5' }}>
          <section style={boxStyle}>
            <strong style={{ color: '#f6c453' }}>Card Values (52-Card Deck — No 1):</strong>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: 8, marginTop: 8 }}>
              <div style={valPill}><strong>Red King (K♥ K♦)</strong>: -1 pt</div>
              <div style={valPill}><strong>Ace (A)</strong>: 0 pts</div>
              <div style={valPill}><strong>2 – 10</strong>: Face value</div>
              <div style={valPill}><strong>Jack (J)</strong>: 11 pts</div>
              <div style={valPill}><strong>Queen (Q)</strong>: 12 pts</div>
              <div style={valPill}><strong>Black King (K♠ K♣)</strong>: 13 pts</div>
            </div>
            <div style={{ marginTop: 8, fontSize: 12.5, opacity: 0.9 }}>
              Goal: Keep the <strong>lowest total score</strong>. Game ends when anyone passes <strong>{limit} pts</strong>.
            </div>
          </section>

          <section style={boxStyle}>
            <strong style={{ color: '#f6c453' }}>Round Start &amp; Turns:</strong>
            <ul style={{ margin: '6px 0 0', paddingLeft: 18, display: 'grid', gap: 5 }}>
              <li>Each player gets 4 face-down cards and peeks at <strong>2 of them</strong> once.</li>
              <li><strong>Draw from Deck:</strong> Discard it (activates power if 7–Q) OR swap it with 1 card (or 2+ matching cards) in your hand.</li>
              <li><strong>Take Discard:</strong> Swap the top discard card with 1 of your face-down cards.</li>
              <li><strong>Call CABO:</strong> At the start of your turn when you think you have the lowest score. Everyone else gets 1 final turn!</li>
            </ul>
          </section>

          <section style={boxStyle}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, color: '#f6c453' }}>
              <Zap size={15} /> Snap / Throw Same Value Card (Anytime!)
            </div>
            <div style={{ marginTop: 4 }}>
              Whenever <strong>anyone (even you!)</strong> throws a card onto the Discard Pile, tap <strong>Snap Match</strong> and tap a card in your hand with the <strong>same point value</strong> to immediately throw it onto Discard and shrink your hand!
              <br />
              <span style={{ color: '#fca5a5', fontSize: 12.5 }}>
                Careful: Throwing the wrong value gives you a <strong>+1 penalty card</strong>!
              </span>
            </div>
          </section>

          <section style={boxStyle}>
            <strong style={{ color: '#f6c453' }}>Special Action Cards</strong>{' '}
            <span style={{ fontSize: 12, opacity: 0.8 }}>(Triggered when drawn from Deck &amp; discarded)</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(155px, 1fr))', gap: 8, marginTop: 8 }}>
              <div style={powerCardStyle('#7c3aed')}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 800, color: '#c4b5fd' }}>
                  <Eye size={15} /> 7 &amp; 8 — PEEK
                </div>
                <div style={{ fontSize: 12, marginTop: 3 }}>Look secretly at 1 of your own cards.</div>
              </div>
              <div style={powerCardStyle('#c026d3')}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 800, color: '#f0abfc' }}>
                  <Search size={15} /> 9 &amp; 10 — SPY
                </div>
                <div style={{ fontSize: 12, marginTop: 3 }}>Look secretly at 1 opponent&apos;s card.</div>
              </div>
              <div style={powerCardStyle('#ea580c')}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontWeight: 800, color: '#fdba74' }}>
                  <ArrowLeftRight size={15} /> J &amp; Q — SWAP
                </div>
                <div style={{ fontSize: 12, marginTop: 3 }}>Blindly swap 1 of yours with 1 opponent&apos;s card.</div>
              </div>
            </div>
          </section>

          <section style={boxStyle}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 800, color: '#f6c453', marginBottom: 4 }}>
              <Trophy size={15} /> Scoring
            </div>
            <ul style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 4 }}>
              <li><strong>CABO Won:</strong> 0 pts if you have the lowest (or tied-lowest) hand.</li>
              <li><strong>CABO Failed:</strong> Your hand sum + <strong>{penalty} penalty pts</strong>.</li>
              {settings?.resetOnExact100 !== false && (
                <li><strong>Exact 100 Reset:</strong> Hitting exactly 100 total points resets you to <strong>50</strong>.</li>
              )}
              {settings?.kamikazeEnabled !== false && (
                <li><strong>Kamikaze:</strong> Two Qs + two Black Ks = 0 pts for you, +50 for everyone else.</li>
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
  padding: 12,
};

const valPill = {
  background: 'rgba(255,255,255,0.06)',
  borderRadius: 8,
  padding: '5px 8px',
  fontSize: 12,
};

const powerCardStyle = (color) => ({
  background: 'rgba(255,255,255,0.04)',
  border: `1px solid ${color}66`,
  borderRadius: 10,
  padding: 9,
});
