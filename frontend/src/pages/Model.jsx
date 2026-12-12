import { useEffect, useState } from "react";
import { api } from "../lib/api.js";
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
        <p className="lede">Numbers on this page come from the last run of <code>train.py</code>.</p>
      </section>

      <section className="stats rise" style={{ "--i": 1 }}>
        <div data-spotlight><CountUp value={r.raw_rows} /><span className="cap">rows in the dataset</span></div>
        <div data-spotlight><CountUp value={r.tracks} /><span className="cap">unique tracks after cleaning</span></div>
        <div data-spotlight><CountUp value={r.genres} /><span className="cap">genres</span></div>
        <div data-spotlight><CountUp value={r.k} duration={700} /><span className="cap">mood clusters</span></div>
      </section>

      <Section>
        <h2>Choosing k</h2>
        <p className="note">
          K-Means was fitted for k from 2 to 10. The chosen k is the one with the highest silhouette
          score among k = 4 to 8; fewer than four groups does not make a useful sorter.
        </p>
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
      </Section>

      <Section>
        <h2>Clustering comparison</h2>
        <p className="note">
          All models use k = {r.k} and are scored on the same 10,000-track sample.
          Higher is better for silhouette and Calinski-Harabasz; lower is better for Davies-Bouldin.
        </p>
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
        <p className="note">
          Stability: mean Adjusted Rand Index of {f3(r.stability_ari)} across ten random seeds.
          Silhouette on held-out tracks: {f3(r.held_out_silhouette)}.
        </p>
      </Section>

      <Section>
        <h2>Classifiers on the cluster labels</h2>
        <p className="note">Tuned with 5-fold cross validation and scored on a held-out 15% test split.</p>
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
      </Section>

      <Section className="two-col">
        <div>
          <h2>Feature importance</h2>
          <p className="note">From the Random Forest.</p>
          <ul className="bars">
            {r.importance.map((row) => (
              <li key={row.feature}>
                <span>{row.feature}</span>
                <span className="track"><span className="bar" style={{ "--w": row.value / topImp }} /></span>
                <span className="r">{f3(row.value)}</span>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h2>Moods</h2>
          <p className="note">Named from each cluster centroid. Share is of the whole catalogue.</p>
          <table>
            <thead><tr><th>Mood</th><th className="r">Share</th><th className="r">Energy</th><th className="r">Valence</th><th className="r">Acoustic</th></tr></thead>
            <tbody>
              {moods.map((m) => (
                <tr key={m.name}>
                  <td>{m.name}</td>
                  <td className="r">{(100 * m.share).toFixed(1)}%</td>
                  <td className="r">{m.profile.energy.toFixed(2)}</td>
                  <td className="r">{m.profile.valence.toFixed(2)}</td>
                  <td className="r">{m.profile.acousticness.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
    </>
  );
}
