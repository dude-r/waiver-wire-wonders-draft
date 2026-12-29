import { Glow, type Kit, M, Pose, Room, arc3, circle, glow, roundRect, tint } from './kit';
import * as P from './parts';

const PI = Math.PI;

/** Streamlined chrome diner fused to a brick service building. 6 x 4 cells. */
export function chromeDiner(k: Kit, level: number): void {
  // Brick building behind.
  const bz = -4.6, bh = level >= 3 ? 11.4 : 8.6;
  k.box(0, 0, bz - 3.2, 22.6, bh, 0.5, M.brick); k.box(0, 0, bz, 22.6, 4.4, 6.6, M.brick);
  for (const s of [-1, 1]) k.box(s * 11.05, 4.4, bz, 0.5, bh - 4.4, 6.6, M.brick);
  const bays = 4, bw = 22.6 / bays;
  for (let i = 0; i < bays; i++) {
    const x = -11.3 + (i + 0.5) * bw;
    P.archWindow(k, x, 4.9, 3.3 + bz, bw - 1.3, 3, M.brick, { room: Room.Dining, rw: 3.2, rh: 3.1, depth: 5, lit: 0.95, trim: M.brickDark, seed: i * 3.1 });
    k.box(x - bw / 2, 4.4, bz + 3.2, 1.3, bh - 4.4, 0.55, M.brick, 0.05);
    if (level >= 3) k.window(x, 8.5, bz + 3.32, bw - 2, 1.9, { room: Room.Loft, rw: 3, rh: 2.4, lit: 0.8, sill: M.concrete });
  }
  k.box(11.3 - 0.35, 4.4, bz + 3.2, 0.7, bh - 4.4, 0.55, M.brick);
  k.box(0, 7.92, bz + 3.2, 22.6, 0.55, 0.45, M.brick); if (level >= 3) k.box(0, 10.4, bz + 3.2, 22.6, bh - 10.4, 0.45, M.brick);
  k.box(0, bh - 0.35, bz + 3.36, 23, 0.3, 0.3, M.concreteWarm, 0.04);
  P.roofscape(k, 0, bh, bz, 22.6, 6.6, { wall: M.brickDark, units: 3, hut: true, pipes: true, vents: 3, parapet: 0.7 });
  // Side windows on the west wall.
  k.at(-11.32, 0, bz, -PI / 2, () => { for (const x of [-1.7, 1.7]) k.window(x, 4.9, 0, 2, 2.4, { room: Room.Office, lit: 0.6, sill: M.concrete }); k.box(0, 0, 0.08, 1.1, 2.2, 0.08, M.steelDark); P.wallLamp(k, 0, 2.6, 0); });

  // The diner car.
  const cz = 3.1, W = 22, D = 7.2, r = 3.2;
  const body = roundRect(W, D, r, 8, 0, cz);
  k.prism(roundRect(W + 0.5, D + 0.5, r, 8, 0, cz), 0, 0.42, M.stoneDark);
  k.prism(roundRect(W, D, r, 8, 0, cz), 0.42, 1.35, M.chromeRib, { smooth: true, top: false });
  k.prism(roundRect(W + 0.1, D + 0.1, r, 8, 0, cz), 1.3, 1.42, M.chrome, { smooth: true });
  // Interior: floor, counter, booths and pendants are real geometry seen through open glazing.
  k.prism(roundRect(W - 0.3, D - 0.3, r, 6, 0, cz), 0.42, 0.72, tint(M.tileRed, 0x2a2422));
  for (let i = 0; i < 26; i++) for (let j = 0; j < 7; j++) if ((i + j) % 2 && Math.abs(-9.6 + i * 0.77) < 9.6) k.box(-9.6 + i * 0.77, 0.715, cz - 2.2 + j * 0.77, 0.76, 0.02, 0.76, tint(M.tileWhite, 0x8f8a80));
  for (const x of [-5.6, -1.4, 3.4]) k.crew(x, 0.72, cz - 2.2, 0); k.crew(6.6, 0.72, cz + 0.2, 1.2);
  k.box(0, 0.7, cz - 2.9, 17, 2.6, 0.2, tint(M.tileTeal, 0x4a6a62)); k.box(0, 1.9, cz - 2.75, 15, 0.06, 0.3, M.chrome);
  k.box(0, 2.35, cz - 2.75, 14.6, 0.5, 0.05, glow(0xffd9a0, 2.2));
  for (let i = 0; i < 22; i++) k.cyl(-7 + i * 0.66, 1.96, cz - 2.72, 0.06, 0.24, tint(M.white, [0xb86a2a, 0x6a2a1a, 0xcab98a][i % 3]!), 6);
  k.box(0, 0.72, cz - 1.5, 14, 1.02, 0.62, M.chromeRib); k.box(0, 1.74, cz - 1.5, 14.3, 0.07, 0.86, tint(M.white, 0xd8cdb8));
  for (let i = 0; i < 9; i++) { const x = -6.4 + i * 1.6; P.stool(k, x, 0.72, cz - 0.72); if (i % 2 === 0) k.spot(x, 0.95, cz - 0.72, PI, Pose.Sit); }
  for (let i = 0; i < 7; i++) {
    const x = -8.3 + i * 2.76; if (Math.abs(x) < 1.2) continue;
    k.box(x, 0.72, cz + 2.1, 0.95, 0.74, 1.5, tint(M.steel, 0x5a5550)); k.box(x, 1.44, cz + 2.1, 1.05, 0.05, 1.7, tint(M.white, 0xb8a88c)); for (const [px, pz] of [[-0.25, 0.35], [0.24, -0.3], [-0.2, -0.45]] as const) { k.cyl(x + px, 1.49, cz + 2.1 + pz, 0.15, 0.03, M.white, 10); k.cyl(x + px * 0.2, 1.49, cz + 2.1 + pz * 1.3, 0.045, 0.13, tint(M.white, 0x8a3a1a), 6); }
    for (const s of [-1, 1]) { k.box(x + s * 0.98, 0.72, cz + 2.1, 0.5, 0.46, 1.6, M.leather, 0.05); k.box(x + s * 1.24, 0.72, cz + 2.1, 0.16, 1.12, 1.6, M.leather, 0.05); }
    k.spot(x - 0.92, 0.75, cz + 2.2, PI / 2, Pose.Sit); k.spot(x + 0.92, 0.75, cz + 1.9, -PI / 2, Pose.Sit);
    k.rod([x, 2.55, cz + 2.1], [x, 3.3, cz + 2.1], 0.015, M.steelDark, 3); k.lathe(x, 2.3, cz + 2.1, [[0.26, 0], [0.24, 0.1], [0.08, 0.26], [0, 0.28]], glow(0xffb765, 5), 10);
    k.light(x, 2.1, cz + 2.1, WARMTH, 1.9, 5);
  }
  for (let i = 0; i < 5; i++) k.light(-8 + i * 4, 2.6, cz - 0.6, WARMTH, 1.7, 6);
  // Mullions.
  body.forEach((p, i) => { const q = body[(i + 1) % body.length]!; const l = Math.hypot(q[0] - p[0], q[1] - p[1]); const n = Math.max(1, Math.round(l / 1.38)); if (p[1] < cz - 2.9 && q[1] < cz - 2.9) return; for (let j = 0; j < n; j++) { const x = p[0] + ((q[0] - p[0]) * j) / n, z = p[1] + ((q[1] - p[1]) * j) / n; k.cyl(x, 1.4, z, 0.045, 1.95, M.chrome, 6, 0.045, false); } });
  // Fascia with triple neon, then stepped bullnose roof.
  k.prism(roundRect(W + 0.24, D + 0.24, r, 8, 0, cz), 3.3, 4.25, M.chrome, { smooth: true, bottom: true });
  for (const [y, c, e] of [[3.46, 0xff4a22, 7], [3.72, 0xff6a35, 6], [3.98, 0xff4a22, 7]] as const) {
    const ring = roundRect(W + 0.42, D + 0.42, r, 8, 0, cz).map((p) => [p[0], y, p[1]] as const);
    k.tube(ring, 0.055, glow(c, e), 5, true);
  }
  for (let i = 0; i < 8; i++) k.light(-9.6 + i * 2.75, 3.4, cz + D / 2 + 1.1, 0xff5a2a, 2.6, 8);
  k.light(-W / 2 - 1, 3.2, cz, 0xff5a2a, 2.6, 8); k.light(W / 2 + 1, 3.2, cz, 0xff5a2a, 2.6, 8);
  k.prism(roundRect(W + 0.1, D + 0.1, r, 8, 0, cz), 4.25, 4.6, tint(M.chrome, 0x8d9399), { smooth: true, inset: 0.35, top: false });
  k.prism(roundRect(W - 0.6, D - 0.6, r - 0.2, 8, 0, cz), 4.6, 4.92, tint(M.steel, 0x4b5057), { smooth: true, inset: 0.6, top: M.corrugated });
  // Vestibule with barrel canopy.
  const vz = cz + D / 2;
  for (const s of [-1, 1]) { k.box(s * 1.45, 0.42, vz + 0.6, 0.22, 2.9, 1.3, M.chrome, 0.04); }
  k.profile([[vz - 0.4, 3.3], [vz + 1.7, 3.3], [vz + 1.62, 3.75], [vz + 1.2, 4.35], [vz + 0.4, 4.75], [vz - 0.4, 4.85]], -1.85, 1.85, tint(M.chrome, 0xaeb4ba), true);
  P.door(k, 0, 0.45, vz + 0.9, 1.9, 2.7, { frame: M.chrome, room: Room.Dining });
  k.neon([[-1.9, 3.28, vz + 1.72], [1.9, 3.28, vz + 1.72]], 0xff4a22, { r: 0.06, emit: 8, light: 3, step: 2 });
  P.steps(k, 0, vz + 1.25, 3.4, 0.5, 2, M.stone); k.rod([-1.8, 0, vz + 2], [-1.8, 1.2, vz + 1.2], 0.04, M.chrome); k.rod([1.8, 0, vz + 2], [1.8, 1.2, vz + 1.2], 0.04, M.chrome);
  // Roof sign on a truss.
  for (const x of [-3.6, -1.2, 1.2, 3.6]) k.rod([x, 4.9, cz + 1.6], [x, 7.2, cz + 1.9], 0.05, M.steelDark);
  k.sign('diner', 0, 5.35, cz + 2, 1.5, { emit: 3.4, light: 4, radius: 10 }); k.sign('dinersub', 6.4, 5.2, cz + 2, 1.1, { emit: 2.6 });
  // Signature exhaust stack.
  P.duct(k, [[-8.6, 4.6, cz - 0.6], [-8.6, 10.6, cz - 0.6]], 0.55, tint(M.chrome, 0xa9afb6)); P.duct(k, [[-7.3, 4.6, cz - 0.6], [-7.3, 11.4, cz - 0.6]], 0.42, tint(M.chrome, 0x9aa0a7));
  k.vent(-8.6, 10.8, cz - 0.6, 1.8, 9); P.fanUnit(k, 3.5, 4.95, cz - 1.2, 3, 1.5, 2, 0.9);
  if (level >= 2) for (const x of [-8, -5.2, 5.2, 8]) P.bistro(k, x, 0, vz + 1.5, PI / 2);
}
const WARMTH = 0xffb46c;

