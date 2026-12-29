import { ClampToEdgeWrapping, Color, DataTexture, type IUniform, LinearFilter, Matrix4, Mesh, MeshStandardMaterial, NearestFilter, PlaneGeometry, RGBAFormat, UnsignedByteType } from 'three';
import { CELLS, GRID_H, GRID_W, PARCEL, cellIndex } from '../core/constants';
import { type World, isRailPillar } from '../world/world';
import { patchStandard } from './materials';
import { G } from './shared';

export const enum Mark { None = 0, Ok = 1, Bad = 2, Select = 3, Warn = 4 }

const HEAD = /* glsl */ `
uniform sampler2DArray uDetail; uniform sampler2D uCells, uOverlay, uReflMap; uniform mat4 uReflMat; uniform float uReflOn, uGrid, uOverlayOn, uParcel; uniform vec2 uRes;
vec4 cellAt(ivec2 c){ if (c.x < 0 || c.y < 0 || c.x >= ${GRID_W} || c.y >= ${GRID_H}) return vec4(0.); return texelFetch(uCells, c, 0); }
float typeOf(vec4 c){ return floor(c.r * 255. + .5); }
bool isPath(vec4 c){ float t = typeOf(c); return t > .5 && t < 3.5; }
float flag(vec4 c, float b){ return mod(floor(c.g * 255. + .5) / b, 2.) >= 1. ? 1. : 0.; }
vec3 ramp(float v){ return v < .33 ? mix(vec3(.02,.10,.18), vec3(.05,.45,.62), v / .33) : v < .66 ? mix(vec3(.05,.45,.62), vec3(1.,.62,.18), (v - .33) / .33) : mix(vec3(1.,.62,.18), vec3(1.,.16,.12), (v - .66) / .34); }
vec2 ripples(vec2 p){ vec2 n = vec2(0.); for (int k = 0; k < 2; k++) { vec2 q = p * (1.5 + float(k) * .9) + float(k) * 13.7; vec2 id = floor(q); vec2 o = h22(id); float t = fract(uTime * (.9 + o.x * .5) + o.y); vec2 d = fract(q) - .5 - (o - .5) * .5; float r = length(d), w = r - t * .42; float a = sin(w * 46.) * smoothstep(.09, 0., abs(w)) * (1. - t); n += d / max(r, .01) * a; } return n; }
`;

