import { BufferAttribute, BufferGeometry, CircleGeometry, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, MeshDepthMaterial, MeshStandardMaterial, RGBADepthPacking } from 'three';
import { dimension } from '../data/dimensions';
import { Rng, lerp } from '../core/rng';
import { type Visitor } from '../sim/visitors';
import { patchStandard } from './materials';

/** Limb ids used by the vertex shader's skeleton. */
const enum L { Torso, LegL, LegR, ArmL, ArmR, Head, Umbrella, Skirt }
const enum C { Skin, Hair, Coat, Pants, Shoe, Canopy, Glow, Bag }
/** Optional parts toggled per visitor. */
const enum F { None = 0, Hat = 1, LongHair = 2, Coat = 4, Umbrella = 8, Pack = 16, Visor = 32, ShortHair = 64, Hood = 128 }

/** What the crowd renderer needs to know about a person. Visitors satisfy it; so do staff. */
export type Actor = Pick<Visitor, 'id' | 'x' | 'y' | 'z' | 'px' | 'py' | 'pz' | 'heading' | 'pHeading' | 'pose' | 'hidden' | 'umbrella' | 'moving'> & { person: Pick<Visitor['person'], 'seed' | 'home'> };

type Ring = [y: number, rx: number, rz: number, cx?: number, cz?: number];