/** Two-storey corner cafe under a sawtooth roof. 3 x 3 cells. */
export function coffeeHouse(k: Kit, level: number): void {
  const W = 11, D = 9.4, z0 = 4.4, h = level >= 3 ? 10.2 : 7.2, cz = z0 - D / 2;
  k.box(0, 0, cz - 0.3, W, 0.25, D + 0.8, M.stoneDark);
  k.box(0, 0, z0 - D, W, h, 0.4, M.brickDark); k.box(-W / 2 + 0.2, 0, cz, 0.4, h, D, M.brickDark); k.box(W / 2 - 0.2, 0, cz, 0.4, h, D, M.brickDark);
  // Shopfront: glazed bays, timber stall riser, recessed door.
  k.box(0, 3.1, z0 - 0.2, W, 0.9, 0.5, M.woodDark, 0.04); k.box(0, 4.0, z0 - 0.05, W + 0.3, 0.14, 0.9, M.steelDark);
  for (const x of [-3.55, 3.55]) { k.box(x, 0.25, z0 - 0.1, 3.5, 0.6, 0.3, M.wood, 0.03); k.window(x, 0.85, z0, 3.5, 2.25, { room: Room.Cafe, rw: 3.5, rh: 2.6, depth: 5.5, lit: 1, cols: 3, rows: 2, bright: 1.3, frame: M.woodDark }); }
  k.box(0, 0.25, z0 - 0.9, 3, 0.05, 1.6, M.tileWhite); P.door(k, 0, 0.27, z0 - 0.55, 1.8, 2.6, { room: Room.Cafe, frame: M.woodDark });
  for (const x of [-W / 2 + 0.25, -1.6, 1.6, W / 2 - 0.25]) k.box(x, 0, z0 - 0.15, 0.4, 3.3, 0.55, M.woodDark, 0.03);
  k.sign('coffee', 0, 3.22, z0 + 0.08, 0.62, { emit: 2.8 }); P.lightLine(k, 0, 3.02, z0 + 0.12, W - 1, P.WARM, 5, 2.4);
  k.facade(0, 4.1, z0, W, h - 4.1, { bays: 4, floors: level >= 3 ? 2 : 1, mat: M.brickDark, room: Room.Loft, rw: 2.6, rh: 2.7, lit: 0.85, pier: 0.55, top: 0.7, base: 0.5, sill: M.concrete });
  k.at(-W / 2, 0, cz, -PI / 2, () => { k.window(2.4, 0.85, 0, 3, 2.25, { room: Room.Cafe, rw: 3, rh: 2.6, lit: 1, bright: 1.2, frame: M.woodDark }); for (const x of [-2.6, 0.4, 3]) k.window(x, 4.7, 0, 1.6, 1.8, { room: Room.Loft, lit: 0.7, sill: M.concrete }); P.duct(k, [[-3.6, 0.3, 0.3], [-3.6, h + 0.8, 0.3]], 0.16, M.duct); P.wallLamp(k, -1.4, 2.7, 0); });
  k.at(W / 2, 0, cz, PI / 2, () => { for (const x of [-2.6, 0.4, 3]) k.window(x, 4.7, 0, 1.6, 1.8, { room: Room.Loft, lit: 0.7, sill: M.concrete }); });
  // Sawtooth skylights glow from within.
  k.box(0, h - 0.1, cz, W, 0.14, D, M.roof); P.parapet(k, 0, h, cz, W + 0.1, D, 0.45, M.brickDark);
  for (let i = 0; i < 3; i++) {
    const z = cz - D / 2 + 1.3 + i * 2.5;
    k.profile([[z - 0.9, h], [z + 1.0, h], [z + 1.0, h + 1.5]], -W / 2 + 0.8, W / 2 - 2.4, M.corrugated);
    k.window(-0.8, h + 0.1, z + 1.02, W - 3.4, 1.35, { room: Room.Loft, rw: 2.4, rh: 1.6, depth: 2.5, lit: 1, rows: 1, cols: 7, recess: 0.02 });
  }
  P.chimney(k, W / 2 - 1.2, h, cz - 2.4, 2.4, 0.28, M.copper, 0.8); P.fanUnit(k, W / 2 - 1.3, h, cz + 1.6, 1.4, 1.4, 1, 0.8);
  // Projecting cup sign.
  k.rod([-4.6, 5.2, z0], [-4.6, 5.2, z0 + 1.5], 0.04, M.steelDark); k.at(-4.6, 4.05, z0 + 1.0, 0, () => { k.lathe(0, 0, 0, [[0.28, 0], [0.42, 0.7], [0.42, 0.74]], glow(0xffc98a, 2.6), 14); k.tube(arc3(0.2, 0, 0, PI, 6).map((p) => [0.42 + p[0], 0.38 + p[2], 0] as const), 0.05, glow(0xffc98a, 2.6), 5); k.light(0, 0.4, 0.4, P.WARM, 1.6, 6); });
  P.bistro(k, -3.6, 0, z0 + 1.05, PI / 2); P.bistro(k, 3.6, 0, z0 + 1.05, PI / 2);
  if (level >= 2) { P.planter(k, -5.4, 0, z0 + 1, 0.6, 1.8, 0.6); P.planter(k, 5.4, 0, z0 + 1, 0.6, 1.8, 0.6); P.festoon(k, [-5.4, 3.9, z0 + 0.2], [5.4, 3.9, z0 + 0.2], 0.4); }
}

