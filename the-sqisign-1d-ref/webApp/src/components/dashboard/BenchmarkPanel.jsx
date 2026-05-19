import { useState } from 'react';
import { Play, BarChart2 } from 'lucide-react';
import { runBench } from '../../services/api';

export default function BenchmarkPanel({ scheme, message }) {
  const [iterations, setIterations] = useState(10);
  const [result, setResult] = useState(null);
  const [running, setRunning] = useState(false);

  const handleRun = async () => {
    setRunning(true);
    setResult(null);
    const data = await runBench(scheme.id, message || 'QuantumGuard benchmark', iterations);
    setResult(data);
    setRunning(false);
  };

  const fmt = (v) => (v != null ? v.toFixed(4) : '—');

  return (
    <div className="glass-panel" style={{
      padding: 'var(--space-lg)',
      marginBottom: 'var(--space-lg)',
      animation: 'fadeSlideIn 0.4s ease-out both',
    }}>
      {/* Header */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 'var(--space-sm)',
        marginBottom: 'var(--space-md)',
        paddingBottom: 'var(--space-sm)',
        borderBottom: '1px solid var(--border-subtle)',
      }}>
        <BarChart2 size={16} color={scheme.accent} />
        <span style={{ fontFamily: 'var(--font-sans)', fontSize: '0.9rem', fontWeight: 600 }}>
          Multi-Iteration Benchmark
        </span>
      </div>

      {/* Controls */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-md)', marginBottom: 'var(--space-md)' }}>
        <label className="data-label">Iterations:</label>
        <input
          type="range" min={3} max={50} step={1} value={iterations}
          onChange={(e) => setIterations(parseInt(e.target.value))}
          style={{ flex: 1, accentColor: scheme.accent }}
        />
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: scheme.accent, minWidth: '30px' }}>
          {iterations}
        </span>
        <button
          className="cyber-btn"
          onClick={handleRun}
          disabled={running}
          style={{
            fontSize: '0.75rem', padding: '0.45rem 0.9rem',
            borderColor: scheme.accent, color: scheme.accent,
          }}
        >
          <Play size={12} style={{ marginRight: '4px', verticalAlign: 'middle' }} />
          {running ? 'Running…' : 'Run'}
        </button>
      </div>

      {/* Results */}
      {result?.stats && (
        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '6px',
          animation: 'fadeSlideIn 0.3s ease-out',
        }}>
          {[
            { label: 'Min', value: fmt(result.stats.min) },
            { label: 'Median', value: fmt(result.stats.median) },
            { label: 'Mean', value: fmt(result.stats.mean) },
            { label: 'Max', value: fmt(result.stats.max) },
            { label: 'StdDev', value: fmt(result.stats.stddev) },
          ].map((s) => (
            <div key={s.label} style={{
              background: 'var(--bg-deep)', borderRadius: 'var(--radius-sm)',
              padding: '0.5rem', textAlign: 'center',
            }}>
              <div className="data-label">{s.label}</div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.85rem', color: scheme.accent }}>
                {s.value}
              </div>
              <div className="data-unit">ms</div>
            </div>
          ))}
        </div>
      )}
      {!result && !running && (
        <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.7rem', color: 'var(--text-muted)', textAlign: 'center' }}>
          Run the benchmark to see timing statistics
        </div>
      )}
      {running && (
        <div style={{
          fontFamily: 'var(--font-mono)', fontSize: '0.7rem',
          color: scheme.accent, textAlign: 'center',
          animation: 'pulseGlow 1s ease-in-out infinite',
        }}>
          ◈ Computing {iterations} iterations…
        </div>
      )}
    </div>
  );
}
