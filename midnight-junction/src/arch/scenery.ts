import { DECK_Y, GATE_X, RAIL_CENTER, RAIL_PILLAR_ROWS, RAIL_Y } from '../core/constants';
import { Glow, type Kit, M, Room, arc3, glow, tint } from './kit';
import * as P from './parts';
import { trackAt } from './rail';

const PI = Math.PI;

/** Dimensional Transit Authority: the fixed Origin gateway on the north edge. World coordinates. */
export function terminal(k: Kit): void {
  const pale = tint(M.concrete, 0x77736c), dark = M.concreteDark;
  k.at(GATE_X, 0, 0, 0, () => {
    // Podium and ceremonial steps.
    k.box(0, 0, -21, 58, 1.6, 32, M.stone, 0.05); P.steps(k, 0, -5, 40, 1.6, 10, M.stone, 0.55);
    for (const s of [-1, 1]) { k.box(s * 21.6, 0, -2.4, 3.2, 2.6, 6.4, pale, 0.12); P.planter(k, s * 21.6, 2.4, -2.4, 2.6, 5.6, 0.5, 'grass', pale); k.box(s * 21.6, 0.5, 0.83, 2.2, 0.06, 0.05, glow(0xffb870, 7)); k.light(s * 21.6, 1, 1.8, P.AMBER, 4, 8); }
    for (let i = -3; i <= 3; i++) if (i) k.box(i * 5.1, 1.58, -8.5, 0.12, 0.06, 6, glow(0x8fdcff, 3, Glow.Always));
    // Paired monoliths. The faces lean back so uplight rakes the ribs.
    for (const s of [-1, 1]) {
      const inner = s * 5.2, a = s < 0 ? -19.5 : 5.2, b = s < 0 ? -5.2 : 19.5; const face = (y: number): number => -9.4 - ((y - 1.6) / 52) * 9;
      k.profile([[-9.4, 1.6], [-18.4, 53.6], [-33, 53.6], [-33, 1.6]], a, b, dark);
      for (let i = 0; i < 5; i++) { const x = inner + s * (1.9 + i * 2.75); k.profile([[-8.5, 1.6], [-17.7, 54.6], [-19.6, 54.6], [-10.4, 1.6]], x - 0.62, x + 0.62, pale); }
      // Portal reveal: a deep splayed jamb with stacked light lines.
      k.quad([s * 5.2, 1.6, s < 0 ? -20.5 : -9.4], [s * 5.2, 1.6, s < 0 ? -9.4 : -20.5], [s * 5.2, 44, s < 0 ? -16.8 : -20.5], [s * 5.2, 44, s < 0 ? -20.5 : -16.8], M.panelBlack);
      k.neon([[s * 5.05, 1.7, -9.6], [s * 5.05, 46, -17.2]], 0xa8e8ff, { r: 0.09, emit: 9, glow: Glow.Always }); k.neon([[s * 4.95, 1.7, -14.6], [s * 4.95, 43, -18.8]], 0x55b8ff, { r: 0.06, emit: 6, glow: Glow.Always });
      for (let j = 0; j < 9; j++) k.box(s * 5.0, 4 + j * 4.6, -19.4, 0.5, 0.3, 1.6, M.steel, 0.04);
      // Horizontal service galleries.
      for (const y of [17, 33.5]) { k.box(s * 12.35, y, face(y) + 0.55, 14.5, 0.5, 1.7, M.steelDark, 0.05); k.box(s * 12.35, y - 0.06, face(y) + 1.15, 13.8, 0.06, 0.12, glow(0xffa954, 6)); k.light(s * 9, y - 1.2, face(y) + 2.4, P.WARM, 4, 11); k.light(s * 16, y - 1.2, face(y) + 2.4, P.WARM, 4, 11); P.railing(k, [s * 5.4, y + 0.5, face(y) + 1.3], [s * 19.4, y + 0.5, face(y) + 1.3]); }
      // Uplights at the foot of each rib.
      for (let i = 0; i < 5; i++) { const x = inner + s * (1.9 + i * 2.75); k.box(x, 1.6, -7.7, 0.7, 0.28, 0.5, M.steelDark); k.box(x, 1.88, -7.7, 0.5, 0.04, 0.3, glow(0xffb469, 9)); k.light(x, 3, -6.9, P.AMBER, 5, 9); }
      // Shoulder blocks.
      k.profile([[-12, 1.6], [-16.5, 36], [-32, 36], [-32, 1.6]], s < 0 ? -28.6 : 19.5, s < 0 ? -19.5 : 28.6, pale); for (const o of [-2.1, 2.1]) { k.profile([[-11.7, 1.6], [-16.1, 34], [-16.9, 34], [-12.5, 1.6]], s * 24 + o - 0.75, s * 24 + o + 0.75, M.panelBlack); for (let j = 0; j < 8; j++) { const y = 5 + j * 3.3; k.box(s * 24 + o, y, -11.62 - ((y - 1.6) / 32.4) * 4.4 - 0.2, 0.42, 2.7, 0.3, glow(j % 3 ? 0xffb468 : 0xffd29a, 2.1)); } } k.box(s * 19.9, 1.6, -11.2, 0.3, 9, 0.3, glow(0x4fd8ff, 6)); k.light(s * 19.9, 4, -9.8, 0x4fd8ff, 4, 9); k.light(s * 24, 9, -9.4, P.WARM, 4, 12);
      P.roofscape(k, s * 24, 36, -24.5, 9, 14.5, { wall: pale, parapet: 0.9, units: 2, pipes: false, vents: 1, steam: true });
      for (let i = 0; i < 3; i++) { k.box(s * (8.5 + i * 3.8), 53.6, -26, 2.2, 1.6 + i * 0.9, 5, M.steelDark, 0.08); } k.cyl(s * 17.4, 53.6, -21, 0.12, 9, M.steelDark, 6, 0.04); k.sphere(s * 17.4, 62.7, -21, 0.2, glow(0xff2a20, 10, Glow.Pulse), 6);
    }
    // Lintel, bridge and lettering across the slit.
    k.profile([[-17.4, 44], [-18.4, 53.6], [-33, 53.6], [-33, 44]], -5.2, 5.2, dark); k.box(0, 45.2, -16.9, 10.8, 1.1, 1.1, M.steelDark, 0.08); k.box(0, 44.7, -16.6, 10.2, 0.07, 0.2, glow(0x9fe4ff, 8, Glow.Always));
    k.box(0, 1.6, -26.5, 10.4, 43, 10, M.panelBlack); 
    k.box(0, 12.6, -9.2, 30, 1.5, 0.9, M.panelBlack, 0.06); k.sign('terminal', 0, 12.85, -8.7, 1.0, { emit: 3.4, glow: Glow.Always, light: 3, radius: 10 }); for (const x of [-14.4, 14.4]) k.rod([x, 13.6, -9.2], [x * 0.96, 20, -12.4], 0.09, M.steelDark);
    k.box(0, 10.9, -8.9, 13, 1.1, 0.4, M.panelBlack, 0.04); k.sign('arrivals', 0, 11.05, -8.66, 0.8, { emit: 3, glow: Glow.Always });
    // Light thrown out of the portal.
    for (const [y, z, p, r] of [[3, -14, 26, 24], [3, -7, 20, 26], [2.4, 2, 12, 26], [12, -13, 26, 26], [20, -15, 24, 26], [28, -16, 22, 26]] as const) k.light(0, y, z, 0x8fd8ff, p, r, Glow.Always); for (const s of [-1, 1]) { k.light(s * 4, 3, -5, 0x8fd8ff, 9, 18, Glow.Always); k.light(s * 7, 2.6, 8, 0x7fc8ff, 5, 20, Glow.Always); }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x = s * (25.4), z = -4 - i * 0.01; if (i === 0) { P.planter(k, x, 1.6, z - 1.5, 4, 1.4, 0.8, 'grass', pale); } }
    k.vent(-3.6, 1.7, -17, 2.6, 7); k.vent(3.6, 1.7, -17, 2.6, 7); k.vent(-14, 1.6, -7, 1.8, 5); k.vent(14, 1.6, -7, 1.8, 5); k.vent(0, 1.7, -13, 2.4, 4);
  });
  hall(k); eastWing(k);
}

