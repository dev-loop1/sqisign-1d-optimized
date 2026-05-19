import { useMemo } from 'react';
import { Radar } from 'react-chartjs-2';
import {
  Chart as ChartJS, RadialLinearScale, PointElement, LineElement, Filler, Tooltip, Legend
} from 'chart.js';
import { radarScores } from '../../../utils/metrics';

ChartJS.register(RadialLinearScale, PointElement, LineElement, Filler, Tooltip, Legend);

const RADAR_LABELS = [
  'Verify Speed',
  'Key Compactness',
  'Sig Compactness',
  'Quantum Resistance',
  'Standardization',
  'Simplicity',
];

export default function RadarChartPanel({ schemes, selectedId }) {
  const data = useMemo(() => ({
    labels: RADAR_LABELS,
    datasets: schemes.map((s) => {
      const scores = radarScores(s);
      const isSelected = s.id === selectedId;
      return {
        label: s.shortName,
        data: [
          scores.verifySpeed,
          scores.keyCompactness,
          scores.sigCompactness,
          scores.quantumResist,
          scores.standardization,
          scores.simplicity,
        ],
        backgroundColor: isSelected ? `${s.accent}30` : 'transparent',
        borderColor: isSelected ? s.accent : `${s.accent}40`,
        borderWidth: isSelected ? 2.5 : 1,
        pointBackgroundColor: isSelected ? s.accent : `${s.accent}50`,
        pointRadius: isSelected ? 4 : 2,
        pointHoverRadius: 6,
        fill: isSelected,
      };
    }),
  }), [schemes, selectedId]);

  const options = useMemo(() => ({
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: {
        position: 'bottom',
        labels: {
          color: '#94a3b8',
          font: { family: "'JetBrains Mono'", size: 10 },
          usePointStyle: true,
          padding: 12,
        },
      },
      tooltip: {
        backgroundColor: '#0c1022',
        borderColor: '#a78bfa40',
        borderWidth: 1,
        titleFont: { family: "'JetBrains Mono'", size: 12 },
        bodyFont: { family: "'JetBrains Mono'", size: 11 },
        titleColor: '#e2e8f0',
        bodyColor: '#94a3b8',
        padding: 12,
      },
    },
    scales: {
      r: {
        min: 0,
        max: 10,
        ticks: {
          stepSize: 2,
          color: '#64748b',
          font: { family: "'JetBrains Mono'", size: 9 },
          backdropColor: 'transparent',
        },
        grid: {
          color: 'rgba(255,255,255,0.06)',
        },
        angleLines: {
          color: 'rgba(255,255,255,0.06)',
        },
        pointLabels: {
          color: '#94a3b8',
          font: { family: "'Inter'", size: 11 },
        },
      },
    },
  }), []);

  return (
    <div className="chart-container">
      <div className="chart-title">
        🕸️ Resource Radar — Multi-Dimensional Comparison
      </div>
      <div style={{ height: '380px' }}>
        <Radar data={data} options={options} />
      </div>
    </div>
  );
}
