import { AmbientLight, BackSide, Color, DirectionalLight, HemisphereLight, type IUniform, Mesh, MeshBasicMaterial, PMREMGenerator, PlaneGeometry, Scene, ShaderMaterial, SphereGeometry, type Texture, Vector3, type WebGLRenderer } from 'three';
import { clamp, damp, lerp } from '../core/rng';
import { Clock } from '../sim/clock';
import type { Weather } from '../sim/weather';
import { COMMON, G } from './shared';

interface Key { h: number; top: number; low: number; fog: number; sun: number; si: number; amb: number; ai: number }
/** Hour-by-hour grade. Night is the reference look; daylight stays overcast and industrial. */
const KEYS: Key[] = [
  { h: 0, top: 0x05080f, low: 0x141c2a, fog: 0x0c131d, sun: 0x9fbce6, si: 1.7, amb: 0x566c8c, ai: 2.15 },
  { h: 4.2, top: 0x070b14, low: 0x1a2536, fog: 0x101926, sun: 0x8fb4e8, si: 1.7, amb: 0x5a7090, ai: 2.15 },
  { h: 5.8, top: 0x1d2a40, low: 0x5a5468, fog: 0x39404f, sun: 0xffb08a, si: 1.6, amb: 0x66789a, ai: 1.9 },
  { h: 7.6, top: 0x52657c, low: 0xa99a90, fog: 0x7f8389, sun: 0xffd2a4, si: 4.6, amb: 0x9fb0c4, ai: 3.0 },
  { h: 12, top: 0x6d8197, low: 0xa6b0b8, fog: 0x929da6, sun: 0xfff0dc, si: 6, amb: 0xafbecc, ai: 3.6 },
  { h: 16, top: 0x64768b, low: 0xb3a898, fog: 0x8f9294, sun: 0xffdcb0, si: 5.8, amb: 0xa8b4c2, ai: 3.2 },
  { h: 17.6, top: 0x46506a, low: 0xc98a5c, fog: 0x8a6c5c, sun: 0xff9c52, si: 5.2, amb: 0x8a88a0, ai: 2.2 },
  { h: 18.7, top: 0x1c2440, low: 0x8a4a46, fog: 0x43363f, sun: 0xff6a3c, si: 2.4, amb: 0x666c8c, ai: 2.1 },
  { h: 20, top: 0x090e1a, low: 0x222a40, fog: 0x141b29, sun: 0x8fa8e0, si: 1.6, amb: 0x586e90, ai: 2.1 },
  { h: 24, top: 0x05080f, low: 0x141c2a, fog: 0x0c131d, sun: 0x9fbce6, si: 1.7, amb: 0x566c8c, ai: 2.15 },
];
const A = new Color(), B = new Color();
const mix = (out: Color, a: number, b: number, t: number): Color => out.copy(A.setHex(a)).lerp(B.setHex(b), t);

/** Sky, sun or moon, fog, wetness and lightning. Writes the shared uniforms every frame. */
export class Atmosphere {
  readonly sun = new DirectionalLight(0xffffff, 1); private hemi = new HemisphereLight(0x33465f, 0x14100c, 1); private amb = new AmbientLight(0x222a35, 0.12);
  private flash = 0; private strikes = 0; private second = 0; private snap = new Vector3(1e9, 0, 0); private lastSun = new Vector3(); shadowsDirty = true; /** 0..1 extra fill while building, so unlit ground stays readable. */ workLight = 0; private fill = 0; readonly sky: Mesh; private uCloud = { value: 0.8 }; private uSunDir = { value: new Vector3(0, 1, 0) }; private uSunCol = { value: new Color() };