/** Lofted human figure, about 1.75 m tall, built from elliptical sections so silhouettes stay natural. */
function figure(detail: number): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], part: number[] = [], idx: number[] = [];
  const loft = (all: Ring[], sides: number, color: C, limb: L, flag: F = F.None, cap = true): void => {
    // The far figure keeps every silhouette but halves the rings and sides.
    const far = detail < 0, seg = far ? Math.min(sides, color === C.Canopy ? 7 : 4) : sides, rings = far ? all.filter((_, i) => i === 0 || i === all.length - 1 || (all.length > 3 && i % 2 === 1)) : all, caps = cap && !(far && color !== C.Hair && color !== C.Skin);
    const base = pos.length / 3, n = seg;
    rings.forEach((r, k) => { const [y, rx, rz, cx = 0, cz = 0] = r, a = rings[Math.max(0, k - 1)]!, b = rings[Math.min(rings.length - 1, k + 1)]!, dy = b[0] - a[0] || 1e-3, dr = (b[1] + b[2] - a[1] - a[2]) / 2; for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2, s = Math.sin(t), c = Math.cos(t); pos.push(cx + s * rx, y, cz + c * rz); const nx = s / Math.max(rx, 0.01), nz = c / Math.max(rz, 0.01), l = Math.hypot(nx, nz), ny = -dr / dy, m = Math.hypot(1, ny); nor.push((nx / l) / m * Math.sign(dy), ny / m * Math.sign(dy) , (nz / l) / m * Math.sign(dy)); part.push(color, limb, flag); } });
    for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) { const a = base + k * n + i, b = base + k * n + ((i + 1) % n), c = a + n, d = b + n; idx.push(a, b, d, a, d, c); }
    if (caps) for (const [k, up] of [[0, -1], [rings.length - 1, 1]] as const) { const r = rings[k]!, c0 = pos.length / 3; pos.push(r[3] ?? 0, r[0] + up * Math.min(r[1], r[2]) * 0.3, r[4] ?? 0); nor.push(0, up, 0); part.push(color, limb, flag); for (let i = 0; i < n; i++) { const a = base + k * n + i, b = base + k * n + ((i + 1) % n); if (up > 0) idx.push(a, b, c0); else idx.push(b, a, c0); } }
  };
  const s = detail > 0 ? 9 : 6, sl = detail > 0 ? 7 : 5;
  // Torso with a coat waist; shoulders and neck.
  loft([[0.88, 0.165, 0.115], [0.98, 0.17, 0.12], [1.1, 0.155, 0.112], [1.26, 0.185, 0.125], [1.38, 0.205, 0.122], [1.45, 0.175, 0.105], [1.5, 0.075, 0.07]], s, C.Coat, L.Torso);
  loft([[1.46, 0.055, 0.055], [1.56, 0.052, 0.055, 0, 0.005]], 6, C.Skin, L.Head, 0, false);
  loft([[1.53, 0.045, 0.055, 0, 0.02], [1.58, 0.07, 0.085, 0, 0.015], [1.66, 0.082, 0.1, 0, 0.005], [1.72, 0.076, 0.092], [1.76, 0.045, 0.055, 0, -0.005]], s, C.Skin, L.Head);
  loft([[1.62, 0.084, 0.07, 0, -0.045], [1.69, 0.092, 0.1, 0, -0.018], [1.745, 0.084, 0.1, 0, -0.012], [1.785, 0.045, 0.06, 0, -0.01]], s, C.Hair, L.Head, F.ShortHair);
  loft([[1.36, 0.075, 0.035, 0, -0.1], [1.5, 0.095, 0.06, 0, -0.07], [1.64, 0.098, 0.09, 0, -0.03], [1.74, 0.088, 0.1, 0, -0.012], [1.79, 0.045, 0.06, 0, -0.01]], s, C.Hair, L.Head, F.LongHair);
  loft([[1.5, 0.12, 0.11, 0, -0.03], [1.62, 0.108, 0.115, 0, -0.03], [1.73, 0.1, 0.112, 0, -0.02], [1.8, 0.05, 0.06, 0, -0.03]], s, C.Coat, L.Head, F.Hood);
  loft([[1.712, 0.17, 0.18], [1.722, 0.172, 0.182], [1.73, 0.1, 0.112], [1.82, 0.092, 0.104], [1.835, 0.06, 0.07]], s, C.Pants, L.Head, F.Hat);
  loft([[1.645, 0.088, 0.106, 0, 0.006], [1.672, 0.088, 0.106, 0, 0.006]], s, C.Glow, L.Head, F.Visor, false);
  for (const [k, leg, arm] of [[-1, L.LegL, L.ArmL], [1, L.LegR, L.ArmR]] as const) {
    const x = k * 0.088; loft([[0.1, 0.045, 0.05, x], [0.28, 0.052, 0.058, x], [0.46, 0.058, 0.064, x], [0.52, 0.064, 0.07, x, 0.004], [0.72, 0.078, 0.088, x], [0.93, 0.09, 0.104, x * 0.95]], sl, C.Pants, leg, 0, false);
    loft([[0.0, 0.048, 0.12, x, 0.045], [0.04, 0.05, 0.125, x, 0.045], [0.085, 0.045, 0.085, x, 0.015], [0.13, 0.046, 0.052, x]], 7, C.Shoe, leg);
    const a = k * 0.222; loft([[0.93, 0.034, 0.036, a, 0.02], [1.02, 0.036, 0.04, a, 0.012], [1.16, 0.044, 0.048, a], [1.32, 0.052, 0.056, k * 0.228], [1.44, 0.058, 0.062, k * 0.2]], sl, C.Coat, arm);
    loft([[0.83, 0.022, 0.034, a, 0.028], [0.88, 0.032, 0.042, a, 0.026], [0.94, 0.028, 0.03, a, 0.02]], 5, C.Skin, arm);
    loft([[1.18, 0.05, 0.052, a], [1.2, 0.05, 0.052, a]], sl, C.Glow, arm, F.Visor, false);
  }
  loft([[0.46, 0.235, 0.19, 0, -0.01], [0.7, 0.21, 0.165], [0.92, 0.18, 0.135], [1.04, 0.172, 0.126]], s, C.Coat, L.Skirt, F.Coat, false);
  loft([[1.06, 0.13, 0.05, 0, -0.17], [1.2, 0.145, 0.075, 0, -0.18], [1.4, 0.13, 0.065, 0, -0.17], [1.46, 0.08, 0.04, 0, -0.15]], 7, C.Bag, L.Torso, F.Pack);
  // Umbrella canopy (double skinned) and shaft.
  const u = detail > 0 ? 10 : 8, ux = 0.16, uz = 0.1; loft([[1.93, 0.56, 0.56, ux, uz], [2.03, 0.43, 0.43, ux, uz], [2.1, 0.24, 0.24, ux, uz], [2.13, 0.03, 0.03, ux, uz]], u, C.Canopy, L.Umbrella, F.Umbrella); loft([[1.18, 0.009, 0.009, ux, uz], [2.14, 0.009, 0.009, ux, uz]], 4, C.Shoe, L.Umbrella, F.Umbrella, false);
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('aPart', new BufferAttribute(new Float32Array(part), 3)); g.setIndex(idx); g.computeBoundingSphere(); g.boundingSphere!.radius = 2.4; return g;
}

