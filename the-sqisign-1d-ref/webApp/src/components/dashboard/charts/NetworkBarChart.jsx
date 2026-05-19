import { useMemo } from 'react';
import { Bar } from 'react-chartjs-2';
import {
  Chart as ChartJS, CategoryScale, LinearScale, BarElement, Tooltip, Legend
} from 'chart.js';
import { cyclesToMs, networkXferMs, NETWORK_PRESETS } from '../../../utils/metrics';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip, Legend);

export default function NetworkBarChart({ schemes, selectedId, networkKbps, onNetworkChange }) {
  const currentPreset = NETWORK_PRESETS.find(p => p.kbps === networkKbps) || NETWORK_PRESETS[0];

  const data = useMemo(() => ({
    labels: schemes.map(s => s.shortName),
    datasets: [
      {
        label: 'Verification Latency',
        data: schemes.map(s => cyclesToMs(s.verifyCycles)),
        backgroundColor: schemes.map(s => s.id === selectedId ? s.accent : `${s.accent}50`),
        borderColor: schemes.map(s => s.accent),
        borderWidth: 1,
        borderRadius: 4,
      },
      {
        label: 'Network Transfer',
        data: schemes.map(s => networkXferMs(s, networkKbps)),
        backgroundColor: schemes.map(s => s.id === selectedId ? `${s.accent}80` : `${s.accent}25`),
        borderColor: schemes.map(s => `${s.accent}60`),
        borderWidth: 1,
        borderRadius: 4,
      },
    ],
  }), [schemes, selectedId, networkKbps]);

  const options = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          color: '#94a3b8',
          font: { family: "'JetBrains Mono'", size: 11 },
          padding: 16,
        },
      },
      tooltip: {
        backgroundColor: '#000000',
        borderColor: '#22d3ee40',
        borderWidth: 1,
        titleFont: { family: "'JetBrains Mono'", size: 12 },
        bodyFont: { family: "'JetBrains Mono'", size: 11 },
        titleColor: '#e2e8f0',
        bodyColor: '#94a3b8',
        padding: 12,
        callbacks: {
          label: (ctx) => `${ctx.dataset.label}: ${ctx.parsed.y.toFixed(3)} ms`,
        },
      },
    },
    scales: {
      x: {
        stacked: true,
        grid: { display: false },
        ticks: {
          color: '#94a3b8',
          font: { family: "'JetBrains Mono'", size: 10 },
        },
      },
      y: {
        stacked: true,
        title: {
          display: true,
          text: 'Total Auth Time (ms)',
          color: '#94a3b8',
          font: { family: "'Inter'", size: 12 },
        },
        grid: { color: 'rgba(255,255,255,0.04)' },
        ticks: {
          color: '#64748b',
          font: { family: "'JetBrains Mono'", size: 10 },
        },
      },
    },
  }), []);

  const sliderIndex = NETWORK_PRESETS.findIndex(p => p.kbps === networkKbps);

  return (
    <div className="chart-container">
      <div className="chart-title">
        📡 Total Authentication Time by Network Speed
      </div>

      {/* Network Speed Slider */}
      <div className="slider-container">
        <span className="data-label" style={{ minWidth: '80px' }}>Network:</span>
        <input
          type="range"
          min={0}
          max={NETWORK_PRESETS.length - 1}
          step={1}
          value={sliderIndex >= 0 ? sliderIndex : 0}
          onChange={(e) => onNetworkChange(NETWORK_PRESETS[parseInt(e.target.value)].kbps)}
        />
        <span className="slider-label">
          {currentPreset.label} ({currentPreset.kbps >= 1000
            ? `${(currentPreset.kbps / 1000).toFixed(0)} Mbps`
            : `${currentPreset.kbps} kbps`})
        </span>
      </div>

      <div style={{ height: '300px' }}>
        <Bar data={data} options={options} />
      </div>
    </div>
  );
}