/** Barrel-roofed station hall. The south wall is an open arcade so trains are visible inside. */
function hall(k: Kit): void {
  const x0 = 58, x1 = 131, z = -25, bays = 6, bw = (x1 - x0) / bays, y0 = 9.4, wall = M.brick, trim = tint(M.concreteWarm, 0x8a7c6a);
  k.box((x0 + x1) / 2, 0, -34, x1 - x0, 11.4, 18, M.concreteDark); k.box((x0 + x1) / 2, 11.4, -28.7, x1 - x0, 0.9, 5.2, M.stone); k.box((x0 + x1) / 2, 12.3, -31.05, x1 - x0, 0.03, 0.25, glow(0xffd27a, 1.6)); k.box((x0 + x1) / 2, 11.4, -40.2, x1 - x0, 0.9, 5, M.stone); k.box((x0 + x1) / 2, 11.4, -43, x1 - x0, 17, 0.5, M.brickDark);
  for (let i = 0; i <= bays; i++) { const x = x0 + i * bw; k.box(x, 0, z, 2, 27.6, 1.5, wall); k.box(x, 0, z + 0.5, 1.2, 28.6, 1.3, wall, 0.06); k.box(x, 27.4, z + 0.4, 2.3, 0.7, 2, trim, 0.06); k.box(x, 8.6, z + 0.6, 2.2, 0.5, 1.7, trim, 0.05); P.wallLamp(k, x, 14, z + 1.15, P.AMBER, 4); }
  for (let i = 0; i < bays; i++) {
    const x = x0 + (i + 0.5) * bw, w = bw - 2, h = 17.2, rise = w * 0.42, spring = h - rise, N = 14, arcY = (t: number): number => spring + rise * Math.sqrt(Math.max(0, 1 - t * t));
    for (let j = 0; j < N; j++) { const t0 = -1 + (2 * j) / N, t1 = -1 + (2 * (j + 1)) / N, xa = x + t0 * w / 2, xb = x + t1 * w / 2, ya = y0 + arcY(t0), yb = y0 + arcY(t1); k.quad([xa, ya, z + 0.5], [xb, yb, z + 0.5], [xb, y0 + h + 1, z + 0.5], [xa, y0 + h + 1, z + 0.5], wall); k.quad([xa, ya, z - 0.6], [xb, yb, z - 0.6], [xb, yb, z + 0.5], [xa, ya, z + 0.5], trim); k.quad([xa, ya, z + 0.62], [xb, yb, z + 0.62], [xb, yb + 0.45, z + 0.62], [xa, ya + 0.45, z + 0.62], trim); }
    const cols = 8; for (let j = 1; j < cols; j++) { const t = -1 + (2 * j) / cols; k.box(x + t * w / 2, y0, z, j % 2 ? 0.1 : 0.2, arcY(t), 0.16, M.frame); } for (let j = 0; j <= 5; j++) k.box(x, y0 + j * spring / 5, z, w, j % 2 ? 0.09 : 0.18, 0.14, M.frame); for (const f of [0.5, 0.78]) k.tube(Array.from({ length: 13 }, (_, q) => { const a = PI - (q / 12) * PI; return [x + Math.cos(a) * w / 2 * f, y0 + spring + Math.sin(a) * rise * f, z] as const; }), 0.06, M.frame, 4);
    // Hall interior: hanging lamps and a warm wash on the back wall.
    for (const zz of [-28.4, -39]) { k.rod([x, 24, zz], [x, 21, zz], 0.03, M.steelDark, 3); k.lathe(x, 20.4, zz, [[0.75, 0], [0.5, 0.35], [0.12, 0.7]], M.steelDark, 10); k.cyl(x, 20.32, zz, 0.6, 0.06, glow(0xffc680, 9), 10); } k.light(x, 18.5, -29.5, P.WARM, 26, 15); k.light(x, 17, -39.5, P.WARM, 16, 14);
    if (i % 2) k.at(x, 0, -42.6, 0, () => k.sign(i === 1 ? 'arrivals' : 'ad-strip', 0, 15.5, 0, i === 1 ? 0.6 : 1.5, { emit: 1.6, glow: Glow.Always }));
  }
  k.box((x0 + x1) / 2, y0 + 17.2 + 1, z + 0.1, x1 - x0, 1.2, 1.4, trim, 0.05); k.box((x0 + x1) / 2, 0, z + 0.1, x1 - x0, y0, 1, wall);
  // Ribbed barrel roof with a glazed lantern.
  const cx = -34, R = 11, seg = 14, roof: [number, number][] = arc3(R, 0, -PI / 2, PI / 2, seg).map((p) => [cx + p[0], 26 + p[2] * 0.62] as [number, number]); k.profile([...roof, [cx + R, 25.4], [cx - R, 25.4]], x0 - 1, x1 + 1, M.ductDark, false);
  for (let i = 0; i <= bays * 2; i++) { const x = x0 + i * bw / 2; k.tube(roof.map((p) => [x, p[1] + 0.12, p[0]] as const), 0.16, M.steelDark, 4); } k.box((x0 + x1) / 2, 32.5, cx, x1 - x0 - 8, 1.5, 3.4, M.steelDark, 0.1); k.box((x0 + x1) / 2, 32.8, cx + 1.72, x1 - x0 - 9, 0.9, 0.06, glow(0xffbd70, 1.8));
  // Street-level podium in front of the hall: shops beneath a deep canopy.
  k.at(95, 0, -14.6, 0, () => { const W = 72; k.facade(0, 0, 9, W, 6.6, { bays: 12, floors: 1, mat: M.brickDark, room: Room.Shop, rw: 5.4, rh: 5, depth: 5, lit: 0.72, pier: 0.8, base: 0.5, top: 1.5, cols: 4, rows: 3 }); k.box(0, 0, -1, W, 6.4, 19, M.concreteDark); k.box(0, 4.9, 10.1, W - 2, 0.28, 2.6, M.steelDark, 0.04); P.lightLine(k, 0, 4.82, 11.2, W - 3, P.WARM, 5, 3.4);
    P.roofscape(k, 0, 6.6, -0.6, W, 18, { wall: M.brickDark, parapet: 0.8, units: 7, vents: 5, pipes: true, steam: true, hut: true }); P.duct(k, [[-22, 7.6, -4], [-22, 9, -4], [6, 9, -4], [6, 9, 2]], 0.55); P.duct(k, [[12, 7.4, -6], [12, 8.6, -6], [30, 8.6, -6], [30, 7, -6]], 0.45); });
}

