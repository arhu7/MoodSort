# MoodSort

[![Python](https://img.shields.io/badge/Python-3.15-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![React](https://img.shields.io/badge/React-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Flask](https://img.shields.io/badge/Flask-181717?logo=flask&logoColor=white)](https://flask.palletsprojects.com/)
[![scikit-learn](https://img.shields.io/badge/scikit--learn-F7931E?logo=scikitlearn&logoColor=white)](https://scikit-learn.org/)
[![Live Demo](https://img.shields.io/badge/Live_Demo-Render-46E3B7?logo=render&logoColor=black)](https://moodsort.onrender.com/)

MoodSort groups playlists by acoustic similarity using published Librosa features from the Free Music Archive (FMA).

**[Explore the live application](https://moodsort.onrender.com/)**

## Features

- Automatic playlist grouping using K-Means clustering.
- Searchable FMA catalogue by track, artist, album, genre, or FMA ID.
- Playlist construction and CSV imports.
- Interactive mood visualization using PCA.
- FMA genre collections with original abstract covers.
- Clustering and classification performance analysis.
- Responsive React interface backed by a Flask REST API.
- Verified model artifact provisioning for deployment.

## How It Works

```mermaid
flowchart LR
    A[FMA Metadata and Librosa Features] --> B[Data Preprocessing]
    B --> C[Feature Scaling]
    C --> D[K-Means Clustering]
    D --> E[Mood Assignment]
    E --> F[Saved Model]
    G[User Playlist] --> H[Flask API]
    F --> H
    H --> I[Mood Groups]
    I --> J[React Interface]
```

The training pipeline cleans and standardizes audio features, evaluates different cluster configurations, compares machine learning algorithms, and assigns descriptive mood labels to the selected clusters.

The application loads the trained model and organizes playlists without requiring retraining during normal operation.

## Dataset

MoodSort uses the FMA medium subset. It joins track title, artist name, album title, top-level
genre and listen count from `tracks.csv` to eight independently extracted numerical summaries in
`features.csv` by FMA track ID. Preprocessing filters missing titles, artists and non-finite or
missing selected features, excludes zero-RMS tracks, and keeps the official FMA split assignments.
Listen counts rank catalogue results and select genre collections. The models use the Librosa features.

The upstream metadata archive also contains Echo Nest tables. Acquisition verifies the archive
against the upstream checksum and extracts only `tracks.csv` and `features.csv`. Audio files and
album artwork are outside the app's scope. [Official FMA dataset](https://github.com/mdeff/fma) · [FMA feature extraction](https://github.com/mdeff/fma/blob/master/features.py)

### Attribution and License

FMA metadata and author-produced features are credited to Michaël Defferrard, Kirell Benzi,
Pierre Vandergheynst, and Xavier Bresson, *FMA: A Dataset for Music Analysis*, ISMIR 2017.
The upstream project describes FMA as intended for research and publishes metadata under CC BY 4.0.
MoodSort selects, cleans, joins and scales these fields, then adds cluster labels and PCA
coordinates. The same attribution and source apply to the catalogue embedded in the trained
bundle. Track recordings carry separate artist-selected licenses. [FMA paper](https://arxiv.org/abs/1612.01840) · [FMA licenses](https://github.com/mdeff/fma#acknowledgments-and-licenses) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)

### Audio Features

Use the FMA column summaries below (including the same extractor and units for any CSV input).

| CSV column | FMA summary |
| --- | --- |
| `rms` | Mean frame root-mean-square amplitude (`rmse`) |
| `rms_std` | Standard deviation of frame RMS amplitude |
| `spectral_centroid` | Mean spectral centroid in Hz |
| `spectral_bandwidth` | Mean spectral bandwidth in Hz |
| `spectral_contrast` | Mean spectral contrast, FMA band `03` |
| `mfcc_2`, `mfcc_3` | Mean mel-frequency cepstral coefficients `02` and `03` |
| `zcr` | Mean frame zero-crossing rate |

## Machine Learning

### Clustering

- K-Means
- Agglomerative Clustering (Ward)
- Gaussian Mixture Model

K-Means is evaluated across values of k from 2 to 10. The final configuration is selected from the range of 4 to 8 clusters based on silhouette on the official FMA validation split. Scaling, the deployed clustering model, and PCA are fitted on the training split. The report compares K-Means, Ward and Gaussian mixture labels on the same validation sample, and evaluates the selected model on the official test split.

### Classification

- K-Nearest Neighbors
- Decision Tree
- Random Forest

Classifier tuning uses five-fold cross-validation on the training split. Test accuracy and macro F1 measure how well each classifier reproduces K-Means assignments on the official test split.

### Evaluation

- Silhouette Score
- Davies-Bouldin Index
- Calinski-Harabasz Index
- Adjusted Rand Index
- Classification Accuracy
- Macro F1 Score

Principal Component Analysis (PCA) projects the audio features into two dimensions for interactive visualization.

### FMA Evaluation

The saved run used 25,000 tracks across 19,922 training, 2,505 validation, and 2,573 test rows.
Validation selected four clusters. The K-Means silhouette was 0.1972 on validation and 0.1994
on test. The two PCA axes explain 65.6% of training variance.

| Classifier | Test macro F1 |
| --- | ---: |
| K-Nearest Neighbour | 0.9673 |
| Decision Tree | 0.9225 |
| Random Forest | 0.9709 |
| Majority-class baseline | 0.1285 |

See [the evaluation report](models/report.json) for the clustering comparisons, stability and feature importance.

## Tech Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, Vite, CSS |
| Backend | Python, Flask, Gunicorn |
| Machine Learning | scikit-learn |
| Data Processing | Pandas, NumPy, SciPy |
| Model Serialization | Joblib |
| Deployment | Render |
| Version Control | Git, GitHub |

## Project Structure

```text
mood_sort/
├── frontend/                  # React application
├── static/dist/               # Compiled frontend
├── data/
│   └── fma_metadata/          # Local tracks.csv and features.csv
├── models/
│   ├── moodsort.joblib        # Trained model bundle
│   └── report.json            # Evaluation results
├── app.py                     # Flask application and API
├── pipeline.py                # Shared ML preprocessing
├── download_fma.py            # Verified FMA metadata acquisition
├── train.py                   # Model training and evaluation
├── provision_artifacts.sh     # Deployment artifact provisioning
├── requirements.txt
├── Procfile
├── .gitignore
└── README.md
```

Raw training tables remain excluded from Git. The FMA model bundle and report can be versioned as a pair.

## Getting Started

### Prerequisites

- Python 3.15.3
- Node.js 22.12 or newer (for frontend development)
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/naveedamar/MoodSort.git
cd MoodSort
```

### 2. Install Dependencies

Create a virtual environment:

```bash
python -m venv .venv
```

Activate it on Linux or macOS:

```bash
source .venv/bin/activate
```

On Windows:

```powershell
.venv\Scripts\activate
```

Install the required packages:

```bash
pip install -r requirements.txt
```

### 3. Prepare Model Artifacts

Use the matching `models/moodsort.joblib` and `models/report.json` for local development. To
regenerate both files from the official metadata archive (about 342 MiB), run the following.

```bash
python download_fma.py
python train.py
```

If you already downloaded the official archive, run
`python download_fma.py --archive /path/to/fma_metadata.zip`. The script applies the same
upstream checksum in both cases. Only load serialized models from trusted sources.

### 4. Build the Frontend

The repository includes the compiled frontend. Rebuilding is only necessary after modifying frontend source files.

```bash
cd frontend
npm ci
npm run build
cd ..
```

### 5. Run the Application

```bash
python app.py
```

Open http://127.0.0.1:5000 in your browser.

Verify model availability at http://127.0.0.1:5000/healthz.

For frontend development with hot reloading, run `npm run dev` from the frontend directory alongside the Flask server.

## Playlist Import

MoodSort supports CSV files containing any of the following:

| Format | Supported Columns |
| --- | --- |
| FMA identifiers | `FMA Track ID`, `FMA ID`, `Track ID`, or `id` (integer, optionally zero-padded or prefixed with `fma:`) |
| Track metadata | Track Name, Artist Name(s) |
| Librosa summaries | All eight numeric columns listed above |

Unmatched tracks are displayed separately in the results. CSV exports include `fma_track_id` for round-trip imports.

## Deployment

Render validates the versioned artifact pair during the build. Each Gunicorn process loads it
from the deployed build on startup. Training and dataset acquisition run separately.

### Render Configuration

| Setting | Value |
| --- | --- |
| Runtime | Python 3 |
| Branch | Branch containing the FMA migration and its matching model/report pair |
| Root Directory | Leave blank |
| Build Command | `pip install -r requirements.txt && bash provision_artifacts.sh` |
| Start Command | `gunicorn app:app --bind 0.0.0.0:$PORT --workers 1` |
| Health Check | `/healthz` |

Set `PYTHON_VERSION=3.15.3`. For the versioned artifacts, clear `MOODSORT_ARTIFACT_REPO`
and remove the legacy artifact token, asset IDs and hashes from the Render service.

To use private release assets instead, attach the current model/report pair to a release in
your private GitHub artifact repository and include the FMA attribution above in the release
description. Set `MOODSORT_ARTIFACT_REPO` to `owner/repo` and
`MOODSORT_ARTIFACT_TOKEN` to a fine-grained token with read-only Contents permission.
Set `MOODSORT_MODEL_ASSET_ID` and `MOODSORT_REPORT_ASSET_ID` to their numeric asset IDs,
and `MOODSORT_MODEL_SHA256` and `MOODSORT_REPORT_SHA256` to the SHA-256 hashes of those
same files. [GitHub release assets API](https://docs.github.com/en/rest/releases/assets)

Both deployment paths validate the FMA feature schema and the matching report. The
`/healthz` endpoint returns HTTP 503 if either file is unavailable or invalid.

## Limitations

- Mood labels describe relative amplitude and spectral patterns. They have no ground-truth emotion, danceability, or valence annotations.
- Catalogue coverage is limited to the FMA medium subset and its usable feature rows.
- Free-tier hosting may introduce cold-start delays.
