import { useMemo } from 'react';
import { Scatter } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  LinearScale,
  LogarithmicScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
} from 'chart.js';
import { cyclesToMs, combinedFootprint } from '../../../utils/metrics';

ChartJS.register(LinearScale, LogarithmicScale, PointElement, LineElement, Tooltip, Legend);

export default function ScatterChart({ schemes, selectedId }) {
  const data = useMemo(() => ({
    datasets: schemes.map((s) => ({
      label: s.shortName,
      data: [{
        x: cyclesToMs(s.verifyCycles),
        y: combinedFootprint(s),
      }],
      backgroundColor: s.id === selectedId ? s.accent : `${s.accent}60`,
      borderColor: s.accent,
      borderWidth: s.id === selectedId ? 2 : 1,
      pointRadius: s.id === selectedId ? 10 : 6,
      pointHoverRadius: 12,
      pointStyle: s.id === selectedId ? 'rectRot' : 'circle',
    })),
  }), [schemes, selectedId]);

  const options = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        display: true,
        position: 'bottom',
        labels: {
          color: '#94a3b8',
          font: { family: "'JetBrains Mono'", size: 11 },
          usePointStyle: true,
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
          label: (ctx) => {
            const s = schemes[ctx.datasetIndex];
            return [
              `${s.name}`,
              `Verify: ${ctx.parsed.x.toFixed(3)} ms`,
              `Size: ${ctx.parsed.y} B`,
            ];
          },
        },
      },
    },
    scales: {
      x: {
        type: 'logarithmic',
        title: {
          display: true,
          text: 'Verification Time (ms, log scale)',
          color: '#94a3b8',
          font: { family: "'Inter'", size: 12 },
        },
        grid: { color: 'rgba(255,255,255,0.04)' },
        ticks: {
          color: '#64748b',
          font: { family: "'JetBrains Mono'", size: 10 },
        },
      },
      y: {
        type: 'logarithmic',
        title: {
          display: true,
          text: 'Combined PK + Sig Size (Bytes, log scale)',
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
  }), [schemes]);

  return (
    <div className="chart-container">
      <div className="chart-title">
        📊 Efficiency Frontier — Verification Time vs. Signature+Key Size
      </div>
      <div style={{ height: '340px' }}>
        <Scatter data={data} options={options} />
      </div>
    </div>
  );
}