/** Office slab and signal cabin east of the portal, framing the railway curve. */
function eastWing(k: Kit): void {
  k.at(240, 0, -26, 0, () => {
    k.box(0, 0, 0, 34, 6, 26, M.concreteDark, 0.1); k.facade(0, 0, 13.05, 34, 5.6, { bays: 6, floors: 1, mat: M.concreteDark, room: Room.Shop, rw: 5, rh: 4.6, depth: 5, lit: 0.6, base: 0.5, top: 1.2, cols: 3 }); P.lightLine(k, 0, 4.6, 14, 30, P.WARM, 4, 2.6);
    k.box(0, 6, -2, 28, 38, 18, M.concreteDark); for (const [ry, w, z] of [[0, 28, 9.1], [-PI / 2, 18, 14.1]] as const) k.at(0, 0, -2, ry, () => { k.glass(0, 7, z - 0.05, w - 1, 36, { room: Room.Office, rw: 3.1, rh: 3.6, depth: 5, lit: 0.5, bright: 1.3 }); const n = Math.round((w - 1) / 3.1); for (let i = 0; i <= n; i++) k.box(-(w - 1) / 2 + i * ((w - 1) / n), 6, z + 0.25, 0.5, 38, 0.7, M.concrete); for (let j = 0; j <= 10; j++) k.box(0, 6.7 + j * 3.6, z + 0.1, w, 0.55, 0.45, M.concrete); });
    P.roofscape(k, 0, 44, -2, 28, 18, { wall: M.concrete, parapet: 1, units: 4, vents: 3, hut: true, pipes: true, steam: true }); k.sphere(12, 49, -8, 0.2, glow(0xff2a20, 10, Glow.Pulse), 6);
    k.at(-17.2, 0, 3, -PI / 2, () => { k.box(0, 8, 0.3, 7.4, 13, 0.5, M.panelBlack, 0.05); k.sign('ad-sun', 0, 8.4, 0.6, 12.2, { emit: 1.5, light: 10, radius: 18 }); });
  });
  k.at(272, 0, -20, 0, () => { k.facade(0, 0, 10, 22, 19, { bays: 5, floors: 4, mat: M.brick, room: Room.Loft, rw: 4.2, depth: 4, lit: 0.5, base: 1, top: 1.6, cols: 2, sill: M.concrete }); k.box(0, 0, -1, 22, 19, 21, M.brick); P.roofscape(k, 0, 19, -0.5, 22, 20, { wall: M.brick, units: 3, vents: 3, pipes: true, hut: true, steam: true }); });
  k.at(30, 0, -22, 0, () => { k.facade(0, 0, 12, 36, 24, { bays: 8, floors: 5, mat: M.brickDark, room: Room.Loft, rw: 4.2, depth: 4, lit: 0.42, base: 1, top: 1.8, cols: 2, sill: M.concrete }); k.box(0, 0, -1, 36, 24, 25, M.brickDark); P.roofscape(k, 0, 24, -0.5, 36, 24, { wall: M.brickDark, units: 5, vents: 4, pipes: true, hut: true, steam: true }); k.box(6, 24, 11.6, 14, 4.4, 0.4, M.steelDark); k.sign('hotel', 6, 25, 11.9, 1.6, { emit: 2.4, light: 4 }); });
}

