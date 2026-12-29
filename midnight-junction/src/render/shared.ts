import { Color, type IUniform, Vector2, Vector3, Vector4 } from 'three';

/** Uniforms shared by reference across every custom material. Update once per frame, applies everywhere. */
const u = <T>(value: T): IUniform<T> => ({ value });
export const G = {
  uTime: u(0), uNight: u(1), uWet: u(0.8), uRain: u(0.4), uFlash: u(0),
  uDetail: u<unknown>(null), uLF0: u<unknown>(null), uLF1: u<unknown>(null),
  /** Light-field rectangle: origin xz, inverse size. */
  uLFRect: u(new Vector4(-24, -88, 1 / 368, 1 / 304)), uLFGain: u(1),
  uFogColor: u(new Color(0x0b1119)), uFogDensity: u(0.0032), uFogStart: u(110),
  uSkyTop: u(new Color(0x05070c)), uSkyLow: u(new Color(0x141a24)),
  uFocus: u(new Vector3()), uCamDir: u(new Vector3(0, -1, 0)), uCamDist: u(140),
  /** 1 when the view is close enough that player buildings in the foreground should dissolve. */
  uNear: u(0), uWork: u(0),
  /** 1 while rendering catalog thumbnails, which have no light field. */
  uStudio: u(0),
  uSignMap: u<unknown>(null), uRoomMap: u<unknown>(null),
  uReflMap: u<unknown>(null), uReflOn: u(0), uRes: u(new Vector2(1, 1)),
};
export type Shared = typeof G;

/** GLSL shared by all materials: light field lookup, emissive animation, fog. */
export const COMMON = /* glsl */ `
uniform float uTime, uNight, uWet, uRain, uFlash, uLFGain, uFogDensity, uFogStart, uStudio, uCamDist, uWork;
uniform sampler2D uLF0, uLF1; uniform vec4 uLFRect; uniform vec3 uFogColor, uSkyTop, uSkyLow, uFocus, uCamDir;
float h11(float p){ p = fract(p * .1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031,.1030,.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float glowOf(float g, vec3 p){
  float n = mix(.04, 1., uNight);
  if (g < .5) return 1.;
  if (g < 1.5) return n;
  if (g < 2.5) return n * (.72 + .28 * vnoise(vec2(uTime * 9., p.x + p.z)));
  if (g < 3.5) return n * (.25 + .9 * step(.5, fract((p.x + p.z) * .62 - uTime * 1.6)));
  return n * (.62 + .38 * sin(uTime * 2.1 + p.x * .3));
}
/** Two-slice blend of the volumetric light atlas. E = irradiance, D = luminance-weighted direction. */
void lightField(vec3 p, out vec3 E, out vec3 D){
  if (uStudio > .5) { E = vec3(1.5, 1.32, 1.15); D = normalize(vec3(-.5,.75,.8)) * 1.0; return; }
  vec2 uv = (p.xz - uLFRect.xy) * uLFRect.zw; vec2 e = min(uv, 1. - uv); float edge = smoothstep(0., .02, min(e.x, e.y));
  if (edge <= 0.) { E = vec3(0.); D = vec3(0.,1.,0.); return; }
  float y = p.y, s, f;
  if (y < 5.5) { s = 0.; f = clamp((y - .4) / 5.1, 0., 1.); } else if (y < 12.) { s = 1.; f = (y - 5.5) / 6.5; } else { s = 2.; f = clamp((y - 12.) / 12., 0., 1.); }
  vec2 a = (uv + vec2(mod(s, 2.), floor(s * .5))) * .5; float s1 = s + 1.; vec2 b = (uv + vec2(mod(s1, 2.), floor(s1 * .5))) * .5;
  float hi = y > 24. ? exp((24. - y) * .09) : 1.;
  E = mix(texture2D(uLF0, a).rgb, texture2D(uLF0, b).rgb, f) * edge * hi * uLFGain; D = mix(texture2D(uLF1, a).xyz, texture2D(uLF1, b).xyz, f) * edge * hi * uLFGain;
}
float lum(vec3 c){ return dot(c, vec3(.2126,.7152,.0722)); }
vec3 applyFog(vec3 c, vec3 p, vec3 E){
  float d = length(p - cameraPosition), a = 1. - exp(-max(0., d - uFogStart) * uFogDensity * (1. + .8 * exp(-max(p.y, 0.) * .08)));
  float low = (1. - exp(-uFogDensity * 26.)) * exp(-max(p.y, 0.) * .16);
  vec3 fc = uFogColor + E * .05; a = clamp(a + low * .6, 0., .96) * (1. - uStudio);
  return mix(c, fc, a) + uFlash * vec3(.10,.13,.18) * (1. - a);
}
`;

/** Environment buildings between the camera and the point of interest dissolve so the view stays clear. */
export const CUTAWAY = /* glsl */ `
uniform float uNear; uniform vec2 uRes;
float ign(vec2 q) { return fract(52.9829189 * fract(dot(q, vec2(.06711056, .00583715)))); }
void cutNear(vec3 p) { if (uNear < .01 || p.y < .7) return; float t = dot(p - cameraPosition, uCamDir); vec2 q = (gl_FragCoord.xy / uRes - .5) * vec2(uRes.x / uRes.y, 1.) * 2.; float th = max(uCamDist - 9., uCamDist * .55), k = smoothstep(th, th * .93, t) * smoothstep(.62, .58, length(q * vec2(.8, 1.))); k = max(k, smoothstep(.36, .31, t / uCamDist)); if (k * uNear > ign(gl_FragCoord.xy) * .98 + .01) discard; }
void cutaway(vec3 p){ cutNear(p); vec3 r = p - cameraPosition; float t = dot(r, uCamDir); float lat = length(r - uCamDir * t); float k = smoothstep(uCamDist * .80, uCamDist * .62, t) * smoothstep(uCamDist * .75, uCamDist * .5, lat); if (k > ign(gl_FragCoord.xy) * .98 + .01) discard; }
`;
