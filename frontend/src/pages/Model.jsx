import { useEffect, useState } from "react";
import { api, FEATURE_LABELS } from "../lib/api.js";
import CountUp from "../components/CountUp.jsx";
import { useReveal } from "../lib/reveal.js";

function Section({ className = "", children }) {
  const ref = useReveal();
  return <section ref={ref} className={`report reveal ${className}`}>{children}</section>;
}

const f3 = (v) => (v == null ? "n/a" : v.toFixed(3));
const int = (v) => Math.round(v).toLocaleString();

export default function Model() {
  const [r, setReport] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => { api("/api/report").then(setReport, (e) => setError(e.message)); }, []);

  if (error) return <p className="message error">{error}</p>;
  if (!r) return <div className="page-loading" aria-busy="true" />;

  const topSil = Math.max(...r.k_table.map((row) => row.silhouette));
  const topImp = r.importance[0].value;
  const moods = [...r.moods].sort((a, b) => b.share - a.share);

  return (
    <>
      <section className="intro rise" style={{ "--i": 0 }}>
        <p className="eyebrow">Model report</p>
        <h1>How the moods were learned.</h1>
        <p className="lede">
          Based on the FMA medium subset by Defferrard, Benzi, Vandergheynst and Bresson (2017).
          MoodSort selects and scales published Librosa summaries and groups the tracks by acoustic similarity.{" "}
          <a href="https://github.com/mdeff/fma">FMA dataset</a>{" · "}
          <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
        </p>
      </section>

      <section className="stats rise" style={{ "--i": 1 }}>
        <div data-spotlight><CountUp value={r.raw_rows} /><span className="cap">tracks in FMA medium</span></div>
        <div data-spotlight><CountUp value={r.tracks} /><span className="cap">tracks with usable features</span></div>
        <div data-spotlight><CountUp value={r.genres} /><span className="cap">genres</span></div>
        <div data-spotlight><CountUp value={r.k} duration={700} /><span className="cap">mood clusters</span></div>
      </section>

      <Section>
        <h2>Choosing k</h2>
        <p className="note">
          K-Means was fitted for k from 2 to 10. The chosen k is the one with the highest silhouette
          score among k = 4 to 8; fewer than four groups does not make a useful sorter. Inertia
          measures how close tracks are to their group centers (lower is tighter). Silhouette
          summarizes how cohesive and distinct the groups are (higher is better).
        </p>
        <div className="table-scroll" role="region" aria-label="Cluster count selection results" tabIndex={0}>
          <table>
            <thead><tr><th>k</th><th className="r">Inertia</th><th className="r">Silhouette</th><th /></tr></thead>
            <tbody>
              {r.k_table.map((row) => (
                <tr key={row.k} className={row.k === r.k ? "chosen" : undefined}>
                  <td>{row.k}{row.k === r.k && <span className="tag">chosen</span>}</td>
                  <td className="r">{int(row.inertia)}</td>
                  <td className="r">{f3(row.silhouette)}</td>
                  <td className="bar-cell"><span className="bar" style={{ "--w": row.silhouette / topSil }} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section>
        <h2>Clustering comparison</h2>
        <p className="note">
          All models use k = {r.k} and are scored on the same {r.comparison_tracks.toLocaleString()} validation tracks.
          Silhouette summarizes group cohesion and separation. Calinski-Harabasz compares group
          separation with within-group spread (higher is better); Davies–Bouldin compares group
          overlap (lower is better). These scores describe cluster structure, not prediction accuracy.
        </p>
        <div className="table-scroll" role="region" aria-label="Clustering model comparison results" tabIndex={0}>
          <table>
            <thead><tr><th>Model</th><th className="r">Silhouette</th><th className="r">Davies-Bouldin</th><th className="r">Calinski-Harabasz</th></tr></thead>
            <tbody>
              {[...r.comparison.map((row) => [row, false]), ...r.baselines.map((row) => [row, true])].map(([row, muted]) => (
                <tr key={row.model} className={muted ? "muted" : undefined}>
                  <td>{row.model}</td>
                  <td className="r">{f3(row.silhouette)}</td>
                  <td className="r">{f3(row.davies_bouldin)}</td>
                  <td className="r">{int(row.calinski_harabasz)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="note">
          Stability: mean Adjusted Rand Index of {f3(r.stability_ari)} across ten random seeds.
          Silhouette on held-out tracks: {f3(r.held_out_silhouette)}.
        </p>
      </Section>

      <Section>
        <h2>Classifiers on the cluster labels</h2>
        <p className="note">
          Tuned with 5-fold cross validation and scored on a official FMA test split. CV macro F1
          averages the F1 score across mood classes over five data splits, giving each mood equal
          weight; higher values mean more consistent reproduction of the cluster labels.
        </p>
        <div className="table-scroll" role="region" aria-label="Classifier evaluation results" tabIndex={0}>
          <table>
            <thead><tr><th>Model</th><th className="r">CV macro F1</th><th className="r">Test accuracy</th><th className="r">Test macro F1</th></tr></thead>
            <tbody>
              {r.classifiers.map((row) => (
                <tr key={row.model} className={row.cv_macro_f1 == null ? "muted" : undefined}>
                  <td>{row.model}</td>
                  <td className="r">{f3(row.cv_macro_f1)}</td>
                  <td className="r">{f3(row.test_accuracy)}</td>
                  <td className="r">{f3(row.test_macro_f1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section className="two-col">
        <div>
          <h2>Feature importance</h2>
          <p className="note">From the Random Forest; these scores show relative contribution, not cause and effect.</p>
          <ul className="bars">
            {r.importance.map((row) => (
              <li key={row.feature}>
                <span>{FEATURE_LABELS[row.feature]}</span>
                <span className="track"><span className="bar" style={{ "--w": row.value / topImp }} /></span>
                <span className="r">{f3(row.value)}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2>Moods</h2>
          <p className="note">
            Mood names describe acoustic patterns. They are unvalidated as emotion labels.
            RMS measures signal amplitude, centroid describes where spectral energy is centered,
            and bandwidth describes how widely that energy is spread. Profiles are scaled from
            0 to 1 relative to the catalogue.
          </p>
          <div className="table-scroll" role="region" aria-label="Mood cluster profiles" tabIndex={0}>
            <table>
              <thead><tr><th>Mood</th><th className="r">Share</th><th className="r">RMS</th><th className="r">Centroid</th><th className="r">Bandwidth</th></tr></thead>
              <tbody>
                {moods.map((m) => (
                  <tr key={m.name}>
                    <td>{m.name}</td>
                    <td className="r">{(100 * m.share).toFixed(1)}%</td>
                    <td className="r">{m.profile.rms.toFixed(2)}</td>
                    <td className="r">{m.profile.spectral_centroid.toFixed(2)}</td>
                    <td className="r">{m.profile.spectral_bandwidth.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Section>

      <Section>
        <h2>About MoodSort</h2>
        <p className="note">
          MoodSort is an interactive music sorting web app that reads user input to detect moods and
          organize tracks in real time. Built as final project for Machine Learning course at Bahria
          University by{" "}
          <a href="https://www.linkedin.com/in/syedarham7/" target="_blank" rel="noopener noreferrer">
            Arham Abbas
          </a>
          , Abdullah Memon, and{" "}
          <a href="https://www.linkedin.com/in/naveedamarguriro/" target="_blank" rel="noopener noreferrer">
            Naveed Amar Guriro
          </a>
          .
        </p>
      </Section>
    </>
  );
}
