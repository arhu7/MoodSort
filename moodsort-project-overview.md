# MoodSort — Project Overview

MoodSort groups playlists by acoustic similarity using K-Means on eight published Librosa features from the Free Music Archive medium subset. Its mood labels describe cluster sound characteristics, such as amplitude and spectral brightness.

The Flask API supports FMA catalogue search, genre collections, and CSV playlist imports. The React interface visualizes the results on a two-dimensional PCA map. The model report compares clustering methods and shows how well classifiers reproduce the generated labels.
