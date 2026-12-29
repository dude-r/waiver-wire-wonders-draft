import { AdditiveBlending, CustomBlending, DoubleSide, type IUniform, MeshStandardMaterial, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, type WebGLProgramParametersWithUniforms } from 'three';
import { COMMON, CUTAWAY, G } from './shared';

const shared = G as unknown as Record<string, IUniform>;

/** Metres covered by one repeat of each texture layer. Order follows the Layer enum. */
const SCALES = 'float[12](4., 8., 2.6, 4., 2.4, 2., 8., 3.2, 4., 1.2, 1.6, 6.)';

const LIT = /* glsl */ `
  { // Local lights from the light field.
    vec3 E, D; lightField(vWP + vWNg * .35, E, D); float l0 = lum(E) + 1e-4, dl = length(D), dirn = clamp(dl / l0, 0., 1.); vec3 L = dl > 1e-5 ? D / dl : vec3(0.,1.,0.);
    float ndl = max(dot(wn, L), 0.); float k = mix(.62, ndl * 1.25 + .1, dirn * .9);
    vec3 V = normalize(cameraPosition - vWP); vec3 H = normalize(L + V); float a = max(material.roughness, .08); a *= a; float nh = max(dot(wn, H), 0.); float d0 = nh * nh * (a * a - 1.) + 1.; float Dg = a * a / (3.1416 * d0 * d0);
    float fr = pow(clamp(1. - dot(wn, V), 0., 1.), 5.); vec3 F = material.specularColorBlended + (1. - material.specularColorBlended) * fr * (1. - material.roughness) * .8;
    reflectedLight.indirectDiffuse += E * k * material.diffuseContribution * .55;
    reflectedLight.indirectSpecular += E * F * min(Dg, 12.) * ndl * .22 * dirn;
    // Smooth surfaces pick up the glow a few metres along the mirror direction.
    vec3 R = reflect(-V, wn), E2, D2; lightField(vWP + R * mix(7., 2., material.roughness) , E2, D2); float gl = 1. - material.roughness, str = .12 + 2.4 * pow(vnoise(vec2(R.x * 2.6 + R.z * 3.4 + vWP.x * .12, R.y * 8.)), 2.5); reflectedLight.indirectSpecular += E2 * F * gl * gl * mix(.7, str, gl * gl);
    PEOPLE
    vLF = E;
  }
`;

export interface UberOptions { cut?: boolean; people?: boolean; ground?: boolean; extra?: Record<string, IUniform> }

/** Standard PBR shading extended with array textures, light field, wetness and custom fog. */
export function patchStandard(m: MeshStandardMaterial, o: UberOptions, hooks: { vertHead?: string; vertBegin?: string; vertNormal?: string; fragHead?: string; surface: string }): MeshStandardMaterial {
  m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms) => {
    Object.assign(s.uniforms, shared, o.extra ?? {});
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWP; varying vec3 vWNg;\n${hooks.vertHead ?? ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${hooks.vertNormal ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${hooks.vertBegin ?? ''}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 wp = vec4(transformed, 1.); vec3 wnn = objectNormal;
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp; wnn = mat3(instanceMatrix) * wnn;
        #endif
        vWP = (modelMatrix * wp).xyz; vWNg = normalize(mat3(modelMatrix) * wnn); }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nprecision highp sampler2DArray;\nvarying vec3 vWP; varying vec3 vWNg;\n${COMMON}\n${o.people || o.ground ? '' : CUTAWAY}\n${hooks.fragHead ?? ''}`)
      .replace('#include <map_fragment>', `vec3 wn = normalize(vWNg); vec3 vLF = vec3(0.); float sRough = roughness, sMetal = metalness; vec3 sEmit = vec3(0.); ${o.people || o.ground ? '' : o.cut ? 'cutaway(vWP);' : 'if (uStudio < .5) cutNear(vWP);'}`)
      .replace('#include <roughnessmap_fragment>', `${hooks.surface}\nfloat roughnessFactor = sRough;`)
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = sMetal;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(wn, 0.)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += sEmit + diffuseColor.rgb * vec3(.46, .60, .92) * max(wn.y, 0.) * uNight * (1. - uStudio) * (.16 + .40 * uWork);')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${LIT.replace('PEOPLE', o.people ? 'reflectedLight.indirectDiffuse += E * pow(clamp(1. - dot(wn, V), 0., 1.), 3.) * .14 + E * material.diffuseContribution * .08;' : '')}`)
      .replace('#include <fog_fragment>', 'if (any(isnan(gl_FragColor.rgb))) gl_FragColor.rgb = vec3(0.); gl_FragColor.rgb = applyFog(min(gl_FragColor.rgb, vec3(24.)), vWP, vLF);');
  };
  m.customProgramCacheKey = () => `mj-${hooks.surface.length}-${o.cut ? 1 : 0}-${o.people ? 1 : 0}-${o.ground ? 1 : 0}-${(hooks.vertBegin ?? '').length}`;
  return m;
}

