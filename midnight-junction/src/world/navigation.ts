import { CELL, CELLS, DECK_Y, GRID_W, cellIndex, inGrid } from '../core/constants';
import { getDef } from '../data/catalog';
import { type World, stairEnds } from './world';

/** Node ids: ground cells are 0..CELLS-1, deck cells are CELLS..2*CELLS-1. */
export const NODES = CELLS * 2;

export interface FlowField {
  key: string;
  targets: number[];
  dist: Float32Array;
  next: Int32Array;
  builtAt: number;
  usedAt: number;
}

const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/**
 * Pathfinding by cached flow fields: one Dijkstra per destination, shared by every visitor heading there.
 * Fields rebuild lazily after construction and are re-costed a few at a time as congestion shifts.
 */
export class Navigation {
  private fields = new Map<string, FlowField>();
  private walk = new Uint8Array(NODES);
  /** Extra edges created by staircases: node -> node. */
  private links = new Map<number, number[]>();
  /** Smoothed pedestrians per node, fed by the visitor simulation. */
  readonly congestion = new Float32Array(NODES);
  private version = -1;
  private heapN = new Int32Array(NODES * 9);
  private heapD = new Float32Array(NODES * 9);
  private heapSize = 0;
  builds = 0;
  readonly deckNodes: number[] = [];

  constructor(private world: World) {}

  /** Rebuild the walkability graph if the world changed. */
  sync(): void {
    if (this.version === this.world.version) return;
    this.version = this.world.version;
    this.fields.clear();
    this.links.clear();
    this.deckNodes.length = 0;
    for (let i = 0; i < CELLS; i++) {
      this.walk[i] = this.world.walkableGround(i % GRID_W, Math.floor(i / GRID_W)) ? 1 : 0;
      this.walk[CELLS + i] = this.world.deck[i] ? 1 : 0;
      if (this.world.deck[i]) this.deckNodes.push(CELLS + i);
    }
    for (const e of this.world.entities.values()) {
      if (e.def !== 'stairs') continue;
      const s = stairEnds(getDef('stairs'), e.x, e.z, e.rot);
      if (!inGrid(s.foot.x, s.foot.z) || !inGrid(s.head.x, s.head.z)) continue;
      const a = cellIndex(s.foot.x, s.foot.z), b = CELLS + cellIndex(s.head.x, s.head.z);
      if (!this.walk[a] || !this.walk[b]) continue;
      this.link(a, b); this.link(b, a);
    }
  }

  private link(a: number, b: number): void {
    const l = this.links.get(a);
    if (l) l.push(b); else this.links.set(a, [b]);
  }

  isLink(a: number, b: number): boolean { return (a < CELLS) !== (b < CELLS); }
  walkable(node: number): boolean { this.sync(); return node >= 0 && node < NODES && this.walk[node] === 1; }

  nodeAt(x: number, z: number, upper: boolean): number {
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    if (!inGrid(cx, cz)) return -1;
    return cellIndex(cx, cz) + (upper ? CELLS : 0);
  }

  nodeX(n: number): number { return ((n % CELLS) % GRID_W + 0.5) * CELL; }
  nodeZ(n: number): number { return (Math.floor((n % CELLS) / GRID_W) + 0.5) * CELL; }
  nodeY(n: number): number { return n >= CELLS ? DECK_Y : 0; }

