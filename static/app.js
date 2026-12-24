(function () {
  "use strict";

  const COLOURS = ["#b08d57", "#8a9aa3", "#a8624a", "#d8c9a8", "#6f8573", "#8d6f8f", "#c4a27a", "#5f7d8c", "#9c8f80"];
  const PROFILE = ["rms", "spectral_centroid", "spectral_bandwidth", "spectral_contrast", "zcr"];
  const MAP = { w: 640, h: 360, pad: 18 };

  const $ = (id) => document.getElementById(id);
  const playlist = [];
  let backdrop = null;
  let lastResult = null;

  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs || {})) {
      if (key === "class") node.className = value;
      else if (key === "text") node.textContent = value;
      else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value);
    }
    children.forEach((child) => child && node.append(child));
    return node;
  }

  function svg(tag, attrs) {
    const node = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
  }

  function songLabel(track) {
    return el("span", { class: "song" }, el("b", { text: track.name }), el("span", { text: track.artists }));
  }

  function say(text, isError) {
    $("message").textContent = text || "";
    $("message").classList.toggle("error", Boolean(isError));
  }

  async function api(url, options) {
    const response = await fetch(url, options);
    const body = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(body.error || "Something went wrong. Try again.");
    return body;
  }

  // playlist panel

  function renderPlaylist() {
    const list = $("playlist");
    list.replaceChildren(...playlist.map((track) =>
      el("li", null, songLabel(track),
        el("button", { "aria-label": "Remove " + track.name, text: "×", onclick: () => removeTrack(track.id) }))
    ));
    $("playlist-count").textContent = playlist.length + (playlist.length === 1 ? " song" : " songs");
    $("playlist-empty").hidden = playlist.length > 0;
    $("sort").disabled = playlist.length < 2;
    $("clear").disabled = playlist.length === 0;
  }

  function addTrack(track) {
    if (playlist.some((t) => t.id === track.id)) return;
    playlist.push(track);
    renderPlaylist();
  }

  function removeTrack(id) {
    playlist.splice(playlist.findIndex((t) => t.id === id), 1);
    renderPlaylist();
  }

  let searchTimer;
  let searchSeq = 0;

  function onSearch() {
    clearTimeout(searchTimer);
    const query = $("search").value.trim();
    if (query.length < 2) return $("search-results").replaceChildren();
    searchTimer = setTimeout(async () => {
      const seq = ++searchSeq;
      const hits = await api("/api/search?q=" + encodeURIComponent(query)).catch(() => []);
      if (seq !== searchSeq) return;
      renderSearch(hits);
    }, 160);
  }

  function renderSearch(hits) {
    const list = $("search-results");
    if (!hits.length) return list.replaceChildren(el("li", { class: "none", text: "No matches in the catalogue." }));
    list.replaceChildren(...hits.map((track) => {
      const added = playlist.some((t) => t.id === track.id);
      const button = el("button", { type: "button" }, songLabel(track), el("span", { class: "add", text: added ? "Added" : "Add" }));
      button.disabled = added;
      button.addEventListener("click", () => {
        addTrack(track);
        button.disabled = true;
        button.querySelector(".add").textContent = "Added";
      });
      return el("li", null, button);
    }));
  }

  async function loadSample() {
    say("");
    try {
      const tracks = await api("/api/sample");
      playlist.length = 0;
      tracks.forEach((t) => playlist.push(t));
      renderPlaylist();
    } catch (err) {
      say(err.message, true);
    }
  }

  async function sortPlaylist() {
    say("Sorting…");
    $("sort").disabled = true;
    try {
      const result = await api("/api/sort", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tracks: playlist.map((t) => t.id) }),
      });
      say("");
      await renderResult(result);
    } catch (err) {
      say(err.message, true);
    }
    $("sort").disabled = playlist.length < 2;
  }

  async function uploadFile(file) {
    if (!file) return;
    say("Reading " + file.name + "…");
    const form = new FormData();
    form.append("file", file);
    try {
      const result = await api("/api/upload", { method: "POST", body: form });
      playlist.length = 0;
      result.moods.forEach((m) => m.tracks.forEach((t) => t.id && playlist.push(t)));
      renderPlaylist();
      say(result.total + " of " + (result.total + result.unmatched.length) + " tracks matched.");
      await renderResult(result);
    } catch (err) {
      say(err.message, true);
    }
    $("file").value = "";
  }

  // results

  function drawMap(result) {
    const [x0, x1, y0, y1] = backdrop.bounds;
    const sx = (x) => MAP.pad + (Math.min(Math.max(x, x0), x1) - x0) / (x1 - x0) * (MAP.w - 2 * MAP.pad);
    const sy = (y) => MAP.h - MAP.pad - (Math.min(Math.max(y, y0), y1) - y0) / (y1 - y0) * (MAP.h - 2 * MAP.pad);

    const root = svg("svg", { viewBox: `0 0 ${MAP.w} ${MAP.h}`, role: "img", "aria-label": "Cluster map of the playlist" });
    backdrop.points.forEach(([x, y, cluster]) => {
      root.append(svg("circle", { cx: sx(x).toFixed(1), cy: sy(y).toFixed(1), r: 1.4, fill: COLOURS[cluster], opacity: 0.2 }));
    });
    result.moods.forEach((mood) => mood.tracks.forEach((track) => {
      const dot = svg("circle", {
        cx: sx(track.x).toFixed(1), cy: sy(track.y).toFixed(1), r: 4.2,
        fill: COLOURS[mood.cluster], stroke: "#0d0d0d", "stroke-width": 1.2,
      });
      const title = svg("title", {});
      title.textContent = `${track.name} – ${track.artists} (${mood.name})`;
      dot.append(title);
      root.append(dot);
    }));
    return root;
  }

  function moodSection(mood) {
    const rows = mood.tracks.map((track, i) => el("tr", null,
      el("td", { class: "idx", text: String(i + 1) }),
      el("td", { text: track.name }),
      el("td", { class: "dim", text: track.artists }),
      el("td", { class: "dim hide-sm", text: track.genre })
    ));
    const count = mood.tracks.length;

    return el("section", { class: "mood" },
      el("div", { class: "mood-head" },
        el("div", null,
          el("h3", null,
            el("span", { class: "swatch", style: "background:" + COLOURS[mood.cluster] }),
            el("span", { text: mood.name }),
            el("span", { class: "n", text: count + (count === 1 ? " song" : " songs") })),
          el("p", { text: mood.blurb })),
        el("ul", { class: "profile" }, ...PROFILE.map((feature) =>
          el("li", null, el("span", { text: feature }),
            el("i", null, el("b", { style: "width:" + Math.round(mood.profile[feature] * 100) + "%" })))))),
      el("table", null,
        el("thead", null, el("tr", null,
          el("th", { text: "#" }), el("th", { text: "Title" }), el("th", { text: "Artist" }), el("th", { class: "hide-sm", text: "Genre" }))),
        el("tbody", null, ...rows)));
  }

  async function renderResult(result) {
    if (!backdrop) backdrop = await api("/api/backdrop");
    lastResult = result;

    const parts = [
      el("div", { class: "summary" },
        el("div", null,
          el("h2", { text: `${result.total} songs in ${result.moods.length} moods` }),
          el("p", { text: "Within each mood, songs closest to the centre of the cluster come first." })),
        el("button", { class: "btn", text: "Download CSV", onclick: downloadCsv })),
      el("div", { class: "split" }, ...result.moods.map((m) =>
        el("span", { style: `flex:${m.tracks.length};background:${COLOURS[m.cluster]}`, title: m.name }))),
      el("div", { class: "map" }, drawMap(result)),
      el("p", { class: "caption", text: "Each dot is a song, placed by the first two principal components of its audio features. Faint dots are the wider catalogue." }),
      ...result.moods.map(moodSection),
    ];

    if (result.unmatched.length) {
      parts.push(el("details", { class: "unmatched" },
        el("summary", { text: result.unmatched.length + " tracks could not be matched" }),
        el("ul", null, ...result.unmatched.slice(0, 100).map((name) => el("li", { text: name })))));
    }

    $("output").replaceChildren(...parts);
    if (window.matchMedia("(max-width: 900px)").matches) $("output").scrollIntoView({ behavior: "smooth" });
  }

  function downloadCsv() {
    const quote = (value) => '"' + String(value == null ? "" : value).replace(/"/g, '""') + '"';
    const lines = ["mood,track_name,artists,album,genre,track_id"];
    lastResult.moods.forEach((mood) => mood.tracks.forEach((t) => {
      lines.push([mood.name, t.name, t.artists, t.album, t.genre, t.id].map(quote).join(","));
    }));
    const link = el("a", { href: URL.createObjectURL(new Blob([lines.join("\n")], { type: "text/csv" })), download: "moodsort-playlist.csv" });
    link.click();
    URL.revokeObjectURL(link.href);
  }

  // wiring

  document.querySelectorAll(".tabs button").forEach((tab) => {
    tab.addEventListener("click", () => {
      document.querySelectorAll(".tabs button").forEach((t) => t.setAttribute("aria-selected", String(t === tab)));
      $("tab-search").hidden = tab.dataset.tab !== "search";
      $("tab-upload").hidden = tab.dataset.tab !== "upload";
    });
  });

  $("search").addEventListener("input", onSearch);
  $("sample").addEventListener("click", loadSample);
  $("sort").addEventListener("click", sortPlaylist);
  $("clear").addEventListener("click", () => { playlist.length = 0; renderPlaylist(); say(""); });
  $("file").addEventListener("change", (e) => uploadFile(e.target.files[0]));

  const zone = $("dropzone");
  ["dragenter", "dragover"].forEach((type) => zone.addEventListener(type, (e) => { e.preventDefault(); zone.classList.add("over"); }));
  ["dragleave", "drop"].forEach((type) => zone.addEventListener(type, (e) => { e.preventDefault(); zone.classList.remove("over"); }));
  zone.addEventListener("drop", (e) => uploadFile(e.dataTransfer.files[0]));

  renderPlaylist();
})();
