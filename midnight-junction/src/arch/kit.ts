import { Box3, BufferAttribute, BufferGeometry, Color, Matrix4, ShapeUtils, Vector2, Vector3 } from 'three';
import { Rng } from '../core/rng';
import { ATLAS, sign as getSign } from './signs';

/** Texture-array layers. Order must match render/textures.ts. */
export const enum Layer { Plain, Concrete, Brick, Paver, Corrugated, Wood, Roof, Panel, Asphalt, Tile, Leaf, Stone }

/** How an emissive or light responds to time. */
export const enum Glow { Always = 0, Night = 1, Flicker = 2, Chase = 3, Pulse = 4 }

export interface Mat { layer: Layer; color: number; rough: number; metal: number; emit?: number; glow?: Glow }
const mat = (layer: Layer, color: number, rough: number, metal = 0): Mat => ({ layer, color, rough, metal });

/** Shared palette. Buildings mix these so districts stay visually coherent. */
export const M = {
  concrete: mat(Layer.Concrete, 0x6b6964, 0.86),
  concreteDark: mat(Layer.Concrete, 0x3f3f40, 0.84),
  concreteWarm: mat(Layer.Concrete, 0x7a7065, 0.86),
  brick: mat(Layer.Brick, 0x6a3b2b, 0.88),
  brickDark: mat(Layer.Brick, 0x3d2a26, 0.88),
  steel: mat(Layer.Panel, 0x33373c, 0.5, 0.75),
  steelDark: mat(Layer.Plain, 0x15171a, 0.48, 0.7),
  frame: mat(Layer.Plain, 0x0e1012, 0.42, 0.65),
  chrome: mat(Layer.Plain, 0xc9ced4, 0.16, 1),
  chromeRib: mat(Layer.Corrugated, 0xb4bac1, 0.24, 1),
  copper: mat(Layer.Panel, 0x8a5636, 0.38, 0.9),
  brass: mat(Layer.Plain, 0xb98a45, 0.3, 0.95),
  duct: mat(Layer.Panel, 0x7c8085, 0.42, 0.85),
  ductDark: mat(Layer.Corrugated, 0x3a3d41, 0.5, 0.8),
  roof: mat(Layer.Roof, 0x2e2f31, 0.8),
  roofLight: mat(Layer.Roof, 0x4b4a48, 0.85),
  corrugated: mat(Layer.Corrugated, 0x3c4146, 0.5, 0.7),
  awningRed: mat(Layer.Corrugated, 0x6e1a1c, 0.75),
  awningDark: mat(Layer.Plain, 0x1a1c20, 0.8),
  canvas: mat(Layer.Plain, 0xb9a688, 0.9),
  wood: mat(Layer.Wood, 0x5a3a22, 0.62),
  woodDark: mat(Layer.Wood, 0x2e1d13, 0.55),
  panelBlack: mat(Layer.Panel, 0x191b20, 0.36, 0.6),
  stone: mat(Layer.Stone, 0x57534e, 0.6),
  stoneDark: mat(Layer.Stone, 0x26262a, 0.42),
  paver: mat(Layer.Paver, 0x5c5954, 0.7),
  tileWhite: mat(Layer.Tile, 0xb9bcb8, 0.32),
  tileRed: mat(Layer.Tile, 0x7a1f1c, 0.34),
  tileTeal: mat(Layer.Tile, 0x1d4a4c, 0.3),
  leather: mat(Layer.Plain, 0x7a1717, 0.5),
  soil: mat(Layer.Asphalt, 0x1e1712, 0.95),
  leafGreen: mat(Layer.Leaf, 0x33502b, 0.8),
  leafDark: mat(Layer.Leaf, 0x1f3622, 0.8),
  leafRed: mat(Layer.Leaf, 0x7d1622, 0.75),
  bark: mat(Layer.Wood, 0x2b211c, 0.9),
  rubber: mat(Layer.Plain, 0x0b0c0e, 0.7),
  white: mat(Layer.Plain, 0xcfcac0, 0.6),
} satisfies Record<string, Mat>;

export const tint = (m: Mat, color: number): Mat => ({ ...m, color });
export const glow = (color: number, emit = 3, mode: Glow = Glow.Night): Mat => ({ layer: Layer.Plain, color, rough: 0.5, metal: 0, emit, glow: mode });

