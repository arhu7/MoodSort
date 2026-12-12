import { useRef } from "react";
import { useReveal } from "../lib/reveal.js";

// Counts up once when scrolled into view, writing text directly to the node.
export default function CountUp({ value, duration = 1100 }) {
  const text = useRef(null);
  const ref = useReveal(() => {
    const node = text.current;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 4);
      node.textContent = Math.round(value * eased).toLocaleString();
      if (t < 1) requestAnimationFrame(step);
    };
    node.textContent = "0";
    requestAnimationFrame(step);
  });
  return <span className="num" ref={ref}><span ref={text}>{value.toLocaleString()}</span></span>;
}
