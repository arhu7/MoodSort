import { memo } from "react";

// Pure CSS bars: every bar has its own duration and delay, so the pattern
// never visibly repeats. No JavaScript runs while it animates.
function Equalizer({ bars = 5, className = "" }) {
  return (
    <span className={`eq ${className}`} aria-hidden="true">
      {Array.from({ length: bars }, (_, i) => (
        <i key={i} style={{ "--d": `${0.7 + ((i * 37) % 9) / 10}s`, "--delay": `${-((i * 53) % 11) / 10}s` }} />
      ))}
    </span>
  );
}

export default memo(Equalizer);
