import { DECK_Y } from '../core/constants';
import { Glow, type Kit, M, Pose, arc3, circle, glow, roundRect, tint } from './kit';
import * as P from './parts';

const PI = Math.PI;

export function streetLamp(k: Kit): void {
  k.at(0, 0, -1.5, 0, () => {
    k.lathe(0, 0, 0, [[0.24, 0], [0.22, 0.5], [0.09, 0.7], [0.07, 5.2], [0.1, 5.25]], M.steelDark, 10);
    k.tube([[0, 5.1, 0], [0, 5.5, 0.12], [0, 5.65, 0.5], [0, 5.6, 1.1]], 0.05, M.steelDark, 6);
    k.lathe(0, 5.22, 1.15, [[0.34, 0], [0.3, 0.16], [0.08, 0.36], [0, 0.4]], M.steelDark, 12); k.lathe(0, 5.17, 1.15, [[0, 0], [0.27, 0.04]], glow(0xffbb70, 14), 12);
    k.light(0, 4.4, 1.15, 0xffb676, 7.5, 13); k.beam(0, 5.15, 1.15, 0.28, 2.3, 5, 0xffa655, 0.13);
  });
}
export function bench(k: Kit): void {
  k.at(0, 0, -1.3, 0, () => {
    for (const x of [-0.85, 0.85]) { k.box(x, 0, 0, 0.09, 0.44, 0.5, M.steelDark); k.box(x, 0.4, -0.24, 0.07, 0.5, 0.06, M.steelDark); }
    for (let i = 0; i < 4; i++) k.box(0, 0.44, -0.17 + i * 0.125, 2, 0.045, 0.1, M.wood); for (let i = 0; i < 3; i++) k.box(0, 0.58 + i * 0.14, -0.27, 2, 0.1, 0.04, M.wood);
    for (const x of [-0.6, 0.05, 0.65]) k.spot(x, 0, 0.02, 0, Pose.Sit);
  });
}
/** Trunk plus branching limbs, uplit from the planter. */
function tree(k: Kit, x: number, y: number, z: number, h: number, r: number, leaf: typeof M.leafRed, density: number): void {
  const R = k.rng; k.lathe(x, y, z, [[0.26 * r / 2, 0], [0.16 * r / 2, h * 0.25], [0.12 * r / 2, h * 0.55]], M.bark, 8);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2 + R.range(-0.3, 0.3), l = r * R.range(0.5, 0.85), y0 = y + h * R.range(0.28, 0.5); k.tube([[x, y0, z], [x + Math.sin(a) * l * 0.5, y0 + h * 0.16, z + Math.cos(a) * l * 0.5], [x + Math.sin(a) * l, y0 + h * 0.3, z + Math.cos(a) * l]], 0.045 * r / 2, M.bark, 5); }
  k.foliage(x, y + h * 0.72, z, r, h * 0.3, leaf, Math.round(density * 0.5), 0.2);
  for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 2, q = r * 0.62; k.foliage(x + Math.sin(a) * q, y + h * (0.62 + R.range(0, 0.14)), z + Math.cos(a) * q, r * 0.44, h * 0.17, leaf, Math.round(density * 0.1), 0.18); }
}
export function maple(k: Kit): void {
  const r = 3.2; k.prism(circle(r, 28), 0, 0.62, M.concrete, { smooth: true, top: false }); k.prism(circle(r + 0.14, 28), 0.5, 0.66, M.concreteWarm, { smooth: true, bottom: true }); k.cap(circle(r - 0.4, 24), 0.67, M.soil, true);
  k.tube(arc3(r + 0.03, 0.1, 0, PI * 2, 28).slice(0, -1), 0.03, glow(P.WARM, 4), 4, true); for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; k.light(Math.sin(a) * (r + 0.5), 0.3, Math.cos(a) * (r + 0.5), P.WARM, 1.3, 5); }
  for (let i = 0; i < 9; i++) { const a = (i / 9) * PI * 2, q = r - 1; k.foliage(Math.sin(a) * q, 0.85, Math.cos(a) * q, 0.62, 0.34, M.leafDark, 34, 0.14); }
  tree(k, 0, 0.6, 0, 6.4, 3, tint(M.leafRed, 0x5e101a), 1250);
  for (let i = 0; i < 4; i++) { const a = (i / 4) * PI * 2 + 0.6; k.cyl(Math.sin(a) * 1.2, 0.68, Math.cos(a) * 1.2, 0.1, 0.16, glow(0xffc27a, 9), 8); } k.light(0, 2.1, 0, 0xffa860, 9, 8);
}
export function sapling(k: Kit): void {
  k.box(0, 0, 0, 1.7, 0.6, 1.7, M.concreteDark, 0.06); k.box(0, 0.56, 0, 1.45, 0.06, 1.45, M.soil); tree(k, 0, 0.6, 0, 4.4, 1.5, M.leafGreen, 460); k.cyl(0.5, 0.62, 0.5, 0.08, 0.1, glow(0xffc27a, 7), 6); k.light(0.4, 1.4, 0.5, 0xffc27a, 4, 5);
}
export function kineticFountain(k: Kit): void {
  k.prism(circle(5.6, 40), 0, 0.12, M.stone, { smooth: true }); k.tube(arc3(5.35, 0.14, 0, PI * 2, 40).slice(0, -1), 0.04, glow(P.AMBER, 4), 4, true);
  k.lathe(0, 0, 0, [[4.3, 0.1], [4.3, 0.55], [3.95, 0.55], [3.9, 0.3]], M.stoneDark, 40); k.cap(circle(3.92, 36), 0.36, { ...M.rubber, color: 0x0a2a33, rough: 0.04, metal: 0.2, emit: 0.35, glow: Glow.Night }, true);
  k.tube(arc3(3.9, 0.42, 0, PI * 2, 40).slice(0, -1), 0.045, glow(P.CYAN, 7), 4, true); k.lathe(0, 0.3, 0, [[1.7, 0], [1.7, 0.5], [1.5, 0.6], [0, 0.6]], M.stoneDark, 28); k.tube(arc3(1.72, 0.62, 0, PI * 2, 28).slice(0, -1), 0.05, glow(P.CYAN, 8), 4, true);
  // Vertical blade of water light with a sweeping steel ribbon.
  k.lathe(0, 0.9, 0, [[0.42, 0], [0.42, 6.6], [0.3, 6.9], [0, 6.95]], M.chrome, 14); for (const a of [0, PI / 2, PI, PI * 1.5]) k.box(Math.sin(a) * 0.43, 1, Math.cos(a) * 0.43, 0.1, 5.8, 0.1, glow(0x9defff, 5));
  const ribbon = Array.from({ length: 49 }, (_, i) => { const t = i / 48, a = t * PI * 3.6, r = 3.9 * Math.sin(PI * (0.12 + t * 0.8)) + 0.3; return [Math.sin(a) * r, 0.8 + t * 5.4, Math.cos(a) * r] as const; }); k.tube(ribbon, 0.17, M.chrome, 8);
  for (let i = 0; i < 18; i++) { const a = (i / 18) * PI * 2; k.beam(Math.sin(a) * 2.7, 2.1, Math.cos(a) * 2.7, 0.03, 0.17, 1.75, 0x9fe9ff, 0.4, Glow.Always, 5); k.cyl(Math.sin(a) * 2.7, 0.34, Math.cos(a) * 2.7, 0.06, 0.1, M.brass, 6); }
  k.beam(0, 1.6, 0, 0.5, 1.6, 0.9, 0xbff2ff, 0.5, Glow.Always, 12); k.light(0, 1.6, 0, 0x57dcff, 15, 15); k.light(0, 5, 0, 0x57dcff, 5, 12); for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2; k.light(Math.sin(a) * 4.8, 0.5, Math.cos(a) * 4.8, 0x4fcfff, 2.4, 7); } k.vent(1.5, 0.6, 0, 1.5, 3);
  for (let i = 0; i < 8; i++) { const a = (i / 8) * PI * 2 + 0.2; k.spot(Math.sin(a) * 6.4, 0, Math.cos(a) * 6.4, a + PI, Pose.Stand); }
}
export function hedge(k: Kit): void { k.box(0, 0, -1.2, 3.6, 0.5, 0.9, M.concreteDark, 0.05); k.foliage(-0.9, 0.85, -1.2, 0.95, 0.45, M.leafDark, 190, 0.13); k.foliage(0.9, 0.85, -1.2, 0.95, 0.45, M.leafDark, 190, 0.13); k.box(0, 0.05, -0.73, 3.3, 0.04, 0.04, glow(P.WARM, 4)); k.light(0, 0.4, -0.3, P.WARM, 1.2, 4); }
export function fernBed(k: Kit): void { P.planter(k, 0, 0, -1.2, 3.4, 1, 0.55); k.box(0, 0.05, -0.67, 3.1, 0.04, 0.04, glow(P.WARM, 3)); k.light(0, 0.6, -0.4, P.WARM, 1.2, 4); }
export function bollards(k: Kit): void { for (const x of [-1.4, 0, 1.4]) { k.cyl(x, 0, -1.6, 0.1, 0.8, M.steelDark, 10); k.cyl(x, 0.66, -1.6, 0.105, 0.07, glow(P.AMBER, 9), 10); k.light(x, 0.55, -1.4, P.WARM, 1.5, 4); } }
export function neonTotem(k: Kit): void { k.at(0, 0, -1.3, 0, () => { k.box(0, 0, 0, 1.3, 0.3, 0.7, M.stoneDark, 0.04); k.box(0, 0.3, 0, 1.05, 4.6, 0.32, M.panelBlack, 0.04); k.sign('v-neon', 0, 0.75, 0.18, 3.9, { emit: 3.2, light: 5, both: false }); k.at(0, 0, -0.18, PI, () => k.sign('v-neon', 0, 0.75, 0, 3.9, { emit: 3.2, light: 3 })); k.neon([[-0.56, 0.4, 0.14], [-0.56, 4.9, 0.14], [0.56, 4.9, 0.14], [0.56, 0.4, 0.14]], 0xff3d8a, { r: 0.035, emit: 7 }); }); }
export function holoPylon(k: Kit): void { k.at(0, 0, -1.1, 0, () => { k.lathe(0, 0, 0, [[0.9, 0], [0.9, 0.25], [0.6, 0.5], [0.45, 0.9], [0, 0.9]], M.panelBlack, 16); k.tube(arc3(0.7, 0.45, 0, PI * 2, 18).slice(0, -1), 0.03, glow(P.CYAN, 9), 4, true); k.sign('ad-wave', 0, 1.5, 0, 5.2, { emit: 1.7, holo: true, light: 6, both: true }); k.beam(0, 0.95, 0, 0.4, 0.4, 0.01, P.CYAN, 0); k.sheet([-1, 0.95, 0], [1, 0.95, 0], 3, P.CYAN, 0.16); }); }
export function lanternArch(k: Kit): void { for (const x of [-1.75, 1.75]) { k.cyl(x, 0, 0, 0.09, 4.3, M.steelDark, 8); k.box(x, 0, 0, 0.36, 0.3, 0.36, M.stoneDark, 0.03); } k.box(0, 4.1, 0, 4.1, 0.18, 0.16, M.woodDark); k.box(0, 3.65, 0, 3.6, 0.1, 0.1, M.woodDark); for (let i = 0; i < 4; i++) P.lantern(k, -1.2 + i * 0.8, 3.1, 0, 1.1); }
export function vending(k: Kit): void { k.at(0, 0, -1.4, 0, () => { for (const [i, x] of [[0, -1.1], [1, 0], [2, 1.1]] as const) { k.box(x, 0, 0, 1, 1.95, 0.75, tint(M.steel, [0x9a1d24, 0x20262e, 0x1d4a86][i]!), 0.05); k.box(x, 0.85, 0.385, 0.82, 0.95, 0.03, glow(0xe2f4ff, 2.4)); for (let a = 0; a < 3; a++) for (let b = 0; b < 5; b++) k.cyl(x - 0.32 + b * 0.16, 0.92 + a * 0.3, 0.42, 0.045, 0.18, tint(M.white, [0xc02a2a, 0x2a7ac0, 0xd8a030, 0x2f8a4a][(a * 5 + b + i) % 4]!), 6); k.box(x, 0.3, 0.39, 0.7, 0.24, 0.03, M.rubber); } k.light(0, 1.4, 1, 0xd6eeff, 4.4, 7); }); }
export function steamGrate(k: Kit): void { k.box(0, 0, 0, 1.6, 0.03, 1.1, M.steelDark); for (let i = 0; i < 9; i++) k.box(-0.68 + i * 0.17, 0.03, 0, 0.05, 0.03, 1, M.duct); k.vent(0, 0.05, 0, 1.6, 6); }
export function bistroSet(k: Kit): void { P.bistro(k, -0.9, 0, -0.5, 0.3); P.bistro(k, 1, 0, 0.3, -0.4); k.cyl(0, 0, -1.3, 0.05, 2.7, M.steelDark, 6); k.lathe(0, 2.5, -1.3, [[1.6, 0], [0, 0.6]], M.awningRed, 10, true); k.lathe(0, 2.5, -1.3, [[0, 0.59], [1.6, -0.01]], tint(M.awningRed, 0x3a1010), 10, true); }
export function infoKiosk(k: Kit): void { k.at(0, 0, -1.2, 0, () => { k.box(0, 0, 0, 1.5, 0.15, 0.6, M.stoneDark, 0.03); k.box(0, 0.15, 0, 1.3, 2.4, 0.26, M.panelBlack, 0.05); k.box(0, 0.5, 0.14, 1.1, 1.55, 0.02, glow(0x5fd0ff, 1.1)); k.sign('kiosk', 0, 2.14, 0.16, 0.22, { emit: 2.4 }); k.light(0, 1.4, 0.8, 0x6fd8ff, 2.6, 5); k.spot(0, 0, 1.2, PI); }); }
export function monolith(k: Kit): void { k.prism(roundRect(6.4, 6.4, 0.6, 3), 0, 0.3, M.stone); k.at(0, 0.3, 0, 0.4, () => { k.profile([[-0.9, 0], [0.9, 0], [0.35, 8.4], [-0.6, 7.2]], -1.4, -0.25, M.concreteDark); k.profile([[-0.7, 0], [0.7, 0], [0.5, 7], [-0.3, 9.2]], 0.25, 1.4, M.steel); k.box(0, 0, 0, 0.12, 7.2, 0.7, glow(0xffb35c, 6)); k.light(0, 2.5, 1.6, P.WARM, 7, 10); k.light(0, 2.5, -1.6, P.WARM, 5, 10); }); for (const s of [-1, 1]) { k.box(s * 2.4, 0.3, 2.3, 0.2, 0.12, 0.2, glow(P.AMBER, 8)); k.light(s * 2.4, 0.9, 2.2, P.WARM, 2, 5); } for (const a of [0, 1.57, 3.14, 4.71]) k.spot(Math.sin(a) * 4.2, 0, Math.cos(a) * 4.2, a + PI); }
export function newsStand(k: Kit): void { k.at(0, 0, -0.9, 0, () => { k.box(0, 0, -0.4, 2.8, 2.4, 1, tint(M.steel, 0x1f3a34), 0.05); k.box(0, 2.4, 0, 3.4, 0.14, 2, M.steelDark, 0.03); k.sign('news', 0, 2.54, 0.9, 0.42, { emit: 1.8 }); k.box(0, 0.85, 0.3, 2.7, 0.08, 0.7, M.wood); for (let i = 0; i < 14; i++) k.box(-1.15 + (i % 7) * 0.385, 0.93 + 0, 0.18 + Math.floor(i / 7) * 0.3, 0.3, 0.03 + (i % 3) * 0.02, 0.24, tint(M.white, [0xc8bda8, 0x8a2a22, 0x2a4a6a, 0xb8903a][i % 4]!)); k.box(0, 1.5, 0.115, 2.4, 0.7, 0.03, glow(0xffd9a0, 1.2)); k.light(0, 1.9, 0.9, P.WARM, 4, 6); k.spot(0.4, 0, 1.4, PI); }); }
export function stringLights(k: Kit): void { for (const x of [-3.8, 3.8]) { k.cyl(x, 0, 0, 0.07, 4.6, M.steelDark, 8); k.box(x, 0, 0, 0.5, 0.35, 0.5, M.concreteDark, 0.04); } P.festoon(k, [-3.8, 4.5, 0], [3.8, 4.5, 0], 0.5, 0.6, 4); P.festoon(k, [-3.8, 4.4, 0], [3.8, 4.4, 0], 0.95, 0.6, 9); }
export function buskerStage(k: Kit): void { k.prism(roundRect(3.2, 2.6, 0.4, 4, 0, -0.5), 0, 0.22, M.woodDark); k.box(-1.2, 0.22, -1.3, 0.5, 0.9, 0.4, M.rubber, 0.04); k.cyl(-1.2, 0.72, -1.09, 0.17, 0.02, M.duct, 10); k.cyl(0.35, 0.22, 0.2, 0.02, 1.45, M.steelDark, 5); k.sphere(0.35, 1.7, 0.2, 0.06, M.steelDark, 6); k.box(1.1, 0.22, 0.2, 0.5, 0.06, 0.8, M.wood); k.box(0, 0.05, 0.82, 2.4, 0.04, 0.03, glow(P.WARM, 5)); k.light(0, 1.2, 0.6, 0xffb060, 5, 7); k.cyl(1.5, 0.2, -1.5, 0.04, 3, M.steelDark, 6); k.sphere(1.45, 3.1, -1.4, 0.14, glow(0xffc27a, 9), 8); k.spot(0, 0.22, -0.3, 0, Pose.Dance); }
export function bikeRack(k: Kit): void { for (let i = 0; i < 4; i++) k.at(-1.2 + i * 0.8, 0, -1.3, PI / 2, () => { k.tube(arc3(0.4, 0, 0, PI, 8).map((p) => [p[2], 0.45 + p[0], 0] as const), 0.025, M.steelDark, 5); if (i % 3 !== 2) { for (const x of [-0.5, 0.5]) k.tube(arc3(0.33, 0, 0, PI * 2, 14).slice(0, -1).map((p) => [x + p[0], 0.34 + p[2], 0.14] as const), 0.02, M.rubber, 4, true); const c = tint(M.steel, [0x7a1d1d, 0x2a5a6a, 0x5a5a5a][i % 3]!); k.tube([[-0.5, 0.34, 0.14], [-0.1, 0.8, 0.14], [0.36, 0.78, 0.14], [0.5, 0.34, 0.14]], 0.02, c, 4); k.tube([[-0.1, 0.8, 0.14], [0.02, 0.32, 0.14], [0.36, 0.78, 0.14]], 0.02, c, 4); k.box(-0.12, 0.88, 0.14, 0.24, 0.05, 0.1, M.rubber); } }); }
export function neonTorii(k: Kit): void { for (const x of [-3, 3]) { k.cyl(x, 0, 0, 0.26, 5.6, M.panelBlack, 12, 0.22); k.box(x, 0, 0, 0.9, 0.35, 0.9, M.stoneDark, 0.04); k.neon([[x, 0.4, 0.27], [x, 5.4, 0.24]], 0xff3528, { r: 0.045, emit: 8, light: 2.4, step: 2.5 }); } k.box(0, 4.5, 0, 7, 0.3, 0.3, M.panelBlack, 0.04); k.tube([[-4.3, 5.95, 0], [-2.4, 5.6, 0], [0, 5.5, 0], [2.4, 5.6, 0], [4.3, 5.95, 0]], 0.24, M.panelBlack, 8); k.neon([[-4.2, 5.7, 0.24], [-2.4, 5.36, 0.24], [0, 5.26, 0.24], [2.4, 5.36, 0.24], [4.2, 5.7, 0.24]], 0xff3528, { r: 0.05, emit: 8, light: 3, step: 2 }); k.sign('v-sake', 0, 4.62, 0.3, 0.75, { emit: 2 }); }
export function lawnTree(k: Kit): void { tree(k, 0, 0, 0, 5.4, 2.1, M.leafDark, 700); k.cyl(0.8, 0, 0.6, 0.09, 0.14, glow(0xffc27a, 8), 6); k.light(0.6, 1.4, 0.6, 0xffc27a, 6, 6); }