/** Steel viaduct on portal frames, sampled along the track. */
export function viaduct(k: Kit): void {
  const y = RAIL_Y, seg = (s0: number, s1: number, n: number): void => {
    for (let i = 0; i < n; i++) { const s = s0 + ((s1 - s0) * (i + 0.5)) / n, l = (s1 - s0) / n + 0.06, p = trackAt(s); k.at(p.x, 0, p.z, p.heading, () => {
      k.box(0, y - 1.5, 0, 6.4, 0.55, l, M.concreteDark); for (const q of [-1, 1]) { k.box(q * 3.05, y - 2.15, 0, 0.36, 1.95, l, M.steel); k.box(q * 3.05, y - 0.25, 0, 0.62, 0.12, l, M.steelDark); k.box(q * 0.78, y - 0.95, 0, 0.16, 0.22, l, M.steel); k.box(q * 3.05, y - 2.22, 0, 0.7, 0.1, l, M.steelDark); k.box(q * 3.26, y - 0.62, 0, 0.05, 0.06, l, glow(0xffa04a, 2.2)); }
      const m = Math.max(1, Math.round(l / 0.8)); for (let j = 0; j < m; j++) k.box(0, y - 0.98, -l / 2 + ((j + 0.5) * l) / m, 2.7, 0.14, 0.24, M.woodDark);
      if (l > 3) for (let j = 0; j < Math.floor(l / 2); j++) for (const q of [-1, 1]) k.box(q * 3.27, y - 2.1, -l / 2 + 1 + j * 2, 0.08, 1.8, 0.1, M.steelDark);
    }); }
  };
  seg(60, 316, 32); seg(392, 438, 6); seg(438, 438 + Math.PI * 13, 16); seg(438 + Math.PI * 13, 438 + Math.PI * 13 + 380, 48);
  const pier = (x: number, z: number, ry: number): void => k.at(x, 0, z, ry, () => {
    for (const q of [-1, 1]) { k.box(q * 2.7, 0, 0, 1.25, 0.9, 1.6, M.concrete, 0.08); k.box(q * 2.7, 0.9, 0, 0.62, y - 3.6, 0.85, M.steel, 0.03); k.box(q * 2.7, 0.9, 0, 0.9, y - 3.6, 0.1, M.steelDark); k.rod([q * 2.5, y - 5.6, 0], [q * 0.4, y - 3, 0], 0.13, M.steelDark, 5); }
    k.box(0, y - 3.1, 0, 7.4, 0.95, 1.05, M.steel, 0.05); k.box(0, y - 3.16, 0, 0.7, 0.08, 0.7, glow(0xffb566, 9)); k.light(0, y - 4.4, 0, P.AMBER, 13, 17); k.beam(0, y - 3.2, 0, 0.4, 3.4, 8.6, 0xffb566, 0.10);
  });
  for (const r of RAIL_PILLAR_ROWS) pier(RAIL_CENTER, r * 4 + 2, 0); for (const z of [218, 244, 270, 300, 330]) pier(RAIL_CENTER, z, 0); for (const x of [30, 6, -20, -48, -80, -120]) pier(x, -34, PI / 2); { const p = trackAt(438 + 20); pier(p.x, p.z, p.heading); }
}

