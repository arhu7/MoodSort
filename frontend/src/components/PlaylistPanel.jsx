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

function SearchBox({ addedIds, onAdd, busy }) {
  const [query, setQuery] = useState("");
  const [hits, setHits] = useState(null);
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState("");

  // Debounce typing and cancel stale requests so only the latest answer lands.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 2) {
      setHits(null);
      setSearching(false);
      setError("");
      return;
    }
    const controller = new AbortController();
    setHits(null);
    setSearching(true);
    setError("");
    const timer = setTimeout(() => {
      api(`/api/search?q=${encodeURIComponent(q)}`, { signal: controller.signal })
        .then((results) => {
          setHits(results);
          setSearching(false);
        })
        .catch((err) => {
          if (err.name === "AbortError") return;
          setHits(null);
          setSearching(false);
          setError(err.message);
        });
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
          disabled={busy}
        />
      </label>
      {query.trim().length === 1 && <p className="hint">Enter at least 2 characters to search.</p>}
      {searching && <p className="message" role="status">Searching the catalogue…</p>}
      {error && <p className="message error" role="alert">{error}</p>}
      {hits && (
        <p className="message" role="status">
          {hits.length === 0 ? "No matches in the catalogue." : `${plural(hits.length, "match")} found.`}
        </p>
      )}
      {hits?.length > 0 && (
        <ul className="results">
          {hits.map((track) => {
            const added = addedIds.has(track.id);
            return (
              <li key={track.id}>
                <button type="button" disabled={added || busy} onClick={() => onAdd(track)}>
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

function UploadBox({ onUpload, busy }) {
  const [over, setOver] = useState(false);
  const input = useRef(null);

  const drag = (on) => (e) => { e.preventDefault(); setOver(on); };

  return (
    <div className="tab-body">
      <label
        className={`dropzone${over ? " over" : ""}`}
        aria-disabled={busy}
        onDragEnter={drag(true)}
        onDragOver={drag(true)}
        onDragLeave={drag(false)}
        onDrop={(e) => { drag(false)(e); if (!busy) onUpload(e.dataTransfer.files[0]); }}
      >
        <input
          className="file-input-visually-hidden"
          ref={input}
          type="file"
          accept=".csv,text/csv"
          aria-describedby="upload-hint"
          disabled={busy}
          onChange={(e) => { onUpload(e.target.files[0]); input.current.value = ""; }}
        />
        <strong>Choose a CSV file</strong>
        <span id="upload-hint">or drop it here. Up to 500 tracks, 2 MB.</span>
      </label>
      <p className="hint">
        The file needs a Spotify track ID or URI column, or track and artist name columns.
        Exports from tools such as Exportify work as they are.
      </p>
    </div>
  );
}

function PlaylistPanel({
  playlist,
  setPlaylist,
  onSort,
  onUpload,
  onLoadSample,
  onPlaylistChange,
  busy,
  loadingSample,
  message,
}) {
  const [tab, setTab] = useState("search");
  const addedIds = useMemo(() => new Set(playlist.map((t) => t.id)), [playlist]);

  const add = useCallback((track) => {
    onPlaylistChange();
    setPlaylist((list) => (list.some((t) => t.id === track.id) ? list : [...list, track]));
  }, [onPlaylistChange, setPlaylist]);

  const remove = (id) => {
    setPlaylist((list) => list.filter((t) => t.id !== id));
    onPlaylistChange();
  };

  return (
    <section className="panel" aria-labelledby="playlist-title" data-spotlight>
      <div className="panel-head">
        <h2 id="playlist-title">Playlist</h2>
        <span className="count">{plural(playlist.length, "song")}</span>
      </div>

      <div className="tabs" role="tablist">
        {[["search", "Search"], ["upload", "Upload CSV"]].map(([key, label]) => (
          <button key={key} role="tab" aria-selected={tab === key} disabled={busy} onClick={() => setTab(key)}>
            {label}
          </button>
        ))}
      </div>

      {tab === "search"
        ? <SearchBox addedIds={addedIds} onAdd={add} busy={busy} />
        : <UploadBox onUpload={onUpload} busy={busy} />}

      {playlist.length > 0 ? (
        <ul className="playlist">
          {playlist.map((track, i) => (
            <li key={track.id} style={{ "--n": Math.min(i, 20) }}>
              <Song track={track} />
              <button aria-label={`Remove ${track.name}`} disabled={busy} onClick={() => remove(track.id)}>×</button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">
          No songs yet. Search above, or{" "}
          <button className="link" disabled={busy} onClick={onLoadSample}>
            {loadingSample ? "Loading sample playlist…" : "load a sample playlist"}
          </button>.
        </p>
      )}

      {playlist.length === 1 && <p className="hint">Add one more song to enable sorting.</p>}

      <div className="panel-actions">
        <button className={`btn primary${busy ? " busy" : ""}`} onClick={onSort} disabled={busy || playlist.length < 2}>
          {busy ? <><Equalizer bars={4} className="eq-btn" /> Sorting</> : "Sort playlist"}
        </button>
        <button
          className="btn"
          onClick={() => { setPlaylist([]); onPlaylistChange("Playlist cleared."); }}
          disabled={busy || playlist.length === 0}
        >
          Clear
        </button>
      </div>
      <p className={`message${message.error ? " error" : ""}`} role={message.error ? "alert" : "status"}>{message.text}</p>
    </section>
  );
}

export default memo(PlaylistPanel);