/** Interior types. Order must match the rows painted in render/interiors.ts. */
export const enum Room { Dining, Cafe, Hotel, Office, Arcade, Claw, Club, Lounge, Shop, Ramen, Lobby, Loft }

export interface LightDef { x: number; y: number; z: number; color: number; power: number; radius: number; glow: Glow }
export interface Spot { x: number; y: number; z: number; ry: number; pose: Pose }
export const enum Pose { Stand = 0, Sit = 1, Lean = 2, Dance = 3 }
export interface SteamDef { x: number; y: number; z: number; size: number; rise: number }

export interface BuiltModel {
  opaque: BufferGeometry;
  glass: BufferGeometry | null;
  signs: BufferGeometry | null;
  beams: BufferGeometry | null;
  lights: LightDef[];
  spots: Spot[];
  /** Places where employees stand while the business is open. */
  staff: Spot[];
  steam: SteamDef[];
  bounds: Box3;
}

export interface GlassOpts { room?: Room; rw?: number; rh?: number; depth?: number; lit?: number; seed?: number; bright?: number }
export interface WindowOpts extends GlassOpts { cols?: number; rows?: number; frame?: Mat; bar?: number; sill?: Mat | null; recess?: number }
export interface FacadeOpts extends WindowOpts { bays: number; floors: number; pier?: number; spandrel?: number; mat: Mat; base?: number; top?: number; depth3?: number }

type P3 = readonly [number, number, number];
const tmpC = new Color();

/** Accumulates transformed primitives into four merged geometries: opaque, glass, signs and light beams. */
export class Kit {
  readonly rng: Rng;
  readonly lights: LightDef[] = [];
  readonly spots: Spot[] = [];
  readonly staff: Spot[] = [];
  readonly steam: SteamDef[] = [];
  private m = new Matrix4();
  private stack: Matrix4[] = [];
  private flip = false;
  private pos: number[] = []; private nor: number[] = []; private col: number[] = []; private mt: number[] = []; private gl: number[] = []; private idx: number[] = [];
  private gp: number[] = []; private gn: number[] = []; private gu: number[] = []; private gr: number[] = []; private gx: number[] = []; private gi: number[] = [];
  private sp: number[] = []; private su: number[] = []; private sc: number[] = []; private si: number[] = [];
  private bp: number[] = []; private bc: number[] = []; private bi: number[] = [];
  private v = new Vector3();

  constructor(seed = 7) { this.rng = new Rng(seed); }

  // ---- transforms -------------------------------------------------------------------------------------------------
  at(x: number, y: number, z: number, ry: number, fn: () => void, sx = 1): void {
    this.stack.push(this.m.clone());
    this.m.multiply(new Matrix4().makeTranslation(x, y, z));
    if (ry) this.m.multiply(new Matrix4().makeRotationY(ry));
    if (sx !== 1) this.m.multiply(new Matrix4().makeScale(sx, 1, 1));
    const f = this.flip; if (sx < 0) this.flip = !this.flip;
    fn();
    this.flip = f;
    this.m = this.stack.pop()!;
  }
  tilt(axis: 'x' | 'z', angle: number, fn: () => void): void {
    this.stack.push(this.m.clone());
    this.m.multiply(axis === 'x' ? new Matrix4().makeRotationX(angle) : new Matrix4().makeRotationZ(angle));
    fn(); this.m = this.stack.pop()!;
  }
  private point(x: number, y: number, z: number): Vector3 { return this.v.set(x, y, z).applyMatrix4(this.m); }
  private dir(x: number, y: number, z: number): Vector3 { return this.v.set(x, y, z).transformDirection(this.m); }

  // ---- raw emission -----------------------------------------------------------------------------------------------
  private vert(p: P3, n: P3, m: Mat): number {
    const i = this.pos.length / 3;
    const a = this.point(p[0], p[1], p[2]); this.pos.push(a.x, a.y, a.z);
    const b = this.dir(n[0], n[1], n[2]); this.nor.push(b.x, b.y, b.z);
    tmpC.setHex(m.color); this.col.push(tmpC.r, tmpC.g, tmpC.b);
    this.mt.push(m.layer, m.rough, m.metal, m.emit ?? 0);
    this.gl.push(m.glow ?? 0);
    return i;
  }
  private tri(a: number, b: number, c: number): void { if (this.flip) this.idx.push(a, c, b); else this.idx.push(a, b, c); }