/** One 18 m rail car running along local z. */
export function railCar(k: Kit, nose: boolean): void {
  const L = 17.6, shell = tint(M.steel, 0x4a5058), body: [number, number][] = [[-1.42, 0.55], [-1.5, 1.2], [-1.5, 2.9], [-1.25, 3.55], [-0.6, 3.85], [0.6, 3.85], [1.25, 3.55], [1.5, 2.9], [1.5, 1.2], [1.42, 0.55]];
  k.at(0, 0, 0, PI / 2, () => k.profile(body, -L / 2, L / 2, shell));
  for (const s of [-1, 1]) k.at(0, 0, 0, s * PI / 2, () => {
    k.glass(0, 1.5, 1.52, L - 1.6, 1.2, { room: Room.Lobby, rw: 4, rh: 2.2, depth: 2.6, lit: 1, bright: 1.5 }); for (let i = 0; i <= 10; i++) k.box(-L / 2 + 0.8 + i * (L - 1.6) / 10, 1.45, 1.52, 0.2, 1.3, 0.1, shell); k.box(0, 2.72, 1.53, L - 0.8, 0.1, 0.08, M.chrome); k.box(0, 1.36, 1.53, L - 0.8, 0.12, 0.08, M.chrome); k.box(0, 1.02, 1.525, L - 0.6, 0.16, 0.05, glow(0xff7a2a, 2.2)); for (const x of [-4.6, 4.6]) { k.box(x, 0.7, 1.53, 1.7, 2.15, 0.09, M.steel); k.glass(x, 1.35, 1.6, 1.3, 1.25, { room: Room.Lobby, rw: 2, rh: 2, depth: 2, lit: 1, bright: 1.6 }); }
  });
  for (const z of [-6, 6]) { k.box(0, 0.05, z, 2.3, 0.6, 2.8, M.steelDark, 0.05); } for (const z of [-5, 0.5, 5.5]) k.box(0, 3.82, z, 1.5, 0.32, 2.6, M.duct, 0.06); k.box(0, 0.5, L / 2 + 0.25, 1.2, 2.6, 0.5, M.rubber);
  if (nose) { k.at(0, 0, L / 2 + 0.52, 0, () => { k.box(0, 0.5, -0.1, 2.7, 3, 0.3, M.steel, 0.1); k.glass(0, 1.75, 0.08, 2.2, 1.15, { room: Room.Lobby, rw: 2.4, rh: 2, depth: 2, lit: 1, bright: 0.6 }); for (const s of [-1, 1]) k.box(s * 0.95, 1.1, 0.08, 0.36, 0.2, 0.08, glow(0xfff0d0, 22, Glow.Always)); k.box(0, 3.05, 0.08, 1.2, 0.24, 0.06, glow(0xffa030, 5, Glow.Always)); }); }
}

