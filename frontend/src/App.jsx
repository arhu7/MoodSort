import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import Logo from "./components/Logo.jsx";
import Aurora from "./components/Aurora.jsx";
import { enableSpotlight } from "./lib/reveal.js";
import Sorter from "./pages/Sorter.jsx";
import Setup from "./pages/Setup.jsx";
import { api } from "./lib/api.js";
import { subscribeScroll } from "./lib/scrollMotion.js";

// The model report is only needed on its own page: load it on demand.
const loadModel = () => import("./pages/Model.jsx");
const Model = lazy(loadModel);

const ROUTES = { "/": "Sorter", "/model": "Model" };

function usePath() {
  const [path, setPath] = useState(() => (ROUTES[location.pathname] ? location.pathname : "/"));
  useEffect(() => {
    const onPop = () => setPath(location.pathname);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const go = useCallback((to) => {
    if (to === location.pathname) return;
    history.pushState(null, "", to);
    setPath(to);
    window.scrollTo({ top: 0 });
  }, []);
  return [path, go];
}

function Header({ path, go }) {
  const ref = useRef(null);

  // Toggle the glass header with a class, not with state.
  useEffect(() => {
    const node = ref.current;
    let solid = null;
    return subscribeScroll(() => {
      const next = window.scrollY > 8;
      if (next !== solid) node.classList.toggle("scrolled", (solid = next));
    });
  }, []);

  const link = (to, label) => (
    <a
      href={to}
      aria-current={path === to ? "page" : undefined}
      onMouseEnter={to === "/model" ? loadModel : undefined}
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
        e.preventDefault();
        go(to);
      }}
    >
      {label}
    </a>
  );

  return (
    <header className="site-header" ref={ref}>
      <div className="wrap">
        <a className="brand" href="/" onClick={(e) => { e.preventDefault(); go("/"); }}>
          <Logo size={36} />
          <span>MoodSort</span>
        </a>
        <nav>
          {link("/", "Sorter")}
          {link("/model", "Model")}
        </nav>
      </div>
    </header>
  );
}

export default function App() {
  const [path, go] = usePath();
  const [meta, setMeta] = useState(null);

  useEffect(enableSpotlight, []);

  useEffect(() => {
    api("/api/meta").then(setMeta, () => setMeta({ ready: false, report: false }));
  }, []);

  useEffect(() => {
    document.title = path === "/model" ? "Model | MoodSort" : "MoodSort";
  }, [path]);

  let page = <div className="page-loading" aria-busy="true" />;
  if (meta) {
    if (path === "/model") {
      page = meta.report ? (
        <Suspense fallback={<div className="page-loading" aria-busy="true" />}>
          <Model />
        </Suspense>
      ) : <Setup />;
    } else {
      page = meta.ready ? <Sorter meta={meta} /> : <Setup />;
    }
  }

  return (
    <>
      <Aurora />
      <Header path={path} go={go} />
      <main className="wrap page" key={meta ? path : "loading"}>{page}</main>
      <footer className="site-footer">
        <div className="wrap">
          <span>AIL-301 Machine Learning Lab, Bahria University Karachi</span>
          <span>Naveed, Abdullah, Arham Abbas</span>
        </div>
      </footer>
    </>
  );
}
