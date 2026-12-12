import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, plural } from "../lib/api.js";
import Equalizer from "./Equalizer.jsx";

function Song({ track }) {
  return (
    <span className="song">
      <b>{track.name}</b>
      <span>{track.artists}</span>
    </span>
  );
}

function SearchBox({ addedIds, onAdd }) {
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState(null);

  // Debounce typing and cancel stale requests so only the latest answer lands.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) return setHits(null);
    const controller = new AbortController();
    const timer = setTimeout(() => {
      api(`/api/search?q=${encodeURIComponent(q)}`, { signal: controller.signal })
        .then(setHits, (err) => err.name !== "AbortError" && setHits([]));
    }, 160);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [query]);

  return (
    <div className="tab-body">
      <label className="field">
        <span className="sr-only">Search the catalogue</span>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="What do you want to add?"
          autoComplete="off"
        />
      </label>
      {hits && (
        <ul className="results">
          {hits.length === 0 && <li className="none">No matches in the catalogue.</li>}
          {hits.map((track) => {
            const added = addedIds.has(track.id);
            return (
              <li key={track.id}>
                <button type="button" disabled={added} onClick={() => onAdd(track)}>
                  <Song track={track} />
                  <span className="add">{added ? "Added" : "Add"}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function UploadBox({ onUpload }) {
  const [over, setOver] = useState(false);
  const input = useRef(null);

  const drag = (on) => (e) => { e.preventDefault(); setOver(on); };

  return (
    <div className="tab-body">
      <label
        className={`dropzone${over ? " over" : ""}`}
        onDragEnter={drag(true)}
        onDragOver={drag(true)}
        onDragLeave={drag(false)}
        onDrop={(e) => { drag(false)(e); onUpload(e.dataTransfer.files[0]); }}
      >
        <input
          ref={input}
          type="file"
          accept=".csv,text/csv"
          onChange={(e) => { onUpload(e.target.files[0]); input.current.value = ""; }}
        />
        <strong>Choose a CSV file</strong>
        <span>or drop it here. Up to 500 tracks, 2 MB.</span>
      </label>
      <p className="hint">
        The file needs a Spotify track ID or URI column, or track and artist name columns.
        Exports from tools such as Exportify work as they are.
      </p>
    </div>
  );
}

function PlaylistPanel({ playlist, setPlaylist, onSort, onUpload, busy, message, say }) {
  const [tab, setTab] = useState("search");
  const addedIds = useMemo(() => new Set(playlist.map((t) => t.id)), [playlist]);

  const add = useCallback((track) => {
    setPlaylist((list) => (list.some((t) => t.id === track.id) ? list : [...list, track]));
  }, [setPlaylist]);

  const remove = (id) => setPlaylist((list) => list.filter((t) => t.id !== id));

  const loadSample = async () => {
    say();
    try {
      setPlaylist(await api("/api/sample"));
    } catch (err) {
      say(err.message, true);
    }
  };

  return (
    <section className="panel" aria-labelledby="playlist-title" data-spotlight>
      <div className="panel-head">
        <h2 id="playlist-title">Playlist</h2>
        <span className="count">{plural(playlist.length, "song")}</span>
      </div>

      <div className="tabs" role="tablist">
        {[["search", "Search"], ["upload", "Upload CSV"]].map(([key, label]) => (
          <button key={key} role="tab" aria-selected={tab === key} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </div>

      {tab === "search"
        ? <SearchBox addedIds={addedIds} onAdd={add} />
        : <UploadBox onUpload={onUpload} />}

      {playlist.length > 0 ? (
        <ul className="playlist">
          {playlist.map((track, i) => (
            <li key={track.id} style={{ "--n": Math.min(i, 20) }}>
              <Song track={track} />
              <button aria-label={`Remove ${track.name}`} onClick={() => remove(track.id)}>×</button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">
          No songs yet. Search above, or{" "}
          <button className="link" onClick={loadSample}>load a sample playlist</button>.
        </p>
      )}

      <div className="panel-actions">
        <button className={`btn primary${busy ? " busy" : ""}`} onClick={onSort} disabled={busy || playlist.length < 2}>
          {busy ? <><Equalizer bars={4} className="eq-btn" /> Sorting</> : "Sort playlist"}
        </button>
        <button
          className="btn"
          onClick={() => { setPlaylist([]); say(); }}
          disabled={busy || playlist.length === 0}
        >
          Clear
        </button>
      </div>
      <p className={`message${message.error ? " error" : ""}`} role="status">{message.text}</p>
    </section>
  );
}

export default memo(PlaylistPanel);