/** Setback hotel tower with stone fins and a vertical blade sign. 4 x 4 cells. */
export function boutiqueHotel(k: Kit, level: number): void {
  const floors = 7 + level, fh = 3.1, W = 13.4, D = 12, base = 5.2, H = base + floors * fh, zf = 5.4;
  k.box(0, 0, zf - D / 2 - 0.2, W + 1.6, 0.3, D + 1.2, M.stoneDark);
  // Lobby.
  k.box(0, 0.3, zf - D / 2 - 0.4, W, base - 0.3, D - 0.8, M.stone); k.box(0, base - 0.5, zf - D / 2, W + 0.6, 0.5, D + 0.4, M.brass, 0.05);
  for (const x of [-4.6, 4.6]) k.window(x, 0.6, zf - 0.55, 3.4, 3.7, { room: Room.Lobby, rw: 3.6, rh: 4.2, depth: 6, lit: 1, cols: 2, rows: 2, frame: M.brass, bright: 1.3, recess: 0.1 });
  P.door(k, 0, 0.32, zf - 0.55, 2.6, 3.2, { frame: M.brass, room: Room.Lobby });
  for (const x of [-6.6, -2.5, 2.5, 6.6]) { k.box(x, 0.3, zf - 0.3, 0.7, base - 0.8, 0.7, M.stone, 0.06); P.wallLamp(k, x, 2.9, zf + 0.05, P.AMBER, 3); }
  // Canopy.
  k.box(0, 3.75, zf + 1.1, 5.4, 0.34, 3.2, M.brass, 0.05); k.box(0, 3.7, zf + 1.1, 5, 0.05, 2.9, glow(P.SOFT, 3.2)); k.light(0, 3.1, zf + 1.4, P.SOFT, 7, 9);
  for (const s of [-1, 1]) k.rod([s * 2.5, 3.95, zf + 2.4], [s * 1.8, 6.4, zf], 0.03, M.brass);
  k.sign('hotel', 0, 4.18, zf + 2.72, 0.52, { emit: 3 });
  // Shaft.
  const bays = 5, sw = W - 0.8, sd = D - 1.4, sz = zf - 0.8 - sd / 2;
  k.box(0, base, sz, sw - 0.6, H - base, sd - 0.6, M.stoneDark);
  const face = (w: number, n: number): void => {
    k.facade(0, base, 0, w, H - base, { bays: n, floors, mat: M.concreteWarm, room: Room.Hotel, rw: (w - 0.5) / n, rh: fh, depth: 4.5, lit: 0.62, pier: 0.5, spandrel: 0.8, cols: 2, rows: 1, top: 0.9 });
    for (let i = 0; i <= n; i++) k.box(-w / 2 + 0.25 + (i * (w - 0.5)) / n, base, 0.28, 0.24, H - base + 0.8, 0.6, M.concreteWarm, 0.05);
  };
  k.at(0, 0, sz + sd / 2, 0, () => face(sw, bays)); k.at(-sw / 2, 0, sz, -PI / 2, () => face(sd, 4)); k.at(sw / 2, 0, sz, PI / 2, () => face(sd, 4)); k.at(0, 0, sz - sd / 2, PI, () => face(sw, bays));
  // Crown.
  P.roofscape(k, 0, H, sz, sw, sd, { wall: M.concreteWarm, units: 2, hut: true, vents: 2, steam: true });
  const tx = -3, tz = sz - 1.4; for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) k.rod([tx + a * 0.9, H, tz + b * 0.9], [tx + a * 0.8, H + 2.2, tz + b * 0.8], 0.07, M.steelDark);
  k.lathe(tx, H + 2.2, tz, [[0, 0], [1.4, 0], [1.4, 2.4], [1.5, 2.45], [0, 3.4]], M.wood, 14); for (const y of [0.4, 1.2, 2]) k.tube(arc3(1.43, H + 2.2 + y, 0, PI * 2, 14, tx, tz).slice(0, -1), 0.03, M.steelDark, 4, true);
  // Blade sign.
  k.box(-sw / 2 - 0.1, base + 1.6, sz + sd / 2 + 1.05, 0.34, 11.2, 1.9, M.panelBlack, 0.04);
  k.at(-sw / 2 - 0.3, 0, sz + sd / 2 + 1.05, -PI / 2, () => k.sign('v-hotel', 0, base + 2, 0, 10.4 * 0.98, { emit: 3.4, light: 6, radius: 12 }));
  k.at(-sw / 2 + 0.1, 0, sz + sd / 2 + 1.05, PI / 2, () => k.sign('v-hotel', 0, base + 2, 0, 10.4 * 0.98, { emit: 3.4 }));
  if (level >= 2) for (const s of [-1, 1]) P.planter(k, s * 4.2, 0, zf + 1.4, 1.2, 1.2, 0.8, 'hedge', M.stone);
}

