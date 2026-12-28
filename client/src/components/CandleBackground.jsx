import { memo } from 'react';

// Floating 3D glass candlesticks behind the app (signed-in screens only).
// Pure CSS transforms: no canvas, no per-frame JS. Hidden motion for "reduce motion" users.
// Fixed layout (no randomness) so it never jumps between renders. w/h = body size, k = colour.
const SPOTS = [
  { x: 7, y: 16, w: 26, h: 92, k: 'g', d: 0, t: 24 }, { x: 88, y: 12, w: 20, h: 70, k: 'p', d: 3, t: 28 },
  { x: 72, y: 42, w: 32, h: 120, k: 'v', d: 1.5, t: 32 }, { x: 22, y: 60, w: 18, h: 64, k: 'p', d: 5, t: 25 },
  { x: 95, y: 70, w: 28, h: 104, k: 'g', d: 2, t: 30 }, { x: 44, y: 84, w: 22, h: 76, k: 'v', d: 6, t: 26 },
  { x: 56, y: 14, w: 16, h: 54, k: 'g', d: 4, t: 22 }, { x: 5, y: 88, w: 30, h: 98, k: 'p', d: 7, t: 33 },
];
const LOW_POWER = typeof navigator !== 'undefined' && ((navigator.hardwareConcurrency || 8) <= 4 || window.innerWidth < 900);
const ACTIVE = LOW_POWER ? SPOTS.slice(0, 5) : SPOTS;

function CandleBackground() {
  return (
    <div className="bg3d" aria-hidden="true">
      {ACTIVE.map((p) => (
        <div key={`${p.x}-${p.y}`} className={`cb-float cb-${p.k}`} style={{ left: `${p.x}%`, top: `${p.y}%`, '--w': `${p.w}px`, '--h': `${p.h}px`, '--d': `-${p.d}s`, '--t': `${p.t}s` }}>
          <div className="cb-candle"><s /><i /><i /><i /><i /><b /><b /></div>
        </div>
      ))}
    </div>
  );
}

export default memo(CandleBackground);
