import { Glow, type Kit, M, Pose, Room, arc3, glow, tint } from './kit';
import * as P from './parts';

const PI = Math.PI;

/** Faceted glass arcade tower, five floors of machines behind dark steel bands. 4 x 4 cells. */
export function arcadeTower(k: Kit, level: number): void {
  const floors = 4 + level - 1, fh = 4.1, c = 3.6, w = 7.6, y0 = 0.3;
  const poly = (e: number): [number, number][] => [[-w - e + c, w + e], [w + e - c, w + e], [w + e, w + e - c], [w + e, -w - e + c], [w + e - c, -w - e], [-w - e + c, -w - e], [-w - e, -w - e + c], [-w - e, w + e - c]];
  const T = (dz = -0.3): ((fn: () => void) => void) => (fn) => k.at(0, 0, dz, 0, fn);
  T()(() => {
    k.prism(poly(0.3), 0, y0, M.stoneDark);
    k.prism(poly(-1.2), y0, y0 + floors * fh, M.steelDark, { top: false });
    for (let f = 0; f < floors; f++) {
      const y = y0 + f * fh, room = f === 0 ? Room.Claw : f % 3 === 1 ? Room.Arcade : f % 3 === 2 ? Room.Claw : Room.Club;
      P.facetGlass(k, poly(-0.25), y + 0.35, fh - 1.05, { room, rw: 3.6, rh: fh - 0.6, depth: 5, lit: 1, bright: 1.35, cols: 4, rows: 2, recess: 0.02, skip: (i) => f === 0 && i === 0 });
      k.prism(poly(0.25), y + fh - 0.75, y + fh, M.panelBlack, { bottom: true }); k.prism(poly(0.05), y, y + 0.35, M.panelBlack);
      const lc = f % 2 ? 0x7a5cff : 0xff3da6;
      k.tube(poly(0.3).map((p) => [p[0], y + fh - 0.7, p[1]] as const), 0.035, glow(lc, 5), 4, true);
      for (const [x, z] of [[0, 9], [-9, 0], [9, 0], [-6.6, 6.6], [6.6, 6.6]] as const) k.light(x, y + 1.8, z, f % 2 ? P.VIOLET : P.MAGENTA, 2.6, 9);
      // Balcony rail on alternating floors.
      if (f === 2) { const o = poly(1.1); k.prism(o, y - 0.1, y + 0.12, M.panelBlack, { bottom: true }); for (const i of [0, 1, 7]) { const a = o[i]!, b = o[(i + 1) % 8]!; P.railing(k, [a[0], y + 0.12, a[1]], [b[0], y + 0.12, b[1]], 0.95); } }
      k.tube(arc3(2.6, y + fh - 1.05, 0, PI * 2, 24, 1, 3.4).slice(0, -1), 0.06, glow(f % 2 ? 0x46d8ff : 0xff4a8a, 6), 4, true);
    }
    poly(0.1).forEach((p) => k.cyl(p[0], y0, p[1], 0.24, floors * fh, M.panelBlack, 8));
    // Portal of cyan light.
    k.box(0, y0, w - 0.6, 7.4, 3.3, 0.6, M.panelBlack); P.door(k, 0, y0, w - 0.2, 3, 2.9, { room: Room.Claw });
    const arch = (e: number): [number, number, number][] => { const X = 2.35 + e, Y = 3.9 + e, r = 0.9; return [[-X, 0.1, 0], [-X, Y - r, 0], [-X + r * 0.3, Y - r * 0.3, 0], [-X + r, Y, 0], [X - r, Y, 0], [X - r * 0.3, Y - r * 0.3, 0], [X, Y - r, 0], [X, 0.1, 0]]; };
    k.at(0, 0, w + 0.75, 0, () => { k.tube(arch(0.14), 0.2, M.panelBlack, 6); k.neon(arch(0), 0x35d6ff, { r: 0.1, emit: 9, light: 5, step: 2.4, radius: 9 }); });
    const top = y0 + floors * fh;
    P.roofscape(k, 0, top, 0, w * 2 - c, w * 2 - c, { wall: M.panelBlack, units: 3, hut: true, pipes: true, vents: 3, steam: true });
    k.prism(poly(0.4), top - 0.1, top + 0.5, M.panelBlack, { top: M.roof }); k.tube(poly(0.45).map((p) => [p[0], top + 0.35, p[1]] as const), 0.05, glow(0xff3d6a, 6), 4, true);
    // Vertical sign on the west chamfer, rooftop name on trusses.
    k.at(-w + c / 2 - 0.5, 0, w - c / 2 + 0.5, -PI / 4, () => { k.box(0, 4.4, 0.75, 2.6, 9.4, 0.4, M.panelBlack, 0.05); k.sign('v-game', 0, 4.8, 1, 8.6, { emit: 3.8, light: 9, radius: 14 }); k.neon([[-1.25, 4.5, 1], [-1.25, 13.7, 1]], 0xff2f45, { r: 0.05, emit: 7 }); k.neon([[1.25, 4.5, 1], [1.25, 13.7, 1]], 0xff2f45, { r: 0.05, emit: 7 }); });
    for (const x of [-4, 0, 4]) { k.rod([x, top + 0.4, 5], [x, top + 3, 5.6], 0.07, M.steelDark); k.rod([x, top + 2.8, 5.6], [x, top + 0.4, 3.6], 0.05, M.steelDark); }
    k.sign('arcade', 0, top + 1.5, 5.8, 1.7, { emit: 3.4, light: 6, radius: 14 });
    k.at(w - c / 2 + 0.45, 0, w - c / 2 + 0.45, PI / 4, () => k.sign('ad-eye', 0, y0 + fh + 0.6, 0.5, 6.4, { emit: 1.4, holo: true, light: 5, glow: Glow.Night }));
    for (let i = 0; i < 8; i++) { const x = -6.6 + i * 1.9; if (Math.abs(x) < 3) continue; P.lantern(k, x, 2.9, w + 0.75, 1.1); }
    k.cyl(0, top, -2, 0.05, 6, M.steelDark, 5); k.sphere(0, top + 6, -2, 0.13, glow(0xff2020, 9, Glow.Pulse), 6);
  });
}

