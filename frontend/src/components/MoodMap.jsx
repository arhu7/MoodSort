import { memo, useEffect, useRef } from "react";
import { COLOURS } from "../lib/api.js";

const W = 640, H = 360, PAD = 18;

function scales([x0, x1, y0, y1]) {
  const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
  return [
    (x) => PAD + (clamp(x, x0, x1) - x0) / (x1 - x0) * (W - 2 * PAD),
    (y) => H - PAD - (clamp(y, y0, y1) - y0) / (y1 - y0) * (H - 2 * PAD),
  ];
}

// The 1,500-point catalogue backdrop is painted once onto a canvas; only the
// playlist's own songs are SVG nodes, so each keeps a hover title.
function MoodMap({ backdrop, result }) {
  const canvas = useRef(null);
  const [sx, sy] = scales(backdrop.bounds);

  useEffect(() => {
    const node = canvas.current;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    node.width = W * dpr;
    node.height = H * dpr;
    const ctx = node.getContext("2d");
    ctx.scale(dpr, dpr);
    ctx.globalAlpha = 0.22;
    for (const [x, y, cluster] of backdrop.points) {
      ctx.fillStyle = COLOURS[cluster];
      ctx.beginPath();
      ctx.arc(sx(x), sy(y), 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [backdrop]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="map">
      <canvas ref={canvas} aria-hidden="true" />
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Cluster map of the playlist">
        {result.moods.map((mood) => mood.tracks.map((t, i) => (
          <circle
            key={`${mood.cluster}-${t.id || i}`}
            cx={sx(t.x).toFixed(1)}
            cy={sy(t.y).toFixed(1)}
            r="4.2"
            fill={COLOURS[mood.cluster]}
          >
            <title>{`${t.name} – ${t.artists} (${mood.name})`}</title>
          </circle>
        )))}
      </svg>
    </div>
  );
}

export default memo(MoodMap);
