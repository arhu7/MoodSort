import { memo, useEffect, useState } from "react";
import MoodMap from "./MoodMap.jsx";
import { COLOURS, FEATURE_LABELS, getBackdrop, plural } from "../lib/api.js";
import { useReveal } from "../lib/reveal.js";

const PROFILE = ["rms", "spectral_centroid", "spectral_bandwidth", "spectral_contrast", "zcr"];

const MoodSection = memo(function MoodSection({ mood }) {
  const colour = COLOURS[mood.cluster];
  const ref = useReveal();
  return (
    <section className="mood reveal" ref={ref} style={{ "--mood": colour }} data-spotlight>
      <div className="mood-head">
        <div>
          <h3>
            <span className="swatch" />
            <span>{mood.name}</span>
            <span className="n">{plural(mood.tracks.length, "song")}</span>
          </h3>
          <p>{mood.blurb}</p>
        </div>
        <ul className="profile">
          {PROFILE.map((f) => (
            <li key={f}>
              <span>{FEATURE_LABELS[f]}</span>
              <i><b style={{ "--w": mood.profile[f] }} /></i>
            </li>
          ))}
        </ul>
      </div>
      <table>
        <thead>
          <tr><th>#</th><th>Title</th><th>Artist</th><th className="hide-sm">Genre</th></tr>
        </thead>
        <tbody>
          {mood.tracks.map((t, i) => (
            <tr key={t.id || i} style={i < 12 ? { "--n": i } : undefined}>
              <td className="idx">{i + 1}</td>
              <td>{t.name}</td>
              <td className="dim">{t.artists}</td>
              <td className="dim hide-sm">{t.genre}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
});

function downloadCsv(result) {
  const quote = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = ["mood,track_name,artists,album,genre,fma_track_id"];
  result.moods.forEach((m) => m.tracks.forEach((t) => {
    lines.push([m.name, t.name, t.artists, t.album, t.genre, t.id].map(quote).join(","));
  }));
  const url = URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" }));
  Object.assign(document.createElement("a"), { href: url, download: "moodsort-playlist.csv" }).click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

function Results({ result }) {
  const [backdrop, setBackdrop] = useState(null);
  useEffect(() => { getBackdrop().then(setBackdrop, () => {}); }, []);

  return (
    <div className="results-view">
      <div className="summary">
        <div>
          <h2>{result.total} songs in {result.moods.length} moods</h2>
          <p>Within each mood, songs closest to the centre of the cluster come first.</p>
        </div>
        <button className="btn" onClick={() => downloadCsv(result)}>Download CSV</button>
      </div>

      <div className="split">
        {result.moods.map((m, i) => (
          <span key={m.cluster} title={m.name} style={{ flex: m.tracks.length, background: COLOURS[m.cluster], "--n": i }} />
        ))}
      </div>

      {backdrop && <MoodMap backdrop={backdrop} result={result} />}
      <ul className="map-legend" aria-label="Mood color key">
        {result.moods.map((mood) => (
          <li key={mood.cluster}>
            <span className="swatch" style={{ "--mood": COLOURS[mood.cluster] }} />
            {mood.name}
          </li>
        ))}
      </ul>
      <p className="caption">
        PC 1 and PC 2 show the first two principal components of the audio features. Bright dots are
        tracks in this playlist; faint dots are the wider catalogue. Point colors show assigned moods.
      </p>

      {result.moods.map((m) => <MoodSection key={m.cluster} mood={m} />)}

      {result.unmatched.length > 0 && (
        <details className="unmatched">
          <summary>{result.unmatched.length} tracks could not be matched</summary>
          <ul>{result.unmatched.slice(0, 100).map((name, i) => <li key={i}>{name}</li>)}</ul>
        </details>
      )}
    </div>
  );
}

export default memo(Results);
