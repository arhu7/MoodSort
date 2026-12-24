import { memo, useState } from "react";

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
          Add tracks from a Free Music Archive genre collection, or sort the whole collection.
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
                <Cover kind={c.key} />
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
                  <span className="thumb" aria-hidden="true"><Equalizer bars={3} /></span>
                  <span className="song"><b>{t.name}</b><span>{t.artists}</span></span>
                  <span className="dim hide-sm">{t.album}</span>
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