  /** Quad with counter-clockwise corners seen from outside. */
  quad(a: P3, b: P3, c: P3, d: P3, m: Mat, n?: P3): void {
    let nn = n;
    if (!nn) {
      const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1;
      nn = [x / l, y / l, z / l];
    }
    const i = this.vert(a, nn, m), j = this.vert(b, nn, m), k = this.vert(c, nn, m), l = this.vert(d, nn, m);
    this.tri(i, j, k); this.tri(i, k, l);
  }

  /** Imported triangles, already in metres with y up. Colours are linear RGB, one per vertex. */
  mesh(d: { position: ArrayLike<number>; normal: ArrayLike<number>; color: ArrayLike<number>; index: ArrayLike<number> }, m: Mat): void {
    const base = this.pos.length / 3, n = d.position.length / 3;
    for (let i = 0; i < n; i++) { const k = i * 3; this.vert([d.position[k]!, d.position[k + 1]!, d.position[k + 2]!], [d.normal[k]!, d.normal[k + 1]!, d.normal[k + 2]!], m); const c = (base + i) * 3; this.col[c] = d.color[k]!; this.col[c + 1] = d.color[k + 1]!; this.col[c + 2] = d.color[k + 2]!; }
    for (let i = 0; i + 2 < d.index.length; i += 3) this.tri(base + d.index[i]!, base + d.index[i + 1]!, base + d.index[i + 2]!);
  }

