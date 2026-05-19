import { useEffect, useRef } from 'react';

/** Isogeny graph: nodes lighting up along a path */
function drawIsogeny(ctx, w, h, progress, accent) {
  const nodes = 12;
  const cols = 4, rows = 3;
  const gapX = w / (cols + 1), gapY = h / (rows + 1);
  const path = [0, 1, 5, 9, 10, 6, 7, 11, 8, 4, 3, 2];

  ctx.clearRect(0, 0, w, h);

  // Draw edges
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1];
    const x1 = (a % cols + 1) * gapX, y1 = (Math.floor(a / cols) + 1) * gapY;
    const x2 = (b % cols + 1) * gapX, y2 = (Math.floor(b / cols) + 1) * gapY;
    const lit = i / path.length < progress;
    ctx.beginPath();
    ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
    ctx.strokeStyle = lit ? accent : 'rgba(255,255,255,0.08)';
    ctx.lineWidth = lit ? 2.5 : 1;

    ctx.stroke();
  }

  // Draw nodes
  for (let i = 0; i < nodes; i++) {
    const x = (i % cols + 1) * gapX, y = (Math.floor(i / cols) + 1) * gapY;
    const idx = path.indexOf(i);
    const lit = idx >= 0 && idx / path.length < progress;
    ctx.beginPath();
    ctx.arc(x, y, lit ? 6 : 4, 0, Math.PI * 2);
    ctx.fillStyle = lit ? accent : 'rgba(255,255,255,0.15)';

    ctx.fill();
  }
}

/** Lattice grid: dots morphing */
function drawLattice(ctx, w, h, progress, accent) {
  ctx.clearRect(0, 0, w, h);
  const cols = 10, rows = 6;
  const gapX = w / (cols + 1), gapY = h / (rows + 1);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const idx = r * cols + c;
      const total = rows * cols;
      const lit = idx / total < progress;
      const shift = lit ? Math.sin(progress * Math.PI * 2 + idx) * 4 : 0;
      const x = (c + 1) * gapX + shift;
      const y = (r + 1) * gapY + shift;
      ctx.beginPath();
      ctx.arc(x, y, lit ? 4 : 2.5, 0, Math.PI * 2);
      ctx.fillStyle = lit ? accent : 'rgba(255,255,255,0.1)';

      ctx.fill();
    }
  }
}

/** Merkle tree: building from leaves to root */
function drawMerkle(ctx, w, h, progress, accent) {
  ctx.clearRect(0, 0, w, h);
  const levels = 4;
  const totalNodes = (1 << levels) - 1;
  const litCount = Math.floor(progress * totalNodes);

  // Bottom-up ordering
  const order = [];
  for (let lvl = levels - 1; lvl >= 0; lvl--) {
    const count = 1 << lvl;
    for (let i = 0; i < count; i++) order.push({ lvl, i, count });
  }

  order.forEach((node, idx) => {
    const lit = idx < litCount;
    const x = (node.i + 0.5) * (w / node.count);
    const y = (node.lvl + 0.5) * (h / levels);
    ctx.beginPath();
    ctx.arc(x, y, lit ? 5 : 3, 0, Math.PI * 2);
    ctx.fillStyle = lit ? accent : 'rgba(255,255,255,0.1)';

    ctx.fill();

    // Draw edge to parent
    if (node.lvl > 0) {
      const px = (Math.floor(node.i / 2) + 0.5) * (w / (node.count / 2));
      const py = (node.lvl - 0.5) * (h / levels);
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(px, py);
      ctx.strokeStyle = lit ? `${accent}80` : 'rgba(255,255,255,0.05)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  });
}

/** ECC: point tracing an elliptic curve arc */
function drawECC(ctx, w, h, progress, accent) {
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2, cy = h / 2;

  // Draw curve
  ctx.beginPath();
  for (let t = 0; t <= Math.PI * 2; t += 0.02) {
    const x = cx + Math.cos(t) * (w * 0.35);
    const y = cy + Math.sin(t * 2) * (h * 0.3);
    t === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Tracing point
  const t = progress * Math.PI * 2;
  const px = cx + Math.cos(t) * (w * 0.35);
  const py = cy + Math.sin(t * 2) * (h * 0.3);

  // Trail
  ctx.beginPath();
  for (let s = 0; s <= t; s += 0.02) {
    const x = cx + Math.cos(s) * (w * 0.35);
    const y = cy + Math.sin(s * 2) * (h * 0.3);
    s === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Point
  ctx.beginPath();
  ctx.arc(px, py, 6, 0, Math.PI * 2);
  ctx.fillStyle = accent;
  ctx.fill();
}

/** Classical: modular arithmetic sine wave */
function drawClassical(ctx, w, h, progress, accent) {
  ctx.clearRect(0, 0, w, h);

  // Background wave
  ctx.beginPath();
  for (let x = 0; x < w; x++) {
    const y = h / 2 + Math.sin(x * 0.03) * (h * 0.25);
    x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.06)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Lit portion
  const endX = progress * w;
  ctx.beginPath();
  for (let x = 0; x < endX; x++) {
    const y = h / 2 + Math.sin(x * 0.03) * (h * 0.25);
    x === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

const DRAW_MAP = {
  isogeny: drawIsogeny,
  lattice: drawLattice,
  merkle: drawMerkle,
  ecc: drawECC,
  classical: drawClassical,
};

export default function AuthAnimation({ scheme }) {
  const canvasRef = useRef(null);
  const animRef = useRef(null);
  const startRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const drawFn = DRAW_MAP[scheme.animationType] || drawClassical;

    const animate = (timestamp) => {
      if (!startRef.current) startRef.current = timestamp;
      const elapsed = timestamp - startRef.current;
      const progress = Math.min(elapsed / scheme.animationDuration, 1);

      drawFn(ctx, canvas.width, canvas.height, progress, scheme.accent);

      if (progress < 1) {
        animRef.current = requestAnimationFrame(animate);
      }
    };

    startRef.current = null;
    animRef.current = requestAnimationFrame(animate);

    return () => {
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
  }, [scheme]);

  return (
    <div className="glass-panel" style={{ padding: 'var(--space-md)', overflow: 'hidden' }}>
      <div className="data-label" style={{ marginBottom: 'var(--space-sm)', textAlign: 'center' }}>
        {scheme.animationType === 'isogeny' && '◈ Computing Isogeny Walk'}
        {scheme.animationType === 'lattice' && '◈ Lattice Basis Reduction'}
        {scheme.animationType === 'merkle' && '◈ Merkle Tree Verification'}
        {scheme.animationType === 'ecc' && '◈ Elliptic Curve Point Multiplication'}
        {scheme.animationType === 'classical' && '◈ EdDSA Scalar Multiplication'}
      </div>
      <canvas
        ref={canvasRef}
        width={400}
        height={160}
        style={{ width: '100%', height: '160px', display: 'block' }}
      />
    </div>
  );
}
