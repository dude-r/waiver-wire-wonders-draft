import { CanvasTexture, DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, RepeatWrapping, SRGBColorSpace, UnsignedByteType } from 'three';
import { Rng, clamp } from '../core/rng';

/**
 * Procedural surface detail, packed into one texture array so every opaque object can share a material.
 * R = albedo multiplier, G = roughness offset, BA = tangent-space normal xy.
 */
export function makeDetailArray(size: number, anisotropy: number): DataArrayTexture {
  const S = size, rng = new Rng(91), N = S * S;
  // Tileable value-noise octaves, precomputed once and reused by all layers.
  const noise = (cells: number): Float32Array => {
    const g = new Float32Array(cells * cells).map(() => rng.next()), out = new Float32Array(N), k = cells / S;
    for (let y = 0; y < S; y++) { const fy = y * k, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty), y1 = (y0 + 1) % cells; for (let x = 0; x < S; x++) { const fx = x * k, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % cells; const a = g[y0 * cells + x0]!, b = g[y0 * cells + x1]!, c = g[y1 * cells + x0]!, d = g[y1 * cells + x1]!; out[y * S + x] = a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy; } }
    return out;
  };
  const n4 = noise(4), n8 = noise(8), n16 = noise(16), n32 = noise(32), n64 = noise(64), n128 = noise(128), hi = new Float32Array(N).map(() => rng.next());
  const cloud = (i: number): number => n4[i]! * 0.4 + n8[i]! * 0.28 + n16[i]! * 0.17 + n32[i]! * 0.1 + n64[i]! * 0.05;
  const fine = (i: number): number => n64[i]! * 0.4 + n128[i]! * 0.35 + hi[i]! * 0.25;
  const at = (f: Float32Array, x: number, y: number): number => f[((y % S) + S) % S * S + ((x % S) + S) % S]!;
  const edge = (t: number, w: number): number => clamp(Math.min(t, 1 - t) / w, 0, 1);
  const cellHash = (a: number, b: number): number => { const h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return h - Math.floor(h); };
  type Px = [h: number, albedo: number, rough: number];
  const streak = (x: number, y: number): number => { const a = at(n64, x, 7), b = at(n16, x, 90); return a * b * (0.4 + 0.6 * (y / S)); };
  const layers: ((x: number, y: number, i: number) => Px)[] = [
    // Plain: fine grain only.
    (_x, _y, i) => [fine(i) * 0.12, 0.92 + fine(i) * 0.12, (cloud(i) - 0.5) * 0.25],
    // Concrete: board-formed 4x2 panels, tie holes, vertical weathering.
    (x, y, i) => { const u = x / S * 2, v = y / S * 4, fu = u % 1, fv = v % 1, seam = Math.min(edge(fu, 0.008), edge(fv, 0.016)), board = edge((v * 6) % 1, 0.08) * 0.12, hx = Math.min(Math.abs(fu - 0.2), Math.abs(fu - 0.8)) * 4, hy = Math.min(Math.abs(fv - 0.25), Math.abs(fv - 0.75)) * 2, hole = clamp(Math.hypot(hx, hy) / 0.07, 0, 1), tone = cellHash(Math.floor(u), Math.floor(v)) * 0.12; return [seam * 0.6 + board + hole * 0.5 + fine(i) * 0.22, (0.66 + cloud(i) * 0.5 + tone - streak(x, S - y) * 0.5) * (0.55 + 0.45 * seam) * (0.5 + 0.5 * hole) + fine(i) * 0.1, 0.05 - cloud(i) * 0.15]; },
    // Brick: running bond with varied firing.
    (x, y, i) => { const rows = 24, cols = 8, r = Math.floor(y / S * rows), fy = (y / S * rows) % 1, ox = (x / S * cols + (r % 2) * 0.5) % cols, c = Math.floor(ox), fx = ox % 1, m = Math.min(edge(fx, 0.035), edge(fy, 0.11)), h = cellHash(c, r); return [m * 0.85 + fine(i) * 0.25, m < 0.6 ? 0.62 + fine(i) * 0.2 : 0.62 + h * 0.55 + (cloud(i) - 0.5) * 0.4 + (h > 0.93 ? -0.3 : 0), m < 0.6 ? 0.1 : -h * 0.12]; },
    // Pavers: 1 m slabs, staggered.
    (x, y, i) => { const r = Math.floor(y / S * 4), ox = (x / S * 4 + (r % 2) * 0.5) % 4, c = Math.floor(ox), fx = ox % 1, fy = (y / S * 4) % 1, m = Math.min(edge(fx, 0.018), edge(fy, 0.018)), h = cellHash(c, r + 9); return [m * 0.6 + h * 0.15 + fine(i) * 0.2, (0.7 + h * 0.3 + (cloud(i) - 0.5) * 0.5) * (0.45 + 0.55 * m) + fine(i) * 0.1, (0.5 - cloud(i)) * 0.5 + (1 - m) * 0.1]; },
    // Corrugated metal.
    (x, _y, i) => { const w = Math.sin(x / S * Math.PI * 2 * 12); return [w * 0.5 + 0.5, 0.82 + w * 0.12 + (cloud(i) - 0.5) * 0.35, (cloud(i) - 0.5) * 0.35]; },
    // Wood planks, grain along u.
    (x, y, i) => { const p = y / S * 8, r = Math.floor(p), fy = p % 1, m = edge(fy, 0.05), g = at(n128, Math.floor(x / 7) + r * 37, y * 2) * 0.6 + at(n64, Math.floor(x / 9) + r * 71, y * 3) * 0.4, h = cellHash(3, r); return [m * 0.6 + g * 0.3, (0.6 + h * 0.4 + g * 0.35) * (0.4 + 0.6 * m), (g - 0.5) * 0.3 + (cloud(i) - 0.5) * 0.1]; },
    // Roof membrane: seams, ponding stains, grit.
    (x, y, i) => { const m = Math.min(edge((x / S * 5) % 1, 0.012), edge((y / S * 2) % 1, 0.006)), c = cloud(i), pond = clamp((c - 0.52) * 7, 0, 1); return [m * 0.3 + fine(i) * 0.35 * (1 - pond), 0.7 + (n8[i]! - 0.5) * 0.5 + fine(i) * 0.25 - pond * 0.25, -pond * 0.5]; },
    // Metal panels with rivets.
    (x, y, i) => { const u = x / S * 3, v = y / S * 3, fu = u % 1, fv = v % 1, m = Math.min(edge(fu, 0.014), edge(fv, 0.014)), rx = Math.min(fu, 1 - fu), ry = (fv * 5) % 1, rv = clamp(1 - Math.hypot((rx - 0.05) * 5, ry - 0.5) / 0.09, 0, 1), h = cellHash(Math.floor(u), Math.floor(v)); return [m * 0.6 + rv * 0.5 + fine(i) * 0.05, (0.82 + h * 0.16 + (cloud(i) - 0.5) * 0.3) * (0.5 + 0.5 * m), (cloud(i) - 0.5) * 0.4 + h * 0.08]; },
    // Asphalt aggregate.
    (_x, _y, i) => { const g = hi[i]! > 0.82 ? 1 : 0; return [fine(i) * 0.7 + g * 0.3, 0.72 + (cloud(i) - 0.5) * 0.6 + g * 0.22 + fine(i) * 0.12, (0.5 - cloud(i)) * 0.5]; },
    // Small glazed tile.
    (x, y, i) => { const u = x / S * 10, v = y / S * 10, m = Math.min(edge(u % 1, 0.06), edge(v % 1, 0.06)); return [m * 0.6, (0.85 + cellHash(Math.floor(u), Math.floor(v)) * 0.2) * (0.5 + 0.5 * m) + (cloud(i) - 0.5) * 0.15, (1 - m) * 0.4]; },
    // Leaf mottling.
    (_x, _y, i) => [n64[i]! * 0.7, 0.65 + n32[i]! * 0.4 + n128[i]! * 0.3, 0],
    // Large honed stone cladding with faint veins.
    (x, y, i) => { const r = Math.floor(y / S * 4), ox = (x / S * 2 + (r % 2) * 0.5) % 2, fx = ox % 1, fy = (y / S * 4) % 1, m = Math.min(edge(fx, 0.006), edge(fy, 0.012)), h = cellHash(Math.floor(ox), r), vein = Math.pow(1 - Math.abs(cloud(i) - 0.5) * 2, 14) * 0.3; return [m * 0.5 + fine(i) * 0.06, (0.78 + h * 0.2 + (cloud(i) - 0.5) * 0.4 + vein) * (0.45 + 0.55 * m), (cloud(i) - 0.5) * 0.3]; },
  ];
  const strength = [0.6, 1.6, 2.2, 1.6, 5, 1.6, 1.4, 1.6, 1.8, 1.8, 2, 1.1];
  const data = new Uint8Array(N * 4 * layers.length), H = new Float32Array(N);
  layers.forEach((fn, l) => {
    const off = l * N * 4;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, p = fn(x, y, i); H[i] = p[0]; data[off + i * 4] = clamp(p[1] * 180, 0, 255); data[off + i * 4 + 1] = clamp((p[2] + 0.5) * 255, 0, 255); }
    const k = strength[l]! * (S / 512) * 1.1;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x; data[off + i * 4 + 2] = clamp(128 - (at(H, x + 1, y) - at(H, x - 1, y)) * k * 64, 0, 255); data[off + i * 4 + 3] = clamp(128 - (at(H, x, y + 1) - at(H, x, y - 1)) * k * 64, 0, 255); }
  });
  const t = new DataArrayTexture(data, S, S, layers.length);
  t.format = RGBAFormat; t.type = UnsignedByteType; t.wrapS = t.wrapT = RepeatWrapping; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = true; t.anisotropy = anisotropy; t.needsUpdate = true;
  return t;
}

export function canvasTexture(c: HTMLCanvasElement, anisotropy: number): CanvasTexture {
  const t = new CanvasTexture(c); t.colorSpace = SRGBColorSpace; t.anisotropy = anisotropy; t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; return t;
}
