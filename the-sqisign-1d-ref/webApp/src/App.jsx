import { useState, useCallback } from 'react';
import Header from './components/Header';
import SchemeSelector from './components/auth/SchemeSelector';
import AuthTerminal from './components/auth/AuthTerminal';
import AuthAnimation from './components/auth/AuthAnimation';
import MetricsCard from './components/dashboard/MetricsCard';
import VerdictPanel from './components/dashboard/VerdictPanel';
import SqisignComparison from './components/dashboard/SqisignComparison';
import BenchmarkPanel from './components/dashboard/BenchmarkPanel';
import ExportPanel from './components/dashboard/ExportPanel';
import ScatterChart from './components/dashboard/charts/ScatterChart';
import NetworkBarChart from './components/dashboard/charts/NetworkBarChart';
import { SCHEMES, getScheme } from './data/schemes';
import { fullAuthFlow, verify } from './services/api';

function App() {
  const [selectedSchemeId, setSelectedSchemeId] = useState('sqisign-opt');
  const [authState, setAuthState] = useState('idle');
  const [networkKbps, setNetworkKbps] = useState(64);
  const [activeTab, setActiveTab] = useState('scatter');
  const [username, setUsername] = useState('');
  const [message, setMessage] = useState('');
  const [backendResult, setBackendResult] = useState(null);

  const selectedScheme = getScheme(selectedSchemeId);
  const isSqisign = selectedSchemeId === 'sqisign-opt' || selectedSchemeId === 'sqisign-ref';

  const handleSchemeChange = useCallback((id) => {
    setSelectedSchemeId(id);
    setAuthState('idle');
    setBackendResult(null);
  }, []);

  const handleAuthenticate = useCallback(async () => {
    if (!username.trim() || !message.trim()) return;
    setAuthState('authenticating');
    setBackendResult(null);

    const backendPromise = fullAuthFlow(selectedSchemeId, message);
    const animationPromise = new Promise(r => setTimeout(r, selectedScheme.animationDuration));
    const [result] = await Promise.all([backendPromise, animationPromise]);

    setBackendResult(result);
    setAuthState('success');
  }, [username, message, selectedScheme, selectedSchemeId]);

  const handleReset = useCallback(() => {
    setAuthState('idle');
    setBackendResult(null);
  }, []);

  const handleTamper = useCallback(async () => {
    if (!backendResult || !backendResult.signResult) return;
    setAuthState('authenticating');
    
    // Flip a character in the signature (change the first character)
    const originalSig = backendResult.signResult.signature;
    const firstChar = originalSig.charAt(0);
    const newChar = firstChar === '0' ? '1' : '0';
    const tamperedSig = newChar + originalSig.substring(1);
    
    // Call verify directly with the tampered signature
    const verifyResult = await verify(
      selectedSchemeId,
      backendResult.signResult.publicKey || backendResult.keygenResult.publicKey,
      message,
      tamperedSig
    );
    
    // Update the backend result with the new verify result (which should be invalid)
    setBackendResult(prev => ({
      ...prev,
      verifyResult
    }));
    setAuthState('success');
  }, [backendResult, message, selectedSchemeId]);

  const tabs = [
    { id: 'scatter', label: 'Efficiency Frontier' },
    { id: 'network', label: 'Network Sim' },
    ...(isSqisign ? [{ id: 'sqideep', label: '⚡ SQI Deep Dive' }] : []),
    { id: 'bench', label: 'Benchmark' },
  ];

  return (
    <>
      <div className="grid-bg" />
      <Header />
      <main className="app-layout">
        {/* ── Left Panel ── */}
        <section className="panel-auth">
          <SchemeSelector
            schemes={SCHEMES}
            selectedId={selectedSchemeId}
            onChange={handleSchemeChange}
            disabled={authState === 'authenticating'}
          />
          <AuthTerminal
            username={username}
            message={message}
            onUsernameChange={setUsername}
            onMessageChange={setMessage}
            onAuthenticate={handleAuthenticate}
            onReset={handleReset}
            onTamper={handleTamper}
            authState={authState}
            scheme={selectedScheme}
            backendResult={backendResult}
          />
        </section>

        {/* ── Right Panel ── */}
        <section className={`panel-dashboard ${authState === 'success' || authState === 'authenticating' ? 'visible' : 'hidden'}`}>
          {authState === 'authenticating' && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', minHeight: '300px' }}>
              <AuthAnimation scheme={selectedScheme} />
            </div>
          )}
          {authState === 'success' && (
            <>
              {/* Top action row */}
              <div style={{
                display: 'flex', justifyContent: 'flex-end',
                marginBottom: 'var(--space-sm)',
              }}>
                <ExportPanel scheme={selectedScheme} backendResult={backendResult} />
              </div>

              <MetricsCard
                scheme={selectedScheme}
                networkKbps={networkKbps}
                backendResult={backendResult}
              />

              {/* SQISign comparison always shown for SQI schemes */}
              {isSqisign && backendResult?.verifyResult && (
                <SqisignComparison
                  verifyResult={backendResult.verifyResult}
                  selectedVariant={selectedSchemeId === 'sqisign-opt' ? 'optimized' : 'reference'}
                />
              )}

              <VerdictPanel scheme={selectedScheme} />

              {/* Tab bar */}
              <div className="tab-bar">
                {tabs.map(t => (
                  <button
                    key={t.id}
                    className={`tab-btn ${activeTab === t.id ? 'active' : ''}`}
                    onClick={() => setActiveTab(t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {activeTab === 'scatter' && (
                <ScatterChart schemes={SCHEMES} selectedId={selectedSchemeId} />
              )}
              {activeTab === 'network' && (
                <NetworkBarChart
                  schemes={SCHEMES}
                  selectedId={selectedSchemeId}
                  networkKbps={networkKbps}
                  onNetworkChange={setNetworkKbps}
                />
              )}
              {activeTab === 'sqideep' && isSqisign && (
                <SqisignDeepDive selectedId={selectedSchemeId} />
              )}
              {activeTab === 'bench' && (
                <BenchmarkPanel scheme={selectedScheme} message={message} />
              )}
            </>
          )}
        </section>
      </main>
    </>
  );
}

/** SQISign Deep Dive tab — optimization progression chart */
function SqisignDeepDive({ selectedId }) {
  const steps = [
    { label: 'Baseline (C)',        cycles: 25_400_000 },
    { label: '+ Short Ladder',      cycles: 22_860_000 },
    { label: '+ Fp2 Assembly',      cycles: 20_160_000 },
    { label: '+ j-inv Precompute',  cycles: 19_710_000 },
    { label: '+ Batch Inversion',   cycles: 19_550_000 },
    { label: 'Final Optimized',     cycles:  7_743_078 },
  ];
  const max = steps[0].cycles;
  const isOpt = selectedId === 'sqisign-opt';

  return (
    <div className="chart-container">
      <div className="chart-title">⚡ SQISign-1D Optimization Progression</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '0 var(--space-sm)' }}>
        {steps.map((step, i) => {
          const pct = (step.cycles / max) * 100;
          const isLast = i === steps.length - 1;
          return (
            <div key={i}>
              <div style={{
                display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                marginBottom: '4px',
              }}>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: isLast ? 'var(--accent-isogeny)' : 'var(--text-secondary)' }}>
                  {step.label}
                </span>
                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.72rem', color: isLast ? 'var(--accent-isogeny)' : 'var(--text-muted)' }}>
                  {step.cycles.toLocaleString()} cycles
                </span>
              </div>
              <div style={{ background: 'var(--bg-deep)', borderRadius: '4px', height: '8px', overflow: 'hidden' }}>
                <div style={{
                  width: `${pct}%`,
                  height: '100%',
                  background: isLast
                    ? 'linear-gradient(90deg, var(--accent-isogeny), #67e8f9)'
                    : `rgba(34, 211, 238, ${0.2 + (i / steps.length) * 0.4})`,
                  borderRadius: '4px',
                  transition: 'width 0.6s ease',
                }} />
              </div>
            </div>
          );
        })}
        <div style={{
          marginTop: 'var(--space-sm)',
          fontFamily: 'var(--font-mono)', fontSize: '0.7rem',
          color: 'var(--text-muted)', textAlign: 'center',
        }}>
          Total speedup: <span style={{ color: 'var(--text-success)', fontWeight: 600 }}>3.28× faster</span>
          {' '}· Cycles saved: <span style={{ color: 'var(--accent-isogeny)' }}>~17.66M</span>
        </div>
      </div>
    </div>
  );
}

export default App;