/** Timber ramen house with tiled eaves and a steaming counter. 3 x 3 cells. */
export function ramenHouse(k: Kit, level: number): void {
  const W = 10.4, zf = 2.6, D = 7.6, cz = zf - D / 2;
  k.box(0, 0, 0.2, 11.4, 0.16, 11, M.stoneDark);
  // Ground floor: open counter under deep eaves.
  k.box(0, 0.1, zf - D + 0.2, W, 6, 0.4, M.woodDark); for (const s of [-1, 1]) k.box(s * (W / 2 - 0.2), 0.1, cz, 0.4, 3.3, D, M.woodDark);
  k.box(0, 0.16, cz, W - 0.6, 0.12, D - 0.6, M.wood); k.box(0, 0.2, cz - 1.8, W - 1, 3, 0.2, tint(M.wood, 0x7a5030)); for (const y of [1.6, 2.3]) k.box(-1, y, cz - 1.62, 6.6, 0.05, 0.3, M.wood);
  for (let i = 0; i < 18; i++) k.cyl(-4 + i * 0.36, 1.66 + (i % 2) * 0.7, cz - 1.6, 0.08, 0.2, tint(M.white, [0xd8c8a8, 0x9a2a1a, 0x2a4a5a][i % 3]!), 6);
  k.box(-1.6, 0.2, zf - 1.4, 6.4, 0.95, 0.6, M.wood); k.box(-1.6, 1.15, zf - 1.3, 6.7, 0.07, 0.9, tint(M.wood, 0x8a5a34));
  for (let i = 0; i < 6; i++) { P.stool(k, -4.3 + i * 1.08, 0.16, zf - 0.35, M.wood, 0.62); if (i !== 2) k.spot(-4.3 + i * 1.08, -0.02 + 0.12, zf - 0.32, PI, Pose.Sit); k.lathe(-4.3 + i * 1.08, 1.22, zf - 1.15, [[0.06, 0], [0.15, 0.09]], M.white, 8); }
  k.spot(-2, 0.2, zf - 2.3, 0, Pose.Lean); k.cyl(0.6, 0.2, zf - 2.5, 0.4, 1.1, M.chrome, 12); k.vent(0.6, 1.4, zf - 2.3, 1.3, 7); k.vent(-3.4, 1.3, zf - 1.3, 0.5, 3);
  P.door(k, 3.6, 0.18, zf - 0.6, 1.8, 2.4, { frame: M.wood, room: Room.Ramen }); k.box(2.45, 0.1, zf - 0.6, 0.3, 3.2, 0.3, M.woodDark); k.box(4.95, 0.1, zf - 0.6, 0.5, 3.2, 0.3, M.woodDark);
  for (const x of [-3.8, -1.6, 0.6]) { k.light(x, 2.4, zf - 1.2, P.WARM, 4.4, 7); k.lathe(x, 2.45, zf - 1.3, [[0.2, 0], [0.06, 0.2], [0, 0.22]], glow(0xffb560, 6), 8); }
  // Noren curtain.
  for (let i = 0; i < 6; i++) k.at(-4.3 + i * 1.12, 2.35, zf + 0.05, 0, () => { k.box(0, 0, 0, 1.02, 0.85, 0.025, tint(M.awningRed, i === 2 || i === 3 ? 0x8a2018 : 0x741a14)); });
  k.rod([-5, 3.2, zf + 0.05], [2.4, 3.2, zf + 0.05], 0.03, M.woodDark);
  // Tiled eaves, upper storey, main roof.
  const eave = (y: number, z1: number, z0: number, w: number, rise: number): void => { k.profile([[z0, y + rise], [z1, y], [z1, y + 0.14], [z0, y + rise + 0.16]], -w / 2, w / 2, tint(M.corrugated, 0x24262b)); const n = Math.round(w / 0.42); for (let i = 0; i <= n; i++) k.rod([-w / 2 + (i * w) / n, y + rise + 0.18, z0], [-w / 2 + (i * w) / n, y + 0.16, z1], 0.06, tint(M.steel, 0x2c2f35), 4); k.box(0, y - 0.04, z1, w, 0.18, 0.1, M.woodDark); };
  eave(3.25, zf + 1.35, zf - 0.6, W + 0.9, 0.85);
  k.box(0, 3.3, cz - 0.4, W - 0.4, 3, D - 1.2, M.woodDark);
  k.at(0, 0, zf - 0.95, 0, () => { for (let i = 0; i < 4; i++) k.window(-3.6 + i * 2.4, 4.3, 0, 2, 1.6, { room: Room.Ramen, rw: 2, rh: 2, lit: 1, cols: 4, rows: 3, frame: M.wood, recess: 0.05, bright: 1.1 }); });
  k.at(-W / 2 + 0.2, 0, cz - 0.4, -PI / 2, () => { for (const x of [-1.6, 1.4]) k.window(x, 4.3, 0, 1.8, 1.5, { room: Room.Ramen, lit: 0.9, cols: 3, rows: 2, frame: M.wood, recess: 0.05 }); });
  const ry = 6.2 + (level >= 3 ? 2.8 : 0);
  if (level >= 3) { k.box(0, 6.2, cz - 0.4, W - 1.4, 2.8, D - 2, M.woodDark); k.at(0, 0, zf - 1.35, 0, () => { for (let i = 0; i < 3; i++) k.window(-2.8 + i * 2.8, 6.8, 0, 2.2, 1.6, { room: Room.Ramen, lit: 1, cols: 4, rows: 3, frame: M.wood, recess: 0.05 }); }); eave(6.1, zf + 0.2, zf - 1.6, W + 0.3, 0.6); }
  eave(ry, zf + 0.3, cz - 0.4, W + 0.7, 2); k.at(0, 0, 2 * (cz - 0.4), 0, () => k.at(0, 0, 0, PI, () => k.at(0, 0, 0, 0, () => eave(ry, zf + 0.3 - 0, cz - 0.4 + 0, W + 0.7, 2))));
  k.rod([-W / 2 - 0.45, ry + 2.2, cz - 0.4], [W / 2 + 0.45, ry + 2.2, cz - 0.4], 0.2, tint(M.steel, 0x3a3d44), 8);
  for (const s of [-1, 1]) k.quad(s > 0 ? [W / 2 - 0.3, ry, zf - 1] : [-W / 2 + 0.3, ry, 2 * cz - zf + 0.2], s > 0 ? [W / 2 - 0.3, ry, 2 * cz - zf + 0.2] : [-W / 2 + 0.3, ry, zf - 1], [s * (W / 2 - 0.3), ry + 2, cz - 0.4], [s * (W / 2 - 0.3), ry + 2, cz - 0.4], M.wood);
  // Signage.
  k.box(-1.3, 3.95, zf + 0.55, 6.4, 0.95, 0.2, M.woodDark, 0.03); k.sign('ramen', -1.3, 4.02, zf + 0.68, 0.8, { emit: 3, light: 3.4 });
  k.box(5.05, 2.6, zf + 0.5, 0.3, 5.2, 1.4, M.panelBlack, 0.04); k.at(5.24, 0, zf + 0.5, PI / 2, () => k.sign('v-ramen', 0, 2.7, 0, 5, { emit: 3 })); k.at(4.86, 0, zf + 0.5, -PI / 2, () => k.sign('v-ramen', 0, 2.7, 0, 5, { emit: 3, light: 4 }));
  for (let i = 0; i < 7; i++) P.lantern(k, -5 + i * 1.62, 2.55, zf + 1.2, 1.05);
  P.chimney(k, 2.8, ry, cz - 1.4, 3.2, 0.24, M.ductDark, 1); P.fanUnit(k, -W / 2 - 0.05, 0.2, cz - 2.4, 0.8, 1.2, 1, 0.9);
  if (level >= 2) { P.bistro(k, -3.4, 0.1, zf + 2.4, 0.2); P.bistro(k, 0.6, 0.1, zf + 2.3, -0.2); }
}

