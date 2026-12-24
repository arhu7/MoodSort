"""MoodSort web app.

    python app.py        then open http://127.0.0.1:5000
"""
import hashlib
import io
import json
import math
import os
import re
import warnings

import joblib
import pandas as pd
from flask import Flask, jsonify, request, send_from_directory
from sklearn.exceptions import InconsistentVersionWarning

from pipeline import BASE_DIR, DATASET, FEATURES, META, MODEL_PATH, REPORT_PATH

DIST = BASE_DIR / "static" / "dist"

MAX_TRACKS = 500
TRACK_ID = re.compile(r"(?:fma:)?([0-9]{1,9})")
UNAVAILABLE = "MoodSort is temporarily unavailable. Please try again later."

app = Flask(__name__)
app.config["MAX_CONTENT_LENGTH"] = 2 * 1024 * 1024


def load_model():
    with warnings.catch_warnings():
        warnings.simplefilter("error", InconsistentVersionWarning)
        model = joblib.load(MODEL_PATH)

    if model.get("dataset") != DATASET or model.get("features") != FEATURES:
        raise ValueError(f"Expected the {DATASET} model schema. Provision an FMA-trained bundle.")
    if not model.get("report_sha256"):
        raise ValueError("Bundle is missing its evaluation report checksum")
    tracks = model["catalogue"]
    if tracks.empty or not set(META + FEATURES).issubset(tracks.columns):
        raise ValueError("Catalogue is empty or missing required columns")
    if not tracks.index.is_unique or not tracks["track_id"].is_unique:
        raise ValueError("Catalogue contains duplicate row indices or track IDs")

    moods = model["moods"]
    cluster_count = model["kmeans"].n_clusters
    if len(moods) != cluster_count or {mood["cluster"] for mood in moods} != set(range(cluster_count)):
        raise ValueError("Mood labels do not match the fitted clusters")
    if any(not {"name", "blurb", "share", "profile"} <= mood.keys() for mood in moods):
        raise ValueError("Mood labels are missing required fields")
    if not model["backdrop"] or len(model["bounds"]) != 4:
        raise ValueError("Cluster backdrop or bounds are invalid")

    sample = model["scaler"].transform(tracks[FEATURES].iloc[:1])
    model["kmeans"].predict(sample)
    model["kmeans"].transform(sample)
    if model["pca"].transform(sample).shape != (1, 2):
        raise ValueError("PCA must produce two coordinates")

    ids = pd.Series(tracks.index, index=tracks["track_id"])
    search = (tracks["track_name"] + " " + tracks["artists"] + " "
              + tracks["album_name"] + " " + tracks["track_genre"]).str.casefold()
    ranked = tracks.sort_values("listens", ascending=False, kind="stable")
    keys = pd.MultiIndex.from_arrays([
        ranked["track_name"].str.strip().str.casefold(),
        ranked["artists"].str.strip().str.casefold(),
    ])
    titles = pd.Series(ranked.index, index=keys)
    return model, tracks, ids, search, titles[~titles.index.duplicated()]


def load_report():
    payload = REPORT_PATH.read_text(encoding="utf-8").encode("utf-8")
    evaluation = json.loads(payload)
    if evaluation.get("dataset") != DATASET:
        raise ValueError(f"Expected an evaluation report for {DATASET}")
    if bundle is not None and hashlib.sha256(payload).hexdigest() != bundle["report_sha256"]:
        raise ValueError("Report checksum does not match the deployed model bundle")
    for key in ("raw_rows", "tracks", "genres", "k", "comparison_tracks", "stability_ari", "held_out_silhouette", "pca_variance"):
        if type(evaluation[key]) not in (int, float):
            raise ValueError(f"Expected a number for report field {key}")
    cluster_metrics = {"model", "silhouette", "davies_bouldin", "calinski_harabasz"}
    required_fields = {
        "k_table": {"k", "inertia", "silhouette"},
        "comparison": cluster_metrics,
        "baselines": cluster_metrics,
        "classifiers": {"model", "cv_macro_f1", "test_accuracy", "test_macro_f1"},
        "importance": {"feature", "value"},
        "moods": {"cluster", "name", "blurb", "share", "profile"},
    }
    for key, fields in required_fields.items():
        rows = evaluation[key]
        if not isinstance(rows, list) or not rows or not all(
            isinstance(row, dict) and fields <= row.keys() for row in rows
        ):
            raise ValueError(f"Missing required records or fields in report section {key}")
    if evaluation["features"] != FEATURES:
        raise ValueError("Report features do not match the application")
    if bundle is not None and (
        evaluation["tracks"] != len(catalogue)
        or evaluation["k"] != len(bundle["moods"])
        or evaluation["moods"] != bundle["moods"]
    ):
        raise ValueError("Report does not match the deployed model bundle")
    return evaluation


