/** Shared, mutable animation state read every frame by the orb. */
export const orbFx = {
  /** true while a module panel is open: the sphere unfolds into a matrix */
  open: false,
  /** performance.now() of the last open/close, drives the flash ring */
  changedAt: 0,
};
