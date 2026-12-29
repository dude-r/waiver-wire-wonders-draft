import { AddEquation, Color, CustomBlending, DynamicDrawUsage, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Mesh, OneFactor, OrthographicCamera, PlaneGeometry, RGBAFormat, Scene, ShaderMaterial, WebGLRenderTarget, type WebGLRenderer } from 'three';
import { Clock } from '../sim/clock';
import { G } from './shared';

export interface WorldLight { x: number; y: number; z: number; color: number; power: number; radius: number; glow: number }

const X0 = -24, Z0 = -88, W = 368, H = 304;
const HEIGHTS = [0.4, 5.5, 12, 24];

/**
 * Unlimited local lights at constant shading cost.
 * Each light is splatted additively into four horizontal slices of a shared irradiance atlas, with a second
 * target accumulating direction. Materials then need four texture reads however many lights exist.
 */
export class LightField {
  readonly target: WebGLRenderTarget;
  private scene = new Scene(); private cam = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private geo = new InstancedBufferGeometry(); private capacity = 0;
  private aPos!: InstancedBufferAttribute; private aCol!: InstancedBufferAttribute;
  private lights: WorldLight[] = []; private moving: WorldLight[] = [];
  private lastNight = -1; dirty = true; private c = new Color();
  count = 0;

  constructor(texel: number) {
    const w = Math.round(W / texel) * 2, h = Math.round(H / texel) * 2;
    this.target = new WebGLRenderTarget(w, h, { count: 2, type: HalfFloatType, format: RGBAFormat, minFilter: LinearFilter, magFilter: LinearFilter, depthBuffer: false, generateMipmaps: false });
    G.uLF0.value = this.target.textures[0]!; G.uLF1.value = this.target.textures[1]!; G.uLFRect.value.set(X0, Z0, 1 / W, 1 / H);
    const plane = new PlaneGeometry(2, 2); this.geo.index = plane.index; this.geo.setAttribute('position', plane.getAttribute('position'));
    const mat = new ShaderMaterial({
      glslVersion: '300 es', depthTest: false, depthWrite: false, transparent: true, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneFactor, blendSrcAlpha: OneFactor, blendDstAlpha: OneFactor,
      vertexShader: /* glsl */ `in vec4 aPos; in vec4 aCol; out vec3 vP; flat out vec4 vL; flat out vec3 vC; out vec2 vUv;
        const float HS[4] = float[4](${HEIGHTS.map((v) => v.toFixed(1)).join(',')});
        void main(){ int s = gl_InstanceID & 3; float y = HS[s], r = aPos.w; float dy = abs(y - aPos.y); float rr = sqrt(max(r * r - dy * dy, 0.)); vec2 wp = aPos.xz + position.xy * rr; vP = vec3(wp.x, y, wp.y); vL = aPos; vC = aCol.rgb; vUv = (wp - vec2(${X0.toFixed(1)}, ${Z0.toFixed(1)})) / vec2(${W.toFixed(1)}, ${H.toFixed(1)}); vec2 cell = vec2(float(s & 1), float(s >> 1)); vec2 a = (vUv + cell) * .5; gl_Position = vec4(a * 2. - 1., 0., 1.); if (rr <= 0.) gl_Position = vec4(2., 2., 2., 1.); }`,
      fragmentShader: /* glsl */ `precision highp float; in vec3 vP; flat in vec4 vL; flat in vec3 vC; in vec2 vUv; layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
        void main(){ if (vUv.x < 0. || vUv.y < 0. || vUv.x > 1. || vUv.y > 1.) discard; vec3 d = vL.xyz - vP; float d2 = dot(d, d), q = d2 / (vL.w * vL.w); float w = max(0., 1. - q * q); w *= w; vec3 e = vC * w / (1. + d2 * .22); float l = dot(e, vec3(.2126,.7152,.0722)); o0 = vec4(e, l); o1 = vec4(l * d / sqrt(d2 + .4), 0.); }`,
    });
    const mesh = new Mesh(this.geo, mat); mesh.frustumCulled = false; this.scene.add(mesh); this.grow(1024);
  }

  private grow(n: number): void {
    this.capacity = n; this.aPos = new InstancedBufferAttribute(new Float32Array(n * 4), 4, false, 4); this.aCol = new InstancedBufferAttribute(new Float32Array(n * 4), 4, false, 4);
    this.aPos.setUsage(DynamicDrawUsage); this.aCol.setUsage(DynamicDrawUsage); this.geo.setAttribute('aPos', this.aPos); this.geo.setAttribute('aCol', this.aCol);
  }
  setStatic(lights: WorldLight[]): void { this.lights = lights; this.dirty = true; }
  setMoving(lights: WorldLight[]): void { this.moving = lights; }

  static factor(glow: number, night: number, t: number, x: number): number {
    const n = 0.03 + 0.97 * night;
    return glow === 0 ? 1 : glow === 2 ? n * (0.75 + 0.25 * Math.sin(t * 13 + x) * Math.sin(t * 7.3)) : glow === 4 ? n * (0.65 + 0.35 * Math.sin(t * 2.1 + x * 0.3)) : n;
  }

  render(r: WebGLRenderer, visualHour: number, t: number, force = false): void {
    const night = Clock.nightAt(visualHour); if (!force && !this.dirty && !this.moving.length && Math.abs(night - this.lastNight) < 0.004) return;
    this.lastNight = night; this.dirty = false; const n = this.lights.length + this.moving.length; if (n > this.capacity) this.grow(Math.ceil(n * 1.4)); let k = 0;
    const put = (l: WorldLight): void => { const f = l.power * LightField.factor(l.glow, night, t, l.x); if (f < 0.02) return; this.c.setHex(l.color); this.aPos.setXYZW(k, l.x, l.y, l.z, l.radius); this.aCol.setXYZW(k, this.c.r * f, this.c.g * f, this.c.b * f, 0); k++; };
    for (const l of this.lights) put(l); for (const l of this.moving) put(l);
    this.count = k; this.aPos.needsUpdate = this.aCol.needsUpdate = true; this.geo.instanceCount = k * 4;
    const old = r.getRenderTarget(), auto = r.autoClear, cc = r.getClearColor(new Color()), ca = r.getClearAlpha(); r.setRenderTarget(this.target); r.setClearColor(0, 0); r.autoClear = true; r.render(this.scene, this.cam); r.setRenderTarget(old); r.setClearColor(cc, ca); r.autoClear = auto;
  }
}