def load_artifact(path, loader):
    try:
        return loader()
    except FileNotFoundError:
        app.logger.error("MoodSort artifact is missing: %s", path)
    except InconsistentVersionWarning as exc:
        app.logger.error("MoodSort model %s is incompatible: trained with scikit-learn %s, running %s",
                         path, exc.original_sklearn_version, exc.current_sklearn_version)
    except Exception:
        app.logger.exception("MoodSort artifact %s is unreadable, invalid or incompatible", path)
    return None


bundle = None
model_state = load_artifact(MODEL_PATH, load_model)
if model_state is not None:
    bundle, catalogue, by_id, search_text, by_title = model_state
report = load_artifact(REPORT_PATH, load_report)


GALLERY_SIZE = 12

COLLECTIONS = [
    ("folk", "Folk", "Acoustic traditions and songwriters"),
    ("electronic", "Electronic", "Synth textures and electronic rhythms"),
    ("rock", "Rock", "Guitars across the FMA catalogue"),
    ("jazz", "Jazz", "Improvisation and ensemble playing"),
]


def build_gallery():
    out = []
    for key, genre, tagline in COLLECTIONS:
        hits = catalogue[catalogue["track_genre"] == genre].sort_values("listens", ascending=False, kind="stable")
        hits = hits.drop_duplicates("artists").head(GALLERY_SIZE)
        if not hits.empty:
            out.append({
                "key": key,
                "title": genre,
                "tagline": tagline,
                "tracks": [track_json(row) for _, row in hits.iterrows()],
            })
    return out


_gallery = None


def parse_track_id(value):
    match = TRACK_ID.fullmatch(str(value).strip())
    return str(int(match[1])) if match else None


def track_json(row):
    return {
        "id": row["track_id"],
        "name": row["track_name"],
        "artists": row["artists"],
        "album": row["album_name"],
        "genre": row["track_genre"],
    }


def sort_tracks(rows, unmatched=()):
    """Group a frame of catalogue-shaped rows into moods."""
    rows = rows.copy()
    X = bundle["scaler"].transform(rows[FEATURES])
    rows["cluster"] = bundle["kmeans"].predict(X)
    rows["distance"] = bundle["kmeans"].transform(X).min(axis=1)
    xy = bundle["pca"].transform(X)
    rows["x"], rows["y"] = xy[:, 0], xy[:, 1]

    groups = []
    for mood in bundle["moods"]:
        members = rows[rows["cluster"] == mood["cluster"]].sort_values("distance")
        if members.empty:
            continue
        groups.append({
            **mood,
            "tracks": [
                {**track_json(r), "x": round(float(r["x"]), 3), "y": round(float(r["y"]), 3)}
                for _, r in members.iterrows()
            ],
        })
    groups.sort(key=lambda g: -len(g["tracks"]))
    return {"total": len(rows), "moods": groups, "unmatched": list(unmatched)}


def rows_from_upload(frame):
    """Match uploaded FMA IDs or names, or read compatible Librosa summaries."""
    cols = {re.sub(r"[^a-z0-9]", "", c.lower()): c for c in frame.columns}

    def pick(*names):
        return next((cols[n] for n in names if n in cols), None)

    id_col = pick("fmatrackid", "fmaid", "trackid", "id")
    name_col = pick("trackname", "name", "title", "track")
    artist_col = pick("artistnames", "artistname", "artists", "artist")
    feature_cols = {f: cols.get(f.replace("_", "")) for f in FEATURES}

    found, unmatched = [], []
    for _, line in frame.head(MAX_TRACKS).iterrows():
        label = str(line[name_col]) if name_col else str(line[id_col]) if id_col else "row"
        idx = None
        if id_col:
            idx = by_id.get(parse_track_id(line[id_col]))
        if idx is None and name_col and artist_col:
            key = (line[name_col].strip().casefold(), line[artist_col].strip().casefold())
            idx = by_title.get(key)
        if idx is not None:
            found.append(catalogue.loc[idx])
            continue

        if all(feature_cols.values()):
            try:
                values = {feature: float(line[col]) for feature, col in feature_cols.items()}
            except ValueError:
                pass
            else:
                if values["rms"] > 0 and all(math.isfinite(value) for value in values.values()):
                    found.append(pd.Series({
                        "track_id": None, "track_name": label,
                        "artists": line[artist_col] if artist_col else "",
                        "album_name": "", "track_genre": "", **values,
                    }))
                    continue
        unmatched.append(label)
    return pd.DataFrame(found), unmatched


