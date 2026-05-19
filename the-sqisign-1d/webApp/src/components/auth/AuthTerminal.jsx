import { Lock, RotateCcw, CheckCircle2, XCircle } from 'lucide-react';

export default function AuthTerminal({
  username, message, onUsernameChange, onMessageChange,
  onAuthenticate, onReset, onTamper, authState, scheme, backendResult
}) {
  return (
    <div className="glass-panel" style={{ padding: 'var(--space-lg)' }}>
      {/* Terminal header bar */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 'var(--space-sm)',
        marginBottom: 'var(--space-lg)', paddingBottom: 'var(--space-sm)',
        borderBottom: '1px solid var(--border-subtle)',
      }}>
        <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#f87171' }} />
        <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#fb923c' }} />
        <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#34d399' }} />
        <span style={{
          fontFamily: 'var(--font-mono)', fontSize: '0.7rem',
        }}>
          quantumguard:~
        </span>
      </div>

      {authState === 'success' ? (
        /* ── Result State ── */
        <div style={{
          textAlign: 'center', padding: 'var(--space-xl) 0',
          animation: 'fadeSlideIn 0.4s ease-out',
        }}>
          {backendResult?.verifyResult?.valid === false ? (
            <>
              <XCircle
                size={48}
                color="#f87171"
                style={{ animation: 'pulseGlow 1.5s ease-out infinite', marginBottom: 'var(--space-md)' }}
              />
              <div style={{
                fontFamily: 'var(--font-mono)', fontSize: '1rem',
                fontWeight: 600, color: '#f87171',
                marginBottom: 'var(--space-sm)',
              }}>
                Authentication Failed ✗
              </div>
            </>
          ) : (
            <>
              <CheckCircle2
                size={48}
                color="var(--text-success)"
                style={{ animation: 'successPulse 1.5s ease-out', marginBottom: 'var(--space-md)' }}
              />
              <div style={{
                fontFamily: 'var(--font-mono)', fontSize: '1rem',
                fontWeight: 600, color: 'var(--text-success)',
                marginBottom: 'var(--space-sm)',
              }}>
                Authentication Successful ✓
              </div>
            </>
          )}
          <div style={{
            fontFamily: 'var(--font-mono)', fontSize: '0.75rem',
            color: 'var(--text-secondary)', marginBottom: 'var(--space-lg)',
          }}>
            Verified via <span style={{ color: scheme.accent }}>{scheme.name}</span>
          </div>
          {backendResult?.verifyResult && (
            <div style={{
              fontFamily: 'var(--font-mono)', fontSize: '0.65rem',
              color: 'var(--text-muted)', marginBottom: 'var(--space-md)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
            }}>
              <span style={{
                width: 6, height: 6, borderRadius: '50%',
                background: backendResult.verifyResult.backend === 'kat-vector'
                  ? 'var(--accent-isogeny)'
                  : backendResult.verifyResult.backend === 'native-crypto'
                    ? 'var(--text-success)'
                    : 'var(--text-muted)',
                display: 'inline-block',
              }} />
              {backendResult.verifyResult.backend === 'kat-vector' && 'KAT Vector Verified'}
              {backendResult.verifyResult.backend === 'native-crypto' && 'Real Crypto Verified'}
              {backendResult.verifyResult.backend === 'simulated' && 'Simulated'}
            </div>
          )}
          {!backendResult && (
            <div style={{
              fontFamily: 'var(--font-mono)', fontSize: '0.65rem',
              color: 'var(--text-muted)', marginBottom: 'var(--space-md)',
            }}>
              ⚡ Frontend-only mode (no backend)
            </div>
          )}
          <button className="cyber-btn" onClick={onReset} style={{ fontSize: '0.75rem', padding: '0.5rem 1.25rem', marginRight: '0.5rem' }}>
            <RotateCcw size={14} style={{ marginRight: '0.4rem', verticalAlign: 'middle' }} />
            Run Again
          </button>
          {scheme.type === 'sqisign' && backendResult?.verifyResult?.valid && (
            <button className="cyber-btn" onClick={onTamper} style={{ fontSize: '0.75rem', padding: '0.5rem 1.25rem', borderColor: '#f87171', color: '#f87171' }}>
              <Lock size={14} style={{ marginRight: '0.4rem', verticalAlign: 'middle' }} />
              Tamper & Re-verify
            </button>
          )}
        </div>
      ) : (
        /* ── Form State ── */
        <>
          <div style={{ marginBottom: 'var(--space-md)' }}>
            <label className="data-label" style={{ marginBottom: '4px', display: 'block' }}>
              $ username
            </label>
            <input
              className="terminal-input"
              type="text"
              placeholder="satoshi_nakamoto"
              value={username}
              onChange={(e) => onUsernameChange(e.target.value)}
              disabled={authState === 'authenticating'}
            />
          </div>

          <div style={{ marginBottom: 'var(--space-lg)' }}>
            <label className="data-label" style={{ marginBottom: '4px', display: 'block' }}>
              $ message
            </label>
            <input
              className="terminal-input"
              type="text"
              placeholder="The quick brown fox..."
              value={message}
              onChange={(e) => onMessageChange(e.target.value)}
              disabled={authState === 'authenticating'}
            />
          </div>

          <button
            className="cyber-btn"
            onClick={onAuthenticate}
            disabled={authState === 'authenticating' || !username.trim() || !message.trim()}
            style={{ width: '100%' }}
          >
            <Lock size={14} style={{ marginRight: '0.5rem', verticalAlign: 'middle' }} />
            {authState === 'authenticating' ? 'Verifying...' : 'Authenticate →'}
          </button>

          {authState === 'authenticating' && (
            <div style={{
              fontFamily: 'var(--font-mono)', fontSize: '0.7rem',
              color: scheme.accent, marginTop: 'var(--space-sm)', textAlign: 'center',
              animation: 'pulseGlow 1.5s ease-in-out infinite',
            }}>
              Computing {scheme.shortName} verification...
            </div>
          )}
        </>
      )}
    </div>
  );
}