/** Windowless monolith split by light. 4 x 4 cells. */
export function nightclub(k: Kit, level: number): void {
  const W = 14.6, H = 10.5 + (level - 1) * 1.6, zf = 5.2, D = 11.6, cz = zf - D / 2;
  k.box(0, 0, 0, 15.6, 0.24, 15.4, M.stoneDark);
  // Two leaning slabs with a slit between them.
  const slab = (x0: number, x1: number, h: number, lean: number): void => { k.profile([[zf - D, 0.2], [zf, 0.2], [zf - lean, h], [zf - D, h - 1.2]], x0, x1, M.panelBlack); };
  slab(-W / 2, -1.6, H, 1.8); slab(1.6, W / 2, H - 2.4, 1.2); k.box(0, 0.2, cz - 0.8, 3.3, H - 1.4, D - 1.8, M.steelDark);
  // Slit glow.
  k.box(0, 4.2, zf - 0.95, 2.9, H - 5.8, 0.06, glow(0xff2fa0, 1.7, Glow.Pulse)); for (let i = 0; i < 9; i++) k.box(0, 4.4 + i * ((H - 6) / 9), zf - 0.86, 3.1, 0.12, 0.14, M.panelBlack);
  k.neon([[-1.62, 0.3, zf + 0.06], [-1.62 , H * 0.5, zf - 0.86], [-1.62, H, zf - 1.7]], 0xff3da6, { r: 0.07, emit: 8, light: 4, step: 3, radius: 10 }); k.neon([[1.62, 0.3, zf + 0.06], [1.62, H - 2.4, zf - 1.1]], 0x9a5cff, { r: 0.07, emit: 8, light: 3, step: 3, radius: 10 });
  // Light seams across the panels.
  for (let i = 0; i < 4; i++) { const y = 2.4 + i * 1.9, z = (h: number, l: number): number => zf - ((y - 0.2) / (h - 0.2)) * l; k.box(-4.5, y, z(H, 1.8) + 0.03, 5.4 - i * 0.9, 0.05, 0.05, glow(i % 2 ? 0x9a5cff : 0xff3da6, 5, Glow.Pulse)); if (y < H - 3) k.box(4.5, y + 0.7, z(H - 2.4, 1.2) - 0.05, 4 - i * 0.8, 0.05, 0.05, glow(i % 2 ? 0xff3da6 : 0x9a5cff, 5, Glow.Pulse)); }
  // Entrance.
  k.box(0, 0.24, zf + 0.2, 3.2, 0.1, 2.6, M.steelDark); P.door(k, 0, 0.3, zf - 0.75, 2.5, 3, { room: Room.Club }); k.box(0, 3.5, zf + 0.55, 4.6, 0.35, 3, M.panelBlack, 0.04); k.box(0, 3.45, zf + 0.55, 4.2, 0.05, 2.6, glow(0xff56b0, 4)); k.light(0, 2.7, zf + 1.4, P.MAGENTA, 8, 10);
  k.sign('club', 0, 3.95, zf + 1.9, 1.5, { emit: 4, light: 6, radius: 12 });
  // Queue ropes.
  for (let i = 0; i < 5; i++) { const x = 2.6 + i * 1.15; k.cyl(x, 0.24, zf + 1.6, 0.13, 0.04, M.brass, 8); k.cyl(x, 0.24, zf + 1.6, 0.025, 0.95, M.brass, 6); k.sphere(x, 1.2, zf + 1.6, 0.05, M.brass, 6); if (i) k.tube([[x - 1.15, 1.1, zf + 1.6], [x - 0.58, 0.84, zf + 1.6], [x, 1.1, zf + 1.6]], 0.025, M.leather, 4); }
  k.spot(-2.3, 0.2, zf + 1.5, 0.2); k.spot(2, 0.2, zf + 0.9, -0.2);
  // West side video wall and blade.
  k.at(-W / 2, 0, cz, -PI / 2, () => { k.box(0, 3.4, 0.1, 9, 2.2, 0.2, M.panelBlack); k.sign('ad-strip', 0, 3.7, 0.24, 1.6, { emit: 1.5, holo: true, light: 5, radius: 12 }); P.wallLamp(k, -4.4, 2.4, 0, P.MAGENTA); k.box(3.6, 0.3, 0.08, 1.1, 2.2, 0.06, M.steel); });
  k.box(W / 2 + 0.15, 3, zf - 1.8, 0.34, 6.6, 1.8, M.panelBlack, 0.04); k.at(W / 2 + 0.35, 0, zf - 1.8, PI / 2, () => k.sign('v-club', 0, 3.2, 0, 6.2, { emit: 3.4, light: 4 })); k.at(W / 2 - 0.05, 0, zf - 1.8, -PI / 2, () => k.sign('v-club', 0, 3.2, 0, 6.2, { emit: 3.4 }));
  // Roof.
  k.at(-4.4, H - 1.2, cz - 1.2, 0, () => { k.tilt('x', 0, () => { P.fanUnit(k, 0, 0.2, -1.6, 3.4, 1.7, 2); P.fanUnit(k, 0.4, 0.7, 1.4, 2, 1.4, 1); }); }); P.fanUnit(k, 4.4, H - 3.4, cz - 2, 3.2, 1.7, 2); P.duct(k, [[4.6, H - 3.6, cz + 1], [4.6, H - 2, cz + 1], [2.2, H - 2, cz + 1]], 0.4); k.vent(5.6, H - 3, cz - 0.6, 1.2, 6);
  // Searchlights.
  for (const [x, z, a] of [[-6, -2, 0.25], [6, -3, -0.3], ...(level >= 2 ? [[-3, -4, -0.15] as const, [3, -5, 0.2] as const] : [])] as const) k.at(x, x < 0 ? H - 0.8 : H - 3, z, 0, () => { k.cyl(0, 0, 0, 0.35, 0.5, M.steelDark, 10); k.tilt('z', a, () => k.tilt('x', PI, () => k.beam(0, -0.4, 0, 0.25, 1.9, 26, x < 0 ? 0xff5ac0 : 0x9a7cff, 0.16))); });
}

