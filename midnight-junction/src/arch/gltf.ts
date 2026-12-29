import { Color, type BufferGeometry, Matrix3, type Mesh, type MeshStandardMaterial, type Object3D, SRGBColorSpace, type Texture, Vector3 } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { PlaceDef } from '../data/types';
import { Glow, Layer, type Mat } from './kit';
import { imported } from './models';

export interface ImportedPart { position: Float32Array; normal: Float32Array; color: Float32Array; index: Uint32Array; mat: Mat }

/** Reads base-colour textures on the CPU so they can be baked into vertex colours. */
function sampler(t: Texture | null): ((u: number, v: number, out: Color) => void) | null {
  const img = t?.image as (CanvasImageSource & { width: number; height: number }) | undefined; if (!t || !img || typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = Math.min(512, img.width); c.height = Math.min(512, img.height); const x = c.getContext('2d', { willReadFrequently: true }); if (!x) return null; x.drawImage(img, 0, 0, c.width, c.height); const d = x.getImageData(0, 0, c.width, c.height).data;
  return (u, v, out) => { const px = Math.floor((((u % 1) + 1) % 1) * c.width), py = Math.floor((((v % 1) + 1) % 1) * c.height), i = (Math.min(py, c.height - 1) * c.width + Math.min(px, c.width - 1)) * 4; out.setRGB(d[i]! / 255, d[i + 1]! / 255, d[i + 2]! / 255, SRGBColorSpace); };
}

/** Flattens a glTF scene into the game's vertex layout, so imports share the one instanced material, light field and wet shading. */
export function convert(root: Object3D): ImportedPart[] {
  const out: ImportedPart[] = []; root.updateMatrixWorld(true);
  root.traverse((o) => {
    const mesh = o as Mesh; if (!mesh.isMesh) return; const m = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as MeshStandardMaterial, g: BufferGeometry = mesh.geometry.clone(); if (!g.getAttribute('normal')) g.computeVertexNormals();
    const p = g.getAttribute('position'), n = g.getAttribute('normal'), uv = g.getAttribute('uv'), vc = g.getAttribute('color'), N = p.count, nm = new Matrix3().getNormalMatrix(mesh.matrixWorld), v = new Vector3(), c = new Color(), read = uv ? sampler(m.map ?? null) : null; const position = new Float32Array(N * 3), normal = new Float32Array(N * 3), color = new Float32Array(N * 3), base = m.color ?? new Color(1, 1, 1), emit = Math.max(m.emissive?.r ?? 0, m.emissive?.g ?? 0, m.emissive?.b ?? 0) * (m.emissiveIntensity ?? 1);
    for (let i = 0; i < N; i++) { v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld).toArray(position, i * 3); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize().toArray(normal, i * 3); if (emit > 0.05) c.copy(m.emissive).multiplyScalar(1 / Math.max(m.emissive.r, m.emissive.g, m.emissive.b)); else { c.setRGB(1, 1, 1); if (read && uv) read(uv.getX(i), uv.getY(i), c); c.multiply(base); if (vc) { c.r *= vc.getX(i); c.g *= vc.getY(i); c.b *= vc.getZ(i); } } c.toArray(color, i * 3); }
    const index = g.index ? Uint32Array.from(g.index.array) : Uint32Array.from({ length: N }, (_, i) => i); if (mesh.matrixWorld.determinant() < 0) for (let i = 0; i + 2 < index.length; i += 3) { const t = index[i + 1]!; index[i + 1] = index[i + 2]!; index[i + 2] = t; }
    out.push({ position, normal, color, index, mat: { layer: Layer.Plain, color: 0xffffff, rough: m.roughness ?? 0.8, metal: m.metalness ?? 0, ...(emit > 0.05 ? { emit: Math.min(6, emit * 2.5), glow: Glow.Night } : {}) } }); g.dispose();
  });
  return out;
}

/** Loads every GLB named in the catalog. A failure is reported and the procedural builder is used instead. */
export async function loadAssets(defs: PlaceDef[], loader = new GLTFLoader()): Promise<string[]> {
  const paths = [...new Set(defs.flatMap((d) => (d.model ? [d.model] : [])))], bad: string[] = []; await Promise.all(paths.map(async (p) => { try { imported.set(p, convert((await loader.loadAsync(p)).scene)); } catch { bad.push(p); } })); return bad;
}
