import { AdditiveBlending, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, type IUniform, Mesh, NormalBlending, PlaneGeometry, ShaderMaterial, Vector3 } from 'three';
import { Rng } from '../core/rng';
import { COMMON, G } from './shared';

const shared = G as unknown as Record<string, IUniform>;
const quad = (n: number, attrs: Record<string, [Float32Array, number]>): InstancedBufferGeometry => { const p = new PlaneGeometry(1, 1), g = new InstancedBufferGeometry(); g.index = p.index; g.setAttribute('position', p.getAttribute('position')); for (const [k, [a, s]] of Object.entries(attrs)) g.setAttribute(k, new InstancedBufferAttribute(a, s)); g.instanceCount = n; return g; };

/** Rain streaks that wrap around the focus point, so density stays constant however far the camera travels. */
export class Rain {
  readonly mesh: Mesh; private u = { ...shared, uBox: { value: new Vector3(200, 90, 200) }, uSize: { value: 1 } }; private n: number;
  constructor(count: number) {
    this.n = count; const r = new Rng(5), a = new Float32Array(count * 4).map(() => r.next());
    const mat = new ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, blending: AdditiveBlending,
      vertexShader: /* glsl */ `attribute vec4 aSeed; uniform vec3 uBox; uniform float uSize; varying vec3 vC; varying vec2 vUv; ${COMMON}
        void main(){ float sp = 24. + aSeed.w * 9.; vec3 wind = vec3(-1.6, 0., .9); vec3 org = vec3(uFocus.x, uBox.y * .5 - 2., uFocus.z); vec3 p = aSeed.xyz * uBox + vec3(wind.x, -sp, wind.z) * uTime; p = org + mod(p - org + uBox * .5, uBox) - uBox * .5; vec3 dir = normalize(vec3(wind.x, -sp, wind.z)); vec3 toC = normalize(cameraPosition - p); vec3 side = normalize(cross(dir, toC)); float len = (.55 + aSeed.w * .6) * (1. + uSize * 1.3); vec3 w = p + dir * position.y * len + side * position.x * .011 * (1. + uSize * 2.6); vec3 E, D; lightField(p, E, D); vC = (vec3(.10,.125,.16) * (.35 + .3 * uNight) + E * .13) * uRain; vUv = position.xy + .5; if (p.y < 0.) vC *= 0.; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: `precision highp float; varying vec3 vC; varying vec2 vUv; void main(){ float a = smoothstep(0., .5, vUv.x) * smoothstep(1., .5, vUv.x) * smoothstep(0., .3, vUv.y) * smoothstep(1., .6, vUv.y); gl_FragColor = vec4(min(vC, vec3(.9)) * a, 1.); }` });
    this.mesh = new Mesh(quad(count, { aSeed: [a, 4] }), mat); this.mesh.frustumCulled = false; this.mesh.layers.set(1); this.mesh.renderOrder = 8;
  }
  update(rain: number, dist: number): void { this.mesh.visible = rain > 0.02; (this.mesh.geometry as InstancedBufferGeometry).instanceCount = Math.floor(this.n * Math.min(1, 0.25 + rain)); const s = Math.max(50, dist * 1.25); this.u.uBox.value.set(s, Math.max(34, dist * 0.5), s); this.u.uSize.value = Math.min(1.6, dist / 160); }
}

/** Looping steam puffs, tinted by whatever light they drift through. */
export class Steam {
  readonly mesh: Mesh; private geo: InstancedBufferGeometry;
  constructor(private puffs: number) {
    this.geo = quad(0, { aEmit: [new Float32Array(4), 4], aRand: [new Float32Array(4), 4] });
    const mat = new ShaderMaterial({ uniforms: shared, transparent: true, depthWrite: false, blending: NormalBlending, premultipliedAlpha: false,
      vertexShader: /* glsl */ `attribute vec4 aEmit, aRand; varying vec2 vUv; varying vec4 vC; varying float vR; varying vec3 vWP; ${COMMON}
        void main(){ float life = fract(uTime * (.11 + aRand.y * .05) + aRand.x); float rise = aRand.w; vec3 p = aEmit.xyz; p.y += rise * pow(life, .8); p.x += (sin(aRand.x * 40. + uTime * .3) * .35 - .9 * life) * life * aEmit.w; p.z += (cos(aRand.y * 40. + uTime * .27) * .35 + .4 * life) * life * aEmit.w; float s = aEmit.w * (.55 + life * 2.3); float an = aRand.z * 6.28 + life * (aRand.z - .5) * 2.; vec2 q = position.xy; q = vec2(q.x * cos(an) - q.y * sin(an), q.x * sin(an) + q.y * cos(an)) * s; vec4 mv = viewMatrix * vec4(p, 1.); mv.xy += q; vUv = uv; vR = aRand.z; vWP = p; vec3 E, D; lightField(p, E, D); float a = smoothstep(0., .12, life) * pow(1. - life, 1.5); vC = vec4(mix(vec3(.16,.17,.18), vec3(.035,.04,.05), uNight) + E * .16, a * .36); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `precision highp float; ${COMMON} varying vec2 vUv; varying vec4 vC; varying float vR; varying vec3 vWP; void main(){ vec2 q = vUv - .5; float r = length(q) * 2.; float n = vnoise(vUv * 3.4 + vR * 31. + uTime * .12) * .6 + vnoise(vUv * 8. + vR * 17. - uTime * .1) * .4; float a = smoothstep(1., .1, r + (n - .5) * .7) * (.45 + n * .8); if (a < .01) discard; gl_FragColor = vec4(applyFog(vC.rgb * (.75 + n * .5), vWP, vec3(0.)), a * vC.a); }` });
    this.mesh = new Mesh(this.geo, mat); this.mesh.frustumCulled = false; this.mesh.layers.set(1); this.mesh.renderOrder = 6;
  }
  set(list: { x: number; y: number; z: number; size: number; rise: number }[]): void {
    const n = list.length * this.puffs, a = new Float32Array(Math.max(4, n * 4)), b = new Float32Array(Math.max(4, n * 4)), r = new Rng(8);
    list.forEach((e, i) => { for (let k = 0; k < this.puffs; k++) { const o = (i * this.puffs + k) * 4; a.set([e.x, e.y, e.z, e.size], o); b.set([(k + r.next() * 0.6) / this.puffs, r.next(), r.next(), e.rise * r.range(0.8, 1.2)], o); } });
    this.geo.setAttribute('aEmit', new InstancedBufferAttribute(a, 4)); this.geo.setAttribute('aRand', new InstancedBufferAttribute(b, 4)); this.geo.instanceCount = n;
  }
}

