import type { Vt3Mode } from "./Vt3Svg";

/** Live VT-3 state shared between the DOM conversation and the 3D render loop. */
export const vt3 = {
  mode: "idle" as Vt3Mode,
  /** pointer relative to the canvas, NDC; may exceed ±1 outside it */
  gaze: { x: 0.2, y: 0.1 },
  lastMove: 0,
  coarse: false,
};
