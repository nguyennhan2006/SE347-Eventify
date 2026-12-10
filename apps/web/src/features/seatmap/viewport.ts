/** Pan/zoom state of the seat map, in viewBox units: screen = translate(tx, ty) scale(k). */
export interface View {
  k: number;
  tx: number;
  ty: number;
}

export const IDENTITY: View = { k: 1, tx: 0, ty: 0 };
export const MIN_ZOOM = 1;
export const MAX_ZOOM = 3.5;

/** Keep the zoom in range and the map covering the viewport (no empty edges). */
export function clampView(v: View, width: number, height: number): View {
  const k = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v.k));
  return {
    k,
    tx: Math.min(0, Math.max(width - width * k, v.tx)),
    ty: Math.min(0, Math.max(height - height * k, v.ty)),
  };
}

/** Zoom by `factor` while the viewBox point (px, py) stays under the cursor. */
export function zoomAt(
  v: View,
  factor: number,
  px: number,
  py: number,
  width: number,
  height: number,
): View {
  const k = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, v.k * factor));
  const cx = (px - v.tx) / v.k;
  const cy = (py - v.ty) / v.k;
  return clampView({ k, tx: px - cx * k, ty: py - cy * k }, width, height);
}