  constructor(private scene: Scene, r: WebGLRenderer, shadowSize: number) {
    scene.add(this.sun, this.sun.target, this.hemi, this.amb); this.sun.castShadow = shadowSize > 0; const s = this.sun.shadow; s.mapSize.set(shadowSize || 512, shadowSize || 512); s.bias = -0.0006; s.normalBias = 0.25; s.camera.near = 10; s.camera.far = 420; s.radius = 3;
    scene.environment = this.makeEnv(r); scene.background = new Color(0x05080f);
    const skyU: Record<string, IUniform> = { ...(G as unknown as Record<string, IUniform>), uCloud: this.uCloud, uSunDir: this.uSunDir, uSunCol: this.uSunCol };
    this.sky = new Mesh(new SphereGeometry(900, 32, 20), new ShaderMaterial({ side: BackSide, depthWrite: false, uniforms: skyU, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); gl_Position = p.xyww; }',
      fragmentShader: /* glsl */ `precision highp float; ${COMMON} uniform float uCloud; uniform vec3 uSunDir, uSunCol; varying vec3 vD;
        float fbm(vec2 p){ float a = 0., w = .5; for (int i = 0; i < 5; i++) { a += vnoise(p) * w; p = p * 2.03 + 11.7; w *= .5; } return a; }
        void main(){ vec3 d = normalize(vD); float h = max(d.y, 0.); vec3 c = mix(uSkyLow, uSkyTop, pow(clamp(h * 1.6, 0., 1.), .6)); vec2 q = d.xz / (d.y + .16) * 1.4; float n = fbm(q + uTime * .006), n2 = fbm(q * 2.1 - uTime * .011 + n); float cl = smoothstep(.72 - uCloud * .5, .95 - uCloud * .35, n * .7 + n2 * .45); vec3 under = mix(uSkyLow * 1.15, uSkyTop * 1.4, h) + vec3(.030,.018,.012) * uNight * (1. - h) * (.5 + n2); c = mix(c, under * (.55 + n2 * .8), cl * .9);
          float st = step(.9985, h21(floor(d.xz / (d.y + .3) * 260.))) * uNight * (1. - cl) * smoothstep(.05, .4, h); c += st * vec3(.6,.7,.9) * (.6 + .4 * sin(uTime * 3. + d.x * 900.)); float s = max(dot(d, uSunDir), 0.); c += uSunCol * (pow(s, 900.) * 3. + pow(s, 24.) * .06) * (1. - cl * .85); c += uFlash * vec3(.35,.42,.6) * (.3 + cl * n2); c = mix(c, uFogColor, smoothstep(.12, -.02, d.y)); gl_FragColor = vec4(c, 1.); }` }));
    this.sky.frustumCulled = false; this.sky.renderOrder = -10; this.sky.layers.set(1); scene.add(this.sky);
  }

  /** Small stage of lit panels, prefiltered so chrome and glass have something urban to reflect. */
  private makeEnv(r: WebGLRenderer): Texture {
    const s = new Scene(); s.background = new Color(0x05070b); const panel = (x: number, y: number, z: number, w: number, h: number, c: number, k: number): void => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(k) })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    panel(0, 9, 2, 14, 14, 0x6f8fb5, 0.45); panel(-10, 1, -4, 3, 7, 0x9fdcff, 3.5); panel(9, 1.5, -6, 5, 2.4, 0xff8a40, 3.5); panel(6, 0.5, 9, 7, 1.6, 0xffb060, 3); panel(-8, 0.5, 8, 5, 1.2, 0xff3a28, 3); panel(11, 2, 3, 1, 5, 0xff3da6, 3); panel(-11, 3, 3, 5, 1, 0xffd9a0, 2.4); panel(0, -8, 0, 30, 30, 0x20242c, 0.5);
    const g = new PMREMGenerator(r), t = g.fromScene(s, 0.03).texture; g.dispose(); return t;
  }

  strike(): void { this.flash = 1; this.second = 0.16; }

  update(hour: number, w: Weather, dt: number, t: number, focus: Vector3, dist: number, reducedFlash: boolean): void {
    let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1]!.h <= hour) i++; const a = KEYS[i]!, b = KEYS[i + 1]!, k = clamp((hour - a.h) / (b.h - a.h), 0, 1), night = Clock.nightAt(hour), cloud = w.cloud;
    G.uTime.value = t; G.uWork.value = this.fill; G.uNight.value = night; G.uWet.value = w.wet; G.uRain.value = w.rain; this.uCloud.value = cloud;
    mix(G.uSkyTop.value, a.top, b.top, k); mix(G.uSkyLow.value, a.low, b.low, k); mix(G.uFogColor.value, a.fog, b.fog, k); G.uFogDensity.value = 0.0011 + 0.0034 * w.fog; G.uFogStart.value = Math.max(70, dist * 1.02); G.uLFGain.value = lerp(0.35, 1, night);
    if (w.strikes !== this.strikes) { if (w.strikes > this.strikes) this.strike(); this.strikes = w.strikes; } if (this.second > 0 && (this.second -= dt) <= 0) this.flash = Math.max(this.flash, 0.75); this.flash = damp(this.flash, 0, 7, dt); G.uFlash.value = this.flash * (reducedFlash ? 0.15 : 1);
    const day = hour > 5.4 && hour < 18.9, p = day ? (hour - 5.4) / 13.5 : 0, az = p * Math.PI, el = Math.max(0.16, Math.sin(p * Math.PI)); const d = day ? new Vector3(Math.cos(az) * 1.1, el * 1.15, 0.45 + 0.25 * el) : new Vector3(0.55, 0.95, -0.42); d.normalize();
    mix(this.sun.color, a.sun, b.sun, k); const base = lerp(a.si, b.si, k); this.sun.intensity = base * lerp(1, 0.42, cloud) + this.flash * (reducedFlash ? 0.4 : 5); mix(this.hemi.color, a.amb, b.amb, k); this.hemi.groundColor.copy(this.hemi.color).multiplyScalar(0.35); this.fill = damp(this.fill, this.workLight * night, 5, dt); this.hemi.intensity = lerp(a.ai, b.ai, k) * (1 + this.fill * 1.3) * lerp(0.9, 1.1, cloud) + this.flash * (reducedFlash ? 0.05 : 0.7); this.scene.environmentIntensity = lerp(1.6, 0.8, night); (this.scene.background as Color).copy(G.uSkyTop.value); this.uSunDir.value.copy(d); this.uSunCol.value.copy(this.sun.color).multiplyScalar(day ? 1 : 0.35);
    // Shadow frustum follows the view and snaps so edges do not crawl.
    const span = clamp(dist * 0.62, 45, 190), sn = span / 24, x = Math.round(focus.x / sn) * sn, z = Math.round(focus.z / sn) * sn; if (Math.abs(this.snap.x - x) + Math.abs(this.snap.z - z) + Math.abs(this.snap.y - span) > span * 0.03 || this.lastSun.distanceToSquared(d) > 0.00004) {
      this.snap.set(x, span, z); this.lastSun.copy(d); this.sun.target.position.set(x, 0, z); this.sun.position.set(x, 0, z).addScaledVector(d, 220); const c = this.sun.shadow.camera; c.left = c.bottom = -span; c.right = c.top = span; c.updateProjectionMatrix(); this.sun.target.updateMatrixWorld(); this.shadowsDirty = true; }
  }
}
