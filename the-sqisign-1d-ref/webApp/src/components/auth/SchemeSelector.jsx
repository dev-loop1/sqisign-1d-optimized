import { combinedFootprint, formatBytes } from '../../utils/metrics';

export default function SchemeSelector({ schemes, selectedId, onChange, disabled }) {
  return (
    <div>
      <label className="data-label" style={{ marginBottom: 'var(--space-sm)', display: 'block' }}>
        ▸ Select Signature Scheme
      </label>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {schemes.map((s) => {
          const isSelected = s.id === selectedId;
          return (
            <button
              key={s.id}
              disabled={disabled}
              onClick={() => onChange(s.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 'var(--space-sm)',
                padding: '0.6rem 0.85rem',
                borderRadius: 'var(--radius-sm)',
                border: isSelected
                  ? '1px solid var(--text-success)'
                  : '1px solid var(--border-subtle)',
                background: isSelected
                  ? 'rgba(52, 211, 153, 0.1)'
                  : 'var(--bg-deep)',
                cursor: disabled ? 'not-allowed' : 'pointer',
                transition: 'all 200ms ease',
                opacity: disabled ? 0.5 : 1,
                textAlign: 'left',
              }}
            >
              {/* Accent dot */}
              <span style={{
                width: 8, height: 8,
                borderRadius: '50%',
                background: isSelected ? 'var(--text-success)' : s.accent,
                flexShrink: 0,
              }} />

              {/* Name */}
              <span style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '0.8rem',
                fontWeight: isSelected ? 600 : 400,
                color: isSelected ? 'var(--text-success)' : 'var(--text-primary)',
                flex: 1,
              }}>
                {s.name}
              </span>

              {/* Category tag */}
              <span className={`tag ${s.quantumSafe ? 'tag-safe' : 'tag-classical'}`}>
                {s.quantumSafe ? 'PQC' : 'Classical'}
              </span>

              {/* Size badge */}
              <span style={{
                fontFamily: 'var(--font-mono)',
                fontSize: '0.65rem',
                color: 'var(--text-muted)',
                minWidth: '55px',
                textAlign: 'right',
              }}>
                {formatBytes(combinedFootprint(s))}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
