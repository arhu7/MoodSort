export default function Setup() {
  return (
    <section className="intro">
      <p className="eyebrow">Setup</p>
      <h1>The model has not been trained yet.</h1>
      <p className="lede">Two steps, then restart the app.</p>
      <ol className="steps">
        <li>Download the Spotify Tracks Dataset from Kaggle and save the CSV as <code>data/dataset.csv</code>.</li>
        <li>Run <code>python train.py</code> in this folder.</li>
      </ol>
    </section>
  );
}
