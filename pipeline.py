"""Shared FMA preprocessing, feature definitions and acoustic cluster naming."""
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.optimize import linear_sum_assignment

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data" / "fma_metadata"
MODEL_PATH = BASE_DIR / "models" / "moodsort.joblib"
REPORT_PATH = BASE_DIR / "models" / "report.json"
DATASET = "fma-medium"

FMA_FEATURES = {
    "rms": ("rmse", "mean", "01"),
    "rms_std": ("rmse", "std", "01"),
    "spectral_centroid": ("spectral_centroid", "mean", "01"),
    "spectral_bandwidth": ("spectral_bandwidth", "mean", "01"),
    "spectral_contrast": ("spectral_contrast", "mean", "03"),
    "mfcc_2": ("mfcc", "mean", "02"),
    "mfcc_3": ("mfcc", "mean", "03"),
    "zcr": ("zcr", "mean", "01"),
}
FEATURES = list(FMA_FEATURES)
META = ["track_id", "track_name", "artists", "album_name", "track_genre", "listens"]

MOODS = {
    "Soft": ({"rms": -1.0, "rms_std": -0.4}, "Lower sustained amplitude and gentler level changes."),
    "Forceful": ({"rms": 1.0}, "Higher sustained amplitude."),
    "Bright": ({"spectral_centroid": 1.0, "zcr": 0.4}, "More of the spectrum sits at higher frequencies."),
    "Warm": ({"spectral_centroid": -1.0, "mfcc_2": 0.5}, "More of the spectrum sits at lower frequencies."),
    "Full": ({"spectral_bandwidth": 1.0}, "Energy spread across a wider frequency range."),
    "Focused": ({"spectral_bandwidth": -1.0}, "Energy concentrated in a narrower frequency range."),
    "Textured": ({"spectral_contrast": 1.0, "zcr": 0.6}, "More pronounced spectral peaks and dips."),
    "Dynamic": ({"rms_std": 1.0}, "More variation in amplitude over time."),
}


def load_tracks(path=DATA_DIR):
    """Join the official medium subset to its Librosa summaries by FMA track ID."""
    metadata = pd.read_csv(path / "tracks.csv", header=[0, 1], index_col=0, low_memory=False)
    picked = metadata.loc[metadata["set", "subset"].isin(["small", "medium"])]
    if picked.empty:
        raise ValueError("FMA small and medium subset rows are missing from tracks.csv")
    raw_rows = len(picked)
    tracks = pd.DataFrame({
        "track_name": picked["track", "title"],
        "artists": picked["artist", "name"],
        "album_name": picked["album", "title"].fillna(""),
        "track_genre": picked["track", "genre_top"].fillna("Unknown"),
        "listens": picked["track", "listens"].fillna(0).astype(int),
        "split": picked["set", "split"],
    })

    columns = list(FMA_FEATURES.values())
    with pd.read_csv(path / "features.csv", header=[0, 1, 2], index_col=0, chunksize=8192) as chunks:
        features = pd.concat(chunk.loc[chunk.index.isin(tracks.index), columns] for chunk in chunks)
    features.columns = FEATURES
    features = features.where(np.isfinite(features))
    tracks = tracks.join(features, how="inner", validate="one_to_one")
    tracks = tracks.dropna(subset=["track_name", "artists", *FEATURES])
    tracks = tracks[tracks["rms"] > 0].sort_index()
    tracks["track_id"] = tracks.index.map(str)
    return tracks.reset_index(drop=True), raw_rows


def name_clusters(centroids_z):
    """Assign each centroid a distinct label based on its standardized features."""
    names = list(MOODS)
    scores = np.zeros((len(centroids_z), len(names)))
    for j, name in enumerate(names):
        weights, _ = MOODS[name]
        direction = np.array([weights.get(f, 0.0) for f in FEATURES])
        direction /= np.linalg.norm(direction)
        scores[:, j] = centroids_z @ direction
    rows, cols = linear_sum_assignment(-scores)
    return {int(r): names[c] for r, c in zip(rows, cols)}