/** Low derelict blocks occupying land the player has not bought. Footprint about 27 x 27 m. */
export function lowBlock(k: Kit, v: number): void {
  const R = k.rng, wall = [M.brickDark, M.concreteDark, M.brick, M.corrugated, M.concreteDark, M.brickDark][v % 6]!, h = [8.5, 6.5, 11, 7, 9.5, 6][v % 6]!, w = [26, 24, 22, 27, 25, 26][v % 6]!, d = [22, 26, 24, 20, 25, 23][v % 6]!;
  k.box(0, 0, 0, w - 0.9, h, d - 0.9, wall);
  for (const [ry, l, z] of [[0, w, d / 2], [PI / 2, d, w / 2], [PI, w, d / 2], [-PI / 2, d, w / 2]] as const) k.at(0, 0, 0, ry, () => { if (v % 6 === 3) { k.box(0, 0, z - 0.2, l, h, 0.4, wall); for (let i = 0; i < 3; i++) k.box(-l / 3 + i * l / 3, 0, z + 0.05, 3.6, 3.8, 0.12, M.ductDark); k.box(0, 5, z + 0.02, l - 2, 0.9, 0.06, glow(0xffb870, 0.25)); return; }
    k.facade(0, 0, z, l, h, { bays: Math.round(l / 4.2), floors: Math.max(1, Math.round(h / 3.6)), mat: wall, room: v % 2 ? Room.Office : Room.Loft, rw: 3.6, rh: 3, depth: 4, lit: 0.3, bright: 1.1, base: 1, top: 1.4, cols: 2, rows: 2 }); });
  P.roofscape(k, 0, h, 0, w, d, { wall, parapet: 0.8, units: 4 + (v % 3), vents: 4, hut: true, pipes: true, steam: v % 2 === 0 });
  P.duct(k, [[-w * 0.3, h + 0.8, -d * 0.2], [-w * 0.3, h + 2, -d * 0.2], [w * 0.15, h + 2, -d * 0.2], [w * 0.15, h + 2, d * 0.2], [w * 0.15, h + 0.4, d * 0.2]], 0.5, M.duct);
  if (v % 3 === 2) { const x = w * 0.28, z = -d * 0.28; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) k.rod([x + a * 1.4, h, z + b * 1.4], [x + a * 1.1, h + 3.4, z + b * 1.1], 0.09, M.steelDark, 4); k.lathe(x, h + 3.4, z, [[1.9, 0], [1.95, 3], [0, 4.3]], M.woodDark, 14); }
  P.wallLamp(k, R.range(-w / 3, w / 3), 3.2, d / 2 + 0.1, P.AMBER, 5);
}

