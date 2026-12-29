import { Glow, type Kit, Layer, M, type Mat, Pose, Room, type WindowOpts, arc3, glow, tint } from './kit';

/** Reusable architectural components shared by every building. */

export const WARM = 0xffa24d, AMBER = 0xffb866, TUNGSTEN = 0xff8a3a, CYAN = 0x3fd8ff, CRIMSON = 0xff3528, MAGENTA = 0xff3da6, SOFT = 0xffe0b8, VIOLET = 0x9a5cff;

export function fanUnit(k: Kit, x: number, y: number, z: number, w: number, d: number, fans: number, h = 1.3): void {
  const m = tint(M.duct, 0x565a5f);
  k.box(x, y + 0.12, z, w, h, d, m, 0.05);
  k.box(x, y, z, w * 0.9, 0.12, d * 0.9, M.steelDark);
  for (let i = 0; i < fans; i++) {
    const fx = x - w / 2 + (w * (i + 0.5)) / fans, r = Math.min(w / fans, d) * 0.4;
    k.cyl(fx, y + h + 0.12, z, r, 0.16, M.steelDark, 16, r, false);
    k.lathe(fx, y + h + 0.1, z, [[r, 0.05], [0, 0.05]], tint(M.rubber, 0x050607), 16);
    for (let b = 0; b < 5; b++) k.at(fx, y + h + 0.17, z, (b / 5) * Math.PI * 2, () => k.box(r * 0.48, 0, 0, r * 0.86, 0.03, r * 0.26, tint(M.duct, 0x3c4045)));
    k.cyl(fx, y + h + 0.17, z, r * 0.16, 0.07, M.steelDark, 8);
    for (const s of [0.45, 0.75, 1]) k.tube(arc3(r * s, y + h + 0.29, 0, Math.PI * 2, 14, fx, z).slice(0, -1), 0.014, M.duct, 3, true);
  }
  for (let i = 0; i < 4; i++) k.box(x, y + 0.3 + i * 0.24, z + d / 2 + 0.01, w * 0.86, 0.07, 0.03, M.steelDark);
}

export function duct(k: Kit, pts: [number, number, number][], r: number, m: Mat = M.duct): void {
  k.tube(pts, r, m, 10);
  for (const p of pts.slice(1, -1)) k.sphere(p[0], p[1], p[2], r * 1.07, m, 10);
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i]!, b = pts[i + 1]!, l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.floor(l / 1.6);
    const u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l] as const;
    for (let j = 1; j <= n; j++) { const t = (j / (n + 1)) * l; k.tube([[a[0] + u[0] * (t - 0.05), a[1] + u[1] * (t - 0.05), a[2] + u[2] * (t - 0.05)], [a[0] + u[0] * (t + 0.05), a[1] + u[1] * (t + 0.05), a[2] + u[2] * (t + 0.05)]], r * 1.1, m, 10); }
  }
}

export function chimney(k: Kit, x: number, y: number, z: number, h: number, r: number, m: Mat = M.duct, steam = 1): void {
  k.cyl(x, y, z, r * 1.25, 0.3, m, 12);
  k.cyl(x, y, z, r, h, m, 12, r, false);
  k.cyl(x, y + h * 0.45, z, r * 1.1, 0.12, m, 12); k.cyl(x, y + h - 0.12, z, r * 1.12, 0.16, m, 12, r * 1.12, false);
  k.lathe(x, y + h - 0.3, z, [[r * 1.05, 0], [0, 0]], M.rubber, 10);
  if (steam) k.vent(x, y + h, z, r * 2.2 * steam, 7);
}

export function parapet(k: Kit, x: number, y: number, z: number, w: number, d: number, h: number, m: Mat, t = 0.3): void {
  k.box(x, y, z + d / 2 - t / 2, w, h, t, m, 0.04); k.box(x, y, z - d / 2 + t / 2, w, h, t, m, 0.04);
  k.box(x - w / 2 + t / 2, y, z, t, h, d - t * 2, m, 0.04); k.box(x + w / 2 - t / 2, y, z, t, h, d - t * 2, m, 0.04);
}