/** Construction dust and gateway bursts from one fixed pool. */
export class Bursts {
  readonly mesh: Mesh; private a: InstancedBufferAttribute; private b: InstancedBufferAttribute; private c: InstancedBufferAttribute; private i = 0; private r = new Rng(3);
  constructor(private n = 220) {
    const geo = quad(n, { aP: [new Float32Array(n * 4).fill(-99), 4], aV: [new Float32Array(n * 4), 4], aK: [new Float32Array(n * 4), 4] }); this.a = geo.getAttribute('aP') as InstancedBufferAttribute; this.b = geo.getAttribute('aV') as InstancedBufferAttribute; this.c = geo.getAttribute('aK') as InstancedBufferAttribute; for (const q of [this.a, this.b, this.c]) q.setUsage(DynamicDrawUsage);
    this.mesh = new Mesh(geo, new ShaderMaterial({ uniforms: shared, transparent: true, depthWrite: false,
      vertexShader: `attribute vec4 aP, aV, aK; varying vec2 vUv; varying vec4 vC; ${COMMON} void main(){ float t = (uTime - aP.w) / aK.w; vUv = uv; if (t < 0. || t > 1.) { gl_Position = vec4(2.,2.,2.,1.); return; } float e = 1. - pow(1. - t, 2.2); vec3 p = aP.xyz + aV.xyz * e; vec4 mv = viewMatrix * vec4(p, 1.); mv.xy += position.xy * aV.w * (.5 + e * 1.6); vec3 E, D; lightField(p, E, D); vC = vec4(aK.rgb * (.25 + E * .4) + aK.rgb * step(1.5, aK.r + aK.g + aK.b) * .8, pow(1. - t, 1.4) * .4); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `precision highp float; ${COMMON} varying vec2 vUv; varying vec4 vC; void main(){ float r = length(vUv - .5) * 2.; float a = smoothstep(1., .0, r + (vnoise(vUv * 5. + vC.a * 9.) - .5) * .6); gl_FragColor = vec4(vC.rgb, a * vC.a); }` })); this.mesh.frustumCulled = false; this.mesh.layers.set(1); this.mesh.renderOrder = 7;
  }
  emit(x: number, y: number, z: number, w: number, d: number, t: number, color: [number, number, number], count = 26, up = 1.5): void {
    for (let k = 0; k < count; k++) { const i = this.i++ % this.n, side = this.r.next() * 4, u = this.r.range(-0.5, 0.5), px = side < 1 ? -0.5 : side < 2 ? 0.5 : u, pz = side < 1 || (side >= 1 && side < 2) ? u : side < 3 ? -0.5 : 0.5; this.a.setXYZW(i, x + px * w, y, z + pz * d, t + this.r.next() * 0.15); this.b.setXYZW(i, px * 5 + this.r.range(-1, 1), up * this.r.range(0.5, 1.6), pz * 5 + this.r.range(-1, 1), this.r.range(1.4, 3.4)); this.c.setXYZW(i, ...color, this.r.range(0.9, 1.9)); } this.a.needsUpdate = this.b.needsUpdate = this.c.needsUpdate = true;
  }
}