@app.get("/")
@app.get("/model")
def spa():
    """Serve the React app; it routes between the Sorter and Model pages."""
    if not (DIST / "index.html").exists():
        app.logger.error("MoodSort frontend is missing: %s", DIST / "index.html")
        return UNAVAILABLE, 503, {"Content-Type": "text/plain"}
    response = send_from_directory(DIST, "index.html")
    response.headers["Cache-Control"] = "no-cache"
    return response


@app.after_request
def cache_assets(response):
    # Vite puts a content hash in every asset name, so they never go stale.
    if request.path.startswith("/static/dist/assets/"):
        response.headers["Cache-Control"] = "public, max-age=31536000, immutable"
    return response


@app.get("/api/meta")
def meta():
    return jsonify({
        "ready": bundle is not None,
        "report": report is not None,
        "catalogue_size": len(catalogue) if bundle else 0,
        "k": len(bundle["moods"]) if bundle else 0,
        "moods": [{"cluster": m["cluster"], "name": m["name"], "blurb": m["blurb"]}
                  for m in bundle["moods"]] if bundle else [],
    })


@app.get("/healthz")
def health():
    ready = bundle is not None and report is not None
    return jsonify({"status": "ok" if ready else "unavailable",
                    "model": bundle is not None, "report": report is not None}), 200 if ready else 503


@app.before_request
def require_model():
    if bundle is None and request.endpoint in {"search", "sample", "gallery_json", "backdrop", "sort_ids", "upload"}:
        return jsonify({"error": UNAVAILABLE}), 503


@app.get("/api/report")
def report_json():
    if report is None:
        return jsonify({"error": UNAVAILABLE}), 503
    return jsonify(report)


@app.get("/api/search")
def search():
    query = request.args.get("q", "").strip()
    track_id = parse_track_id(query)
    if track_id in by_id.index:
        return jsonify([track_json(catalogue.loc[by_id[track_id]])])
    terms = query.casefold().split()
    if not terms or len(" ".join(terms)) < 2:
        return jsonify([])
    mask = search_text.str.contains(terms[0], regex=False)
    for term in terms[1:]:
        mask &= search_text.str.contains(term, regex=False)
    hits = catalogue[mask].nlargest(8, "listens")
    return jsonify([track_json(r) for _, r in hits.iterrows()])


@app.get("/api/sample")
def sample():
    picks = catalogue.sample(min(36, len(catalogue)))
    return jsonify([track_json(r) for _, r in picks.iterrows()])


@app.get("/api/gallery")
def gallery_json():
    global _gallery
    _gallery = _gallery or build_gallery()  # built once, on first request
    return jsonify(_gallery)


@app.get("/api/backdrop")
def backdrop():
    return jsonify({"points": bundle["backdrop"], "bounds": bundle["bounds"]})


@app.post("/api/sort")
def sort_ids():
    body = request.get_json(silent=True)
    if not isinstance(body, dict) or not isinstance(body.get("tracks"), list):
        return jsonify({"error": "Send a list of FMA track IDs in tracks."}), 400
    raw = body["tracks"][:MAX_TRACKS]
    ids = [parse_track_id(v) for v in raw]
    known = [i for i in dict.fromkeys(ids) if i in by_id.index]
    unmatched = [str(v) for v, i in zip(raw, ids) if i not in by_id.index]
    if not known:
        return jsonify({"error": "None of those tracks are in the catalogue."}), 400
    return jsonify(sort_tracks(catalogue.loc[by_id[known]], unmatched))


@app.post("/api/upload")
def upload():
    file = request.files.get("file")
    if not file:
        return jsonify({"error": "No file received."}), 400
    try:
        frame = pd.read_csv(io.BytesIO(file.read()), dtype=str, keep_default_na=False)
    except Exception:
        return jsonify({"error": "That file could not be read as CSV."}), 400
    rows, unmatched = rows_from_upload(frame)
    if rows.empty:
        return jsonify({"error": "No tracks in that file could be matched to the catalogue."}), 400
    return jsonify(sort_tracks(rows, unmatched))


@app.errorhandler(413)
def too_large(_):
    return jsonify({"error": "File is larger than 2 MB."}), 413


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 5000)))