/** Barrel-vaulted iron and glass market hall. 6 x 4 cells. */
export function marketHall(k: Kit, level: number): void {
  const W = 22.4, D = 13.6, H = 5.6, R = D / 2, rise = 4.6;
  k.box(0, 0, 0, W + 0.8, 0.3, D + 0.8, M.stoneDark);
  const vault = (t: number): [number, number] => { const a = t * PI; return [-Math.cos(a) * R, H + Math.sin(a) * rise]; };
  // Long north and south walls: arcaded brick bays.
  const bays = 5, bw = W / bays;
  for (const [ry, zz] of [[0, D / 2], [PI, -D / 2]] as const) k.at(0, 0, zz, ry, () => {
    for (let i = 0; i < bays; i++) {
      const x = -W / 2 + (i + 0.5) * bw, mid = i === 2 && ry === 0;
      if (mid) { P.archWindow(k, x, 3.1, 0, bw - 1.2, 1.9, M.brick, { room: Room.Shop, rise: 0.8, lit: 1, trim: M.concreteWarm }); P.door(k, x, 0.3, -0.1, bw - 1.4, 2.7, { room: Room.Shop }); }
      else P.archWindow(k, x, 0.9, 0, bw - 1.2, 4.1, M.brick, { room: Room.Shop, rw: 3.4, rh: 4.4, depth: 6, lit: 1, trim: M.concreteWarm, seed: i * 2.3, bright: 1.15 });
      k.box(x, 0, -0.2, bw, mid ? 0.3 : 0.75, 0.45, M.brick);
    }
    for (let i = 0; i <= bays; i++) k.box(-W / 2 + i * bw, 0, 0, i % bays ? 1.2 : 0.8, H, 0.6, M.brick, 0.05);
    k.box(0, 4.98, -0.2, W, H - 4.98, 0.45, M.brick); k.box(0, H - 0.2, 0.05, W + 0.4, 0.34, 0.9, M.concreteWarm, 0.05);
    P.lightLine(k, 0, H - 0.26, 0.42, W - 1, P.WARM, 3.5, 2.6);
  });
  // Gable ends with fan glazing.
  for (const s of [-1, 1]) k.at(s * W / 2, 0, 0, s * PI / 2, () => {
    P.archWindow(k, 0, 1, 0, 6.4, 8, M.brick, { room: Room.Shop, rw: 4, rh: 5, depth: 6, lit: 1, rise: 2.4, trim: M.concreteWarm });
    const n = 14; for (let i = 0; i < n; i++) { const [z0, y0] = vault(i / n), [z1, y1] = vault((i + 1) / n); const inside = (z: number): number => Math.abs(z) < 3.2 ? 9.02 : 0; k.quad([z0, Math.max(inside((z0 + z1) / 2), 0), 0], [z1, Math.max(inside((z0 + z1) / 2), 0), 0], [z1, Math.max(y1, 9.02 * (Math.abs((z0 + z1) / 2) < 3.2 ? 1 : 0)), 0], [z0, Math.max(y0, 9.02 * (Math.abs((z0 + z1) / 2) < 3.2 ? 1 : 0)), 0], M.brick, [0, 0, 1]); }
    k.box(0, 0, -0.1, 6.4, 1, 0.4, M.brick); k.tube(Array.from({ length: 15 }, (_, i) => { const [z, y] = vault(i / 14); return [z, y + 0.1, 0.05] as const; }), 0.2, M.concreteWarm, 6);
    P.wallLamp(k, -4.6, 3, 0.05); P.wallLamp(k, 4.6, 3, 0.05);
  });
  // Vault: metal lower flanks, glowing glass crown, iron ribs.
  const N = 16;
  for (let i = 0; i < N; i++) {
    const [z0, y0] = vault(i / N), [z1, y1] = vault((i + 1) / N), mid = i > 4 && i < N - 5;
    const n: [number, number, number] = [0, (z1 - z0), -(y1 - y0)]; const l = Math.hypot(n[1], n[2]);
    const C = mid ? 14 : 1; for (let c = 0; c < C; c++) { const xa = -W / 2 + (W * c) / C, xb = -W / 2 + (W * (c + 1)) / C, mt = mid ? { ...glow(k.rng.pick([0xffb872, 0xe8a058, 0xffcb94]), k.rng.pick([0.1, 0.16, 0.3, 0.22, 0.5])), rough: 0.16 } : M.corrugated; k.quad([xa, y1, z1], [xa, y0, z0], [xb, y0, z0], [xb, y1, z1], mt, [0, n[1] / l, n[2] / l]); k.quad([xb, y1, z1], [xb, y0, z0], [xa, y0, z0], [xa, y1, z1], mt, [0, n[1] / l, n[2] / l]); }
  }
  for (let i = 0; i <= 14; i++) { const x = -W / 2 + (W * i) / 14; k.tube(Array.from({ length: 13 }, (_, j) => { const [z, y] = vault(j / 12); return [x, y + 0.07, z] as const; }), i % 2 ? 0.05 : 0.12, M.steelDark, 5); }
  for (const t of [0.31, 0.4, 0.5, 0.6, 0.69]) { const [z, y] = vault(t); k.rod([-W / 2, y + 0.08, z], [W / 2, y + 0.08, z], 0.06, M.steelDark, 5); }
  // Ridge lantern and vents.
  k.box(0, H + rise, 0, W * 0.62, 0.7, 1.7, M.steelDark, 0.05); k.box(0, H + rise + 0.7, 0, W * 0.65, 0.16, 2.1, M.corrugated, 0.04);
  k.vent(5, H + rise + 0.8, 0, 1.2, 6); k.vent(-6, H + rise + 0.8, 0, 1, 6); k.light(0, H + rise + 1.5, 0, P.WARM, 3, 12); 
  // Clock and name.
  k.box(0, H - 0.1, D / 2 + 0.3, 13, 1.35, 0.35, M.steelDark, 0.05); k.sign('market', 0, H + 0.12, D / 2 + 0.52, 0.92, { emit: 3, light: 5, radius: 10 });
  k.cyl(0, H + 2.5, D / 2 - 0.4, 0.05, 0, M.steelDark);
  k.at(0, H + 2.4, D / 2 + 0.35, 0, () => k.tilt('x', PI / 2, () => { k.cyl(0, -0.2, 0, 1.05, 0.3, M.brass, 24); k.cyl(0, 0.1, 0, 0.92, 0.04, glow(0xfff0d0, 2), 24); k.box(0, 0.15, -0.3, 0.07, 0.02, 0.6, M.steelDark); k.box(0.2, 0.15, 0, 0.42, 0.02, 0.07, M.steelDark); }));
  k.box(0, H + 1.2, D / 2 - 0.1, 3.4, 1.0, 0.5, M.brick, 0.05);
  // Street stalls.
  const stalls = level >= 2 ? 4 : 2; for (let i = 0; i < stalls; i++) { const x = [-8.4, 8.4, -4.4, 4.4][i]!; k.box(x, 0, D / 2 + 0.95, 2.6, 0.8, 0.9, M.wood); for (let j = 0; j < 12; j++) k.sphere(x - 1.1 + (j % 6) * 0.44, 0.86, D / 2 + 0.75 + Math.floor(j / 6) * 0.36, 0.13, tint(M.white, [0xb8431f, 0xc98a2a, 0x5c7a2a, 0x7a1f2a][(i + (j % 6)) % 4]!), 6); k.quad([x - 1.5, 2.2, D / 2 + 1.7], [x + 1.5, 2.2, D / 2 + 1.7], [x + 1.5, 2.8, D / 2 + 0.3], [x - 1.5, 2.8, D / 2 + 0.3], M.awningRed); k.spot(x, 0, D / 2 + 1.75, PI); k.light(x, 1.9, D / 2 + 1, P.WARM, 2, 5); }
  if (level >= 3) for (const s of [-1, 1]) { k.box(s * 10.2, 0, D / 2 - 0.6, 2.2, 11.4, 2.2, M.brick, 0.06); k.prism(circle(1.9, 4, s * 10.2, D / 2 - 0.6), 11.4, 14, M.copper, { inset: 1.8 }); k.window(s * 10.2, 7.4, D / 2 + 0.52, 1.1, 2.6, { room: Room.Loft, lit: 1 }); }
}

