import { useState } from 'react';
import { Download, Check, Copy } from 'lucide-react';
import { getExport } from '../../services/api';

export default function ExportPanel({ scheme, backendResult, benchmarkData }) {
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(false);

  const buildLocalExport = () => ({
    exportedAt: new Date().toISOString(),
    selectedScheme: scheme.id,
    schemeName: scheme.name,
    verificationCycles: scheme.verifyCycles,
    verificationMs: (scheme.verifyCycles / 3e9) * 1000,
    publicKeyBytes: scheme.pkSize,
    signatureBytes: scheme.sigSize,
    combinedBytes: scheme.pkSize + scheme.sigSize,
    quantumSafe: scheme.quantumSafe,
    nistLevel: scheme.nistLevel,
    backendVerification: backendResult?.verifyResult ?? null,
    note: 'QuantumGuard — SQISign-1D Optimization Project',
  });

  const handleCopy = async () => {
    setLoading(true);
    // Try backend first for full comparison data
    const full = await getExport();
    let payload = full
      ? { ...full, currentScheme: buildLocalExport() }
      : buildLocalExport();

    // Dynamically patch the comparison with live metrics to avoid stale hardcoded backend data
    if (full && backendResult?.verifyResult?.measuredCycles && scheme.id.startsWith('sqisign')) {
      const liveCycles = backendResult.verifyResult.measuredCycles;
      const refCycles = benchmarkData?.reference?.verifyCycles || 21748588;
      payload.sqisignComparison.optimized.verifyCycles = liveCycles;
      payload.sqisignComparison.optimized.verifyMs = (liveCycles / 3e9) * 1000;
      payload.sqisignComparison.speedupFactor = Number((refCycles / liveCycles).toFixed(2));
    }

    await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
    setLoading(false);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <button
      onClick={handleCopy}
      disabled={loading}
      style={{
        display: 'flex', alignItems: 'center', gap: '6px',
        fontFamily: 'var(--font-mono)', fontSize: '0.72rem',
        fontWeight: 500, padding: '0.45rem 0.9rem',
        border: `1px solid ${copied ? 'var(--text-success)' : 'var(--border-subtle)'}`,
        borderRadius: 'var(--radius-sm)',
        background: copied ? 'rgba(52,211,153,0.1)' : 'var(--bg-glass)',
        color: copied ? 'var(--text-success)' : 'var(--text-secondary)',
        cursor: loading ? 'wait' : 'pointer',
        transition: 'all 200ms ease',
      }}
    >
      {copied
        ? <><Check size={13} /> Copied!</>
        : loading
        ? <><Download size={13} /> Loading…</>
        : <><Copy size={13} /> Export Metrics JSON</>}
    </button>
  );
}
