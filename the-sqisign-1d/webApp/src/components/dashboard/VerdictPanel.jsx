import { Target, AlertTriangle, CheckCircle } from 'lucide-react';

export default function VerdictPanel({ scheme }) {
  return (
    <div className="glass-panel" style={{
      padding: 'var(--space-lg)',
      marginBottom: 'var(--space-lg)',
      animation: 'fadeSlideIn 0.5s ease-out 0.2s both',
    }}>
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 'var(--space-sm)',
        marginBottom: 'var(--space-md)',
        paddingBottom: 'var(--space-sm)',
        borderBottom: '1px solid var(--border-subtle)',
      }}>
        <Target size={16} color={scheme.accent} />
        <span style={{
          fontFamily: 'var(--font-sans)',
          fontSize: '0.9rem',
          fontWeight: 600,
          color: 'var(--text-primary)',
        }}>
          Verdict: <span style={{ color: scheme.accent }}>{scheme.name}</span>
        </span>
      </div>

      {/* Description */}
      <p style={{
        fontFamily: 'var(--font-sans)',
        fontSize: '0.82rem',
        color: 'var(--text-secondary)',
        lineHeight: 1.6,
        marginBottom: 'var(--space-md)',
      }}>
        {scheme.description}
      </p>

      {/* Strengths / Weaknesses */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
        <div>
          <div className="data-label" style={{ marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <CheckCircle size={12} color="var(--text-success)" /> Strengths
          </div>
          {scheme.strengths.map((s, i) => (
            <div key={i} style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '0.7rem',
              color: 'var(--text-secondary)',
              padding: '3px 0',
              borderLeft: '2px solid var(--text-success)',
              paddingLeft: '8px',
              marginBottom: '4px',
            }}>
              {s}
            </div>
          ))}
        </div>
        <div>
          <div className="data-label" style={{ marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <AlertTriangle size={12} color="var(--text-warning)" /> Weaknesses
          </div>
          {scheme.weaknesses.map((w, i) => (
            <div key={i} style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '0.7rem',
              color: 'var(--text-secondary)',
              padding: '3px 0',
              borderLeft: '2px solid var(--text-warning)',
              paddingLeft: '8px',
              marginBottom: '4px',
            }}>
              {w}
            </div>
          ))}
        </div>
      </div>

      {/* Best For tags */}
      <div style={{ marginTop: 'var(--space-md)' }}>
        <span className="data-label" style={{ marginRight: 'var(--space-sm)' }}>Best For:</span>
        {scheme.bestFor.map((tag, i) => (
          <span key={i} className="tag" style={{
            background: `rgba(${scheme.accentRgb}, 0.12)`,
            color: scheme.accent,
            border: `1px solid rgba(${scheme.accentRgb}, 0.25)`,
            marginRight: '6px',
            marginTop: '4px',
            display: 'inline-block',
          }}>
            {tag}
          </span>
        ))}
      </div>
    </div>
  );
}