/** Neo Tokyo gateway: a steel ring holding a sheet of cyan light. 5 x 3 cells. */
export function neoGateway(k: Kit): void {
  const zc = -1.2, cy = 11.5, R = 9;
  k.box(0, 0, 0, 19.6, 0.4, 11.6, M.stoneDark, 0.08); P.steps(k, 0, 5.6, 12, 0.4, 2, M.stone);
  k.box(0, 0.4, zc, 17, 1.1, 6, M.concreteDark, 0.12); P.steps(k, 0, zc + 3, 9, 1.5, 5, M.stone, 0.42);
  // Pylons.
  for (const s of [-1, 1]) {
    k.at(s * 8.4, 0, zc, 0, () => { k.profile([[-2.6, 0.4], [2.6, 0.4], [1.2, 15], [-1.2, 15]], -1.1, 1.1, M.concreteDark); k.profile([[-1.3, 14], [1.3, 14], [0.7, 23], [-0.7, 23]], -0.55, 0.55, M.panelBlack);
      for (const x of [-0.6, 0.6]) k.neon([[x, 0.8, 2.62], [x, 14.6, 1.3]], x * s < 0 ? 0x35d6ff : 0xff3da6, { r: 0.07, emit: 7, glow: Glow.Always, light: 3, step: 4, radius: 10 });
      for (let i = 0; i < 5; i++) k.box(0, 2.4 + i * 2.6, 0, 2.5, 0.3, 5 - i * 0.62, M.steel, 0.05); k.sphere(0, 23.2, 0, 0.18, glow(0xff2020, 9, Glow.Pulse), 6); });
  }
  // Ring.
  const ring = arc3(R, 0, 0, PI * 2, 56).slice(0, -1).map((p) => [p[0], cy + p[2], zc] as const);
  k.tube(ring, 0.95, M.panelBlack, 8, true); k.tube(ring.map((p) => [p[0] * 0.9, cy + (p[1] - cy) * 0.9, zc + 0.35] as const), 0.13, glow(0x7feaff, 10, Glow.Always), 6, true); k.tube(ring.map((p) => [p[0] * 1.03, cy + (p[1] - cy) * 1.03, zc + 0.92] as const), 0.09, glow(0xff3da6, 7, Glow.Pulse), 5, true);
  for (let i = 0; i < 16; i++) { const a = (i / 16) * PI * 2; k.at(Math.sin(a) * R, cy + Math.cos(a) * R, zc, 0, () => k.tilt('z', -a, () => k.box(0, -0.9, 0, 1.1, 1.9, 2.3, M.steel, 0.08))); }
  for (const s of [-1, 1]) { k.rod([s * 7.4, 15, zc], [s * 4.5, 19.6, zc], 0.22, M.steelDark); }
  k.box(0, 21.6, zc + 0.4, 13.4, 1.6, 0.7, M.panelBlack, 0.06); k.sign('neogate', 0, 21.8, zc + 0.8, 1.2, { emit: 3.2, glow: Glow.Always, light: 5 });
  for (const [x, y, p] of [[0, 3, 16], [-4, 6, 9], [4, 6, 9], [0, 11, 12], [0, 2, 12]] as const) k.light(x, y, zc + 3.2, 0x5fe0ff, p, 20, Glow.Always); k.light(0, 3, zc - 3, 0xff5ac0, 7, 16, Glow.Always);
  k.vent(-6, 1.5, zc + 1.5, 1.6, 5); k.vent(6, 1.5, zc + 1.5, 1.6, 5); k.vent(0, 1, zc + 2, 2.4, 4);
}