const SURFACE = /* glsl */ `
{
  vec2 gp = vWP.xz / 4.; ivec2 ci = ivec2(floor(gp)); vec2 fc = fract(gp) * 4.; vec4 cd = cellAt(ci); float type = typeOf(cd); bool path = isPath(cd); bool inside = vWP.x > 0. && vWP.z > 0. && vWP.x < ${(GRID_W * 4).toFixed(1)} && vWP.z < ${(GRID_H * 4).toFixed(1)};
  vec4 nE = cellAt(ci + ivec2(1,0)), nW = cellAt(ci - ivec2(1,0)), nS = cellAt(ci + ivec2(0,1)), nN = cellAt(ci - ivec2(0,1));
  vec4 de = vec4(4. - fc.x, fc.x, 4. - fc.y, fc.y); // E W S N distances to the cell edge
  float layer = 8., sc = 4.; vec3 base = vec3(.030,.031,.034); float rgh = .82; float pud = .55; vec2 tuv = vWP.xz;
  if (type > .5 && type < 1.5) { layer = 3.; base = vec3(.118,.113,.106); rgh = .5; pud = .44; }
  else if (type > 1.5 && type < 2.5) { layer = 8.; base = vec3(.070,.068,.070); rgh = .5; pud = .72; }
  else if (type > 2.5 && type < 3.5) { layer = 11.; sc = 6.; base = vec3(.066,.066,.069); rgh = .36; pud = .48; }
  else if (type > 3.5) { layer = 10.; sc = 2.6; base = vec3(.030,.052,.024); rgh = .95; pud = .12; }
  else if (inside) { bool own = flag(cd, 1.) > .5; base = own ? vec3(.060,.055,.050) : vec3(.040,.041,.045); rgh = .88; pud = own ? .5 : .4; }
  vec4 dt = texture(uDetail, vec3(tuv / sc, layer)); vec4 mac = texture(uDetail, vec3(tuv / 37., 0.)); vec4 mac2 = texture(uDetail, vec3(tuv.yx / 13.7, 6.));
  vec3 col = base * dt.r * 1.417 * (.62 + mac.r * .55); float ro = clamp(rgh + (dt.g - .5) * .8, .05, 1.); vec2 nxy = (dt.ba * 2. - 1.) * (type > 3.5 ? 1.2 : .7);
  if (type > 3.5) { col *= .6 + .8 * vnoise(vWP.xz * 1.7); col = mix(col, col * vec3(1.5,1.1,.6), smoothstep(.55,.9,vnoise(vWP.xz * .21))); }
  if (type < .5 && inside) { // Vacant lot: compacted rubble, old foundations, weeds.
    float rub = vnoise(vWP.xz * 2.6) * .6 + vnoise(vWP.xz * 7.) * .4; col *= .65 + rub * .75; col = mix(col, vec3(.02,.032,.016), smoothstep(.70,.85,vnoise(vWP.xz * .33 + 7.)) * .6); vec2 slab = abs(fract(vWP.xz / vec2(16., 12.) + .13) - .5); col *= 1. - .35 * step(.485, max(slab.x, slab.y)); }
  if (type > 2.5 && type < 3.5) { // Plaza: banded inlay every two cells, fine brass joints.
    vec2 b = abs(fract(vWP.xz / 8.) - .5) * 8.; float band = step(3.55, max(b.x, b.y)); col = mix(col, col * 1.75, band); float dia = abs(b.x + b.y - 3.9); col = mix(col, col * 1.5, step(dia, .16)); col = mix(col, vec3(.20,.13,.05), smoothstep(.05,.02,abs(max(b.x,b.y) - 3.55)) * .8); }
  if (type > 1.5 && type < 2.5) { float c0 = abs(fc.x - 2.); if (isPath(nN) && isPath(nS) && !isPath(nE) && !isPath(nW)) { col *= 1. - .5 * smoothstep(.16, .1, c0); ro -= .2 * smoothstep(.5, .1, c0); } }
  float ao = 1.;
  if (inside) {
    vec4 occ = vec4(flag(nE, 2.), flag(nW, 2.), flag(nS, 2.), flag(nN, 2.)); vec4 s = mix(vec4(1.), smoothstep(vec4(-.4), vec4(2.4), de), occ); ao = min(min(s.x, s.y), min(s.z, s.w)); ao = mix(.42, 1., ao); if (flag(cd, 2.) > .5) ao *= .5; if (flag(cd, 4.) > .5) ao *= .55;
    if (path) { vec4 np = vec4(isPath(nE), isPath(nW), isPath(nS), isPath(nN)); vec4 e4 = mix(de, vec4(9.), np); float ed = min(min(e4.x, e4.y), min(e4.z, e4.w)); // kerb and gutter
      float jt = fract((e4.x < 8. || e4.y < 8. ? vWP.z : vWP.x) / 1.); float kerb = smoothstep(.34, .31, ed); col = mix(col, vec3(.15,.145,.135) * (.75 + .35 * mac.r) * (1. - .5 * step(jt, .03)), kerb); ro = mix(ro, .6, kerb); float gut = smoothstep(.62, .5, ed) * (1. - kerb); col *= 1. - .6 * gut; ro = mix(ro, .16, gut * uWet); nxy *= 1. - kerb * .5; pud = mix(pud, 1., gut); pud *= 1. - kerb * .9;
      if (type < 3.5 && mod(float(ci.x + ci.y), 2.) < .5) { vec2 al = e4.x < .6 || e4.y < .6 ? vec2(abs(fc.y - 2.), ed) : vec2(abs(fc.x - 2.), ed); if (ed < .6) { float lamp = smoothstep(.30, .26, al.x) * smoothstep(.055, .03, abs(al.y - .17)); sEmit += vec3(1., .62, .28) * lamp * uNight * 2.6; } }
      vec4 nt = vec4(typeOf(nE), typeOf(nW), typeOf(nS), typeOf(nN)); vec4 dif = step(.5, abs(nt - type)) * np; vec4 e5 = mix(vec4(9.), de, dif); float jd = min(min(e5.x, e5.y), min(e5.z, e5.w)); col = mix(col, vec3(.13,.125,.115), smoothstep(.14,.11,jd)); }
  } else { // Surrounding streets.
    vec2 o = max(vec2(-vWP.x, -vWP.z), vec2(vWP.x - ${(GRID_W * 4).toFixed(1)}, vWP.z - ${(GRID_H * 4).toFixed(1)})); float d = max(o.x, o.y), along = o.x > o.y ? vWP.z : vWP.x; bool north = vWP.z < 0. && vWP.x > 0. && vWP.x < 320.;
    if (north || d < 3.2) { vec4 pv = texture(uDetail, vec3(tuv / 4., 3.)); col = vec3(.075,.072,.068) * pv.r * 1.4 * (.7 + mac.r * .4); ro = .5 + (pv.g - .5) * .6; nxy = pv.ba * 2. - 1.; if (!north && d > 2.9) col = vec3(.13); } else if (d < 17.) { float ln = d - 10.; col *= 1.1; if (abs(abs(ln) - .16) < .05) col = vec3(.20,.13,.03); if (abs(abs(ln) - 3.6) < .06 && fract(along / 9.) < .4) col = vec3(.18); }
  }
  // Water: broad noise decides where puddles sit, fine detail breaks the edges.
  float wn1 = vnoise(vWP.xz * .19 + 3.) * .42 + vnoise(vWP.xz * .71) * .28 + vnoise(vWP.xz * 2.3) * .13 + mac2.g * .32; float puddle = smoothstep(.98 - pud * .72, 1.20 - pud * .72, wn1 + uWet * .28 - .14) * smoothstep(.2, .7, uWet); float damp = uWet * (type > 3.5 ? .3 : 1.);
  col *= mix(1., .55, damp); ro = mix(ro, ro * .55 + .05, damp); ro = mix(ro, .035, puddle); nxy *= mix(1., .08, puddle) * mix(1., .42, damp); vec2 rip = uRain > .03 ? ripples(vWP.xz) * uRain * (.12 + .5 * puddle) * smoothstep(260., 90., length(vWP - cameraPosition)) : vec2(0.); nxy += rip;
  wn = normalize(vec3(nxy.x, 2.1, nxy.y)); col *= ao; if (inside) sEmit += col * vec3(.62, .68, .82) * uNight * (path ? .34 : flag(cd, 1.) > .5 ? .26 : .12); diffuseColor.rgb = col; sRough = ro; sMetal = 0.;
  if (uReflOn > .5) {
    vec4 pr = uReflMat * vec4(vWP, 1.); vec2 ruv = pr.xy / pr.w + wn.xz * vec2(.05, .09); float sp = mix(.0012, .062, smoothstep(.03, .6, ro)), lod = mix(0., 4.6, smoothstep(.03, .55, ro)); vec3 acc = vec3(0.); float ws = 0.;
    for (int i = -3; i <= 3; i++) { float x = float(i) / 3., w = exp(-x * x * 1.8); vec2 uvv = clamp(ruv + vec2(sin(float(i) * 2.4) * sp * .10, x * sp), .002, .998); acc += min(textureLod(uReflMap, uvv, lod + .5).rgb, vec3(3.6)) * w; ws += w; }
    vec3 V = normalize(cameraPosition - vWP); float fr = pow(1. - max(V.y, 0.), 3.); float k = mix(.035, .33, damp) * (1. - smoothstep(.5, 1., ro)) ; k = mix(k, .56, puddle); k = clamp(k * (.75 + fr * 1.6), 0., .95) * mix(.55, 1., ao);
    sEmit += acc / ws * k; diffuseColor.rgb *= 1. - k * .5;
  } else { vec3 V = normalize(vWP - cameraPosition), R = reflect(V, wn), E, D; lightField(vWP + R * 3.5, E, D); vec3 E2; lightField(vWP + R * 9., E2, D); float k = mix(.02, .10, damp); k = mix(k, .17, puddle); sEmit += (E * .6 + E2 * .6) * k; }
  if (uOverlayOn > .5 && inside) { vec2 ouv = vWP.xz / vec2(${(GRID_W * 4).toFixed(1)}, ${(GRID_H * 4).toFixed(1)}); float v = texture2D(uOverlay, ouv).r; float m = texture2D(uOverlay, ouv).g; vec3 oc = ramp(clamp(v, 0., 1.)); diffuseColor.rgb = mix(diffuseColor.rgb, oc * .16, m * .8); sEmit = mix(sEmit * .4, oc * .2, m * .85); }
  if (inside && uGrid > .01) { vec2 g2 = min(fc, 4. - fc); float fw = max(length(vec2(dFdx(vWP.x), dFdy(vWP.x))), length(vec2(dFdx(vWP.z), dFdy(vWP.z)))); float gl = (1. - smoothstep(.03, .03 + max(fw * 1.3, .02), min(g2.x, g2.y))) * smoothstep(.55, .12, fw); float own = flag(cd, 1.); sEmit += vec3(.30,.55,.68) * gl * uGrid * (own > .5 ? .30 : .0);
    vec2 pf = abs(fract(vWP.xz / ${(PARCEL * 4).toFixed(1)} + .5) - .5) * ${(PARCEL * 4).toFixed(1)}; float pl = (1. - smoothstep(.12, .12 + max(fw * 1.2, .1), min(pf.x, pf.y))); sEmit += mix(vec3(.10,.14,.18), vec3(.55,.36,.14), own) * pl * uGrid * 1.1;
    float pid = floor(vWP.z / 64.) * 5. + floor(vWP.x / 64.); if (abs(pid - uParcel) < .5) { float dg = smoothstep(.55, .45, abs(fract((vWP.x + vWP.z) / 5.) - .5) * 2.); sEmit += vec3(.9,.55,.2) * (.05 + .10 * dg); } }
  float mk = floor(cd.b * 255. + .5); if (mk > .5) { vec2 g3 = min(fc, 4. - fc); float bd = smoothstep(.2, .08, min(g3.x, g3.y)); vec3 mc = mk < 1.5 ? vec3(.12,.75,.85) : mk < 2.5 ? vec3(1.,.16,.10) : mk < 3.5 ? vec3(1.,.72,.35) : vec3(1.,.55,.1); sEmit += mc * (.16 + .5 * bd); }
}
`;

