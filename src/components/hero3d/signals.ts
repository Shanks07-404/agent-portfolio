/**
 * Shared, mutable visitor signals read every frame by the 3D scene.
 * Plain module state on purpose: no React re-renders in the render loop.
 */
export const signals = {
  /** pointer in canvas-relative NDC; can exceed ±1 when outside the canvas */
  ndc: { x: 0.35, y: 0.25 },
  /** smoothed pointer speed, NDC units per second */
  velocity: 0,
  /** performance.now() of the last pointer move */
  lastMove: 0,
  /** hero scroll progress 0..1, drives the lid lift */
  progress: 0,
  /** touch devices get a lighter scene and an auto-roaming eye */
  coarse: false,
};

export const INK = "#1e2a78";
export const INK_SOFT = "#46508e";
export const SHEET = "#f4f6f1";
export const VELLUM = "#e9ede6";
export const REDLINE = "#c4122f";
