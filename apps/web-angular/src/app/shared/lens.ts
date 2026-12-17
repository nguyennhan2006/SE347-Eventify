const BEZEL = 20; // px of rim that bends light
const MAGNIFY = 1.8; // loupe power
// Keep one colour channel each: red, green, blue.
const CHANNEL = [
  '1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0',
  '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0',
  '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0',
];

/** Filter body: displace the backdrop by the map once per colour channel, then recombine. */
export function lensFilter(w: number, h: number, r: number, magnify: boolean): string {
  // Largest shift is scale / 2: the rim samples up to one bezel further in.
  const scale = magnify ? Math.min(w, h) * (1 - 1 / MAGNIFY) : Math.min(BEZEL, w / 2, h / 2) * 2;
  const spread = magnify ? 0.015 : 0.04; // prism fringe; a loupe shifts far, so keep it small
  const channel = (i: number, k: number) =>
    `<feDisplacementMap in="SourceGraphic" in2="map" scale="${(scale * k).toFixed(1)}" xChannelSelector="R" yChannelSelector="G"/>` +
    `<feColorMatrix type="matrix" values="${CHANNEL[i]}" result="c${i}"/>`;
  return (
    `<feImage href="${displacementMap(w, h, r, magnify)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>` +
    channel(0, 1) +
    channel(1, 1 + spread) +
    channel(2, 1 + 2 * spread) + // blue bends most, as in a real prism
    `<feBlend in="c0" in2="c1" mode="screen"/><feBlend in2="c2" mode="screen"/>`
  );
}

/**
 * R and G encode where each pixel samples the backdrop from: 128 = straight through,
 * higher = further right/down. feDisplacementMap moves by scale * (value - 0.5).
 */
function displacementMap(w: number, h: number, r: number, magnify: boolean): string {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(w, h);
  const hw = w / 2;
  const hh = h / 2;
  const radius = Math.min(r, hw, hh);
  const bezel = Math.min(BEZEL, hw, hh);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const px = x + 0.5 - hw;
      const py = y + 0.5 - hh;
      // Magnify: sample at centre + offset / MAGNIFY, so everything under the loupe looks bigger.
      const [dx, dy] = magnify ? [-px / hw, -py / hh] : rimOffset(px, py, hw, hh, radius, bezel);
      const i = (y * w + x) * 4;
      img.data[i] = 128 + 127 * dx;
      img.data[i + 1] = 128 + 127 * dy;
      img.data[i + 2] = 128;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}

/**
 * Where a pixel at (px, py) from the centre of a rounded rect samples from, as a unit
 * offset: zero in the middle, pointing inwards and growing towards the rim.
 */
export function rimOffset(
  px: number,
  py: number,
  hw: number,
  hh: number,
  radius: number,
  bezel: number,
): [number, number] {
  // Distance to the edge and the outward normal there (rounded-rect SDF).
  const qx = Math.abs(px) - (hw - radius);
  const qy = Math.abs(py) - (hh - radius);
  let nx = 0;
  let ny = 0;
  let inside: number;
  if (qx > 0 && qy > 0) {
    const l = Math.hypot(qx, qy);
    nx = qx / l;
    ny = qy / l;
    inside = radius - l;
  } else if (qx > qy) {
    nx = 1;
    inside = radius - qx;
  } else {
    ny = 1;
    inside = radius - qy;
  }
  // Near the rim, pull from further inside; t² leaves the centre untouched.
  const t = inside >= 0 ? Math.max(0, 1 - inside / bezel) : 0;
  return [-Math.sign(px) * nx * t * t, -Math.sign(py) * ny * t * t];
}