const VERT_HEAD = /* glsl */ `
attribute vec3 aPart; attribute vec4 aAnim, aC0, aC1, aC2; varying vec4 vPC;
bool hasF(float f, float b){ return mod(floor(f / b), 2.) >= 1.; }
void rx(inout vec3 p, inout vec3 n, vec3 o, float a){ float c = cos(a), s = sin(a); vec3 q = p - o; p = o + vec3(q.x, q.y * c + q.z * s, -q.y * s + q.z * c); n = vec3(n.x, n.y * c + n.z * s, -n.y * s + n.z * c); }
void rz(inout vec3 p, inout vec3 n, vec3 o, float a){ float c = cos(a), s = sin(a); vec3 q = p - o; p = o + vec3(q.x * c - q.y * s, q.x * s + q.y * c, q.z); n = vec3(n.x * c - n.y * s, n.x * s + n.y * c, n.z); }
void pose(inout vec3 p, inout vec3 n){
  float ph = aAnim.x, amp = aAnim.y, ps = aAnim.z, f = aC0.w, L = aPart.y; bool brolly = hasF(f, 8.);
  if (aPart.z > .5 && !hasF(f, aPart.z)) { p = vec3(0., -.5, 0.); return; }
  float sit = ps > .5 && ps < 1.5 ? 1. : 0., lean = ps > 1.5 && ps < 2.5 ? 1. : 0., dance = ps > 2.5 ? 1. : 0.; float idle = sin(aAnim.w * 1.3 + ph) * .5 + .5;
  if (L > .5 && L < 2.5) { float side = L < 1.5 ? 0. : 3.1416, sw = sin(ph + side) * .52 * amp, kn = max(0., sin(ph + side - 1.35)) * 1.0 * amp + .06 * amp; sw = mix(sw, 1.48, sit); kn = mix(kn, 1.5, sit); if (dance > .5) { sw = .12 * sin(aAnim.w * 5. + side); kn = .25 * max(0., sin(aAnim.w * 5. + side)); } vec3 hip = vec3(p.x, .92, 0.); if (p.y < .5) rx(p, n, vec3(0., .5, 0.), -kn); rx(p, n, vec3(0., .92, 0.), sw); }
  else if (L > 2.5 && L < 4.5) { bool right = L > 3.5; float side = right ? 0. : 3.1416, sw = sin(ph + side) * .42 * amp, el = .22 + .25 * amp; if (right && brolly && sit < .5) { sw = .5; el = 1.75; } if (sit > .5) { sw = .55 + .1 * idle; el = 1.0 + (right ? .5 * smoothstep(.75, 1., sin(aAnim.w * .7 + ph)) : 0.); } if (lean > .5) { sw = .7; el = 1.0; } if (dance > .5) { sw = 1.2 + .5 * sin(aAnim.w * 5. + side); el = 1.3 + .3 * sin(aAnim.w * 5.); } if (p.y < 1.17) rx(p, n, vec3(0., 1.17, 0.), el); rx(p, n, vec3(0., 1.42, 0.), sw); rz(p, n, vec3(right ? .2 : -.2, 1.42, 0.), (right ? 1. : -1.) * (.05 + dance * .25)); }
  else if (L > 4.5 && L < 5.5) { float turn = sin(aAnim.w * .43 + ph * .1) * .35 * (1. - amp); float c = cos(turn), s = sin(turn); p.xz = vec2(p.x * c + p.z * s, -p.x * s + p.z * c); n.xz = vec2(n.x * c + n.z * s, -n.x * s + n.z * c); }
  else if (L > 6.5) { if (sit > .5) { p.y = max(p.y, .9); } else { p.z += sin(ph) * .05 * amp * (1. - (p.y - .46) / .6); } }
  if (sit < .5 && L < 6.5 && L != 1. && L != 2.) p.y += abs(cos(ph)) * .028 * amp;
  if (sit < .5 && (L < .5 || L > 2.5) && L < 7.5) rx(p, n, vec3(0., .92, 0.), -(.045 * amp + lean * .16));
  if (dance > .5) { p.x += sin(aAnim.w * 2.5 + ph) * .05 * p.y; p.y += abs(sin(aAnim.w * 5.)) * .03; }
  p.y -= sit * .47;
}`;
const COLOR = /* glsl */ `
  { float c = aPart.x; vec3 k = c < .5 ? aC2.rgb * .9 : c < 1.5 ? vec3(aC2.w * .16, aC2.w * .10, aC2.w * .06) + .006 : c < 2.5 ? aC0.rgb * 1.4 + .010 : c < 3.5 ? aC1.rgb * 1.6 + .008 : c < 4.5 ? vec3(.012) : c < 5.5 ? mix(aC0.rgb * .5, vec3(.014, .016, .022), step(.35, fract(aC1.w * 7.))) : c < 6.5 ? vec3(.05,.7,1.) : aC1.rgb * .7 + .01; if (c > 5.5 && c < 6.5 && aC1.w > .5) k = vec3(1.,.12,.45); vPC = vec4(k, c > 5.5 && c < 6.5 ? 5. : 0.); }`;
