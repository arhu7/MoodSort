import { memo, useEffect, useId, useRef } from "react";
import { subscribeScroll } from "../lib/scrollMotion.js";

// MoodSort's own mark, in the Spotify style: a green disc with three sound
// waves cut out of it, so the page shows through the waves. Scrolling turns
// the waves like a wheel under your hand: they follow the scroll directly,
// then coast to a stop. Faster scrolling stretches each wave, one after
// another, like a ripple passing through them.
const ARCS = [
  { d: "M40 62 C56 50 70 50 84 60 S112 70 128 58", w: 12, stretch: 0.22 },
  { d: "M46 86 C60 76 72 76 84 85 S106 94 122 84", w: 10, stretch: 0.34 },
  { d: "M54 110 C64 103 74 103 84 109 S100 116 114 108", w: 8, stretch: 0.48 },
];

function Logo({ size = 40, className = "", label = "MoodSort", ripples = false }) {
  const ref = useRef(null);
  const maskId = useId();

  useEffect(() => {
    const node = ref.current;
    return subscribeScroll(({ spin, velocity, direction, progress }) => {
      node.style.setProperty("--spin", `${spin.toFixed(2)}deg`);
      node.style.setProperty("--v", velocity.toFixed(3));
      node.style.setProperty("--dir", direction);
      node.style.setProperty("--p", progress.toFixed(3));
    });
  }, []);

  return (
    <svg
      ref={ref}
      className={`logo ${className}`}
      width={size}
      height={size}
      viewBox="0 0 168 168"
      role="img"
      aria-label={label}
    >
      <defs>
        <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="168" height="168">
          <rect width="168" height="168" fill="#fff" />
          <g className="logo-arcs">
            {ARCS.map((arc, i) => (
              <path
                key={i}
                className="logo-arc"
                style={{ "--stretch": arc.stretch, "--i": i }}
                d={arc.d}
                stroke="#000"
                strokeWidth={arc.w}
                strokeLinecap="round"
                fill="none"
              />
            ))}
          </g>
        </mask>
      </defs>
      {ripples && [0, 1, 2].map((i) => (
        <circle key={i} className="logo-ripple" style={{ "--r": i }} cx="84" cy="84" r="80" />
      ))}
      <circle className="logo-glow" cx="84" cy="84" r="82" />
      <circle className="logo-disc" cx="84" cy="84" r="78" mask={`url(#${maskId})`} />
    </svg>
  );
}

export default memo(Logo);