/** One continuous street surface. Every paving type, puddle, overlay and grid line is resolved in the shader. */
export class Ground {
  readonly mesh: Mesh; readonly material: MeshStandardMaterial;
  readonly uniforms = { uCells: { value: null as unknown }, uOverlay: { value: null as unknown }, uOverlayOn: { value: 0 }, uGrid: { value: 0 }, uParcel: { value: -1 }, uReflMat: { value: new Matrix4() } };
  private data = new Uint8Array(CELLS * 4); private tex: DataTexture; readonly overlay = new Uint8Array(CELLS * 4); private otex: DataTexture; private marks: number[] = [];

  constructor() {
    const mk = (d: Uint8Array<ArrayBuffer>, linear: boolean): DataTexture => { const t = new DataTexture(d, GRID_W, GRID_H, RGBAFormat, UnsignedByteType); t.magFilter = t.minFilter = linear ? LinearFilter : NearestFilter; t.wrapS = t.wrapT = ClampToEdgeWrapping; t.generateMipmaps = false; t.needsUpdate = true; return t; };
    this.tex = mk(this.data, false); this.otex = mk(this.overlay, true); this.uniforms.uCells.value = this.tex; this.uniforms.uOverlay.value = this.otex;
    this.material = patchStandard(new MeshStandardMaterial({ color: new Color(1, 1, 1), roughness: 1, metalness: 0 }), { ground: true, extra: this.uniforms as unknown as Record<string, IUniform> }, { fragHead: HEAD, surface: SURFACE });
    const geo = new PlaneGeometry(1500, 1500, 1, 1); geo.rotateX(-Math.PI / 2); this.mesh = new Mesh(geo, this.material); this.mesh.position.set(160, 0, 96); this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.mesh.layers.set(1); G.uReflOn.value = 0;
  }
  sync(w: World): void {
    for (let z = 0; z < GRID_H; z++) for (let x = 0; x < GRID_W; x++) { const i = cellIndex(x, z), e = w.entityAt(x, z); this.data[i * 4] = w.path[i]!; this.data[i * 4 + 1] = (w.ownsCell(x, z) ? 1 : 0) | (e && w.blocksGround(e) && e.def !== 'maple' ? 2 : 0) | (w.deck[i] ? 4 : 0) | (isRailPillar(x, z) ? 8 : 0); }
    this.tex.needsUpdate = true;
  }
  /** Highlight cells for construction feedback. Replaces the previous set. */
  mark(cells: { i: number; m: Mark }[]): void { if (!cells.length && !this.marks.length) return; for (const i of this.marks) this.data[i * 4 + 2] = 0; this.marks = cells.map((c) => c.i); for (const c of cells) this.data[c.i * 4 + 2] = c.m; this.tex.needsUpdate = true; }
  setOverlay(values: Float32Array | null): void { this.uniforms.uOverlayOn.value = values ? 1 : 0; if (!values) return; for (let i = 0; i < CELLS; i++) { const v = values[i]!; this.overlay[i * 4] = Math.round(Math.min(1, Math.max(0, v)) * 255); this.overlay[i * 4 + 1] = v >= 0 ? 255 : 0; } this.otex.needsUpdate = true; }
}
