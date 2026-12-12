// One shared, passive scroll listener drives every scroll-reactive element.
// It runs a requestAnimationFrame loop only while there is motion to show,
// and hands raw numbers to subscribers, which write CSS variables straight to
// the DOM. Nothing here touches React state, so scrolling never re-renders.

const subscribers = new Set();
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const state = { spin: 0, velocity: 0, direction: 1, progress: 0 };
let lastY = window.scrollY;
let spinSpeed = 0;
let frame = 0;
let lastTime = 0;

const FRICTION = 0.92; // momentum decay per 16 ms once the hand lets go
const SPIN_PER_PX = 0.45; // degrees of rotation per pixel scrolled

// The scrollable height is cached and refreshed only when the page resizes,
// so the animation loop never forces a layout.
let maxScroll = 0;
function remeasure() {
  maxScroll = document.documentElement.scrollHeight - window.innerHeight;
}
function measure() {
  state.progress = maxScroll > 0 ? Math.min(1, Math.max(0, window.scrollY / maxScroll)) : 0;
}

function publish() {
  subscribers.forEach((fn) => fn(state));
}

function tick(now) {
  const dt = Math.min(64, now - lastTime || 16);
  lastTime = now;

  const y = window.scrollY;
  const dy = y - lastY;
  lastY = y;

  if (dy !== 0) {
    // The hand is on the wheel: rotation follows the scroll one to one.
    spinSpeed = dy * SPIN_PER_PX;
    state.direction = Math.sign(dy);
  } else {
    // Let go: keep turning and ease out.
    spinSpeed *= Math.pow(FRICTION, dt / 16);
  }
  state.spin = (state.spin + spinSpeed) % 360;

  const target = Math.min(1, Math.abs(dy) / dt / 2.5);
  state.velocity += (target - state.velocity) * (target > state.velocity ? 0.35 : 0.08);

  measure();
  publish();

  if (Math.abs(spinSpeed) > 0.02 || state.velocity > 0.002 || dy !== 0) {
    frame = requestAnimationFrame(tick);
  } else {
    state.velocity = 0;
    spinSpeed = 0;
    publish();
    frame = 0;
  }
}

function wake() {
  if (frame || reduceMotion.matches) return;
  lastTime = performance.now();
  frame = requestAnimationFrame(tick);
}

// Lets other input (dragging the logo) turn the waves through the same
// momentum loop, so scroll and drag blend into one motion.
export function nudgeSpin(degrees, energy = 0) {
  if (reduceMotion.matches) return;
  spinSpeed += degrees * 0.25;
  state.velocity = Math.max(state.velocity, energy);
  state.direction = degrees < 0 ? -1 : 1;
  if (!frame) {
    lastTime = performance.now();
    frame = requestAnimationFrame(tick);
  }
}

let listening = false;

export function subscribeScroll(fn) {
  subscribers.add(fn);
  if (!listening) {
    listening = true;
    window.addEventListener("scroll", wake, { passive: true });
    new ResizeObserver(() => { remeasure(); measure(); publish(); }).observe(document.body);
    window.addEventListener("resize", remeasure, { passive: true });
    remeasure();
  }
  measure();
  fn(state);
  return () => subscribers.delete(fn);
}