/** Believable rooftop clutter. The camera looks down, so roofs carry as much of the image as facades. */
export function roofscape(k: Kit, x: number, y: number, z: number, w: number, d: number, o: { wall?: Mat; roof?: Mat; parapet?: number; units?: number; hut?: boolean; pipes?: boolean; vents?: number; steam?: boolean } = {}): void {
  const R = k.rng, wall = o.wall ?? M.concreteDark, p = o.parapet ?? 0.6;
  k.box(x, y - 0.1, z, w, 0.12, d, o.roof ?? M.roof);
  if (p) parapet(k, x, y, z, w, d, p, wall);
  const iw = w - 1.6, id = d - 1.6;
  if (o.hut) { const hx = x + iw * 0.28, hz = z - id * 0.28; k.box(hx, y, hz, 2.6, 2.4, 2.8, wall, 0.06); k.box(hx, y + 2.4, hz, 3, 0.18, 3.2, M.steelDark); k.box(hx - 0.2, y, hz + 1.42, 0.95, 2, 0.06, M.steelDark); k.box(hx - 0.2, y + 2.1, hz + 1.5, 0.3, 0.12, 0.14, glow(AMBER, 6)); k.light(hx - 0.2, y + 1.9, hz + 2, AMBER, 1.2, 5); }
  const n = o.units ?? 2;
  for (let i = 0; i < n; i++) {
    const ux = x - iw / 2 + 1.7 + ((iw - 3.4) * (i + 0.5)) / n + R.range(-0.3, 0.3), uz = z + (i % 2 ? -1 : 1) * id * R.range(0.12, 0.24);
    if (o.hut && ux > x + iw * 0.1 && uz < z) continue;
    if (R.chance(0.7)) fanUnit(k, ux, y, uz, Math.min(3.2, iw * 0.4), 1.6, 2); else { k.box(ux, y + 0.15, uz, 1.7, 1.1, 1.3, tint(M.duct, 0x4c5055), 0.05); k.box(ux, y + 1.25, uz, 1.2, 0.35, 0.9, M.steelDark, 0.04); }
  }
  for (let i = 0; i < (o.vents ?? 2); i++) {
    const vx = x + R.range(-iw / 2 + 0.6, iw / 2 - 0.6), vz = z + R.range(-id / 2 + 0.5, id / 2 - 0.5), h = R.range(0.7, 1.4);
    k.cyl(vx, y, vz, 0.16, h, M.duct, 8); k.lathe(vx, y + h, vz, [[0.3, 0], [0.3, 0.1], [0, 0.26]], M.duct, 8);
    if (o.steam && i === 0) k.vent(vx, y + h, vz, 0.8, 5);
  }
  if (o.pipes) {
    const zz = z + id * 0.42, s = Math.min(1, w / 14);
    k.tube([[x - iw / 2, y + 0.22, zz], [x + iw * 0.2, y + 0.22, zz], [x + iw * 0.2, y + 0.22, zz - 2.4 * s], [x + iw / 2, y + 0.22, zz - 2.4 * s]], 0.09, M.copper, 6);
    k.tube([[x - iw / 2, y + 0.22, zz - 0.3], [x + iw * 0.17, y + 0.22, zz - 0.3], [x + iw * 0.17, y + 0.22, zz - 2.7 * s]], 0.06, M.duct, 6);
    for (let i = 0; i < 5; i++) k.box(x - iw / 2 + 0.5 + i * iw * 0.16, y, zz - 0.15, 0.12, 0.2, 0.6, M.steelDark);
  }
}

