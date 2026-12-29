import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, type IUniform, Mesh, ShaderMaterial, Vector3 } from 'three';
import { GATE_FLOOR_Y, GATE_X } from '../core/constants';
import { COMMON, G } from './shared';

export interface GateVisual { id: number; x: number; y: number; z: number; yaw: number; ring: boolean }

/** Energy membranes, light shafts and halos for every open gateway. */
export class Portals {
  readonly mesh: Mesh; private power = new Map<number, { v: { value: number }; target: number }>(); private groups: Mesh[] = [];
  constructor() { this.mesh = new Mesh(); this.mesh.layers.enableAll(); }

  private material(ring: boolean, power: { value: number }, additive: boolean): ShaderMaterial {
    return new ShaderMaterial({ uniforms: { ...(G as unknown as Record<string, IUniform>), uPower: power }, transparent: additive, depthWrite: !additive, side: DoubleSide, ...(additive ? { blending: AdditiveBlending } : {}),
      vertexShader: 'attribute float aKind; varying vec2 vUv; varying float vK; varying vec3 vWP; void main(){ vUv = uv; vK = aKind; vec4 w = modelMatrix * vec4(position, 1.); vWP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: additive ? /* glsl */ `precision highp float; ${COMMON} uniform float uPower; varying vec2 vUv; varying float vK; varying vec3 vWP;
        void main(){ float a; vec3 tint = ${ring ? 'vec3(.22,.75,1.)' : 'vec3(.45,.78,1.)'}; float n = vnoise(vWP.xz * .35 + vec2(uTime * .25, vWP.y * .3)) * .6 + vnoise(vWP.zy * .9 - uTime * .3) * .4;
          if (vK < .5) { vec2 q = vUv * 2. - 1.; a = exp(-q.x * q.x * 5.) * smoothstep(1., .2, abs(q.y)) * .13; } else { a = pow(1. - vUv.x, 2.2) * smoothstep(1., .35, vUv.y) * smoothstep(0., .1, vUv.x) * .10; }
          gl_FragColor = vec4(tint * a * (.55 + n * .9) * uPower * (.55 + .45 * uNight) * (.7 + .5 * uWet), 1.); }`
        : /* glsl */ `precision highp float; ${COMMON} uniform float uPower; varying vec2 vUv; varying float vK; varying vec3 vWP;
        float fb(vec2 p){ return vnoise(p) * .5 + vnoise(p * 2.1 + 5.) * .3 + vnoise(p * 4.3 + 9.) * .2; }
        void main(){ vec3 c; vec2 q = vUv * 2. - 1.;
          ${ring ? `float r = length(q); if (r > 1.) discard; float an = atan(q.y, q.x); float w = fb(vec2(an * 1.6 + r * 3. - uTime * .5, r * 5. - uTime * 1.1)) ; float w2 = fb(q * 3.4 + vec2(sin(uTime * .3), cos(uTime * .27)) + w); float fil = pow(1. - abs(w2 - .5) * 2., 7.); c = mix(vec3(.015,.10,.22), vec3(.05,.55,.95), w2) * (.55 + r * 1.2); c += vec3(.75,.97,1.) * fil * 1.7 + vec3(1.,.25,.7) * smoothstep(.62,.9,w) * .7; c += vec3(.5,.9,1.) * smoothstep(.9, 1., r) * 5.; c += vec3(.8,.95,1.) * exp(-r * r * 9.) * .9;`
            : `float x = q.x; float n = fb(vec2(x * 2.6, vUv.y * 9. - uTime * .55)), st = fb(vec2(x * 11., vUv.y * 2.2 - uTime * .9)); float core = exp(-pow(x + (n - .5) * .3, 2.) * 16.), body = exp(-x * x * 1.5); float fil = pow(1. - abs(st - .5) * 2., 8.); c = vec3(.05,.20,.42) * (.35 + n * .9) + vec3(.22,.55,.95) * body * (.5 + n * .9) + vec3(.86,.96,1.) * core * 3.4 + vec3(.55,.85,1.) * fil * body * 1.1; c += vec3(.7,.92,1.) * smoothstep(.93, 1., abs(x)) * 3.; float seam = smoothstep(.02, .0, abs(fract(vUv.y * 9.) - .5) - .47); c *= 1. - .35 * seam; c *= mix(1.25, .62, vUv.y);`}
          float lit = smoothstep(0., 1., uPower); float scan = smoothstep(uPower * 1.2 - .1, uPower * 1.2 - .25, ${ring ? 'length(q)' : 'abs(q.x)'}); c = mix(vec3(.004,.006,.010), c * (.6 + .6 * min(uPower, 2.)), lit * scan); gl_FragColor = vec4(applyFog(c, vWP, vec3(0.)), 1.); }` });
  }
  private quad(w: number, h: number, kind: number, build?: (p: number[], u: number[], k: number[], i: number[]) => void): BufferGeometry {
    const p: number[] = [], u: number[] = [], k: number[] = [], i: number[] = []; if (w) { p.push(-w / 2, 0, 0, w / 2, 0, 0, w / 2, h, 0, -w / 2, h, 0); u.push(0, 0, 1, 0, 1, 1, 0, 1); k.push(kind, kind, kind, kind); i.push(0, 1, 2, 0, 2, 3); } build?.(p, u, k, i);
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(u), 2)); g.setAttribute('aKind', new BufferAttribute(new Float32Array(k), 1)); g.setIndex(i); return g;
  }
  /** Fan of vertical sheets leaving the aperture, plus a halo in front of it. */
  private shafts(halfW: number, h: number, reach: number): BufferGeometry {
    return this.quad(0, 0, 0, (p, u, k, idx) => { const N = 9; for (let j = 0; j < N; j++) { const t = (j / (N - 1)) * 2 - 1, x0 = t * halfW, x1 = t * halfW * 2.6, b = p.length / 3; p.push(x0, 0, 0.1, x1, 0, reach, x1, h * 0.55, reach, x0, h, 0.1); u.push(0, 0, 1, 0, 1, 1, 0, 1); k.push(1, 1, 1, 1); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); } for (const z of [1.2, 3, 5]) { const b = p.length / 3, w = halfW * (3 + z * 0.35), hh = h * 1.12; p.push(-w, -h * 0.1, z, w, -h * 0.1, z, w, hh, z, -w, hh, z); u.push(0, 0, 1, 0, 1, 1, 0, 1); k.push(0, 0, 0, 0); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); } });
  }
  sync(gates: GateVisual[]): void {
    for (const g of this.groups) { g.geometry.dispose(); (g.material as ShaderMaterial).dispose(); this.mesh.remove(g); } this.groups = []; for (const id of [...this.power.keys()]) if (!gates.some((g) => g.id === id)) this.power.delete(id);
    for (const g of gates) {
      let p = this.power.get(g.id); if (!p) this.power.set(g.id, (p = { v: { value: 1 }, target: 1 })); const add = (geo: BufferGeometry, mat: ShaderMaterial, y: number, z: number, layer: number, order: number): void => { const m = new Mesh(geo, mat), o = new Vector3(0, 0, z).applyAxisAngle(new Vector3(0, 1, 0), g.yaw); m.position.set(g.x + o.x, y, g.z + o.z); m.rotation.y = g.yaw; m.layers.set(layer); m.renderOrder = order; this.mesh.add(m); this.groups.push(m); };
      if (g.ring) { add(this.quad(16.2, 16.2, 0), this.material(true, p.v, false), 3.4, 0, 0, 0); add(this.shafts(5, 13, 13), this.material(true, p.v, true), 1.6, 0.4, 1, 6); } else { add(this.quad(10.2, 43, 0), this.material(false, p.v, false), GATE_FLOOR_Y, 0, 0, 0); add(this.shafts(4.8, 38, 30), this.material(false, p.v, true), GATE_FLOOR_Y, 0.6, 1, 6); }
    }
  }
  static origin(): GateVisual { return { id: 0, x: GATE_X, y: GATE_FLOOR_Y, z: -20.4, yaw: 0, ring: false }; }
  /** Multiplier for a gate: 0 dormant, 1 open, above 1 while surging. */
  set(id: number, v: number): void { const p = this.power.get(id); if (p) p.v.value = v; }
  get(id: number): number { return this.power.get(id)?.v.value ?? 0; }
}