  // ---- solids -----------------------------------------------------------------------------------------------------
  /** Box sitting on y, centred on x/z. `bevel` chamfers the vertical and top edges so they catch light. */
  box(x: number, y: number, z: number, w: number, h: number, d: number, m: Mat, bevel = 0): void {
    const x0 = x - w / 2, x1 = x + w / 2, z0 = z - d / 2, z1 = z + d / 2, y1 = y + h;
    if (bevel <= 0) {
      this.quad([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], m, [0, 0, 1]);
      this.quad([x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], m, [0, 0, -1]);
      this.quad([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], m, [1, 0, 0]);
      this.quad([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], m, [-1, 0, 0]);
      this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], m, [0, 1, 0]);
      if (y > 0.05) this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], m, [0, -1, 0]);
      return;
    }
    const b = Math.min(bevel, w / 2.2, d / 2.2, h / 1.2);
    const pts: [number, number][] = [[x0 + b, z1], [x1 - b, z1], [x1, z1 - b], [x1, z0 + b], [x1 - b, z0], [x0 + b, z0], [x0, z0 + b], [x0, z1 - b]];
    const inset: [number, number][] = [[x0 + b, z1 - b], [x1 - b, z1 - b], [x1 - b, z1 - b], [x1 - b, z0 + b], [x1 - b, z0 + b], [x0 + b, z0 + b], [x0 + b, z0 + b], [x0 + b, z1 - b]];
    const ty = y1 - b;
    for (let i = 0; i < 8; i++) {
      const p = pts[i]!, q = pts[(i + 1) % 8]!, pi = inset[i]!, qi = inset[(i + 1) % 8]!;
      this.quad([p[0], y, p[1]], [q[0], y, q[1]], [q[0], ty, q[1]], [p[0], ty, p[1]], m);
      const nx = q[1] - p[1], nz = -(q[0] - p[0]), l = Math.hypot(nx, nz) || 1;
      const n: P3 = [-nx / l * 0.7, 0.7, -nz / l * 0.7];
      this.quad([p[0], ty, p[1]], [q[0], ty, q[1]], [qi[0], y1, qi[1]], [pi[0], y1, pi[1]], m, n);
    }
    this.quad([x0 + b, y1, z1 - b], [x1 - b, y1, z1 - b], [x1 - b, y1, z0 + b], [x0 + b, y1, z0 + b], m, [0, 1, 0]);
    if (y > 0.05) this.quad([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], m, [0, -1, 0]);
  }

  /** Vertical extrusion of a closed outline (x,z), listed counter-clockwise seen from above with +z toward the viewer. */
  prism(pts: readonly (readonly [number, number])[], y0: number, y1: number, m: Mat, o: { smooth?: boolean; top?: Mat | false; bottom?: boolean; inset?: number } = {}): void {
    const n = pts.length;
    let cx = 0, cz = 0; for (const p of pts) { cx += p[0] / n; cz += p[1] / n; }
    const up = o.inset ? pts.map((p) => { const dx = p[0] - cx, dz = p[1] - cz, l = Math.hypot(dx, dz) || 1; return [p[0] - dx / l * o.inset!, p[1] - dz / l * o.inset!] as const; }) : pts;
    const en = pts.map((p, i) => { const q = pts[(i + 1) % n]!; const dx = q[0] - p[0], dz = q[1] - p[1], l = Math.hypot(dx, dz) || 1; return [-dz / l, dx / l] as const; });
    const slope = o.inset ? o.inset / Math.max(0.01, y1 - y0) : 0;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, p = pts[i]!, q = pts[j]!, pu = up[i]!, qu = up[j]!;
      const e = en[i]!, prev = en[(i + n - 1) % n]!, nxt = en[j]!;
      const na: P3 = o.smooth ? norm(e[0] + prev[0], slope * 2, e[1] + prev[1]) : norm(e[0], slope, e[1]);
      const nb: P3 = o.smooth ? norm(e[0] + nxt[0], slope * 2, e[1] + nxt[1]) : na;
      const a = this.vert([p[0], y0, p[1]], na, m), b = this.vert([q[0], y0, q[1]], nb, m), c = this.vert([qu[0], y1, qu[1]], nb, m), d = this.vert([pu[0], y1, pu[1]], na, m);
      this.tri(a, b, c); this.tri(a, c, d);
    }
    if (o.top !== false) this.cap(up, y1, o.top ?? m, true);
    if (o.bottom) this.cap(pts, y0, m, false);
  }

  cap(pts: readonly (readonly [number, number])[], y: number, m: Mat, up: boolean): void {
    const tris = ShapeUtils.triangulateShape(pts.map((p) => new Vector2(p[0], -p[1])), []);
    const base = pts.map((p) => this.vert([p[0], y, p[1]], [0, up ? 1 : -1, 0], m));
    for (const t of tris) {
      const a = pts[t[0]!]!, b = pts[t[1]!]!, c = pts[t[2]!]!;
      const ccw = (b[0] - a[0]) * -(c[1] - a[1]) + (b[1] - a[1]) * (c[0] - a[0]) > 0;
      if (ccw === up) this.tri(base[t[0]!]!, base[t[1]!]!, base[t[2]!]!); else this.tri(base[t[0]!]!, base[t[2]!]!, base[t[1]!]!);
    }
  }

  /** Extrude a closed profile in the z/y plane along x. Used for sloped pylons and rounded roofs. */
  profile(pts: readonly (readonly [number, number])[], x0: number, x1: number, m: Mat, smoothN = false): void {
    const n = pts.length;
    const en = pts.map((p, i) => { const q = pts[(i + 1) % n]!; const dz = q[0] - p[0], dy = q[1] - p[1], l = Math.hypot(dz, dy) || 1; return [-dy / l, dz / l] as const; });
    let area = 0; for (let i = 0; i < n; i++) { const p = pts[i]!, q = pts[(i + 1) % n]!; area += p[0] * q[1] - q[0] * p[1]; }
    const s = area > 0 ? -1 : 1;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, p = pts[i]!, q = pts[j]!, e = en[i]!, pv = en[(i + n - 1) % n]!, nx = en[j]!;
      const na = smoothN ? norm(0, (e[1] + pv[1]) * s, (e[0] + pv[0]) * s) : norm(0, e[1] * s, e[0] * s);
      const nb = smoothN ? norm(0, (e[1] + nx[1]) * s, (e[0] + nx[0]) * s) : na;
      const a = this.vert([x0, p[1], p[0]], na, m), b = this.vert([x1, p[1], p[0]], na, m), c = this.vert([x1, q[1], q[0]], nb, m), d = this.vert([x0, q[1], q[0]], nb, m);
      if (s < 0) { this.tri(a, b, c); this.tri(a, c, d); } else { this.tri(a, c, b); this.tri(a, d, c); }
    }
    const tris = ShapeUtils.triangulateShape(pts.map((p) => new Vector2(p[0], p[1])), []);
    for (const [x, nx] of [[x0, -1], [x1, 1]] as const) {
      const b = pts.map((p) => this.vert([x, p[1], p[0]], [nx, 0, 0], m));
      for (const t of tris) {
        const p = pts[t[0]!]!, q = pts[t[1]!]!, r = pts[t[2]!]!;
        const c = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
        if ((c < 0) === (nx > 0)) this.tri(b[t[0]!]!, b[t[1]!]!, b[t[2]!]!); else this.tri(b[t[0]!]!, b[t[2]!]!, b[t[1]!]!);
      }
    }
  }

  /** Surface of revolution from (radius, y) pairs, bottom to top. */
  lathe(x: number, y: number, z: number, prof: readonly (readonly [number, number])[], m: Mat, seg = 16, flat = false): void {
    for (let k = 0; k < prof.length - 1; k++) {
      const [r0, h0] = prof[k]!, [r1, h1] = prof[k + 1]!;
      const l = Math.hypot(r1 - r0, h1 - h0) || 1, ny = -(r1 - r0) / l, nr = (h1 - h0) / l;
      for (let i = 0; i < seg; i++) {
        const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2, am = (a0 + a1) / 2;
        const c0 = Math.sin(a0), s0 = Math.cos(a0), c1 = Math.sin(a1), s1 = Math.cos(a1);
        const n0: P3 = flat ? [Math.sin(am) * nr, ny, Math.cos(am) * nr] : [c0 * nr, ny, s0 * nr];
        const n1: P3 = flat ? n0 : [c1 * nr, ny, s1 * nr];
        const A = this.vert([x + c0 * r0, y + h0, z + s0 * r0], n0, m), B = this.vert([x + c1 * r0, y + h0, z + s1 * r0], n1, m);
        const C = this.vert([x + c1 * r1, y + h1, z + s1 * r1], n1, m), D = this.vert([x + c0 * r1, y + h1, z + s0 * r1], n0, m);
        if (r0 > 0) this.tri(A, B, C);
        if (r1 > 0) this.tri(A, C, D);
      }
    }
  }
  cyl(x: number, y: number, z: number, r: number, h: number, m: Mat, seg = 14, r2 = r, cap = true): void {
    this.lathe(x, y, z, cap ? [[r, 0], [r2, h], [0, h]] : [[r, 0], [r2, h]], m, seg);
  }
  sphere(x: number, y: number, z: number, r: number, m: Mat, seg = 12, sy = 1): void {
    const p: [number, number][] = []; const k = Math.max(4, seg >> 1);
    for (let i = 0; i <= k; i++) { const a = (i / k) * Math.PI; p.push([Math.sin(a) * r, -Math.cos(a) * r * sy]); }
    this.lathe(x, y, z, p, m, seg);
  }

  /** Round tube swept along a polyline. */
  tube(path: readonly P3[], r: number, m: Mat, seg = 6, closed = false): void {
    const n = path.length; const rings: number[][] = [];
    const T = new Vector3(), U = new Vector3(), W = new Vector3(), ref = new Vector3(0, 1, 0);
    for (let i = 0; i < n; i++) {
      const a = path[closed ? (i + n - 1) % n : Math.max(0, i - 1)]!, b = path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]!, p = path[i]!;
      T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      if (Math.abs(T.dot(ref)) > 0.95) ref.set(0, 0, 1); 
      U.crossVectors(T, ref).normalize(); W.crossVectors(U, T).normalize(); ref.copy(W);
      const ring: number[] = [];
      for (let k = 0; k < seg; k++) {
        const t = (k / seg) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t);
        const nx = U.x * c + W.x * s, ny = U.y * c + W.y * s, nz = U.z * c + W.z * s;
        ring.push(this.vert([p[0] + nx * r, p[1] + ny * r, p[2] + nz * r], [nx, ny, nz], m));
      }
      rings.push(ring);
    }
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = rings[i]!, b = rings[(i + 1) % n]!;
      for (let k = 0; k < seg; k++) { const l = (k + 1) % seg; this.tri(a[k]!, b[l]!, a[l]!); this.tri(a[k]!, b[k]!, b[l]!); }
    }
  }
  rod(a: P3, b: P3, r: number, m: Mat, seg = 6): void { this.tube([a, b], r, m, seg); }

  /** Glowing tube plus the light it throws. */
  neon(path: readonly P3[], color: number, o: { r?: number; emit?: number; glow?: Glow; light?: number; radius?: number; closed?: boolean; step?: number } = {}): void {
    this.tube(path, o.r ?? 0.06, glow(color, o.emit ?? 5, o.glow ?? Glow.Night), 5, o.closed);
    const power = o.light ?? 0; if (!power) return;
    const step = o.step ?? 4; let acc = step / 2;
    for (let i = 0; i < path.length - 1; i++) {
      const a = path[i]!, b = path[i + 1]!; const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      while (acc < l) { const t = acc / l; this.light(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, color, power, o.radius ?? 9, o.glow ?? Glow.Night); acc += step; }
      acc -= l;
    }
  }

  // ---- glass and interiors -----------------------------------------------------------------------------------------
  /** Glass pane facing local +z. uv runs in metres so rooms keep their scale. */
  glass(x: number, y: number, z: number, w: number, h: number, o: GlassOpts = {}, uOff = 0): void {
    const i = this.gp.length / 3;
    const c: [number, number][] = [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]];
    for (const [dx, dy] of c) {
      const p = this.point(x + dx, y + dy, z); this.gp.push(p.x, p.y, p.z);
      const n = this.dir(0, 0, 1); this.gn.push(n.x, n.y, n.z);
      this.gu.push(dx + w / 2 + uOff, dy);
      this.gr.push(o.rw ?? w, o.rh ?? h, o.depth ?? 4, o.room ?? Room.Office);
      this.gx.push(o.lit ?? 0.8, o.seed ?? this.rngSeed, o.bright ?? 1);
    }
    if (this.flip) this.gi.push(i, i + 2, i + 1, i, i + 3, i + 2); else this.gi.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  private get rngSeed(): number { return (this.gp.length * 0.137) % 17; }

  /** Framed window: recessed glass, surround and mullions. Origin is bottom centre on the wall plane. */
  window(x: number, y: number, z: number, w: number, h: number, o: WindowOpts = {}): void {
    const f = o.frame ?? M.frame, b = o.bar ?? 0.07, rec = o.recess ?? 0.12, cols = o.cols ?? Math.max(1, Math.round(w / 1.4)), rows = o.rows ?? Math.max(1, Math.round(h / 1.6));
    this.glass(x, y, z - rec, w, h, o);
    const t = b * 1.6;
    this.box(x - w / 2 + t / 2, y, z - rec / 2, t, h, rec + 0.08, f); this.box(x + w / 2 - t / 2, y, z - rec / 2, t, h, rec + 0.08, f);
    this.box(x, y, z - rec / 2, w, t, rec + 0.08, f); this.box(x, y + h - t, z - rec / 2, w, t, rec + 0.08, f);
    for (let i = 1; i < cols; i++) this.box(x - w / 2 + (w * i) / cols, y, z - rec + 0.04, b, h, 0.08, f);
    for (let i = 1; i < rows; i++) this.box(x, y + (h * i) / rows - b / 2, z - rec + 0.035, w, b, 0.07, f);
    if (o.sill) this.box(x, y - 0.14, z + 0.06, w + 0.24, 0.14, 0.3, o.sill);
  }

  /** A wall of piers and spandrels with genuinely recessed glazing. Centred on x, facing +z, wall plane at z. */
  facade(x: number, y: number, z: number, w: number, h: number, o: FacadeOpts): void {
    const pier = o.pier ?? 0.5, sp = o.spandrel ?? 0.7, th = o.depth3 ?? 0.45, base = o.base ?? 0, top = o.top ?? sp;
    const bw = (w - pier) / o.bays, ih = h - base - top, fh = ih / o.floors;
    if (base) this.box(x, y, z - th / 2, w, base, th, o.mat);
    this.box(x, y + h - top, z - th / 2, w, top, th, o.mat);
    for (let i = 0; i <= o.bays; i++) this.box(x - w / 2 + pier / 2 + i * bw, y + base, z - th / 2 + 0.02, pier, ih, th + 0.04, o.mat);
    for (let j = 1; j < o.floors; j++) this.box(x, y + base + j * fh - sp / 2, z - th / 2, w, sp, th, o.mat);
    for (let j = 0; j < o.floors; j++) for (let i = 0; i < o.bays; i++) {
      const y0 = y + base + j * fh + (j ? sp / 2 : 0), y1 = y + base + (j + 1) * fh - (j < o.floors - 1 ? sp / 2 : 0);
      this.window(x - w / 2 + pier / 2 + (i + 0.5) * bw, y0, z - th + 0.14, bw - pier, y1 - y0, { ...o, recess: o.recess ?? 0.1, seed: this.rng.range(0, 40), sill: o.sill ?? null });
    }
  }

  // ---- lettering, beams, foliage -----------------------------------------------------------------------------------
  /** Emissive sign quad facing +z, sized by height. Returns its width. */
  sign(id: string, x: number, y: number, z: number, h: number, o: { emit?: number; glow?: Glow; holo?: boolean; back?: Mat; light?: number; both?: boolean; radius?: number } = {}): number {
    const s = getSign(id), w = (h * s.w) / s.h;
    if (o.back) this.box(x, y - h * 0.08, z - 0.12, w + h * 0.16, h * 1.16, 0.18, o.back);
    const u0 = s.x / ATLAS, u1 = (s.x + s.w) / ATLAS, v0 = 1 - (s.y + s.h) / ATLAS, v1 = 1 - s.y / ATLAS;
    const face = (zz: number, dirn: number): void => {
      const i = this.sp.length / 3;
      for (const [dx, dy, u, v] of [[-w / 2, 0, u0, v0], [w / 2, 0, u1, v0], [w / 2, h, u1, v1], [-w / 2, h, u0, v1]] as const) {
        const p = this.point(x + dx * dirn, y + dy, zz); this.sp.push(p.x, p.y, p.z); this.su.push(u, v);
        this.sc.push(o.emit ?? 2.4, o.glow ?? Glow.Night, o.holo ? 1 : 0);
      }
      if (this.flip) this.si.push(i, i + 2, i + 1, i, i + 3, i + 2); else this.si.push(i, i + 1, i + 2, i, i + 2, i + 3);
    };
    face(z, 1); if (o.both) face(z - 0.26, -1);
    if (o.light) this.light(x, y + h / 2, z + 0.9, parseInt(s.color.slice(1), 16), o.light, o.radius ?? 10, o.glow ?? Glow.Night);
    return w;
  }

  /** Soft additive cone, brightest at the source. */
  beam(x: number, y: number, z: number, r0: number, r1: number, h: number, color: number, alpha: number, g: Glow = Glow.Night, seg = 14): void {
    tmpC.setHex(color);
    for (let i = 0; i < seg; i++) {
      const a0 = (i / seg) * Math.PI * 2, a1 = ((i + 1) / seg) * Math.PI * 2, k = this.bp.length / 3;
      for (const [a, r, dy, al] of [[a0, r0, 0, alpha], [a1, r0, 0, alpha], [a1, r1, -h, 0], [a0, r1, -h, 0]] as const) {
        const p = this.point(x + Math.sin(a) * r, y + dy, z + Math.cos(a) * r); this.bp.push(p.x, p.y, p.z); this.bc.push(tmpC.r, tmpC.g, tmpC.b, al + g * 10);
      }
      this.bi.push(k, k + 1, k + 2, k, k + 2, k + 3);
    }
  }
  /** Flat additive sheet with a vertical fade, for light curtains. */
  sheet(a: P3, b: P3, h: number, color: number, alpha: number, g: Glow = Glow.Night): void {
    tmpC.setHex(color); const k = this.bp.length / 3;
    for (const [p, dy, al] of [[a, 0, alpha], [b, 0, alpha], [b, h, 0], [a, h, 0]] as const) { const q = this.point(p[0], p[1] + dy, p[2]); this.bp.push(q.x, q.y, q.z); this.bc.push(tmpC.r, tmpC.g, tmpC.b, al + g * 10); }
    this.bi.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }

  /** Leaf-card canopy filling an ellipsoid. Normals lean outward so the mass shades as one form. */
  foliage(x: number, y: number, z: number, rx: number, ry: number, m: Mat, count: number, size = 0.4): void {
    const R = this.rng, c = new Color(m.color), hsl = { h: 0, s: 0, l: 0 }; c.getHSL(hsl);
    for (let i = 0; i < count; i++) {
      const u = R.range(-1, 1), t = R.range(0, Math.PI * 2), k = Math.sqrt(1 - u * u), rad = 0.55 + 0.45 * Math.sqrt(R.next());
      const nx = k * Math.cos(t), ny = u, nz = k * Math.sin(t), px = x + nx * rx * rad, py = y + ny * ry * rad, pz = z + nz * rx * rad;
      const s = size * R.range(0.6, 1.25), a = R.range(0, 6.28), tl = R.range(-0.9, 0.9);
      const ax = Math.cos(a) * s, az = Math.sin(a) * s, bx = -Math.sin(a) * s * Math.cos(tl), by = Math.sin(tl) * s, bz = Math.cos(a) * s * Math.cos(tl);
      const shade = new Color().setHSL(hsl.h + R.range(-0.015, 0.015), hsl.s, hsl.l * (0.55 + 0.75 * rad * (0.7 + 0.3 * ny)) * R.range(0.75, 1.3));
      const mm: Mat = { ...m, color: shade.getHex() }, n = norm(nx, ny * 0.8 + 0.25, nz);
      this.quad([px - ax, py, pz - az], [px + bx, py + by, pz + bz], [px + ax, py, pz + az], [px - bx, py - by, pz - bz], mm, n);
      this.quad([px - ax, py, pz - az], [px - bx, py - by, pz - bz], [px + ax, py, pz + az], [px + bx, py + by, pz + bz], mm, n);
    }
  }

  // ---- metadata ---------------------------------------------------------------------------------------------------
  light(x: number, y: number, z: number, color: number, power: number, radius: number, g: Glow = Glow.Night): void {
    const p = this.point(x, y, z); this.lights.push({ x: p.x, y: p.y, z: p.z, color, power, radius, glow: g });
  }
  spot(x: number, y: number, z: number, ry: number, pose: Pose = Pose.Stand): void {
    const p = this.point(x, y, z); const px = p.x, py = p.y, pz = p.z; const f = this.dir(Math.sin(ry), 0, Math.cos(ry));
    this.spots.push({ x: px, y: py, z: pz, ry: Math.atan2(f.x, f.z), pose });
  }
  crew(x: number, y: number, z: number, ry: number, pose: Pose = Pose.Stand): void { this.spot(x, y, z, ry, pose); this.staff.push(this.spots.pop()!); }
  vent(x: number, y: number, z: number, size = 1, rise = 5): void { const p = this.point(x, y, z); this.steam.push({ x: p.x, y: p.y, z: p.z, size, rise }); }

  finish(): BuiltModel {
    const geo = (attrs: Record<string, [number[], number]>, idx: number[]): BufferGeometry | null => {
      if (!idx.length) return null;
      const g = new BufferGeometry();
      for (const [k, [a, n]] of Object.entries(attrs)) g.setAttribute(k, new BufferAttribute(new Float32Array(a), n));
      const count = attrs['position']![0].length / 3;
      g.setIndex(new BufferAttribute(count > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1));
      g.computeBoundingBox(); g.computeBoundingSphere(); return g;
    };
    const opaque = geo({ position: [this.pos, 3], normal: [this.nor, 3], color: [this.col, 3], aMat: [this.mt, 4], aGlow: [this.gl, 1] }, this.idx) ?? new BufferGeometry();
    const bounds = opaque.boundingBox?.clone() ?? new Box3();
    return {
      opaque, bounds,
      glass: geo({ position: [this.gp, 3], normal: [this.gn, 3], aUv: [this.gu, 2], aRoom: [this.gr, 4], aLit: [this.gx, 3] }, this.gi),
      signs: geo({ position: [this.sp, 3], uv: [this.su, 2], aSign: [this.sc, 3] }, this.si),
      beams: geo({ position: [this.bp, 3], aBeam: [this.bc, 4] }, this.bi),
      lights: this.lights, spots: this.spots, staff: this.staff, steam: this.steam,
    };
  }
}

const norm = (x: number, y: number, z: number): P3 => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

/** Rounded-rectangle outline in prism winding order. */
export function roundRect(w: number, d: number, r: number, seg = 6, cx = 0, cz = 0): [number, number][] {
  const out: [number, number][] = [];
  const cs: [number, number, number][] = [[w / 2 - r, d / 2 - r, 0], [w / 2 - r, -d / 2 + r, 1], [-w / 2 + r, -d / 2 + r, 2], [-w / 2 + r, d / 2 - r, 3]];
  for (const [x, z, q] of cs) for (let i = 0; i <= seg; i++) { const a = q * Math.PI / 2 + (i / seg) * Math.PI / 2; out.push([cx + x + Math.sin(a) * r, cz + z + Math.cos(a) * r]); }
  return out;
}
export function circle(r: number, seg = 24, cx = 0, cz = 0): [number, number][] {
  return Array.from({ length: seg }, (_, i) => { const a = (i / seg) * Math.PI * 2; return [cx + Math.sin(a) * r, cz + Math.cos(a) * r]; });
}
export const arc3 = (r: number, y: number, a0: number, a1: number, n: number, cx = 0, cz = 0): P3[] => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [cx + Math.sin(a) * r, y, cz + Math.cos(a) * r] as const; });
