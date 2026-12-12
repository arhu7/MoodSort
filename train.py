"""Train MoodSort.

    python train.py

Reads data/dataset.csv, picks k, fits and compares the clustering models,
trains the classifiers on the cluster labels, and writes the fitted bundle to
models/moodsort.joblib and the evaluation numbers to models/report.json.
"""
import json
import sys
import time

import joblib
import numpy as np
from sklearn.cluster import AgglomerativeClustering, KMeans
from sklearn.decomposition import PCA
from sklearn.dummy import DummyClassifier
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    accuracy_score, adjusted_rand_score, calinski_harabasz_score,
    davies_bouldin_score, f1_score, silhouette_score,
)
from sklearn.mixture import GaussianMixture
from sklearn.model_selection import GridSearchCV, train_test_split
from sklearn.neighbors import KNeighborsClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.tree import DecisionTreeClassifier

from pipeline import DATA_PATH, FEATURES, META, MODEL_PATH, MOODS, REPORT_PATH, load_tracks, name_clusters

SEED = 42
K_RANGE = range(2, 11)
K_USABLE = range(4, 9)      # fewer than four groups is not much of a sorter
SAMPLE = 10_000             # rows used for silhouette and agglomerative clustering
CLF_SAMPLE = 30_000         # rows used for the classifier stage


def cluster_scores(X, labels):
    return {
        "silhouette": round(float(silhouette_score(X, labels)), 4),
        "davies_bouldin": round(float(davies_bouldin_score(X, labels)), 4),
        "calinski_harabasz": round(float(calinski_harabasz_score(X, labels)), 1),
    }


