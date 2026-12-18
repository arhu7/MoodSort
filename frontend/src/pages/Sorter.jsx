import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Logo from "../components/Logo.jsx";
import Equalizer from "../components/Equalizer.jsx";
import PlaylistPanel from "../components/PlaylistPanel.jsx";
import Results from "../components/Results.jsx";
import Gallery from "../components/Gallery.jsx";
import { useDrag } from "../lib/useDrag.js";
import { api, COLOURS, getBackdrop } from "../lib/api.js";

export default function Sorter({ meta }) {
  const [playlist, setPlaylist] = useState([]);
  const [result, setResult] = useState(null);
  const [message, setMessage] = useState({ text: "", error: false });
  const [busy, setBusy] = useState(false);
  const [sampleLoading, setSampleLoading] = useState(false);

  // Warm the backdrop cache while the user is still building a playlist.
  useEffect(() => {
    const id = (window.requestIdleCallback || setTimeout)(() => getBackdrop().catch(() => {}));
    return () => (window.cancelIdleCallback || clearTimeout)(id);
  }, []);

  const say = useCallback((text = "", error = false) => setMessage({ text, error }), []);
  const onPlaylistChange = useCallback((text = "Playlist updated. Sort it to refresh the results.") => {
    setResult(null);
    say(text);
  }, [say]);
  const isBusy = busy || sampleLoading;

  const show = useCallback(async (data) => {
    await getBackdrop();
    setResult(data);
    if (window.matchMedia("(max-width: 900px)").matches) {
      const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
      requestAnimationFrame(() => document.getElementById("output")?.scrollIntoView({ behavior }));
    }
  }, []);

  const sortTracks = useCallback(async (tracks) => {
    say("Sorting…");
    setBusy(true);
    try {
      const data = await api("/api/sort", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tracks: tracks.map((t) => t.id) }),
      });
      await show(data);
      say(`${data.total} songs sorted into ${data.moods.length} moods.`);
    } catch (err) {
      say(err.message, true);
    } finally {
      setBusy(false);
    }
  }, [say, show]);

  const sort = useCallback(() => sortTracks(playlist), [sortTracks, playlist]);

  // Gallery actions
  const addedIds = useMemo(() => new Set(playlist.map((t) => t.id)), [playlist]);
  const addOne = useCallback((track) => {
    onPlaylistChange();
    setPlaylist((list) => (list.some((t) => t.id === track.id) ? list : [...list, track]));
  }, [onPlaylistChange]);
  const addAll = useCallback((tracks) => {
    const newTracks = tracks.filter((track) => !addedIds.has(track.id));
    if (newTracks.length === 0) return;
    onPlaylistChange();
    setPlaylist((list) => {
      const have = new Set(list.map((t) => t.id));
      return [...list, ...newTracks.filter((t) => !have.has(t.id))];
    });
  }, [addedIds, onPlaylistChange]);
  const sortNow = useCallback((tracks) => {
    setPlaylist(tracks);
    onPlaylistChange();
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    document.getElementById("output")?.scrollIntoView({ behavior, block: "start" });
    sortTracks(tracks);
  }, [onPlaylistChange, sortTracks]);

  const loadSample = useCallback(async () => {
    say("Loading sample playlist…");
    setSampleLoading(true);
    try {
      const tracks = await api("/api/sample");
      setPlaylist(tracks);
      onPlaylistChange();
      say(`${tracks.length} sample songs loaded. Sort to see mood groups.`);
    } catch (err) {
      say(err.message, true);
    } finally {
      setSampleLoading(false);
    }
  }, [onPlaylistChange, say]);

  const drag = useDrag();

  // Stop the hero's looping animations while it is off screen.
  const hero = useRef(null);
  useEffect(() => {
    const node = hero.current;
    const io = new IntersectionObserver(([e]) => node.classList.toggle("paused", !e.isIntersecting));
    io.observe(node);
    return () => io.disconnect();
  }, []);

  const upload = useCallback(async (file) => {
    if (!file) return;
    say(`Reading ${file.name}…`);
    setBusy(true);
    const form = new FormData();
    form.append("file", file);
    try {
      const data = await api("/api/upload", { method: "POST", body: form });
      const tracks = data.moods.flatMap((m) => m.tracks.filter((t) => t.id));
      setPlaylist(tracks);
      onPlaylistChange();
      await show(data);
      say(`${data.total} of ${data.total + data.unmatched.length} tracks matched.`);
    } catch (err) {
      say(err.message, true);
    } finally {
      setBusy(false);
    }
  }, [onPlaylistChange, say, show]);

  return (
    <>
      <section className="intro hero" ref={hero}>
        <div className="hero-copy">
          <p className="eyebrow rise" style={{ "--i": 0 }}>
            <Equalizer bars={4} className="eq-inline" /> Playlist mood sorter
          </p>
          <h1 className="rise" style={{ "--i": 1 }}>
            Sort a playlist by <span className="shine">how it sounds.</span>
          </h1>
          <p className="lede rise" style={{ "--i": 2 }}>
            Build a playlist or upload one. K-Means clustering groups the songs into {meta.k} moods
            using eight audio features, learned from a catalogue of {meta.catalogue_size.toLocaleString()} tracks.
          </p>
          <ul className="chips rise" style={{ "--i": 3 }} aria-label="Moods the model knows">
            {meta.moods.map((m, i) => (
              <li key={m.cluster} title={m.blurb} style={{ "--mood": COLOURS[m.cluster], "--n": i }}>
                <span className="swatch" />{m.name}
              </li>
            ))}
          </ul>
        </div>
        <div className="hero-art rise" style={{ "--i": 2 }}>
          <div className="drag" ref={drag} title="Drag me">
            <span className="ripple" /><span className="ripple" /><span className="ripple" />
            <Logo size={168} className="hero-logo" label="" />
          </div>
        </div>
      </section>

      <div className="workspace rise" id="sorter" style={{ "--i": 4 }}>
        <PlaylistPanel
          playlist={playlist}
          setPlaylist={setPlaylist}
          onSort={sort}
          onUpload={upload}
          onLoadSample={loadSample}
          onPlaylistChange={onPlaylistChange}
          busy={isBusy}
          loadingSample={sampleLoading}
          message={message}
        />
        <section className="output" id="output" aria-busy={isBusy}>
          {result ? <Results key={result.total + ":" + result.moods.map((m) => m.tracks.length).join()} result={result} /> : (
            <div className="placeholder" data-spotlight>
              <Equalizer bars={24} className="eq-big" />
              <p className="eyebrow">Result</p>
              <p>{playlist.length > 0 ? "Playlist updated. Sort it to see results for this selection." : "Your sorted playlist will appear here."}</p>
            </div>
          )}
        </section>
      </div>

      <Gallery addedIds={addedIds} onAdd={addOne} onAddAll={addAll} onSortNow={sortNow} busy={isBusy} />
    </>
  );
}
