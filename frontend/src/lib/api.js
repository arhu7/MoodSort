export async function api(url, options) {
  const response = await fetch(url, options);
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || "Something went wrong. Try again.");
  return body;
}

// The cluster backdrop never changes while the app runs: fetch it once.
let backdropPromise;
export function getBackdrop() {
  backdropPromise ??= api("/api/backdrop").catch((err) => {
    backdropPromise = undefined;
    throw err;
  });
  return backdropPromise;
}

export const COLOURS = [
  "#1ed760", "#b8324f", "#509bf5", "#f59b23", "#af2896",
  "#f0d500", "#2d9c8f", "#9cb3ff", "#e8794a",
];

export function plural(n, word) {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

export const FEATURE_LABELS = {
  rms: "RMS",
  rms_std: "RMS variation",
  spectral_centroid: "Spectral centroid",
  spectral_bandwidth: "Spectral bandwidth",
  spectral_contrast: "Spectral contrast",
  mfcc_2: "MFCC 2",
  mfcc_3: "MFCC 3",
  zcr: "Zero-crossing rate",
};
