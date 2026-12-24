# MoodSort

[![Python](https://img.shields.io/badge/Python-3.15-3776AB?logo=python&logoColor=white)](https://www.python.org/)
[![React](https://img.shields.io/badge/React-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Flask](https://img.shields.io/badge/Flask-181717?logo=flask&logoColor=white)](https://flask.palletsprojects.com/)
[![scikit-learn](https://img.shields.io/badge/scikit--learn-F7931E?logo=scikitlearn&logoColor=white)](https://scikit-learn.org/)
[![Live Demo](https://img.shields.io/badge/Live_Demo-Render-46E3B7?logo=render&logoColor=black)](https://moodsort.onrender.com/)

A machine learning-powered playlist organizer that discovers musical moods through unsupervised learning, using Spotify audio features to group tracks with similar characteristics.

**[Explore the live application](https://moodsort.onrender.com/)**

## Features

- Automatic playlist grouping using K-Means clustering.
- Searchable catalogue of 81,198 cleaned tracks.
- Playlist construction and CSV imports.
- Interactive mood visualization using PCA.
- Curated music collections.
- Clustering and classification performance analysis.
- Responsive React interface backed by a Flask REST API.
- Verified model artifact provisioning for deployment.

## How It Works

```mermaid
flowchart LR
    A[Spotify Dataset] --> B[Data Preprocessing]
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

The project uses the [Spotify Tracks Dataset](https://www.kaggle.com/datasets/maharshipandya/-spotify-tracks-dataset).

| Attribute | Description |
| --- | --- |
| Source | Kaggle |
| Cleaned catalogue | 81,198 tracks |
| Learning approach | Unsupervised clustering |
| Primary algorithm | K-Means |
| Input features | 8 |
| Visualization | Principal Component Analysis |

### Audio Features

| Feature | Description |
| --- | --- |
| Danceability | Suitability for dancing |
| Energy | Perceived intensity and activity |
| Valence | Musical positivity |
| Tempo | Estimated beats per minute |
| Acousticness | Likelihood of acoustic characteristics |
| Instrumentalness | Likelihood of minimal or absent vocals |
| Loudness | Overall loudness in decibels |
| Speechiness | Presence of spoken words |

## Machine Learning

### Clustering

- K-Means
- Agglomerative Clustering (Ward)
- Gaussian Mixture Model

K-Means is evaluated across values of k from 2 to 10. The final configuration is selected from the range of 4 to 8 clusters based on the silhouette score.

### Classification

- K-Nearest Neighbors
- Decision Tree
- Random Forest

The classifiers are evaluated on their ability to reproduce the generated cluster labels rather than independently annotated human moods.

### Evaluation

- Silhouette Score
- Davies-Bouldin Index
- Calinski-Harabasz Index
- Adjusted Rand Index
- Classification Accuracy
- Macro F1 Score

Principal Component Analysis (PCA) projects the audio features into two dimensions for interactive visualization.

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
│   └── dataset.csv            # Local training dataset
├── models/
│   ├── moodsort.joblib        # Trained model bundle
│   └── report.json            # Evaluation results
├── app.py                     # Flask application and API
├── pipeline.py                # Shared ML preprocessing
├── train.py                   # Model training and evaluation
├── provision_artifacts.sh     # Deployment artifact provisioning
├── requirements.txt
├── Procfile
├── .gitignore
└── README.md
```

The dataset and model artifacts are excluded from version control and must be provisioned separately.

## Getting Started

### Prerequisites

- Python 3.15.3
- Node.js 22.12 or newer (for frontend development)
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/naveedamar/mood_sort.git
cd mood_sort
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

Reuse a trusted, compatible copy of the following files if available:

```text
models/moodsort.joblib
models/report.json
```

Alternatively, download the dataset from [Kaggle](https://www.kaggle.com/datasets/maharshipandya/-spotify-tracks-dataset) and place the CSV at:

```text
data/dataset.csv
```

Train and evaluate the models:

```bash
python train.py
```

This generates the model bundle and evaluation report.

Only load serialized artifacts from trusted sources.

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
| Spotify identifiers | Track URI, Track ID, Spotify ID, id, url |
| Track metadata | Track Name, Artist Name(s) |
| Audio features | All eight supported audio features |

Unmatched tracks are displayed separately in the results.

## Deployment

MoodSort is deployed as a Flask web service on Render. Trained artifacts are provisioned during the build rather than generated at runtime.

### Artifact Storage and Permissions

The model bundle contains 81,198 cleaned catalogue records, including Spotify track identifiers, metadata and audio features.

Although the [dataset card](https://huggingface.co/datasets/maharshipandya/spotify-tracks-dataset) lists a BSD license, permission to redistribute the underlying Spotify data has not been independently verified.

Confirm authorization for the intended hosted use before uploading the artifacts. Private storage does not replace this requirement.

- [Spotify Developer Terms](https://developer.spotify.com/terms)
- [Spotify Developer Policy](https://developer.spotify.com/policy)

Once authorized:

1. Create a private GitHub repository for model artifacts.
2. Upload `moodsort.joblib` and `report.json` as release assets.
3. Obtain their numeric asset IDs.
4. Create a fine-grained access token with read-only Contents permission for the artifact repository.

See the [GitHub release assets API](https://docs.github.com/en/rest/releases/assets) for details.

### Render Configuration

| Setting | Value |
| --- | --- |
| Runtime | Python 3 |
| Branch | main |
| Root Directory | Leave blank |
| Build Command | `pip install -r requirements.txt && bash provision_artifacts.sh` |
| Start Command | `gunicorn app:app --bind 0.0.0.0:$PORT --workers 1` |
| Health Check | `/healthz` |

### Environment Variables

| Variable | Description |
| --- | --- |
| `PYTHON_VERSION` | `3.15.3` |
| `MOODSORT_ARTIFACT_REPO` | Private repository in owner/repo format |
| `MOODSORT_ARTIFACT_TOKEN` | Read-only GitHub access token |
| `MOODSORT_MODEL_ASSET_ID` | Model release asset ID |
| `MOODSORT_REPORT_ASSET_ID` | Report release asset ID |
| `MOODSORT_MODEL_SHA256` | Expected model checksum |
| `MOODSORT_REPORT_SHA256` | Expected report checksum |

Keep access tokens in Render's environment settings. Never commit them to Git.

### Artifact Integrity

SHA-256 checksums for the verified artifact pair:

**moodsort.joblib**

```text
a432752e13a9b1085d59cba3e8fb4b457eb9a73da5443cfd36d7e942472553fd
```

**report.json**

```text
d21b1a5a55b08c480ae85939be0aab13ba6d0ed88173d5f6bd1cdfe6319f82e6
```

The deployment script downloads and verifies both artifacts before deployment. Update the asset IDs and corresponding checksums together when releasing a new trained model.

The `/healthz` endpoint returns HTTP 503 if either artifact is unavailable. Server logs provide additional diagnostic information.

## Limitations

- Mood labels are inferred from audio feature patterns rather than human-annotated emotions.
- Catalogue coverage is limited to the source dataset.
- Classification scores measure agreement with generated cluster labels, not human mood recognition accuracy.
- Free-tier hosting may introduce cold-start delays.

## Contributors

- Arham Abbas
- Abdullah
- [Naveed](https://github.com/naveedamar)

Developed as a final project for **Machine Learning (AIL-301)** at Bahria University, Karachi Campus.