/** Wall bay with a round-headed window: pier fill above the arch is real geometry. */
export function archWindow(k: Kit, x: number, y: number, z: number, w: number, h: number, wall: Mat, o: WindowOpts & { rise?: number; trim?: Mat } = {}): void {
  const rise = o.rise ?? w * 0.32, spring = h - rise, N = 10, th = 0.42;
  const cols = o.cols ?? Math.round(w / 0.8), rows = o.rows ?? Math.round(h / 0.9), f = o.frame ?? M.frame;
  const arcY = (t: number): number => spring + rise * Math.sqrt(Math.max(0, 1 - t * t));
  k.glass(x, y, z - 0.3, w, h, o);
  for (let i = 0; i < N; i++) {
    const t0 = -1 + (2 * i) / N, t1 = -1 + (2 * (i + 1)) / N, x0 = x + (t0 * w) / 2, x1 = x + (t1 * w) / 2, y0 = y + arcY(t0), y1 = y + arcY(t1);
    k.quad([x0, y0, z], [x1, y1, z], [x1, y + h + 0.02, z], [x0, y + h + 0.02, z], wall);
    k.quad([x0, y0, z - th], [x1, y1, z - th], [x1, y1, z], [x0, y0, z], o.trim ?? wall);
    if (o.trim) { const s = 0.24; k.quad([x0, y0, z + 0.05], [x1, y1, z + 0.05], [x1, y1 + s, z + 0.05], [x0, y0 + s, z + 0.05], o.trim); }
  }
  for (let i = 0; i <= cols; i++) { const t = -1 + (2 * i) / cols, main = i % 3 === 0; k.box(x + (t * w) / 2 * 0.985, y, z - 0.25, main ? 0.12 : 0.055, arcY(t * 0.985), main ? 0.16 : 0.08, f); }
  for (let j = 0; j <= rows; j++) { const yy = (j * spring) / rows; k.box(x, y + yy, z - 0.25, w, j % 3 === 0 ? 0.12 : 0.05, 0.1, f); }
  k.tube(Array.from({ length: N + 1 }, (_, i) => { const t = -1 + (2 * i) / N; return [x + (t * w) / 2, y + arcY(t) - 0.03, z - 0.22] as const; }), 0.07, f, 5);
  k.box(x, y - 0.18, z + 0.02, w + 0.3, 0.18, 0.5, o.trim ?? M.concrete, 0.03);
}

/** Glazing on every edge of a polygonal floor plate. */
export function facetGlass(k: Kit, poly: [number, number][], y: number, h: number, o: WindowOpts & { room: Room; skip?: (i: number) => boolean }): void {
  poly.forEach((p, i) => {
    if (o.skip?.(i)) return;
    const q = poly[(i + 1) % poly.length]!, dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz);
    if (l < 0.6) return;
    k.at((p[0] + q[0]) / 2, y, (p[1] + q[1]) / 2, Math.atan2(-dz, dx), () => k.window(0, 0, 0, l, h, { ...o, seed: k.rng.range(0, 40) }));
  });
}

export const inset = (poly: [number, number][], by: number): [number, number][] => {
  const n = poly.length; const cx = poly.reduce((a, p) => a + p[0], 0) / n, cz = poly.reduce((a, p) => a + p[1], 0) / n;
  return poly.map(([x, z]) => { const dx = x - cx, dz = z - cz; return [cx + dx - Math.sign(dx) * Math.min(Math.abs(dx), by), cz + dz - Math.sign(dz) * Math.min(Math.abs(dz), by)]; });
};

export function lantern(k: Kit, x: number, y: number, z: number, s = 1, color = 0xff3a22): void {
  k.lathe(x, y, z, [[0.08 * s, 0], [0.2 * s, 0.08 * s], [0.25 * s, 0.24 * s], [0.2 * s, 0.4 * s], [0.08 * s, 0.48 * s]], glow(color, 3.2), 10);
  k.cyl(x, y - 0.05 * s, z, 0.1 * s, 0.06 * s, M.steelDark, 8); k.cyl(x, y + 0.47 * s, z, 0.1 * s, 0.06 * s, M.steelDark, 8);
  k.light(x, y, z, color, 1.0 * s, 5);
}

