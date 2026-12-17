# MoodSort

Sorts a playlist into moods with K-Means clustering on Spotify audio features.
Built as the final project for (AIL-301) Machine Learning course at Bahria University Karachi by Arham Abbas, Abdullah and Naveed.
**Live Demo:** [https://moodsort.onrender.com/](https://moodsort.onrender.com/)

## Run it

You need Python 3.10 or newer.

1. Open this folder in VS Code and open a terminal (Terminal > New Terminal).

2. Create a virtual environment and install the packages.

   Windows:

       python -m venv .venv
       .venv\Scripts\activate
       pip install -r requirements.txt

   macOS / Linux:

       python3 -m venv .venv
       source .venv/bin/activate
       pip install -r requirements.txt

3. Download the Spotify Tracks Dataset from Kaggle and save the CSV as `data/dataset.csv`.

   https://www.kaggle.com/datasets/maharshipandya/-spotify-tracks-dataset

4. Train the models. This takes a few minutes and only has to be done once.

       python train.py

5. Build the React frontend (needs Node 20 or newer). Repeat after any change in `frontend/`.

       cd frontend
       npm install
       npm run build
       cd ..

   For live editing, run `npm run dev` in `frontend/` next to `python app.py` and open the
   address Vite prints; API calls are passed through to Flask.

6. Start the app and open http://127.0.0.1:5000

       python app.py

The two run configurations in `.vscode/launch.json` do steps 4 and 5 from the Run and Debug panel.

## What is in the folder

    app.py            Flask app: pages and JSON API
    train.py          Training and evaluation script
    pipeline.py       Cleaning, feature list and mood naming shared by both
    templates/        HTML pages
    static/           CSS and JavaScript
    data/             dataset.csv goes here
    models/           written by train.py (moodsort.joblib, report.json)

## How it works

`train.py` cleans the dataset (missing values, zero tempo, duplicate tracks), standardises eight
audio features, and fits K-Means for k = 2 to 10. It keeps the k with the best silhouette score
between 4 and 8, compares K-Means with agglomerative clustering and a Gaussian mixture model, and
checks stability across random seeds. KNN, Decision Tree and Random Forest classifiers are then
trained on the cluster labels. Each cluster is named from its centroid.

The app loads the saved scaler, K-Means model and PCA. A playlist can be built by searching the
catalogue or by uploading a CSV. The Model page shows the evaluation numbers from the last
training run.

## Playlist CSV format

Any CSV with one of these works:

- a Spotify track ID, URI or link column (`Track URI`, `Track ID`, `Spotify ID`, `id`, `url`)
- track and artist name columns (`Track Name`, `Artist Name(s)`)
- the eight audio feature columns themselves, for songs that are not in the catalogue

Songs that cannot be matched are listed under the result.

## Deploying

The app is a standard WSGI app. For Render, set the Root Directory to
`machine-learning/projects/mood_sort`, use `pip install -r requirements.txt` as the build
command, and use this start command:

    gunicorn app:app --bind 0.0.0.0:$PORT

The `models/` folder and built `static/dist/` frontend must be present in the deployed project.
The model bundle and report are loaded once when each server process starts.
