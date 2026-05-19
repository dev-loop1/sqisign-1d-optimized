import { useState } from 'react';
import { Cpu, Key, FileSignature, Wifi, ShieldCheck, ShieldAlert, Zap, Package } from 'lucide-react';
import { cyclesToMs, formatMs, formatCycles, formatBytes, combinedFootprint, networkXferMs } from '../../utils/metrics';

export default function MetricsCard({ scheme, networkKbps, backendResult }) {
  const [showLive, setShowLive] = useState(true);

  const latency = cyclesToMs(scheme.verifyCycles);
  const footprint = combinedFootprint(scheme);
  const netXfer = networkXferMs(scheme, networkKbps);

  const verifyResult = backendResult?.verifyResult;
  const hasLive = verifyResult?.measuredMs != null;
  const displayLatency = showLive && hasLive ? verifyResult.measuredMs : latency;
  const liveCyclesVal = verifyResult?.measuredCycles ?? (verifyResult?.measuredMs * 3e9 / 1000);
  const displayCycles = showLive && hasLive
    ? `${Math.round(liveCyclesVal).toLocaleString()}`
    : formatCycles(scheme.verifyCycles);

  const metrics = [
    {
      icon: <Cpu size={16} />,
      label: 'Verification Cycles',
      value: displayCycles,
      unit: showLive && hasLive ? 'measured' : 'cycles',
      color: scheme.accent,
    },
    {
      icon: <Zap size={16} />,
      label: 'Verification Latency',
      value: formatMs(displayLatency),
      unit: showLive && hasLive ? 'measured' : '@ 3 GHz',
      color: scheme.accent,
    },
    {
      icon: <Key size={16} />,
      label: 'Public Key Size',
      value: formatBytes(scheme.pkSize),
      color: 'var(--text-primary)',
    },
    {
      icon: <FileSignature size={16} />,
      label: 'Signature Size',
      value: formatBytes(scheme.sigSize),
      color: 'var(--text-primary)',
    },
    {
      icon: <Package size={16} />,
      label: 'Combined Footprint',
      value: formatBytes(footprint),
      unit: 'PK + Sig',
      color: footprint < 300 ? 'var(--text-success)' : footprint > 5000 ? 'var(--text-warning)' : 'var(--text-primary)',
    },
    {
      icon: <Wifi size={16} />,
      label: 'Network Xfer (IoT)',
      value: formatMs(netXfer),
      unit: `@ ${networkKbps >= 1000 ? `${networkKbps / 1000} Mbps` : `${networkKbps} kbps`}`,
      color: 'var(--text-primary)',
    },
    {
      icon: scheme.quantumSafe ? <ShieldCheck size={16} /> : <ShieldAlert size={16} />,
      label: 'Quantum Security',
      value: scheme.quantumSafe ? `NIST Level ${scheme.nistLevel}` : '⚠ BROKEN',
      color: scheme.quantumSafe ? 'var(--text-success)' : 'var(--text-danger)',
      isBadge: true,
    },
  ];

  return (
    <div style={{ marginBottom: 'var(--space-lg)', animation: 'fadeSlideIn 0.5s ease-out' }}>
      {/* Live/Reference toggle */}
      {hasLive && (
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '8px' }}>
          <button
            onClick={() => setShowLive(v => !v)}
            style={{
              fontFamily: 'var(--font-mono)', fontSize: '0.7rem',
              padding: '0.3rem 0.7rem',
              border: `1px solid ${showLive ? scheme.accent : 'var(--border-subtle)'}`,
              borderRadius: 'var(--radius-sm)',
              background: showLive ? `rgba(${scheme.accentRgb},0.1)` : 'transparent',
              color: showLive ? scheme.accent : 'var(--text-muted)',
              cursor: 'pointer', transition: 'all 150ms ease',
            }}
          >
            {showLive ? '⚡ Live Measured' : '📊 Reference'}
          </button>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 'var(--space-sm)' }}>
        {metrics.map((m, i) => (
          <div key={i} className="glass-panel" style={{
            padding: 'var(--space-md)',
            display: 'flex', flexDirection: 'column', gap: '6px',
            animation: 'fadeSlideIn 0.4s ease-out both',
            animationDelay: `${i * 50}ms`,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-xs)' }}>
              <span style={{ color: 'var(--text-muted)' }}>{m.icon}</span>
              <span className="data-label">{m.label}</span>
            </div>
            {m.isBadge ? (
              <span className={`tag ${scheme.quantumSafe ? 'tag-safe' : 'tag-broken'}`}
                style={{ fontSize: '0.8rem', padding: '0.3rem 0.6rem', alignSelf: 'flex-start' }}>
                {m.value}
              </span>
            ) : (
              <div>
                <span className="data-value" style={{ color: m.color }}>{m.value}</span>
                {m.unit && <span className="data-unit">{m.unit}</span>}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