/** Warm festoon bulbs on a sagging wire. */
export function festoon(k: Kit, a: [number, number, number], b: [number, number, number], sag: number, spacing = 0.75, lightEvery = 5): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(3, Math.round(l / spacing));
  const pt = (t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  k.tube(Array.from({ length: 9 }, (_, i) => pt(i / 8)), 0.015, M.rubber, 3);
  for (let i = 1; i < n; i++) {
    const p = pt(i / n); k.sphere(p[0], p[1] - 0.1, p[2], 0.075, glow(0xffb35c, 9), 6);
    if (i % lightEvery === 2) k.light(p[0], p[1] - 0.4, p[2], WARM, 1.5, 7);
  }
}

export function planter(k: Kit, x: number, y: number, z: number, w: number, d: number, h: number, plant: 'fern' | 'hedge' | 'grass' = 'fern', m: Mat = M.concreteDark): void {
  k.box(x, y, z, w, h, d, m, 0.05); k.box(x, y + h - 0.04, z, w - 0.16, 0.05, d - 0.16, M.soil);
  const n = Math.round(w * d * 26);
  if (plant === 'hedge') k.foliage(x, y + h + 0.35, z, Math.min(w, d) * 0.55, 0.5, M.leafDark, n * 2, 0.17);
  else {
    const R = k.rng;
    for (let i = 0; i < n; i++) {
      const px = x + R.range(-w / 2, w / 2) * 0.8, pz = z + R.range(-d / 2, d / 2) * 0.8, a = R.range(0, 6.28), l = R.range(0.5, 1.15), lean = R.range(0.25, 0.7);
      const mm = tint(M.leafGreen, R.pick([0x2f4a26, 0x243d22, 0x3d5a2c, 0x1f3320])), dx = Math.sin(a), dz = Math.cos(a), s = 0.07;
      const b: [number, number, number] = [px + dx * l * lean, y + h + l * 0.8, pz + dz * l * lean], c: [number, number, number] = [px + dx * l * lean * 1.9, y + h + l * 0.62, pz + dz * l * lean * 1.9];
      for (const f of [1, -1]) { k.quad([px - dz * s * f, y + h, pz + dx * s * f], [px + dz * s * f, y + h, pz - dx * s * f], [b[0] + dz * s * f, b[1], b[2] - dx * s * f], [b[0] - dz * s * f, b[1], b[2] + dx * s * f], mm, [0, 0.9, 0.3]); k.quad([b[0] - dz * s * f, b[1], b[2] + dx * s * f], [b[0] + dz * s * f, b[1], b[2] - dx * s * f], [c[0] + dz * 0.01 * f, c[1], c[2]], [c[0] - dz * 0.01 * f, c[1], c[2]], mm, [0, 0.9, 0.3]); }
    }
  }
}

export function stool(k: Kit, x: number, y: number, z: number, m: Mat = M.leather, h = 0.68): void {
  k.cyl(x, y, z, 0.17, 0.03, M.steelDark, 8); k.cyl(x, y, z, 0.03, h, M.chrome, 6); k.cyl(x, y + h, z, 0.19, 0.09, m, 10);
}

export function table(k: Kit, x: number, y: number, z: number, r = 0.42, lamp = true): void {
  k.cyl(x, y, z, 0.22, 0.03, M.steelDark, 10); k.cyl(x, y, z, 0.035, 0.72, M.steelDark, 6); k.cyl(x, y + 0.72, z, r, 0.045, M.woodDark, 14);
  if (lamp) { k.cyl(x, y + 0.77, z, 0.045, 0.1, glow(0xffa04a, 7), 6); k.light(x, y + 1.1, z, WARM, 0.9, 4); }
  k.cyl(x + r * 0.5, y + 0.765, z + 0.1, 0.035, 0.1, M.white, 6); k.cyl(x - r * 0.45, y + 0.765, z - 0.12, 0.1, 0.02, M.white, 8);
}

