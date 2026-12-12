"""Shared pieces of the MoodSort pipeline: cleaning, features and mood naming."""
from pathlib import Path

import numpy as np
import pandas as pd
from scipy.optimize import linear_sum_assignment

BASE_DIR = Path(__file__).resolve().parent
DATA_PATH = BASE_DIR / "data" / "dataset.csv"
MODEL_PATH = BASE_DIR / "models" / "moodsort.joblib"
REPORT_PATH = BASE_DIR / "models" / "report.json"

FEATURES = [
    "danceability", "energy", "valence", "tempo",
    "acousticness", "instrumentalness", "loudness", "speechiness",
]
META = ["track_id", "track_name", "artists", "album_name", "track_genre", "popularity"]

# Each mood is a direction in standardised feature space. A cluster gets the
# mood whose direction its centroid points along most strongly.
MOODS = {
    "Upbeat": ({"energy": 1.0, "valence": 1.0, "danceability": 0.6},
               "Bright, energetic and easy to move to."),
    "Intense": ({"energy": 1.0, "loudness": 0.6, "valence": -0.8, "acousticness": -0.4},
                "Loud and driving, with a darker edge."),
    "Calm": ({"energy": -1.0, "acousticness": 0.8, "valence": 0.3, "loudness": -0.3},
             "Soft, acoustic and unhurried."),
    "Melancholic": ({"valence": -1.0, "energy": -0.7, "danceability": -0.4},
                    "Slow, quiet and low in mood."),
    "Instrumental": ({"instrumentalness": 2.0},
                     "Little or no vocals."),
    "Spoken": ({"speechiness": 2.0},
               "Carried by speech or rap rather than melody."),
    "Groove": ({"danceability": 1.2, "valence": 0.5, "energy": -0.2, "tempo": -0.3},
               "Mid-tempo and rhythmic."),
    "Driving": ({"tempo": 1.2, "energy": 0.5},
                "Fast and steady."),
    "Mellow": ({"energy": -0.5, "valence": 0.6, "danceability": 0.4},
               "Relaxed but warm."),
}


def load_tracks(path=DATA_PATH):
    """Read the Kaggle CSV and return one clean row per song."""
    df = pd.read_csv(path)
    df = df.loc[:, ~df.columns.str.startswith("Unnamed")]
    raw_rows = len(df)

    df = df.dropna(subset=FEATURES + ["track_id", "track_name", "artists"])
    df = df[(df["tempo"] > 0) & (df["duration_ms"] > 0)]

    # The same track is listed once per genre, and the same recording often
    # appears under several track IDs. Keep the most popular copy.
    df = df.sort_values("popularity", ascending=False)
    df = df.drop_duplicates("track_id")
    df = df.drop_duplicates(["track_name", "artists"])
    df = df.reset_index(drop=True)

    df["album_name"] = df["album_name"].fillna("")
    df["artists"] = df["artists"].str.replace(";", ", ", regex=False)
    return df, raw_rows


def name_clusters(centroids_z):
    """Assign a distinct mood name to every cluster centroid (z-scored)."""
    names = list(MOODS)
    scores = np.zeros((len(centroids_z), len(names)))
    for j, name in enumerate(names):
        weights, _ = MOODS[name]
        direction = np.array([weights.get(f, 0.0) for f in FEATURES])
        direction /= np.linalg.norm(direction)
        scores[:, j] = centroids_z @ direction
    rows, cols = linear_sum_assignment(-scores)
    return {int(r): names[c] for r, c in zip(rows, cols)}