/** Bright, low, always open. 3 x 2 cells. */
export function convenience(k: Kit, level: number): void {
  const W = 11.2, D = 6.6, H = level >= 3 ? 7.2 : 3.9, zf = 3.1, cz = zf - D / 2;
  k.box(0, 0, cz, W + 0.4, 0.18, D + 0.6, M.stoneDark);
  k.box(0, 0.1, zf - D + 0.2, W, H, 0.4, M.concreteDark); for (const s of [-1, 1]) k.box(s * (W / 2 - 0.2), 0.1, cz, 0.4, H, D, M.tileWhite);
  for (const x of [-3.6, 3.6]) k.window(x, 0.35, zf - 0.1, 3.7, 2.45, { room: Room.Shop, rw: 3.7, rh: 2.8, depth: 5, lit: 1, bright: 1.9, cols: 2, rows: 1 });
  k.box(-3.6, 0.1, zf - 0.15, 3.9, 0.28, 0.3, M.steelDark); k.box(3.6, 0.1, zf - 0.15, 3.9, 0.28, 0.3, M.steelDark);
  P.door(k, 0, 0.2, zf - 0.15, 2.4, 2.6, { room: Room.Shop }); for (const x of [-1.55, 1.55]) k.box(x, 0.1, zf - 0.1, 0.35, 2.9, 0.4, M.panelBlack);
  // Lightbox fascia with a tri-colour band.
  k.box(0, 2.85, zf + 0.05, W + 0.3, 1.1, 0.6, M.panelBlack, 0.04); k.sign('store', -1.6, 3.0, zf + 0.37, 0.8, { emit: 2.1 }); k.sign('store24', 4.1, 3.0, zf + 0.38, 0.8, { emit: 3 });
  for (const [y, c] of [[2.88, 0x3fe0b8], [3.88, 0x3fb8ff]] as const) k.box(0, y, zf + 0.36, W + 0.32, 0.08, 0.06, glow(c, 5));
  for (const x of [-4, 0, 4]) k.light(x, 2.4, zf + 1.3, 0xcfe6ff, 4.6, 9); k.light(-1, 3.4, zf + 1.4, 0x7fd8ff, 2, 8);
  if (level >= 3) { k.facade(0, 3.95, zf - 0.1, W, H - 3.95, { bays: 4, floors: 1, mat: M.tileWhite, room: Room.Office, lit: 0.7, pier: 0.4, top: 0.5, base: 0.5 }); }
  P.roofscape(k, 0, H + 0.1, cz, W, D, { wall: M.concreteDark, units: 3, pipes: true, vents: 1, parapet: 0.4 });
  // Vending machines, ice chest, bins.
  for (const [i, x] of [[0, -4.9], [1, -4.0]] as const) { k.box(x, 0.1, zf + 0.55, 0.8, 1.85, 0.65, tint(M.steel, i ? 0x9a1f1f : 0x1f4a8a), 0.04); k.box(x, 0.85, zf + 0.89, 0.66, 0.9, 0.03, glow(0xdff2ff, 2.6)); }
  k.box(4.5, 0.1, zf + 0.6, 1.5, 0.9, 0.7, M.white, 0.05); k.cyl(2.6, 0.1, zf + 0.6, 0.24, 0.85, M.steelDark, 10);
  k.at(-W / 2, 0, cz, -PI / 2, () => { P.wallLamp(k, 0, 2.6, 0, P.SOFT); k.box(1.6, 0.1, 0.06, 0.95, 2.1, 0.06, M.steel); P.fanUnit(k, -1.6, 0.2, 0.7, 1.3, 0.8, 1, 0.9); });
  if (level >= 2) { k.at(W / 2 + 0.05, 0, cz, PI / 2, () => k.sign('ad-bowl', 0, 0.9, 0.08, 2.4, { emit: 1.2, back: M.panelBlack, light: 2 })); }
}

