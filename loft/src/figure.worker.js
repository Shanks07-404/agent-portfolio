// Worker entry: sculpts the figure off the main thread and sends the meshes back as transferable arrays.
import { computeFigure, transferables } from './figureGeo.js';
self.onmessage = (e) => { const r = computeFigure(e.data); self.postMessage(r, transferables(r)); };
