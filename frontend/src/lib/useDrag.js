import { useEffect, useRef } from "react";
import { nudgeSpin } from "./scrollMotion.js";

// Drag-and-throw with a spring home. While held, the element follows the
// pointer exactly; on release it springs back with the throw's momentum.
// All work happens in one rAF loop that writes a transform, and the loop
// sleeps whenever the element is at rest.
const STIFFNESS = 180;
const DAMPING = 14;
const MAX_TILT = 18;

export function useDrag() {
  const ref = useRef(null);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    let x = 0, y = 0, vx = 0, vy = 0;
    let dragging = false;
    let grabX = 0, grabY = 0, lastX = 0, lastY = 0, lastT = 0;
    let target = null;
    let frame = 0, prev = 0;

    const write = () => {
      const tilt = Math.max(-MAX_TILT, Math.min(MAX_TILT, vx / 60));
      const speed = Math.min(1, Math.hypot(vx, vy) / 2500);
      node.style.transform =
        `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) rotate(${tilt.toFixed(2)}deg) scale(${(dragging ? 1.06 : 1) + speed * 0.04})`;
    };

    const tick = (now) => {
      const dt = Math.min(0.032, (now - prev) / 1000 || 0.016);
      prev = now;
      if (dragging && target) {
        // Follow the pointer; velocity is measured for tilt and the throw.
        const nx = target.x - grabX, ny = target.y - grabY;
        const ivx = (nx - x) / dt, ivy = (ny - y) / dt;
        vx += (ivx - vx) * 0.35;
        vy += (ivy - vy) * 0.35;
        x = nx; y = ny;
      } else {
        // Damped spring back to the origin.
        vx += (-STIFFNESS * x - DAMPING * vx) * dt;
        vy += (-STIFFNESS * y - DAMPING * vy) * dt;
        x += vx * dt;
        y += vy * dt;
      }
      write();
      const resting = !dragging && Math.abs(x) < 0.3 && Math.abs(y) < 0.3 && Math.hypot(vx, vy) < 4;
      if (resting) {
        x = y = vx = vy = 0;
        node.style.transform = "";
        frame = 0;
      } else {
        frame = requestAnimationFrame(tick);
      }
    };

    const wake = () => {
      if (frame) return;
      prev = performance.now();
      frame = requestAnimationFrame(tick);
    };

    const onDown = (e) => {
      if (e.button !== 0) return;
      dragging = true;
      node.setPointerCapture(e.pointerId);
      node.classList.add("dragging");
      grabX = e.clientX - x;
      grabY = e.clientY - y;
      target = { x: e.clientX, y: e.clientY };
      lastX = e.clientX; lastY = e.clientY; lastT = e.timeStamp;
      wake();
    };

    const onMove = (e) => {
      if (!dragging) return;
      target = { x: e.clientX, y: e.clientY };
      // Spin the waves with the drag, like turning the disc by hand.
      const dt = Math.max(1, e.timeStamp - lastT);
      nudgeSpin(((e.clientX - lastX) - (e.clientY - lastY)) * 0.9, Math.min(1, Math.hypot(e.clientX - lastX, e.clientY - lastY) / dt / 2));
      lastX = e.clientX; lastY = e.clientY; lastT = e.timeStamp;
    };

    const onUp = (e) => {
      if (!dragging) return;
      dragging = false;
      target = null;
      node.classList.remove("dragging");
      if (node.hasPointerCapture(e.pointerId)) node.releasePointerCapture(e.pointerId);
      wake();
    };

    node.addEventListener("pointerdown", onDown);
    node.addEventListener("pointermove", onMove);
    node.addEventListener("pointerup", onUp);
    node.addEventListener("pointercancel", onUp);
    return () => {
      cancelAnimationFrame(frame);
      node.removeEventListener("pointerdown", onDown);
      node.removeEventListener("pointermove", onMove);
      node.removeEventListener("pointerup", onUp);
      node.removeEventListener("pointercancel", onUp);
    };
  }, []);

  return ref;
}