  /** Nearest walkable ground node, searching outward. Used when construction displaces someone. */
  nearest(x: number, z: number, radius = 8): number {
    this.sync();
    const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
    let best = -1, bestD = Infinity;
    for (let r = 0; r <= radius && best < 0; r++)
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r || !inGrid(cx + i, cz + j)) continue;
        const n = cellIndex(cx + i, cz + j);
        const d = i * i + j * j;
        if (this.walk[n] && d < bestD) { best = n; bestD = d; }
      }
    return best;
  }

  field(key: string, targets: number[], now: number): FlowField | null {
    this.sync();
    let f = this.fields.get(key);
    if (!f) {
      const valid = targets.filter((t) => this.walkable(t));
      if (!valid.length) return null;
      f = { key, targets: valid, dist: new Float32Array(NODES), next: new Int32Array(NODES), builtAt: now, usedAt: now };
      this.solve(f, now);
      this.fields.set(key, f);
      if (this.fields.size > 140) this.evict();
    }
    f.usedAt = now;
    return f;
  }

  private evict(): void {
    let oldest: FlowField | null = null;
    for (const f of this.fields.values()) if (!oldest || f.usedAt < oldest.usedAt) oldest = f;
    if (oldest) this.fields.delete(oldest.key);
  }

  /** Re-cost at most one stale field per call so congestion slowly redirects traffic. */
  refresh(now: number, maxAge = 25): void {
    this.sync();
    let pick: FlowField | null = null;
    for (const f of this.fields.values())
      if (now - f.builtAt > maxAge && now - f.usedAt < 20 && (!pick || f.builtAt < pick.builtAt)) pick = f;
    if (pick) this.solve(pick, now);
  }

  private push(n: number, d: number): void {
    let i = this.heapSize++;
    const N = this.heapN, D = this.heapD;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (D[p]! <= d) break;
      N[i] = N[p]!; D[i] = D[p]!; i = p;
    }
    N[i] = n; D[i] = d;
  }

  private pop(): number {
    const N = this.heapN, D = this.heapD, top = N[0]!;
    const n = N[--this.heapSize]!, d = D[this.heapSize]!;
    let i = 0;
    for (;;) {
      let c = i * 2 + 1;
      if (c >= this.heapSize) break;
      if (c + 1 < this.heapSize && D[c + 1]! < D[c]!) c++;
      if (D[c]! >= d) break;
      N[i] = N[c]!; D[i] = D[c]!; i = c;
    }
    N[i] = n; D[i] = d;
    return top;
  }

  private solve(f: FlowField, now: number): void {
    this.builds++;
    const { dist, next } = f;
    dist.fill(Infinity); next.fill(-1);
    this.heapSize = 0;
    for (const t of f.targets) { dist[t] = 0; next[t] = t; this.push(t, 0); }
    while (this.heapSize) {
      const d0 = this.heapD[0]!;
      const n = this.pop();
      if (d0 > dist[n]!) continue;
      const base = n >= CELLS ? CELLS : 0;
      const cx = (n - base) % GRID_W, cz = Math.floor((n - base) / GRID_W);
      // Walkways are pleasant and uninterrupted, so they cost a little less per metre than the street.
      const crowd = (base ? 0.72 : 1) + Math.min(2.5, this.congestion[n]! * 0.22);
      for (let k = 0; k < 8; k++) {
        const [dx, dz] = DIRS[k]!;
        const nx = cx + dx, nz = cz + dz;
        if (!inGrid(nx, nz)) continue;
        const m = base + cellIndex(nx, nz);
        if (!this.walk[m]) continue;
        if (k > 3 && (!this.walk[base + cellIndex(nx, cz)] || !this.walk[base + cellIndex(cx, nz)])) continue;
        const nd = d0 + (k > 3 ? 1.4142 : 1) * CELL * crowd;
        if (nd < dist[m]!) { dist[m] = nd; next[m] = n; this.push(m, nd); }
      }
      const extra = this.links.get(n);
      if (extra) for (const m of extra) {
        const nd = d0 + CELL * 3.6;
        if (nd < dist[m]!) { dist[m] = nd; next[m] = n; this.push(m, nd); }
      }
    }
    f.builtAt = now;
  }

  /** Straight-line check across one level, sampled along the segment with a shoulder margin. */
  clear(ax: number, az: number, bx: number, bz: number, upper: boolean): boolean {
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    const steps = Math.ceil(len / 1.2);
    const px = (-dz / (len || 1)) * 0.6, pz = (dx / (len || 1)) * 0.6;
    for (let i = 0; i <= steps; i++) {
      const t = i / (steps || 1), x = ax + dx * t, z = az + dz * t;
      if (!this.walkable(this.nodeAt(x + px, z + pz, upper)) || !this.walkable(this.nodeAt(x - px, z - pz, upper))) return false;
    }
    return true;
  }
}