/** Art-deco picture palace with a stepped tower and bulb-lined marquee. 5 x 5 cells. */
export function theater(k: Kit, level: number): void {
  const zf = 7.2, W = 18.6;
  k.box(0, 0, -0.4, W + 0.6, 0.3, 18.4, M.stoneDark);
  // Auditorium and fly tower.
  k.box(0, 0.2, -3.2, W, 11, 12.2, M.brickDark, 0.08); k.box(0, 11, -6, W - 3, 4.6 + (level >= 3 ? 2 : 0), 6.2, M.brickDark, 0.08);
  k.at(-W / 2, 0, -3.2, -PI / 2, () => { for (let i = 0; i < 5; i++) k.box(-4.8 + i * 2.4, 0.2, 0.1, 0.5, 10.6, 0.4, M.brick, 0.05); P.wallLamp(k, -3.6, 3, 0.05); P.wallLamp(k, 3.6, 3, 0.05); k.sign('ad-wave', 0, 4, 0.14, 4.6, { emit: 0.9, back: M.panelBlack, light: 3 }); P.duct(k, [[5.4, 0.3, 0.4], [5.4, 11.6, 0.4], [5.4, 11.6, -2]], 0.3); });
  k.at(W / 2, 0, -3.2, PI / 2, () => { for (let i = 0; i < 5; i++) k.box(-4.8 + i * 2.4, 0.2, 0.1, 0.5, 10.6, 0.4, M.brick, 0.05); P.wallLamp(k, 0, 3, 0.05); });
  P.roofscape(k, 0, 15.6 + (level >= 3 ? 2 : 0), -6, W - 3, 6.2, { wall: M.brickDark, units: 2, vents: 3, steam: true }); k.box(0, 11.2, 0.6, W - 0.6, 0.1, 5, M.roof); P.fanUnit(k, 5.5, 11.3, 0.4, 3.2, 1.6, 2); P.fanUnit(k, -5.5, 11.3, 0.4, 3.2, 1.6, 2);
  // Stepped frontispiece.
  const front = zf - 1.4;
  for (const [x, w, h, dz] of [[0, 5.4, 17.5, 0], [4.4, 3.6, 14.2, -0.35], [-4.4, 3.6, 14.2, -0.35], [7.6, 2.8, 11.4, -0.7], [-7.6, 2.8, 11.4, -0.7]] as const) {
    k.box(x, 0.2, front - 1.4 + dz, w, h, 2.8, M.stone, 0.1); const n = Math.round(w / 0.9);
    for (let i = 0; i < n; i++) k.box(x - w / 2 + ((i + 0.5) * w) / n, 5.6, front + dz + 0.1, 0.32, h - 5.6 + 0.5, 0.4, tint(M.stone, 0x74695c), 0.06);
    k.box(x, h + 0.1, front - 1.3 + dz, w + 0.2, 0.3, 3, M.brass, 0.05);
  }
  for (const s of [-1, 1]) { k.neon([[s * 2.72, 5.6, front + 0.35], [s * 2.72, 17.6, front + 0.35]], 0xff5a2a, { r: 0.07, emit: 6, light: 2.4, step: 3, radius: 9 }); k.neon([[s * 6.25, 5.6, front], [s * 6.25, 14.2, front]], 0xffb04a, { r: 0.05, emit: 5, light: 1.4, step: 4 }); }
  k.lathe(0, 17.8, front - 1.4, [[1.5, 0], [1.2, 0.9], [0.5, 1.3], [0.2, 3.6], [0, 4.4]], M.brass, 12, true); k.sphere(0, 22.3, front - 1.4, 0.3, glow(0xffd9a0, 6), 10); k.light(0, 21, front - 0.4, P.WARM, 3, 9);
  k.sign('theater', 0, 9.6, front + 0.42, 1.18, { emit: 3.6, light: 8, radius: 14 });
  // Marquee.
  k.box(0, 4.15, zf + 0.6, 12.4, 1.5, 3.4, M.panelBlack, 0.06); k.sign('marquee', 0, 4.4, zf + 2.33, 0.98, { emit: 1.5 });
  for (const s of [-1, 1]) k.at(s * 6.23, 0, zf + 0.6, s * PI / 2, () => k.box(0, 4.4, 0, 3, 0.98, 0.04, glow(0xffe0b0, 1.3)));
  const ring: [number, number, number][] = []; for (let i = 0; i <= 30; i++) ring.push([-6.2 + (12.4 * i) / 30, 0, zf + 2.36]); for (let i = 1; i <= 8; i++) { ring.push([6.24, 0, zf + 2.3 - i * 0.42]); ring.push([-6.24, 0, zf + 2.3 - i * 0.42]); }
  for (const p of ring) for (const y of [4.2, 5.6]) k.sphere(p[0], y, p[2], 0.07, glow(0xffc070, 8, Glow.Chase), 5);
  k.box(0, 4.08, zf + 0.6, 11.8, 0.06, 3, glow(0xffd9a0, 2.2)); for (const x of [-4.6, -1.6, 1.6, 4.6]) k.light(x, 3.3, zf + 1.2, 0xffc684, 5, 9);
  for (const x of [-3.2, 0, 3.2]) P.door(k, x, 0.3, front + 0.12, 2.3, 3, { frame: M.brass, room: Room.Lobby });
  k.box(-5.7, 0.3, front + 0.5, 1.6, 2.6, 1.2, M.brass, 0.05); k.box(-5.7, 1.4, front + 1.12, 1.2, 1, 0.04, glow(0xffd9a0, 1.8)); k.sign('ad-sun', 6, 0.9, front + 0.14, 2.6, { emit: 1.1, back: M.brass, light: 1.6 });
  if (level >= 2) for (const s of [-1, 1]) { k.at(s * 8, 0, zf - 1.6, 0, () => k.sign(s > 0 ? 'ad-eye' : 'ad-wave', 0, 1.2, 0.3, 4, { emit: 1.1, back: M.brass, light: 2 })); }
}

