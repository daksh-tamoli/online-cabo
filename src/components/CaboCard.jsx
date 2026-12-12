import React from 'react';
import { ArrowLeftRight, Crown, Eye, Search, Shield } from 'lucide-react';

export function getRankPower(rank) {
  if (rank === '7' || rank === '8') return { label: 'PEEK', color: '#7c3aed', Icon: Eye };
  if (rank === '9' || rank === '10') return { label: 'SPY', color: '#c026d3', Icon: Search };
  if (rank === 'J' || rank === 'Q') return { label: 'SWAP', color: '#ea580c', Icon: ArrowLeftRight };
  return null;
}

const SIZE_MAP = {
  xs: { width: 46, height: 66, centerFont: 18, suitFont: 13, corner: 9, label: 7.5 },
  sm: { width: 54, height: 78, centerFont: 21, suitFont: 15, corner: 10, label: 8 },
  md: { width: 74, height: 106, centerFont: 28, suitFont: 20, corner: 11.5, label: 9 },
  lg: { width: 84, height: 120, centerFont: 32, suitFont: 22, corner: 12.5, label: 9.5 },
};

export default function CaboCard({
  rank = null,
  suit = null,
  revealed = false,
  slotNumber = null,
  size = 'md',
  selectable = false,
  selected = false,
  highlighted = false,
  onClick,
  badgeText = null,
}) {
  const dims = SIZE_MAP[size] || SIZE_MAP.md;

  if (!revealed || !rank || !suit) {
    return (
      <button
        type="button"
        disabled={!selectable && !onClick}
        onClick={onClick}
        style={{
          width: dims.width,
          height: dims.height,
          borderColor: selected
            ? '#f6c453'
            : highlighted
              ? '#34d399'
              : 'rgba(246, 196, 83, 0.42)',
          cursor: selectable ? 'pointer' : 'default',
          padding: 0,
        }}
        className={`cabo-card cabo-card-back ${selectable ? 'selectable' : ''} ${selected ? 'selected' : ''}`}
      >
        <div
          style={{
            position: 'relative',
            zIndex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 3,
          }}
        >
          <span
            className="font-display"
            style={{
              fontSize: Math.max(9.5, dims.corner),
              letterSpacing: '0.12em',
              color: '#f6c453',
              fontWeight: 900,
            }}
          >
            CABO
          </span>
          {slotNumber !== null && (
            <span
              style={{
                fontSize: Math.max(8.5, dims.corner - 2),
                color: 'rgba(248, 250, 252, 0.72)',
                background: 'rgba(0,0,0,0.4)',
                padding: '1px 5px',
                borderRadius: 99,
                fontWeight: 700,
              }}
            >
              #{slotNumber}
            </span>
          )}
        </div>
        {badgeText && (
          <span
            style={{
              position: 'absolute',
              bottom: 4,
              zIndex: 2,
              fontSize: 8.5,
              fontWeight: 800,
              background: '#f6c453',
              color: '#111827',
              padding: '1px 5px',
              borderRadius: 99,
            }}
          >
            {badgeText}
          </span>
        )}
      </button>
    );
  }

  const isRed = suit === '♥' || suit === '♦';
  const ink = isRed ? '#dc2626' : '#0f172a';
  const power = getRankPower(rank);
  const PowerIcon = power?.Icon;
  const isCourt = rank === 'J' || rank === 'Q' || rank === 'K';

  return (
    <button
      type="button"
      disabled={!selectable && !onClick}
      onClick={onClick}
      style={{
        width: dims.width,
        height: dims.height,
        background: isRed
          ? 'linear-gradient(160deg, #ffffff 0%, #fff5f5 100%)'
          : 'linear-gradient(160deg, #ffffff 0%, #f8fafc 100%)',
        borderColor: selected ? '#f6c453' : highlighted ? '#34d399' : 'rgba(15,23,42,0.18)',
        cursor: selectable ? 'pointer' : 'default',
        padding: 0,
      }}
      className={`cabo-card cabo-card-face ${selectable ? 'selectable' : ''} ${selected ? 'selected' : ''}`}
    >
      {/* Top-left corner */}
      <div
        style={{
          position: 'absolute',
          top: 4,
          left: 5,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          lineHeight: 0.95,
          color: ink,
        }}
      >
        <span style={{ fontSize: dims.corner, fontWeight: 900 }}>{rank}</span>
        <span style={{ fontSize: dims.corner - 1 }}>{suit}</span>
      </div>

      {/* Bottom-right corner */}
      <div
        style={{
          position: 'absolute',
          bottom: 4,
          right: 5,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          lineHeight: 0.95,
          color: ink,
          transform: 'rotate(180deg)',
        }}
      >
        <span style={{ fontSize: dims.corner, fontWeight: 900 }}>{rank}</span>
        <span style={{ fontSize: dims.corner - 1 }}>{suit}</span>
      </div>

      {/* Center real playing card face */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
        {isCourt ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              border: `1.5px solid ${isRed ? 'rgba(220,38,38,0.28)' : 'rgba(15,23,42,0.22)'}`,
              background: isRed ? 'rgba(220,38,38,0.06)' : 'rgba(15,23,42,0.04)',
              borderRadius: 8,
              padding: size === 'xs' || size === 'sm' ? '2px 6px' : '4px 9px',
            }}
          >
            {rank === 'K' ? (
              <Crown size={dims.suitFont - 2} color={ink} strokeWidth={2.3} />
            ) : (
              <Shield size={dims.suitFont - 3} color={ink} strokeWidth={2.2} />
            )}
            <span
              className="font-display"
              style={{
                fontSize: dims.centerFont * 0.72,
                fontWeight: 900,
                color: ink,
                lineHeight: 1,
              }}
            >
              {rank}
            </span>
          </div>
        ) : rank === 'A' ? (
          <span
            style={{
              fontSize: dims.centerFont * 1.1,
              color: ink,
              lineHeight: 1,
            }}
          >
            {suit}
          </span>
        ) : (
          <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <span
              className="font-display"
              style={{
                fontSize: dims.centerFont * 0.85,
                fontWeight: 900,
                color: ink,
                lineHeight: 1,
              }}
            >
              {rank}
            </span>
            <span style={{ fontSize: dims.suitFont * 0.9, color: ink, lineHeight: 1 }}>
              {suit}
            </span>
          </div>
        )}

        {power && (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 2,
              background: power.color,
              color: '#fff',
              fontSize: dims.label,
              fontWeight: 800,
              padding: '1.5px 5px',
              borderRadius: 99,
              letterSpacing: '0.04em',
            }}
          >
            {PowerIcon && <PowerIcon size={dims.label + 0.5} strokeWidth={2.5} />}
            {power.label}
          </span>
        )}
      </div>

      {badgeText && (
        <span
          style={{
            position: 'absolute',
            top: -7,
            right: -5,
            fontSize: 8.5,
            fontWeight: 800,
            background: '#f6c453',
            color: '#111827',
            padding: '1.5px 5px',
            borderRadius: 99,
            boxShadow: '0 2px 6px rgba(0,0,0,0.35)',
          }}
        >
          {badgeText}
        </span>
      )}
    </button>
  );
}
