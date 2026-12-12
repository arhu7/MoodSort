import { memo, useEffect, useRef } from "react";
import { subscribeScroll } from "../lib/scrollMotion.js";

// Slow-drifting blurred colour fields behind the page. The drift is a CSS
// animation on transform; scroll only nudges one variable for parallax.
function Aurora() {
  const ref = useRef(null);
  useEffect(() => {
    const node = ref.current;
    return subscribeScroll(({ progress }) => node.style.setProperty("--p", progress.toFixed(3)));
  }, []);
  return (
    <div className="aurora" ref={ref} aria-hidden="true">
      <span className="blob b1" />
      <span className="blob b2" />
      <span className="blob b3" />
      <div className="grain" />
    </div>
  );
}

export default memo(Aurora);