/** Board-formed block with a lantern-lit roof terrace. 5 x 4 cells. */
export function rooftopLounge(k: Kit, level: number): void {
  const W = 18.8, D = 13.6, H = level >= 3 ? 11.6 : 8.2, zf = 6.8, cz = 0;
  k.box(0, 0, cz, W + 0.4, 0.3, D + 0.4, M.stoneDark); k.box(0, 0.2, cz, W - 1.2, H - 0.8, D - 1.2, M.steelDark);
  const wall = (w: number, n: number, club: boolean): void => {
    k.box(0, H - 2.1, -0.3, w, 2.1, 0.7, M.concrete, 0.08); if (level >= 3) k.box(0, 5.6, -0.3, w, 0.8, 0.7, M.concrete, 0.05);
    const bw = w / n; for (let i = 0; i <= n; i++) k.box(-w / 2 + i * bw + (i ? (i === n ? -0.4 : 0) : 0.4), 0.2, -0.25, 0.8, H - 1, 0.8, M.concrete, 0.07);
    for (let i = 0; i < n; i++) { if (club && i === Math.floor(n / 2)) continue; const x = -w / 2 + (i + 0.5) * bw, c = (i + (club ? 1 : 0)) % 3 === 1; k.window(x, 0.5, -0.35, bw - 0.8, (level >= 3 ? 5.6 : H - 2.1) - 0.5, { room: c ? Room.Club : Room.Lounge, rw: bw - 0.8, rh: 3, depth: 5, lit: 1, cols: 3, rows: 3, bright: 1.2 }); if (level >= 3) k.window(x, 6.4, -0.35, bw - 0.8, H - 8.5, { room: Room.Lounge, rw: bw, rh: 3, lit: 1, cols: 3, rows: 1 }); k.light(x, 2.4, 1.4, c ? P.MAGENTA : P.WARM, c ? 2.6 : 3, 8); }
  };
  k.at(0, 0, zf, 0, () => wall(W, 5, true)); k.at(0, 0, -zf, PI, () => wall(W, 5, false)); k.at(-W / 2, 0, 0, -PI / 2, () => wall(D, 3, false)); k.at(W / 2, 0, 0, PI / 2, () => wall(D, 3, false));
  P.door(k, 0, 0.3, zf - 0.25, 2.6, 3, { room: Room.Lounge }); k.box(0, 3.5, zf + 0.9, 4.2, 0.25, 2.4, M.steelDark, 0.04); k.box(0, 3.46, zf + 0.9, 3.8, 0.05, 2, glow(P.AMBER, 3)); k.light(0, 2.8, zf + 1.4, P.AMBER, 5, 8);
  k.sign('lounge', 0, 3.85, zf + 1.9, 1.15, { emit: 3.2, light: 3 });
  // Terrace.
  const y = H - 0.1, T = 0.25; k.box(0, y - 0.05, cz, W, 0.12, D, M.wood); P.parapet(k, 0, y, cz, W + 0.2, D + 0.2, 0.42, M.concrete, 0.4);
  for (const [a, b] of [[[-9.2, zf - 0.1], [9.2, zf - 0.1]], [[-9.2, -zf + 0.1], [9.2, -zf + 0.1]], [[-9.2, -zf + 0.1], [-9.2, zf - 0.1]], [[9.2, -zf + 0.1], [9.2, zf - 0.1]]] as const) P.railing(k, [a[0], y + 0.42, a[1]], [b[0], y + 0.42, b[1]], 0.7);
  k.box(0, y + 0.44, zf + 0.12, W, 0.05, 0.05, glow(P.WARM, 3));
  // Bar with lit back shelf.
  k.box(4.6, y, -4.6, 7, 1.1, 0.8, M.woodDark, 0.04); k.box(4.6, y + 1.1, -4.6, 7.3, 0.07, 1.05, M.brass); k.box(4.6, y + 0.35, -4.17, 6.6, 0.05, 0.05, glow(P.WARM, 5)); k.box(4.6, y, -6, 7, 2.5, 0.4, M.woodDark); for (const s of [0.9, 1.5, 2.1]) k.box(4.6, y + s, -5.78, 6.6, 0.04, 0.25, glow(P.AMBER, 2.6));
  for (let i = 0; i < 26; i++) k.cyl(1.5 + i * 0.25, y + 0.94 + (i % 3) * 0.6, -5.74, 0.045, 0.28, tint(M.white, [0x9a5a1a, 0x3a6a4a, 0xb8a070, 0x7a2a2a][i % 4]!), 5);
  k.box(4.6, y + 2.6, -5.3, 7.8, 0.12, 2.6, M.steelDark); for (const x of [1, 8.2]) k.rod([x, y, -4.1], [x, y + 2.6, -4.1], 0.05, M.steelDark); for (const x of [2.4, 4.6, 6.8]) k.light(x, y + 2, -4.4, P.WARM, 3.2, 7);
  for (let i = 0; i < 6; i++) { P.stool(k, 1.8 + i * 1.1, y + T - 0.2, -3.75, M.leather, 0.76); k.spot(1.8 + i * 1.1, y, -3.45, PI, Pose.Lean); }
  // Lounge seating.
  for (const [x, z, r] of [[-6, -3.8, 0], [-6, 0.4, 0], [-1.8, -1.2, 0], [2.6, 1.2, 0], [7, 0.6, 0], [-3, 4, 0], [5.4, 4.4, 0]] as const) { k.at(x, y + 0.07, z, r, () => { P.table(k, 0, 0, 0, 0.5); for (const a of [0, 2.1, 4.2]) k.spot(Math.sin(a) * 0.95, 0, Math.cos(a) * 0.95, a + PI, Pose.Stand); k.box(-1.5, 0, 0, 0.7, 0.45, 1.9, M.leather, 0.08); k.box(-1.78, 0.4, 0, 0.2, 0.5, 1.9, M.leather, 0.06); k.spot(-1.45, 0.06, 0.4, PI / 2, Pose.Sit); }); }
  // Masts, festoons and sails.
  const masts: [number, number][] = [[-9, zf - 0.4], [-3, zf - 0.4], [3, zf - 0.4], [9, zf - 0.4], [-9, 0], [9, 0.4], [-9, -zf + 0.4], [-2, -zf + 0.4], [0, 0.8]];
  for (const [x, z] of masts) k.cyl(x, y, z, 0.06, 3.7, M.steelDark, 6);
  const F = (a: number, b: number): void => P.festoon(k, [masts[a]![0], y + 3.6, masts[a]![1]], [masts[b]![0], y + 3.6, masts[b]![1]], 0.55);
  F(0, 1); F(1, 2); F(2, 3); F(0, 4); F(4, 6); F(3, 5); F(4, 8); F(8, 5); F(8, 1); F(8, 3); F(7, 8);
  const sail = (a: [number, number, number], b: [number, number, number], c: [number, number, number]): void => { const N = 6, pt = (u: number, v: number): [number, number, number] => { const w = 1 - u - v, s = 1.6 * u * v + 1.6 * v * w + 1.6 * u * w; return [a[0] * w + b[0] * u + c[0] * v, a[1] * w + b[1] * u + c[1] * v - s * 0.55, a[2] * w + b[2] * u + c[2] * v]; }; for (let i = 0; i < N; i++) for (let j = 0; j < N - i; j++) { const q = [pt(i / N, j / N), pt((i + 1) / N, j / N), pt(i / N, (j + 1) / N), pt((i + 1) / N, (j + 1) / N)] as const; for (const f of [0, 1]) { const m = { ...M.canvas, emit: 0.12, glow: Glow.Night }; if (f) { k.quad(q[0], q[1], q[2], q[2], m, [0, 1, 0]); if (j < N - i - 1) k.quad(q[1], q[3], q[2], q[2], m, [0, 1, 0]); } else { k.quad(q[0], q[2], q[1], q[1], m, [0, -1, 0]); if (j < N - i - 1) k.quad(q[1], q[2], q[3], q[3], m, [0, -1, 0]); } } } };
  sail([-9, y + 3.8, 0], [-3, y + 3.5, zf - 0.4], [-2, y + 4.2, -3]); sail([0.5, y + 4.3, 0.8], [9, y + 3.7, zf - 0.6], [9, y + 4.1, 0.4]);
  // Planting around the edge.
  for (const [x, z, w, d] of [[-8.4, 4.2, 0.9, 3.4], [-8.4, -3, 0.9, 3], [8.5, 3.2, 0.9, 3], [0, 6.1, 3.2, 0.8], [6, 6.1, 2.6, 0.8], [-5.6, 6.1, 2.6, 0.8], [-5, -6, 4, 0.8]] as const) P.planter(k, x, y, z, w, d, 0.6);
  if (level >= 2) for (const [x, z] of [[-4.5, 1.8], [8, -2]] as const) { k.cyl(x, y, z, 0.4, 0.5, M.steelDark, 10); k.sphere(x, y + 0.65, z, 0.24, glow(0xff7a2a, 7, Glow.Flicker), 6); k.light(x, y + 1, z, 0xff7a2a, 3, 6, Glow.Flicker); }
}