const VBEGIN = `transformed = pp; ${COLOR}`;

/** All visitors in two instanced draw calls. Limb motion happens on the GPU; the CPU only writes transforms. */
export class People {
  readonly mesh: InstancedMesh; readonly shadows: InstancedMesh; private near: BufferGeometry; private far: BufferGeometry;
  private anim: InstancedBufferAttribute; private c0: InstancedBufferAttribute; private c1: InstancedBufferAttribute; private c2: InstancedBufferAttribute;
  private phase = new Map<number, number>(); private slotOwner: number[] = []; private m = new Matrix4(); private col = new Color(); private look = new Map<number, { c0: number[]; c1: number[]; c2: number[]; scale: number; girth: number; flags: number }>();

  constructor(readonly max: number, detail: number, castShadow: boolean) {
    const geo = (this.near = figure(detail)), far = (this.far = figure(-1)), attr = (): InstancedBufferAttribute => { const a = new InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(DynamicDrawUsage); return a; };
    this.anim = attr(); this.c0 = attr(); this.c1 = attr(); this.c2 = attr(); for (const g of [geo, far]) { g.setAttribute('aAnim', this.anim); g.setAttribute('aC0', this.c0); g.setAttribute('aC1', this.c1); g.setAttribute('aC2', this.c2); }
    const mat = patchStandard(new MeshStandardMaterial({ roughness: 0.75 }), { people: true }, { vertHead: VERT_HEAD, vertNormal: 'vec3 pp = position; pose(pp, objectNormal);', vertBegin: VBEGIN, fragHead: 'varying vec4 vPC;', surface: 'diffuseColor.rgb = vPC.rgb; sRough = mix(.8, .42, uWet * uRain); sEmit = vPC.rgb * vPC.a * mix(.15, 1., uNight);' });
    this.mesh = new InstancedMesh(geo, mat, max); this.mesh.instanceMatrix.setUsage(DynamicDrawUsage); this.mesh.frustumCulled = false; this.mesh.castShadow = castShadow; this.mesh.receiveShadow = true;
    const depth = new MeshDepthMaterial({ depthPacking: RGBADepthPacking }); depth.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERT_HEAD}`).replace('#include <begin_vertex>', `vec3 pp = position, nn = vec3(0.,1.,0.); pose(pp, nn); vec3 transformed = pp;`); }; this.mesh.customDepthMaterial = depth;
    const disc = new CircleGeometry(0.36, 14); disc.rotateX(-Math.PI / 2); const a = new Float32Array(disc.getAttribute('position').count).fill(0); a[0] = 1; disc.setAttribute('aA', new BufferAttribute(a, 1));
    const sm = new MeshBasicMaterial({ color: 0, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); sm.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aA; varying float vA;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvA = aA;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vA;').replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.a = vA * .62;'); };
    this.shadows = new InstancedMesh(disc, sm, max); this.shadows.instanceMatrix.setUsage(DynamicDrawUsage); this.shadows.frustumCulled = false; this.shadows.layers.set(1); this.shadows.renderOrder = 1;
  }

  /** Past this camera distance a figure is under about 25 pixels tall, so the light version is used. */
  setDistance(dist: number, limit: number): void { const g = dist > (this.mesh.geometry === this.far ? limit * 0.92 : limit) ? this.far : this.near; if (this.mesh.geometry !== g) this.mesh.geometry = g; }

  private appearance(v: Actor): { c0: number[]; c1: number[]; c2: number[]; scale: number; girth: number; flags: number } {
    let k = this.look.get(v.id); if (k) return k; const R = new Rng(v.person.seed), d = dimension(v.person.home), hex = (h: number): number[] => { this.col.setHex(h); return [this.col.r, this.col.g, this.col.b]; };
    const neo = v.person.home === 'neo', glow = R.chance(d.glow); let flags = 0; const r = R.next(); if (r < 0.16) flags |= F.Hat; else if (r < 0.28) flags |= F.Hood; const long = R.chance(0.42); if (!(flags & F.Hood)) flags |= long ? F.LongHair : F.ShortHair; if (R.chance(0.42)) flags |= F.Coat; if (R.chance(0.22)) flags |= F.Pack; if (glow) flags |= F.Visor;
    const accent = R.chance(0.13) ? hex(R.pick(d.accents.length ? d.accents : [0x553333])).map((c) => c * 0.35) : null, skin = hex(R.pick([0xe0b494, 0xc99a74, 0xa87652, 0x7a5238, 0x5a3a28, 0xd2a27e]));
    k = { c0: accent ?? hex(R.pick(d.coats.length ? d.coats : [0x222222])), c1: [...hex(R.pick([0x101216, 0x1a1c22, 0x23262e, 0x2a241f, 0x14181f, 0x38342e])), R.next()], c2: [...skin.map((c) => c * 0.85), neo && R.chance(0.2) ? 3 : R.next()], scale: R.range(0.92, 1.08), girth: R.range(0.92, 1.1), flags }; this.look.set(v.id, k); return k;
  }

  update(list: readonly Visitor[], staff: readonly Actor[], alpha: number, dt: number, t: number, focus: { x: number; z: number }, radius: number): number {
    let n = 0; const A = this.anim.array as Float32Array, c0 = this.c0.array as Float32Array, c1 = this.c1.array as Float32Array, c2 = this.c2.array as Float32Array, r2 = radius * radius;
    for (const group of [staff, list] as const) for (const v of group) {
      if (v.hidden || n >= this.max) continue; const x = lerp(v.px, v.x, alpha), y = lerp(v.py, v.y, alpha), z = lerp(v.pz, v.z, alpha); const dx = x - focus.x, dz = z - focus.z; if (dx * dx + dz * dz > r2) continue;
      let dh = v.heading - v.pHeading; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); const h = v.pHeading + dh * alpha, k = this.appearance(v), ph = (this.phase.get(v.id) ?? v.person.seed % 7) + dt * v.moving * 4.15 / k.scale; this.phase.set(v.id, ph);
      const c = Math.cos(h) * k.scale, s = Math.sin(h) * k.scale, e = this.m.elements; e[0] = c * k.girth; e[1] = 0; e[2] = -s * k.girth; e[3] = 0; e[4] = 0; e[5] = k.scale; e[6] = 0; e[7] = 0; e[8] = s * k.girth; e[9] = 0; e[10] = c * k.girth; e[11] = 0; e[12] = x; e[13] = y; e[14] = z; e[15] = 1; this.mesh.setMatrixAt(n, this.m);
      const i = n * 4; A[i] = ph; A[i + 1] = Math.min(1, v.moving / 1.25); A[i + 2] = v.pose; A[i + 3] = t; c0[i + 3] = k.flags | (v.umbrella ? F.Umbrella : 0);
      if (this.slotOwner[n] !== v.id) { this.slotOwner[n] = v.id; c0.set(k.c0, i); c1.set(k.c1, i); c2.set(k.c2, i); this.c1.needsUpdate = this.c2.needsUpdate = true; }
      e[0] = e[10] = 1.1; e[2] = e[8] = 0; e[5] = 1; e[13] = y + 0.03; this.shadows.setMatrixAt(n, this.m); n++;
    }
    this.mesh.count = this.shadows.count = n; this.mesh.instanceMatrix.needsUpdate = this.shadows.instanceMatrix.needsUpdate = this.anim.needsUpdate = this.c0.needsUpdate = true;
    if (this.look.size > this.max * 3) { const live = new Set([...list, ...staff].map((v) => v.id)); for (const id of [...this.look.keys()]) if (!live.has(id)) { this.look.delete(id); this.phase.delete(id); } } return n;
  }
  dispose(): void { this.near.dispose(); this.far.dispose(); this.mesh.dispose(); this.shadows.geometry.dispose(); this.shadows.dispose(); }
}