def main():
    if not DATA_PATH.exists():
        sys.exit(f"Dataset not found. Put the Kaggle CSV at {DATA_PATH}")

    started = time.time()
    rng = np.random.default_rng(SEED)

    tracks, raw_rows = load_tracks()
    print(f"{raw_rows:,} rows read, {len(tracks):,} unique tracks after cleaning")

    train_idx, test_idx = train_test_split(np.arange(len(tracks)), test_size=0.15, random_state=SEED)
    scaler = StandardScaler().fit(tracks.loc[train_idx, FEATURES])
    X = scaler.transform(tracks[FEATURES])
    X_train, X_test = X[train_idx], X[test_idx]

    sample = rng.choice(len(X_train), size=min(SAMPLE, len(X_train)), replace=False)
    X_sample = X_train[sample]

    # choose k
    k_table = []
    for k in K_RANGE:
        km = KMeans(n_clusters=k, n_init=10, random_state=SEED).fit(X_train)
        k_table.append({
            "k": k,
            "inertia": round(float(km.inertia_), 1),
            "silhouette": round(float(silhouette_score(X_sample, km.predict(X_sample))), 4),
        })
        print(f"  k={k:<2} inertia={km.inertia_:>12.0f}  silhouette={k_table[-1]['silhouette']:.3f}")
    usable = [row for row in k_table if row["k"] in K_USABLE]
    k = max(usable, key=lambda row: row["silhouette"])["k"]
    print(f"chosen k = {k}")

    kmeans = KMeans(n_clusters=k, n_init=10, random_state=SEED).fit(X_train)
    labels = kmeans.predict(X)

    # clustering comparison, all scored on the same sample
    km_sample = kmeans.predict(X_sample)
    comparison = [{"model": "K-Means", **cluster_scores(X_sample, km_sample)}]
    agglo = AgglomerativeClustering(n_clusters=k, linkage="ward").fit_predict(X_sample)
    comparison.append({"model": "Agglomerative (Ward)", **cluster_scores(X_sample, agglo)})
    gmm = GaussianMixture(n_components=k, random_state=SEED).fit(X_train)
    comparison.append({"model": "Gaussian mixture", **cluster_scores(X_sample, gmm.predict(X_sample))})

    raw_sample = tracks.loc[train_idx[sample], FEATURES].to_numpy()
    unscaled = KMeans(n_clusters=k, n_init=10, random_state=SEED).fit_predict(raw_sample)
    baselines = [
        {"model": "K-Means on unscaled features", **cluster_scores(X_sample, unscaled)},
        {"model": "Random assignment", **cluster_scores(X_sample, rng.integers(0, k, len(X_sample)))},
    ]

    stability = [
        adjusted_rand_score(km_sample, KMeans(n_clusters=k, n_init=10, random_state=s).fit_predict(X_sample))
        for s in range(10)
    ]
    held_out = float(silhouette_score(X_test[:SAMPLE], kmeans.predict(X_test[:SAMPLE])))

    # classifiers trained to reproduce the cluster labels
    clf_idx = rng.choice(len(X), size=min(CLF_SAMPLE, len(X)), replace=False)
    Xc_train, Xc_test, yc_train, yc_test = train_test_split(
        X[clf_idx], labels[clf_idx], test_size=0.15, stratify=labels[clf_idx], random_state=SEED)
    grids = {
        "K-Nearest Neighbour": (KNeighborsClassifier(), {"n_neighbors": [5, 11, 21]}),
        "Decision Tree": (DecisionTreeClassifier(random_state=SEED), {"max_depth": [4, 8, 12]}),
        "Random Forest": (RandomForestClassifier(random_state=SEED, n_jobs=-1),
                          {"n_estimators": [100, 200], "max_depth": [8, None]}),
    }
    classifiers, fitted = [], {}
    for name, (model, grid) in grids.items():
        search = GridSearchCV(model, grid, cv=5, scoring="f1_macro").fit(Xc_train, yc_train)
        pred = search.predict(Xc_test)
        fitted[name] = search.best_estimator_
        classifiers.append({
            "model": name,
            "best_params": search.best_params_,
            "cv_macro_f1": round(float(search.best_score_), 4),
            "test_accuracy": round(float(accuracy_score(yc_test, pred)), 4),
            "test_macro_f1": round(float(f1_score(yc_test, pred, average="macro")), 4),
        })
        print(f"  {name:<20} macro F1 = {classifiers[-1]['test_macro_f1']:.3f}")
    dummy = DummyClassifier(strategy="most_frequent").fit(Xc_train, yc_train).predict(Xc_test)
    classifiers.append({
        "model": "Majority-class baseline", "best_params": {}, "cv_macro_f1": None,
        "test_accuracy": round(float(accuracy_score(yc_test, dummy)), 4),
        "test_macro_f1": round(float(f1_score(yc_test, dummy, average="macro")), 4),
    })
    importance = sorted(zip(FEATURES, fitted["Random Forest"].feature_importances_), key=lambda p: -p[1])

    # mood names and profiles
    mood_of = name_clusters(kmeans.cluster_centers_)
    lo, hi = tracks[FEATURES].quantile(0.02), tracks[FEATURES].quantile(0.98)
    tracks["cluster"] = labels
    profiles = ((tracks.groupby("cluster")[FEATURES].mean() - lo) / (hi - lo)).clip(0, 1)
    moods = [{
        "cluster": c,
        "name": mood_of[c],
        "blurb": MOODS[mood_of[c]][1],
        "share": round(float((labels == c).mean()), 4),
        "profile": {f: round(float(profiles.loc[c, f]), 3) for f in FEATURES},
    } for c in range(k)]

    pca = PCA(n_components=2, random_state=SEED).fit(X_train)
    xy = pca.transform(X)
    tracks["x"], tracks["y"] = xy[:, 0], xy[:, 1]
    backdrop = tracks.sample(min(1500, len(tracks)), random_state=SEED)[["x", "y", "cluster"]]

    MODEL_PATH.parent.mkdir(exist_ok=True)
    joblib.dump({
        "scaler": scaler, "kmeans": kmeans, "pca": pca,
        "moods": moods,
        "catalogue": tracks[META + FEATURES + ["cluster", "x", "y"]],
        "backdrop": backdrop.round(3).values.tolist(),
        "bounds": [float(np.quantile(xy[:, 0], 0.005)), float(np.quantile(xy[:, 0], 0.995)),
                   float(np.quantile(xy[:, 1], 0.005)), float(np.quantile(xy[:, 1], 0.995))],
    }, MODEL_PATH, compress=3)

    REPORT_PATH.write_text(json.dumps({
        "raw_rows": raw_rows,
        "tracks": len(tracks),
        "genres": int(tracks["track_genre"].nunique()),
        "features": FEATURES,
        "k": k,
        "k_table": k_table,
        "comparison": comparison,
        "baselines": baselines,
        "stability_ari": round(float(np.mean(stability)), 4),
        "held_out_silhouette": round(held_out, 4),
        "classifiers": classifiers,
        "importance": [{"feature": f, "value": round(float(v), 4)} for f, v in importance],
        "pca_variance": round(float(pca.explained_variance_ratio_.sum()), 4),
        "moods": moods,
    }, indent=2))

    print(f"saved {MODEL_PATH.name} and {REPORT_PATH.name} in {time.time() - started:.0f}s")


if __name__ == "__main__":
    main()