/** Straight stair flight up to the walkway level. 1 x 3 cells, foot toward +z. */
export function stairs(k: Kit): void {
  const L = 12, n = 26, w = 3.5; const run = L / n, rise = DECK_Y / n;
  for (let i = 0; i < n; i++) { const y = (i + 1) * rise, z = L / 2 - (i + 0.5) * run; k.box(0, y - rise - 0.05, z, w, rise + 0.05, run + 0.03, M.concrete); if (i % 2 === 0) k.box(0, y - 0.05, z + run / 2 + 0.005, w - 0.3, 0.025, 0.02, glow(P.WARM, 5)); }
  for (const s of [-1, 1]) {
    k.profile([[L / 2 + 0.1, 0], [L / 2 + 0.1, 0.35], [-L / 2, DECK_Y + 0.3], [-L / 2, DECK_Y - 0.75], [L / 2 - 1.6, 0]], s * (w / 2) - 0.12, s * (w / 2) + 0.12, M.concreteDark);
    P.railing(k, [s * w / 2, 0.35, L / 2], [s * w / 2, DECK_Y + 0.3, -L / 2], 0.85); k.tube([[s * (w / 2 - 0.16), 0.5, L / 2], [s * (w / 2 - 0.16), DECK_Y + 0.35, -L / 2]], 0.03, glow(P.WARM, 5), 4);
  }
  for (let i = 0; i < 4; i++) { const t = (i + 0.5) / 4; k.light(0, t * DECK_Y + 1.1, L / 2 - t * L, P.WARM, 3.4, 6); }
  k.box(0, 0, -L / 2 + 0.8, 0.8, DECK_Y - 0.7, 0.8, M.concreteDark, 0.08);
}
