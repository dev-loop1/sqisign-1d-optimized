import { Shield } from 'lucide-react';

export default function Header() {
  return (
    <header style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '0 var(--space-xl)',
      height: '60px',
      borderBottom: '1px solid var(--border-subtle)',
      background: 'var(--bg-glass)',
      backdropFilter: 'blur(12px)',
      position: 'relative',
      zIndex: 10,
    }}>
      {/* Logo */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: 'var(--space-sm)',
      }}>
        <Shield size={22} color="var(--accent-isogeny)" />
        <span style={{
          fontFamily: 'var(--font-mono)',
          fontWeight: 700,
          fontSize: '1.1rem',
          color: 'var(--text-primary)',
          letterSpacing: '0.04em',
        }}>
          Quantum<span style={{ color: 'var(--accent-isogeny)' }}>Guard</span>
        </span>
        <span className="tag tag-safe" style={{ marginLeft: '0.5rem' }}>PQC Demo</span>
      </div>
    </header>
  );
}
