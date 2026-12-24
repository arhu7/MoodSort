import { memo } from "react";

// Original abstract cover art, drawn in SVG so the gallery loads no images.
// Each one hints at its collection's mood, not at any real artwork.
const ART = {
  // a desert sunset with layered ridges
  folk: (
    <>
      <defs>
        <linearGradient id="folk-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a0f1f" />
          <stop offset="0.45" stopColor="#8d2a2f" />
          <stop offset="0.8" stopColor="#e0773a" />
          <stop offset="1" stopColor="#f6c271" />
        </linearGradient>
      </defs>
      <rect width="200" height="200" fill="url(#folk-sky)" />
      <circle className="cv-sun" cx="128" cy="118" r="30" fill="#ffd89a" opacity="0.9" />
      <path className="cv-far" d="M0 128 L30 112 L52 120 L84 98 L118 124 L150 104 L200 122 V200 H0Z" fill="#5c1e2b" />
      <path className="cv-mid" d="M0 150 L40 134 L70 146 L110 128 L146 150 L180 138 L200 146 V200 H0Z" fill="#3a1220" />
      <path d="M0 174 Q60 160 110 172 T200 168 V200 H0Z" fill="#1d0a12" />
    </>
  ),
  // a towering wall under a burning sky
  electronic: (
    <>
      <defs>
        <linearGradient id="electronic-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0d1a24" />
          <stop offset="0.6" stopColor="#3b4b57" />
          <stop offset="1" stopColor="#a3342f" />
        </linearGradient>
        <pattern id="electronic-brick" width="20" height="10" patternUnits="userSpaceOnUse">
          <rect width="20" height="10" fill="#6b6560" />
          <path d="M0 0H20M0 5H20M10 0V5M0 5V10M20 5V10" stroke="#4c4743" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width="200" height="200" fill="url(#electronic-sky)" />
      <g className="cv-embers" fill="#ff7a45">
        <circle cx="30" cy="150" r="1.6" /><circle cx="70" cy="170" r="1.2" /><circle cx="150" cy="160" r="1.8" />
        <circle cx="110" cy="182" r="1.3" /><circle cx="176" cy="176" r="1.1" />
      </g>
      <rect x="0" y="60" width="200" height="140" fill="url(#electronic-brick)" opacity="0.92" />
      <rect x="0" y="54" width="200" height="8" fill="#3a3633" />
      <rect x="0" y="60" width="200" height="140" fill="url(#electronic-sky)" opacity="0.35" />
    </>
  ),
  // grey static with a red slash
  rock: (
    <>
      <defs>
        <linearGradient id="rock-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2b2b2b" />
          <stop offset="1" stopColor="#0c0c0c" />
        </linearGradient>
      </defs>
      <rect width="200" height="200" fill="url(#rock-bg)" />
      <g className="cv-glitch" fill="#d9d9d9" opacity="0.14">
        {[18, 34, 52, 77, 96, 121, 140, 163, 181].map((y, i) => (
          <rect key={y} x={(i * 37) % 60} y={y} width={80 + ((i * 53) % 110)} height={i % 3 ? 2 : 5} />
        ))}
      </g>
      <path d="M-10 150 L210 40 L210 70 L-10 180Z" fill="#c4232f" opacity="0.88" />
      <path d="M-10 160 L210 50" stroke="#ff5a5f" strokeWidth="1.5" opacity="0.7" />
    </>
  ),
  // neon green ink spreading in black water
  jazz: (
    <>
      <rect width="200" height="200" fill="#070807" />
      <g className="cv-ink" fill="none" stroke="#7dff3a" strokeLinecap="round">
        <path d="M20 120 C60 60 100 170 140 100 S190 80 200 110" strokeWidth="7" opacity="0.95" />
        <path d="M0 150 C50 110 90 190 150 140 S190 130 210 150" strokeWidth="3" opacity="0.6" />
        <path d="M10 80 C60 40 110 120 160 60" strokeWidth="2" opacity="0.4" />
      </g>
      <circle cx="150" cy="50" r="34" fill="#7dff3a" opacity="0.12" />
    </>
  ),
};

function Cover({ kind }) {
  return (
    <svg className={`cover cover-${kind}`} viewBox="0 0 200 200" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
      {ART[kind]}
    </svg>
  );
}

export default memo(Cover);