/** Open-air cooking stalls under tarpaulin roofs. 3 x 3 cells. */
export function foodPavilion(k: Kit, level: number): void {
  k.box(0, 0, 0, 11.4, 0.14, 11.4, M.stoneDark);
  const stall = (x: number, z: number, ry: number, w: number, roof: typeof M.awningRed, sgn: string): void => k.at(x, 0.14, z, ry, () => {
    const d = 2.9, h = 2.7;
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) k.box(a * w / 2, 0, b * d / 2, 0.09, h + (b < 0 ? 0.5 : 0), 0.09, M.steelDark);
    // Pitched canopy with scalloped valance.
    for (const f of [1, -1]) { const a: [number, number, number] = [-w / 2 - 0.4, h, d / 2 + 0.6], b: [number, number, number] = [w / 2 + 0.4, h, d / 2 + 0.6], r1: [number, number, number] = [w / 2 + 0.4, h + 0.85, 0], r0: [number, number, number] = [-w / 2 - 0.4, h + 0.85, 0], c: [number, number, number] = [-w / 2 - 0.4, h, -d / 2 - 0.4], e: [number, number, number] = [w / 2 + 0.4, h, -d / 2 - 0.4]; if (f > 0) { k.quad(a, b, r1, r0, roof); k.quad(e, c, r0, r1, roof); } else { k.quad(r0, r1, b, a, tint(roof, 0x3a1210)); k.quad(r1, r0, c, e, tint(roof, 0x3a1210)); } }
    k.box(0, h - 0.22, d / 2 + 0.6, w + 0.8, 0.24, 0.03, roof); k.box(0, h - 0.22, -d / 2 - 0.4, w + 0.8, 0.24, 0.03, roof); for (const s of [-1, 1]) k.box(s * (w / 2 + 0.4), h - 0.22, 0.1, 0.03, 0.24, d + 1, roof);
    k.box(0, 0, d / 2 - 0.3, w - 0.2, 0.98, 0.5, M.woodDark, 0.03); k.box(0, 0.98, d / 2 - 0.2, w, 0.06, 0.8, M.wood); k.box(0, 0.2, d / 2 - 0.02, w - 0.6, 0.05, 0.05, glow(P.WARM, 5));
    k.box(0, 0, -d / 2 + 0.3, w - 0.3, 0.95, 0.6, M.steel); k.box(-w * 0.2, 0.95, -d / 2 + 0.3, 1.1, 0.08, 0.5, glow(0xff5a1a, 2.2, Glow.Flicker)); k.box(w * 0.24, 0.95, -d / 2 + 0.3, 0.8, 0.35, 0.5, M.chrome, 0.03); k.cyl(w * 0.24, 1.3, -d / 2 + 0.3, 0.22, 0.3, M.chrome, 10); k.vent(w * 0.1, 1.6, -d / 2 + 0.4, 0.9, 5);
    k.box(0, h - 0.5, -d / 2 + 0.02, w - 0.2, 0.36, 0.04, M.woodDark); 
    for (let i = 0; i < Math.round(w / 0.9); i++) { const sx = -w / 2 + 0.5 + i * 0.9; P.stool(k, sx, 0, d / 2 + 0.55, M.wood, 0.6); if (i % 2 === 0) k.spot(sx, -0.08, d / 2 + 0.6, PI, Pose.Sit); }
    for (let i = 0; i < 3; i++) { const lx = -w / 2 + ((i + 0.5) * w) / 3; k.lathe(lx, h - 0.35, 0.3, [[0.17, 0], [0.05, 0.16], [0, 0.18]], glow(0xffb560, 7), 8); k.light(lx, h - 0.7, 0.5, P.WARM, 2.6, 6); }
    k.crew(-w * 0.2, 0, -0.2, 0); if (w > 4.5) k.crew(w * 0.24, 0, -0.35, 2.6); k.light(0, 1.5, 0, P.WARM, 1.6, 5);
    if (sgn) k.sign(sgn, 0, h + 0.1, d / 2 + 0.72, 0.62, { emit: 3, back: M.steelDark });
    P.lantern(k, -w / 2 - 0.25, h - 0.75, d / 2 + 0.5, 0.9); P.lantern(k, w / 2 + 0.25, h - 0.75, d / 2 + 0.5, 0.9);
  });
  stall(-2.6, -2.9, 0, 5, M.awningRed, 'eat'); stall(3.1, -0.4, 0, 4, level >= 2 ? M.awningRed : M.awningDark, 'drink');
  k.at(0, 0, 0, 0, () => { k.box(-1, 3.65, 5.2, 0.01, 0.01, 0.01, M.steelDark); });
  if (level >= 2) stall(-3.6, 3, 0, 3.4, M.awningDark, '');
  else { P.bistro(k, -3.8, 0.14, 2.3, 0); P.bistro(k, -1.2, 0.14, 3.6, 0.6); }
  P.bistro(k, 1.4, 0.14, 4, 0.3); P.bistro(k, 4.2, 0.14, 4.2, -0.4);
  // Gateway arch and festoons.
  for (const x of [-5.4, 5.4]) k.box(x, 0.14, 5.4, 0.16, 3.9, 0.16, M.steelDark); k.box(0, 3.9, 5.4, 11, 0.62, 0.14, M.steelDark); k.sign('pavilion', 0, 3.95, 5.5, 0.52, { emit: 3, light: 2.4 });
  for (const x of [-5.4, 5.4]) k.cyl(x, 0.14, -5.2, 0.05, 4.4, M.steelDark, 6);
  P.festoon(k, [-5.4, 4.2, 5.4], [5.4, 4.4, -5.2], 0.4); P.festoon(k, [5.4, 4.2, 5.4], [-5.4, 4.4, -5.2], 0.4); P.festoon(k, [-5.4, 4.2, 5.4], [-5.4, 4.4, -5.2], 0.4); P.festoon(k, [5.4, 4.2, 5.4], [5.4, 4.4, -5.2], 0.4);
  if (level >= 3) { k.box(0, 4.6, -4.6, 11, 0.2, 1.8, M.steelDark); k.sign('ad-strip', 0, 4.9, -3.9, 1.5, { emit: 1.4, back: M.panelBlack, light: 5 }); for (const x of [-5, 0, 5]) k.box(x, 0.14, -4.9, 0.14, 4.5, 0.14, M.steelDark); }
}
