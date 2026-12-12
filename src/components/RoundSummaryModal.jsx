import React from 'react';
import { Award, CheckCircle2, Flame, RotateCcw, Trophy } from 'lucide-react';
import CaboCard from './CaboCard';

export default function RoundSummaryModal({
  state,
  onReadyNextRound,
  onPlayAgain,
  onLeave,
}) {
  const summary = state.roundSummary;
  if (!summary) return null;

  const isHost = state.hostId === state.viewerId;
  const me = state.players.find((p) => p.id === state.viewerId);
  const sortedResults = [...summary.results].sort((a, b) => a.newScore - b.newScore);
  const waitingOn = state.players.filter((p) => !p.ready).map((p) => p.name);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 80,
        background: 'rgba(2, 12, 9, 0.84)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 12,
      }}
    >
      <div
        className="animate-in"
        style={{
          width: '100%',
          maxWidth: 740,
          maxHeight: '90dvh',
          overflowY: 'auto',
          background: 'linear-gradient(165deg, #103227 0%, #091d16 100%)',
          border: '1px solid rgba(246, 196, 83, 0.45)',
          borderRadius: 22,
          padding: 20,
          boxShadow: '0 28px 70px rgba(0,0,0,0.65)',
        }}
      >
        <div style={{ textAlign: 'center', marginBottom: 14 }}>
          {summary.gameOver ? (
            <>
              <div style={{ display: 'inline-flex', padding: 10, borderRadius: 99, background: 'rgba(246,196,83,0.16)', marginBottom: 6 }}>
                <Trophy size={28} color="#f6c453" />
              </div>
              <h2 className="font-display" style={{ margin: 0, fontSize: 26, color: '#f6c453' }}>
                Game Over!
              </h2>
              <p style={{ margin: '4px 0 0', color: '#a7f3d0', fontWeight: 600 }}>
                Winner:{' '}
                {summary.results
                  .filter((r) => summary.winners.includes(r.playerId))
                  .map((r) => r.name)
                  .join(' & ')}
              </p>
            </>
          ) : (
            <>
              <h2 className="font-display" style={{ margin: 0, fontSize: 24, color: '#f6c453' }}>
                Round {summary.round} Complete
              </h2>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: '#a7f3d0' }}>
                Limit: {state.settings.scoreLimit} pts · Lowest total wins
              </p>
            </>
          )}
        </div>

        <div style={{ display: 'grid', gap: 10, marginBottom: 16 }}>
          {sortedResults.map((res, rank) => {
            const isWinner = summary.gameOver && summary.winners.includes(res.playerId);
            const isCaboCaller = summary.caboCallerId === res.playerId;
            const pct = Math.min(100, Math.max(0, Math.round((res.newScore / state.settings.scoreLimit) * 100)));

            return (
              <div
                key={res.playerId}
                style={{
                  background: isWinner ? 'rgba(246, 196, 83, 0.14)' : 'rgba(0, 0, 0, 0.28)',
                  border: isWinner
                    ? '1.5px solid #f6c453'
                    : '1px solid rgba(255, 255, 255, 0.1)',
                  borderRadius: 14,
                  padding: 12,
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                    <span
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: 99,
                        background: rank === 0 ? '#f6c453' : 'rgba(255,255,255,0.1)',
                        color: rank === 0 ? '#111827' : '#e2e8f0',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 800,
                        fontSize: 12,
                      }}
                    >
                      {rank + 1}
                    </span>
                    <strong style={{ fontSize: 15 }}>
                      {res.name} {res.playerId === state.viewerId ? '(You)' : ''}
                    </strong>

                    {isCaboCaller && res.caboSuccess && (
                      <span style={pillStyle('#059669')}>
                        <Award size={12} /> CABO Won (0)
                      </span>
                    )}
                    {isCaboCaller && res.caboPenaltyApplied && (
                      <span style={pillStyle('#dc2626')}>
                        CABO Failed (+{state.settings.caboPenalty})
                      </span>
                    )}
                    {res.kamikaze && (
                      <span style={pillStyle('#d97706')}>
                        <Flame size={12} /> KAMIKAZE!
                      </span>
                    )}
                    {res.resetTo50 && (
                      <span style={pillStyle('#0284c7')}>
                        <RotateCcw size={12} /> 100 → 50
                      </span>
                    )}
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <span style={{ fontSize: 12.5, color: '#94a3b8', marginRight: 8 }}>
                      Hand: {res.handSum} · Round: {res.roundPoints >= 0 ? `+${res.roundPoints}` : res.roundPoints}
                    </span>
                    <span style={{ fontSize: 16.5, fontWeight: 800, color: '#f6c453' }}>
                      {res.newScore} pts
                    </span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
                  {res.hand.length === 0 ? (
                    <span style={{ fontSize: 12, color: '#6ee7b7', fontWeight: 700 }}>Empty hand (0 pts)</span>
                  ) : (
                    res.hand.map((card) => (
                      <CaboCard
                        key={card.id}
                        rank={card.rank}
                        suit={card.suit}
                        revealed
                        size="xs"
                      />
                    ))
                  )}
                </div>

                <div style={{ height: 5, borderRadius: 99, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${pct}%`,
                      height: '100%',
                      background: res.newScore > state.settings.scoreLimit ? '#ef4444' : '#34d399',
                      transition: 'width 0.4s ease',
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <button
            onClick={onLeave}
            style={{
              background: 'rgba(255,255,255,0.08)',
              border: '1px solid rgba(255,255,255,0.14)',
              color: '#e2e8f0',
              borderRadius: 12,
              padding: '10px 15px',
              fontWeight: 600,
            }}
          >
            Leave Table
          </button>

          {summary.gameOver ? (
            isHost ? (
              <button onClick={onPlayAgain} style={primaryBtnStyle}>
                Play New Match
              </button>
            ) : (
              <span style={{ color: '#a7f3d0', fontSize: 13.5, fontWeight: 600 }}>
                Waiting for host to start a new match...
              </span>
            )
          ) : me?.ready ? (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#34d399', fontWeight: 700, fontSize: 13.5 }}>
              <CheckCircle2 size={17} /> Ready! Waiting on: {waitingOn.join(', ')}
            </span>
          ) : (
            <button onClick={onReadyNextRound} style={primaryBtnStyle}>
              Ready for Round {summary.round + 1}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

const pillStyle = (bg) => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  background: bg,
  color: '#fff',
  fontSize: 11,
  fontWeight: 700,
  padding: '2px 7px',
  borderRadius: 99,
});

const primaryBtnStyle = {
  background: 'linear-gradient(135deg, #f6c453 0%, #eab308 100%)',
  color: '#111827',
  border: 'none',
  borderRadius: 12,
  padding: '11px 20px',
  fontWeight: 800,
  fontSize: 14.5,
  boxShadow: '0 8px 20px rgba(234, 179, 8, 0.3)',
};
