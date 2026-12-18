import { memo, useEffect, useRef, useState } from "react";
import { COLOURS } from "../lib/api.js";

const W = 640, H = 360;
const PLOT = { left: 56, right: 18, top: 18, bottom: 42 };

function scales([x0, x1, y0, y1]) {
  const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
  const width = W - PLOT.left - PLOT.right;
  const height = H - PLOT.top - PLOT.bottom;
  return [
    (x) => PLOT.left + (clamp(x, x0, x1) - x0) / (x1 - x0) * width,
    (y) => H - PLOT.bottom - (clamp(y, y0, y1) - y0) / (y1 - y0) * height,
  ];
}

function MoodMap({ backdrop, result }) {
  const canvas = useRef(null);
  const [activePoint, setActivePoint] = useState(null);
  const [focusedPoint, setFocusedPoint] = useState(0);
  const [sx, sy] = scales(backdrop.bounds);
  const points = result.moods.flatMap((mood) =>
    mood.tracks.map((track, i) => ({
      key: `${mood.cluster}-${track.id || i}`,
      track,
      mood: mood.name,
      cluster: mood.cluster,
    })),
  );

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
      <svg viewBox={`0 0 ${W} ${H}`} role="group" aria-label="Playlist scatter plot. Use the arrow keys to move between songs.">
        <g className="map-axes" aria-hidden="true">
          <line x1={PLOT.left} y1={PLOT.top} x2={PLOT.left} y2={H - PLOT.bottom} />
          <line x1={PLOT.left} y1={H - PLOT.bottom} x2={W - PLOT.right} y2={H - PLOT.bottom} />
        </g>
        {points.map(({ key, track, mood, cluster }, index) => {
          const label = `${track.name}, ${track.artists}, mood: ${mood}`;
          return (
          <circle
            key={key}
            className="map-point"
            cx={sx(track.x).toFixed(1)}
            cy={sy(track.y).toFixed(1)}
            r="4.2"
            fill={COLOURS[cluster]}
            role="img"
            aria-label={label}
            aria-describedby={activePoint?.key === key ? "mood-map-tooltip" : undefined}
            tabIndex={focusedPoint === index ? 0 : -1}
            onMouseEnter={() => setActivePoint({ key, track, mood })}
            onMouseLeave={(event) => {
              if (!event.currentTarget.matches(":focus")) setActivePoint(null);
            }}
            onFocus={() => {
              setFocusedPoint(index);
              setActivePoint({ key, track, mood });
            }}
            onBlur={(event) => {
              if (!event.currentTarget.matches(":hover")) setActivePoint(null);
            }}
            onKeyDown={(event) => {
              const nextByKey = {
                ArrowRight: index + 1,
                ArrowDown: index + 1,
                ArrowLeft: index - 1,
                ArrowUp: index - 1,
                Home: 0,
                End: points.length - 1,
              };
              if (!(event.key in nextByKey)) return;
              event.preventDefault();
              const next = Math.max(0, Math.min(points.length - 1, nextByKey[event.key]));
              event.currentTarget.ownerSVGElement.querySelectorAll(".map-point")[next]?.focus();
            }}
          />
          );
        })}
      </svg>
      <span className="map-axis-label map-axis-x">PC 1</span>
      <span className="map-axis-label map-axis-y">PC 2</span>
      <div
        id="mood-map-tooltip"
        className={`map-tooltip${activePoint ? " visible" : ""}`}
        role="tooltip"
        aria-hidden={!activePoint}
      >
        {activePoint && (
          <>
            <strong>{activePoint.track.name}</strong>
            <span>{activePoint.track.artists}</span>
            <span>Mood: {activePoint.mood}</span>
          </>
        )}
      </div>
    </div>
  );
}

export default memo(MoodMap);