const SURFACE = /* glsl */ `
  { float layer = floor(vMat.x + .5); float sc = SCALES[int(layer)]; vec3 an = abs(wn); vec2 tuv; vec3 T, B;
    if (an.y > .7) { tuv = vWP.xz; T = vec3(1.,0.,0.); B = vec3(0.,0.,1.); } else if (an.x > an.z) { tuv = vWP.zy; T = vec3(0.,0.,1.); B = vec3(0.,1.,0.); } else { tuv = vWP.xy; T = vec3(1.,0.,0.); B = vec3(0.,1.,0.); }
    vec4 dt = texture(uDetail, vec3(tuv / sc, layer)); vec4 macro = texture(uDetail, vec3(tuv / 23., 0.));
    diffuseColor.rgb *= dt.r * 1.417 * (.7 + macro.r * .42); sRough = clamp(vMat.y + (dt.g - .5) * .9, .05, 1.); sMetal = vMat.z;
    // Grime gathers near the ground and below ledges.
    if (an.y < .5) diffuseColor.rgb *= mix(.5, 1., smoothstep(-.2, 2.6, vWP.y + macro.g * 1.5));
    vec2 nxy = dt.ba * 2. - 1.; wn = normalize(wn + (T * nxy.x + B * nxy.y) * .55);
    float up = smoothstep(.55, .95, vWNg.y) * uWet * (1. - uStudio); float pond = up * smoothstep(.45, .8, vnoise(vWP.xz * .55) * .5 + vnoise(vWP.xz * 1.9) * .2 + dt.g * .3);
    diffuseColor.rgb *= mix(1., .5, up); sRough = mix(sRough, .3, up * .55); sRough = mix(sRough, .13, pond * .7); wn = normalize(mix(wn, vWNg, pond * .9));
    if (an.y < .5) { float run = uWet * (1. - uStudio) * smoothstep(.55, .75, vnoise(vec2(tuv.x * 3., tuv.y * .18 - uTime * .05 * uRain))); sRough = mix(sRough, .3, run * .5); diffuseColor.rgb *= 1. - run * .25; }
    float eg = glowOf(vMat.w > 0. ? vGlow : 0., vWP); sEmit = vColor.rgb * vMat.w * eg; if (vMat.w > 0.) diffuseColor.rgb *= .25;
  }
`;
const UBER_HOOKS = {
  vertHead: 'attribute vec4 aMat; attribute float aGlow; varying vec4 vMat; varying float vGlow;',
  vertBegin: 'vMat = aMat; vGlow = aGlow;',
  fragHead: `uniform sampler2DArray uDetail; varying vec4 vMat; varying float vGlow; const float SCALES[12] = ${SCALES};`,
  surface: SURFACE,
};

export function uberMaterial(o: UberOptions = {}): MeshStandardMaterial {
  return patchStandard(new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 }), o, UBER_HOOKS);
}

const VERT_BASE = /* glsl */ `
  varying vec3 vWP; varying vec3 vWN;
  void place(vec3 p, vec3 n){ vec4 q = vec4(p, 1.);
  #ifdef USE_INSTANCING
    q = instanceMatrix * q; n = mat3(instanceMatrix) * n;
  #endif
  q = modelMatrix * q; vWP = q.xyz; vWN = normalize(mat3(modelMatrix) * n); gl_Position = projectionMatrix * viewMatrix * q; }
`;