/** Background tower with a genuine window grid: glazing sheet behind projecting piers and slabs. */
export function tower(k: Kit, v: number): void {
  const w = [22, 26, 18, 30, 24, 20][v % 6]!, d = [20, 18, 18, 22, 26, 16][v % 6]!, h = [34, 26, 58, 20, 44, 72][v % 6]!, mat = [M.concreteDark, M.brickDark, M.panelBlack, M.brick, M.concrete, M.steelDark][v % 6]!, fh = 3.6, bay = [3.2, 4, 2.6, 4.4, 3.4, 3][v % 6]!, setback = v % 2 === 0 ? 0.72 : 1;
  const tier = (tw: number, td: number, y: number, th: number): void => { k.box(0, y, 0, tw - 0.8, th, td - 0.8, M.panelBlack); for (const [ry, l, z] of [[0, tw, td / 2], [PI / 2, td, tw / 2], [PI, tw, td / 2], [-PI / 2, td, tw / 2]] as const) k.at(0, 0, 0, ry, () => { k.glass(0, y + 0.4, z - 0.36, l - 0.8, th - 0.4, { room: v % 3 === 1 ? Room.Loft : Room.Office, rw: bay, rh: fh, depth: 4, lit: 0.42, bright: 1.5, seed: ry * 3 + v }); const n = Math.max(2, Math.round(l / bay)), f = Math.round(th / fh); for (let i = 0; i <= n; i++) k.box(-l / 2 + 0.3 + (i * (l - 0.6)) / n, y, z - 0.25, 0.7, th, 0.6, mat); for (let j = 0; j <= f; j++) k.box(0, y + Math.min(th - 0.6, j * (th / f)), z - 0.28, l, 0.8, 0.45, mat); }); k.box(0, y + th, 0, tw, 0.3, td, M.roof); };
  const h1 = setback < 1 ? h * 0.62 : h; tier(w, d, 0, h1); if (setback < 1) tier(w * setback, d * setback, h1, h - h1);
  P.roofscape(k, 0, h + 0.3, 0, w * setback, d * setback, { wall: mat, parapet: 0.9, units: 2, vents: 1, hut: true, pipes: false, steam: v % 2 === 1 }); if (h > 40) { k.cyl(2, h, 0, 0.16, 12, M.steelDark, 5, 0.05); k.sphere(2, h + 12, 0, 0.35, glow(0xff2a20, 12, Glow.Pulse), 6); }
}

/** Perimeter street lamp. */
export function roadLamp(k: Kit): void {
  k.box(0, 0, 0, 0.5, 0.5, 0.5, M.steelDark, 0.04); k.cyl(0, 0.5, 0, 0.09, 8, M.steelDark, 7, 0.06); k.tube([[0, 8.4, 0], [0, 8.9, 0.6], [0, 9, 2]], 0.05, M.steelDark, 5); k.box(0, 8.86, 2.2, 0.36, 0.14, 1, M.steelDark, 0.03); k.box(0, 8.83, 2.2, 0.28, 0.04, 0.8, glow(0xffb05a, 14)); k.light(0, 7, 2.2, P.WARM, 13, 18); k.beam(0, 8.8, 2.2, 0.3, 3.2, 8.4, 0xffa850, 0.12);
}

