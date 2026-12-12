import React from 'react';
import { ArrowLeftRight, Crown, Eye, Search, Sparkles } from 'lucide-react';

export function getCardMeta(value) {
  if (value === 0) {
    return {
      accent: '#0d9488',
      bg: 'linear-gradient(155deg, #f0fdfa 0%, #ccfbf1 100%)',
      badgeBg: '#0f766e',
      label: 'ZERO',
      Icon: Sparkles,
    };
  }
  if (value >= 1 && value <= 3) {
    return {
      accent: '#059669',
      bg: 'linear-gradient(155deg, #ffffff 0%, #ecfdf5 100%)',
      badgeBg: '#059669',
      label: 'LOW',
      Icon: null,
    };
  }
  if (value >= 4 && value <= 6) {
    return {
      accent: '#d97706',
      bg: 'linear-gradient(155deg, #ffffff 0%, #fffbeb 100%)',
      badgeBg: '#d97706',
      label: null,
      Icon: null,
    };
  }
  if (value === 7 || value === 8) {
    return {
      accent: '#7c3aed',
      bg: 'linear-gradient(155deg, #ffffff 0%, #f3e8ff 100%)',
      badgeBg: '#7c3aed',
      label: 'PEEK',
      Icon: Eye,
    };
  }
  if (value === 9 || value === 10) {
    return {
      accent: '#c026d3',
      bg: 'linear-gradient(155deg, #ffffff 0%, #fae8ff 100%)',
      badgeBg: '#c026d3',
      label: 'SPY',
      Icon: Search,
    };
  }
  if (value === 11 || value === 12) {
    return {
      accent: '#dc2626',
      bg: 'linear-gradient(155deg, #ffffff 0%, #fee2e2 100%)',
      badgeBg: '#dc2626',
      label: 'SWAP',
      Icon: ArrowLeftRight,
    };
  }
  // 13
  return {
    accent: '#991b1b',
    bg: 'linear-gradient(155deg, #fef2f2 0%, #fecaca 100%)',
    badgeBg: '#7f1d1d',
    label: 'KING',
    Icon: Crown,
  };
}

const SIZE_MAP = {
  xs: { width: 52, height: 74, font: 20, corner: 10, label: 8 },
  sm: { width: 64, height: 92, font: 24, corner: 11, label: 9 },
  md: { width: 84, height: 120, font: 32, corner: 12, label: 10 },
  lg: { width: 102, height: 146, font: 40, corner: 13, label: 11 },
};

export default function CaboCard({
  value = null,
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

  if (!revealed || value === null || value === undefined) {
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
            gap: 4,
          }}
        >
          <span
            className="font-display"
            style={{
              fontSize: Math.max(11, dims.corner + 1),
              letterSpacing: '0.14em',
              color: '#f6c453',
              fontWeight: 900,
            }}
          >
            CABO
          </span>
          {slotNumber !== null && (
            <span
              style={{
                fontSize: dims.corner - 1,
                color: 'rgba(248, 250, 252, 0.65)',
                background: 'rgba(0,0,0,0.35)',
                padding: '1px 6px',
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
              bottom: 5,
              zIndex: 2,
              fontSize: 9,
              fontWeight: 800,
              background: '#f6c453',
              color: '#111827',
              padding: '1px 6px',
              borderRadius: 99,
            }}
          >
            {badgeText}
          </span>
        )}
      </button>
    );
  }

  const meta = getCardMeta(value);
  const Icon = meta.Icon;

  return (
    <button
      type="button"
      disabled={!selectable && !onClick}
      onClick={onClick}
      style={{
        width: dims.width,
        height: dims.height,
        background: meta.bg,
        borderColor: selected ? '#f6c453' : highlighted ? '#34d399' : 'rgba(15,23,42,0.16)',
        cursor: selectable ? 'pointer' : 'default',
        padding: 0,
      }}
      className={`cabo-card cabo-card-face ${selectable ? 'selectable' : ''} ${selected ? 'selected' : ''}`}
    >
      {/* Top-left corner */}
      <span
        style={{
          position: 'absolute',
          top: 5,
          left: 7,
          fontSize: dims.corner,
          fontWeight: 800,
          color: meta.accent,
          lineHeight: 1,
        }}
      >
        {value}
      </span>

      {/* Bottom-right corner */}
      <span
        style={{
          position: 'absolute',
          bottom: 5,
          right: 7,
          fontSize: dims.corner,
          fontWeight: 800,
          color: meta.accent,
          lineHeight: 1,
          transform: 'rotate(180deg)',
        }}
      >
        {value}
      </span>

      {/* Center Value */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 3 }}>
        <span
          className="font-display"
          style={{
            fontSize: dims.font,
            fontWeight: 900,
            color: meta.accent,
            lineHeight: 1,
          }}
        >
          {value}
        </span>

        {meta.label && (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 3,
              background: meta.badgeBg,
              color: '#fff',
              fontSize: dims.label,
              fontWeight: 800,
              padding: '2px 6px',
              borderRadius: 99,
              letterSpacing: '0.05em',
            }}
          >
            {Icon && <Icon size={dims.label + 1} strokeWidth={2.5} />}
            {meta.label}
          </span>
        )}
      </div>

      {badgeText && (
        <span
          style={{
            position: 'absolute',
            top: -8,
            right: -6,
            fontSize: 9,
            fontWeight: 800,
            background: '#f6c453',
            color: '#111827',
            padding: '2px 6px',
            borderRadius: 99,
            boxShadow: '0 2px 6px rgba(0,0,0,0.3)',
          }}
        >
          {badgeText}
        </span>
      )}
    </button>
  );
}
