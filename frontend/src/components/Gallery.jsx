import { memo, useState } from "react";

// Album art is shown straight from Spotify's image server, as Spotify serves
// it. If it fails to load, the drawn cover takes its place.
function Art({ src, alt, kind, className = "" }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return kind ? <Cover kind={kind} /> : <span className={`thumb thumb-empty ${className}`} />;
  return (
    <img
      className={className}
      src={src}
      alt={alt}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      width="300"
      height="300"
      onError={() => setFailed(true)}
    />
  );
}
import Cover from "./Cover.jsx";
import Equalizer from "./Equalizer.jsx";
import { api, plural } from "../lib/api.js";
import { useReveal } from "../lib/reveal.js";

function Gallery({ addedIds, onAdd, onAddAll, onSortNow, busy }) {
  const [collections, setCollections] = useState(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(null);

  // Fetch only when the gallery is about to be seen.
  const ref = useReveal(() => {
    api("/api/gallery").then(setCollections, (e) => setError(e.message));
  });

  const active = collections?.find((c) => c.key === open);

  return (
    <section className="gallery reveal" ref={ref} aria-labelledby="gallery-title">
      <div className="gallery-head">
        <div>
          <p className="eyebrow">Collections</p>
          <h2 id="gallery-title">Start from a gallery</h2>
        </div>
        <p className="note">
          Open a collection to add its songs, or sort the whole set in one go.
          Album art is shown from Spotify.
        </p>
      </div>

      {error && <p className="message error">{error}</p>}

      <div className="gallery-grid">
        {(collections || Array.from({ length: 4 }, (_, i) => ({ key: `s${i}`, skeleton: true }))).map((c, i) => (
          c.skeleton ? <div key={c.key} className="card skeleton" /> : (
            <button
              key={c.key}
              type="button"
              className={`card${open === c.key ? " open" : ""}`}
              style={{ "--n": i }}
              aria-expanded={open === c.key}
              aria-controls="gallery-tracks"
              onClick={() => setOpen(open === c.key ? null : c.key)}
              data-spotlight
            >
              <span className="cover-wrap">
                <Art src={c.art} alt="" kind={c.key} className="cover" />
                <span
                  className="play"
                  role="presentation"
                  title={`Sort ${c.title}`}
                  onClick={(e) => { e.stopPropagation(); if (!busy) onSortNow(c.tracks); }}
                >
                  <svg viewBox="0 0 24 24" width="22" height="22"><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg>
                </span>
              </span>
              <b>{c.title}</b>
              <span className="tagline">{c.tagline}</span>
              <span className="meta">
                {open === c.key && <Equalizer bars={3} className="eq-inline" />}
                {plural(c.tracks.length, "song")}
              </span>
            </button>
          )
        ))}
      </div>

      {active && (
        <div className="tracklist" id="gallery-tracks" key={active.key}>
          <div className="tracklist-head">
            <div>
              <h3>{active.title}</h3>
              {active.note && <p className="note">{active.note}</p>}
            </div>
            <div className="tracklist-actions">
              <button className="btn" disabled={busy} onClick={() => onAddAll(active.tracks)}>Add all</button>
              <button className="btn primary" disabled={busy} onClick={() => onSortNow(active.tracks)}>Sort these</button>
            </div>
          </div>
          <ol>
            {active.tracks.map((t, i) => {
              const added = addedIds.has(t.id);
              return (
                <li key={t.id} style={{ "--n": i }}>
                  <span className="idx">{i + 1}</span>
                  <Art src={t.art} alt="" className="thumb" />
                  <span className="song"><b>{t.name}</b><span>{t.artists}</span></span>
                  <span className="dim hide-sm">{t.album}</span>
                  <a
                    className="spotify-link"
                    href={`https://open.spotify.com/track/${t.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Open ${t.name} on Spotify`}
                    title="Open on Spotify"
                  >
                    <svg viewBox="0 0 24 24" width="16" height="16"><path fill="currentColor" d="M14 3h7v7h-2V6.4l-9.3 9.3-1.4-1.4L17.6 5H14V3zM5 5h6v2H7v10h10v-4h2v6H5V5z" /></svg>
                  </a>
                  <button type="button" className={`add-pill${added ? " added" : ""}`} disabled={added || busy} onClick={() => onAdd(t)}>
                    {added ? "Added" : "Add"}
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );
}

export default memo(Gallery);