/** Elevated walkway. Corner cells become quarter arcs, so stepped runs read as one curved bridge. */
export function walkway(k: Kit, on: (x: number, z: number) => boolean, joined: (x: number, z: number, dx: number, dz: number) => boolean, cells: { x: number; z: number }[], pillarOk: (x: number, z: number) => boolean): void {
  const Y = DECK_Y, top = tint(M.paver, 0x4c4a48), edge = tint(M.steel, 0x2a2e33), dirs = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;
  for (const c of cells) {
    const cx = c.x * 4 + 2, cz = c.z * 4 + 2, n = dirs.map(([dx, dz]) => on(c.x + dx, c.z + dz)), stair = dirs.map(([dx, dz]) => joined(c.x, c.z, dx, dz)), open = dirs.map((_, i) => !n[i] && !stair[i]), links = n.map((v, i) => v || stair[i]!);
    k.at(cx, 0, cz, 0, () => {
      const corner = [0, 1, 2, 3].find((i) => links[i] && links[(i + 1) % 4] && open[(i + 2) % 4] && open[(i + 3) % 4]);
      if (corner !== undefined) { // Arc centred on the inner corner between the two linked sides.
        k.at(0, 0, 0, corner * PI / 2, () => { const pts = arc3(4, 0, PI, PI * 1.5, 10, 2, 2); const poly: [number, number][] = [[2, 2], ...pts.map((p) => [p[0], p[2]] as [number, number])]; k.prism(poly, Y - 0.45, Y, edge, { top, bottom: true });
          k.tube(arc3(3.92, Y + 1.05, PI, PI * 1.5, 10, 2, 2), 0.05, M.steelDark, 5); for (const h of [0.3, 0.55, 0.8]) k.tube(arc3(3.92, Y + h, PI, PI * 1.5, 10, 2, 2), 0.018, M.steelDark, 3); for (let i = 0; i <= 4; i++) { const a = PI + i * PI / 8; k.box(2 + Math.sin(a) * 3.92, Y, 2 + Math.cos(a) * 3.92, 0.05, 1.05, 0.05, M.steelDark); } k.tube(arc3(4.02, Y - 0.2, PI, PI * 1.5, 10, 2, 2), 0.06, glow(0x4fdcff, 9), 5); k.tube(arc3(3.86, Y + 0.05, PI, PI * 1.5, 10, 2, 2), 0.03, glow(0x9fe8ff, 5), 4); k.light(-0.9, Y - 0.6, -0.9, 0x45d4ff, 5, 9); });
      } else {
        k.box(0, Y - 0.45, 0, 4.02, 0.45, 4.02, edge); k.quad([-2, Y + 0.012, 2], [2, Y + 0.012, 2], [2, Y + 0.012, -2], [-2, Y + 0.012, -2], top);
        dirs.forEach((_, i) => { if (!open[i]) return; k.at(0, 0, 0, i * PI / 2, () => { P.railing(k, [-2, Y, 1.92], [2, Y, 1.92], 1.05, M.steelDark, 1.35); k.box(0, Y - 0.26, 2.03, 4.02, 0.11, 0.05, glow(0x4fdcff, 9)); k.box(0, Y + 0.02, 1.84, 4, 0.05, 0.05, glow(0x9fe8ff, 5)); if ((c.x + c.z + i) % 2 === 0) k.light(0, Y - 0.5, 2.7, 0x45d4ff, 5, 9); }); });
      }
      k.box(0, Y - 0.85, 0, 1.1, 0.42, 1.1, M.steelDark);
      if ((c.x * 2 + c.z) % 5 === 0 && pillarOk(c.x, c.z)) { k.cyl(0, 0, 0, 0.42, 0.35, M.concrete, 12); k.cyl(0, 0.3, 0, 0.2, Y - 1.2, M.steel, 12, 0.26); k.lathe(0, Y - 1.5, 0, [[0.24, 0], [1.3, 0.75]], M.steelDark, 12); }
      if ((c.x + c.z) % 3 === 0) { k.box(0, Y - 0.88, 0, 0.5, 0.05, 0.5, glow(0xffc27a, 7)); k.light(0, Y - 1.6, 0, P.AMBER, 4.5, 9); }
    });
  }
}
