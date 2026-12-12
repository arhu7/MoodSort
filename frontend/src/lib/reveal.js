import { useEffect, useRef } from "react";

// One IntersectionObserver for the whole app. Elements get the class "in"
// the first time they enter the viewport, and are then forgotten.
let observer;
const callbacks = new WeakMap();

function getObserver() {
  observer ??= new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("in");
      callbacks.get(entry.target)?.();
      observer.unobserve(entry.target);
    }
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
  return observer;
}

export function useReveal(onReveal) {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (onReveal) callbacks.set(node, onReveal);
    getObserver().observe(node);
    return () => getObserver().unobserve(node);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return ref;
}

// Cursor spotlight: one delegated, rAF-throttled pointer listener writes the
// pointer position into --mx / --my on whichever [data-spotlight] is hovered.
let spotlightOn = false;
export function enableSpotlight() {
  if (spotlightOn || !window.matchMedia("(hover: hover)").matches) return;
  spotlightOn = true;
  let pending = null;
  document.addEventListener("pointermove", (e) => {
    const target = e.target.closest?.("[data-spotlight]");
    if (!target) return;
    const first = pending === null;
    pending = { target, x: e.clientX, y: e.clientY };
    if (!first) return;
    requestAnimationFrame(() => {
      const { target: t, x, y } = pending;
      const box = t.getBoundingClientRect();
      t.style.setProperty("--mx", `${x - box.left}px`);
      t.style.setProperty("--my", `${y - box.top}px`);
      pending = null;
    });
  }, { passive: true });
}