/** Interior-mapped glazing: every pane opens onto a lit, furnished, occupied room. */
export function glassMaterial(cut = false): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: shared,
    vertexShader: /* glsl */ `${VERT_BASE}
      attribute vec2 aUv; attribute vec4 aRoom; attribute vec3 aLit; varying vec2 vUv; flat varying vec4 vRoom; flat varying vec4 vLit;
      void main(){ vUv = aUv; vRoom = aRoom; float s = 0.;
      #ifdef USE_INSTANCING
        s = fract(instanceMatrix[3].x * .173 + instanceMatrix[3].z * .271) * 31.;
      #endif
      vLit = vec4(aLit, s); place(position, normal); }`,
    fragmentShader: /* glsl */ `precision highp float; ${COMMON} ${CUTAWAY}
      uniform sampler2D uRoomMap; varying vec3 vWP; varying vec3 vWN; varying vec2 vUv; flat varying vec4 vRoom; flat varying vec4 vLit;
      vec4 room(float type, float var, vec2 uv, float lod){ uv = clamp(uv, .01, .99); vec2 t = vec2((var + uv.x) / 8., 1. - (type + 1. - uv.y) / 12.); return textureLod(uRoomMap, t, min(lod, 3.)); }
      void main(){
        ${cut ? 'cutaway(vWP);' : 'if (uStudio < .5) cutNear(vWP);'}
        vec3 V = normalize(vWP - cameraPosition), N = normalize(vWN), T = normalize(cross(vec3(0.,1.,0.), N)); vec3 d = vec3(dot(V, T), V.y, max(-dot(V, N), .02));
        vec2 wh = vRoom.xy; vec2 id = floor(vUv / wh); vec2 f = vUv - id * wh; float depth = vRoom.z * .62, type = floor(vRoom.w + .5), sd = vLit.y + vLit.w; vec3 h = vec3(h21(id + sd), h21(id * 3.1 + sd + 7.), h21(id * 1.7 + sd + 19.));
        float tx = d.x > 0. ? (wh.x - f.x) / d.x : -f.x / min(d.x, -1e-4), ty = d.y > 0. ? (wh.y - f.y) / d.y : -f.y / min(d.y, -1e-4), tz = depth / d.z, t = min(min(tx, ty), tz); int face = tz <= tx && tz <= ty ? 0 : ty <= tx ? 1 : 2;
        float lod = log2(max(length(fwidth(vUv)) * 256. / max(wh.x, 1.), 1.)); vec3 col; vec3 hit = vec3(f, 0.) + d * t; float var = floor(h.y * 4.);
        // Average room tint keeps floors and side walls in key with the painted back wall.
        vec3 base = room(type, var, vec2(.5, .3), 5.).rgb; float fall = 1. - .35 * hit.z / depth;
        if (face == 0) col = room(type, var, hit.xy / wh, lod).rgb; else if (face == 1) col = d.y > 0. ? base * 1.5 + vec3(.25,.2,.14) : type > 3.5 && type < 6.5 ? base * .22 + vec3(.5,.12,.6) * step(.86, vnoise(hit.xz * 6.)) * .5 + base * .5 * smoothstep(.6, .1, abs(fract(hit.x * .8) - .5)) : base * (.38 + .3 * vnoise(hit.xz * 2.2)) + base * .4 * smoothstep(.9, .2, length(fract(hit.xz * .5) - .5)); else col = base * (.75 - .3 * hit.y / wh.y);
        col *= fall;
        for (int i = 1; i >= 0; i--) { float z = depth * (i == 0 ? .2 : .52), tf = z / d.z; if (tf > t) continue; vec2 q = f + d.xy * tf; float v2 = 4. + floor(fract(h.z * 7.3 + float(i) * .37) * 4.); float sway = sin(uTime * (.5 + h.x * .5) + h.y * 40. + float(i) * 2.) * .008; vec4 fg = room(type, v2, vec2(q.x / wh.x + sway, q.y / min(wh.y, 2.7)), lod); if (q.y < 2.65 && fg.a > .35) { col = mix(col, fg.rgb * (i == 0 ? .55 : .9), smoothstep(.35, .6, fg.a)); } }
        // Occupancy: rooms switch on and off over the evening.
        float slow = floor(uTime / 45. + h.z * 6.), on = step(h21(id * 7.7 + sd + slow * .37 * step(.6, 1.0 - vLit.x + .4)), vLit.x); float lit = on * mix(.10, 1., uNight) * vLit.z; if (type > 3.5 && type < 6.5) lit *= .85 + .15 * sin(uTime * 3. + h.x * 20.);
        col = pow(col, vec3(1.25)) * lit * (type > 3.5 && type < 6.5 ? .95 : type > 7.5 && type < 8.5 ? .95 : 2.0) + col * .02;
        // Glass: sky and street reflection.
        vec3 R = reflect(V, N); float fr = .045 + .75 * pow(clamp(1. - abs(dot(V, N)), 0., 1.), 4.); vec3 E, D; lightField(vWP + N * 1. + R * 4., E, D); vec3 env = mix(uSkyLow, uSkyTop, clamp(R.y * 1.5 + .2, 0., 1.)) * 1.2 + E * .22; col = col * (1. - fr) + env * fr * 2.; vec3 E1, D1; lightField(vWP, E1, D1); col += E1 * .008;
        if (any(isnan(col))) col = vec3(0.); gl_FragColor = vec4(applyFog(min(col, vec3(12.)), vWP, E1), 1.);
      }`,
  });
}