export function chair(k: Kit, x: number, y: number, z: number, ry: number, m: Mat = M.steelDark): void {
  k.at(x, y, z, ry, () => {
    k.box(0, 0.43, 0, 0.42, 0.04, 0.42, m); k.box(0, 0.47, -0.2, 0.42, 0.42, 0.035, m);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) k.box(a * 0.18, 0, b * 0.18, 0.03, 0.43, 0.03, m);
  });
}

/** Bistro table with two chairs that visitors can occupy. */
export function bistro(k: Kit, x: number, y: number, z: number, ry: number, spots = true): void {
  k.at(x, y, z, ry, () => {
    table(k, 0, 0, 0); chair(k, 0, 0, -0.72, 0); chair(k, 0, 0, 0.72, Math.PI);
    if (spots) { k.spot(0, 0, -0.7, 0, Pose.Sit); k.spot(0, 0, 0.7, Math.PI, Pose.Sit); }
  });
}

export function steps(k: Kit, x: number, z: number, w: number, h: number, n: number, m: Mat, tread = 0.32): void {
  for (let i = 0; i < n; i++) k.box(x, 0, z + (n - i - 0.5) * tread, w, (h * (i + 1)) / (n + 1), tread + 0.02, m);
}

/** Glazed double door with a lit frame. */
export function door(k: Kit, x: number, y: number, z: number, w = 1.9, h = 2.5, o: { frame?: Mat; room?: Room; lit?: boolean } = {}): void {
  const f = o.frame ?? M.frame;
  k.window(x, y, z, w, h, { room: o.room ?? Room.Lobby, cols: 2, rows: 1, frame: f, rw: w * 1.6, rh: h * 1.15, depth: 4, lit: 1, recess: 0.08, bright: 1.25 });
  for (const s of [-1, 1]) k.box(x + s * 0.16, y + 0.95, z + 0.06, 0.04, 0.6, 0.05, M.brass);
}

export function wallLamp(k: Kit, x: number, y: number, z: number, color = AMBER, power = 2.2): void {
  k.box(x, y, z + 0.07, 0.16, 0.34, 0.14, M.steelDark); k.box(x, y - 0.03, z + 0.08, 0.12, 0.04, 0.1, glow(color, 9)); k.box(x, y + 0.34, z + 0.08, 0.12, 0.03, 0.1, glow(color, 7));
  k.light(x, y - 0.3, z + 0.6, color, power, 6); 
}

export function railing(k: Kit, a: [number, number, number], b: [number, number, number], h = 1.05, m: Mat = M.steelDark, gap = 1.4): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(l / gap));
  k.rod([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], 0.045, m); 
  for (const t of [0.3, 0.55, 0.8]) k.rod([a[0], a[1] + h * t, a[2]], [b[0], b[1] + h * t, b[2]], 0.016, m, 3);
  for (let i = 0; i <= n; i++) { const t = i / n, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, z = a[2] + (b[2] - a[2]) * t; k.box(x, y, z, 0.05, h, 0.05, m); }
}

/** Ribbed strip of storefront trim with a concealed light line. */
export function lightLine(k: Kit, x: number, y: number, z: number, w: number, color: number, emit = 5, power = 1.6, g: Glow = Glow.Night): void {
  k.box(x, y, z, w, 0.07, 0.07, glow(color, emit, g));
  const n = Math.max(1, Math.round(w / 3.2)); for (let i = 0; i < n; i++) k.light(x - w / 2 + (w * (i + 0.5)) / n, y - 0.3, z + 0.7, color, power, 7, g);
}

export const LAYER_PLAIN = Layer.Plain;