/** Emissive signage from the shared atlas, including animated holograms. */
export function signMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `${VERT_BASE} attribute vec3 aSign; varying vec2 vUv; varying vec3 vS; void main(){ vUv = uv; vS = aSign; place(position, normal); }`.replace('place(position, normal)', 'place(position, vec3(0.,0.,1.))'),
    fragmentShader: /* glsl */ `precision highp float; ${COMMON} ${CUTAWAY} uniform sampler2D uSignMap; varying vec3 vWP; varying vec2 vUv; varying vec3 vS;
      void main(){ if (uStudio < .5) cutNear(vWP); vec2 uv = vUv; float holo = vS.z; if (holo > .5) uv.x += (step(.985, h11(floor(uTime * 7.) + floor(vWP.y * 5.))) - .5) * .004 * step(.5, holo); vec4 t = texture2D(uSignMap, uv); vec3 c = t.rgb * t.a; float a = t.a, g = glowOf(vS.y, vWP);
        if (holo > .5) { float sl = .72 + .28 * sin(vWP.y * 46. - uTime * 5.); float sweep = smoothstep(.12, 0., abs(fract(vWP.y * .11 - uTime * .13) - .5)); c *= sl * (1. + sweep * 1.1); a *= .35; }
        c *= vS.x * g; float dfog = 1. - exp(-max(0., length(vWP - cameraPosition) - uFogStart) * uFogDensity); gl_FragColor = vec4(c * (1. - dfog) , a); }`,
  });
}

export function beamMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: shared, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    vertexShader: `${VERT_BASE} attribute vec4 aBeam; varying vec4 vB; void main(){ vB = aBeam; place(position, vec3(0.,1.,0.)); }`,
    fragmentShader: /* glsl */ `precision highp float; ${COMMON} varying vec3 vWP; varying vec4 vB; void main(){ float g = floor(vB.a / 10. + .5), a = max(0., vB.a - g * 10.); float haze = .75 + .35 * vnoise(vWP.xz * .8 + vWP.y * .6 - uTime * .35); gl_FragColor = vec4(vB.rgb * a * a * 2.6 * haze * glowOf(g, vWP) * (.7 + .6 * uWet), 1.); }`,
  });
}

/** Translucent placement ghost with a scanning edge. */
export function ghostMaterial(): ShaderMaterial {
  return new ShaderMaterial({
    uniforms: { ...shared, uTint: { value: null } }, transparent: true, depthWrite: true,
    vertexShader: `${VERT_BASE} void main(){ place(position, normal); }`,
    fragmentShader: /* glsl */ `precision highp float; ${COMMON} uniform vec3 uTint; varying vec3 vWP; varying vec3 vWN; void main(){ vec3 V = normalize(cameraPosition - vWP); float fr = pow(clamp(1. - abs(dot(normalize(vWN), V)), 0., 1.), 2.); float sh = .35 + .65 * max(0., dot(normalize(vWN), normalize(vec3(-.4,.8,.5)))); float sl = .85 + .15 * sin(vWP.y * 9. - uTime * 4.); gl_FragColor = vec4(uTint * (sh * .55 + fr * 1.4) * sl, .62); }`,
  });
}
