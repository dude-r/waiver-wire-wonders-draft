import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { expect, it } from 'vitest';
import { convert } from '../src/arch/gltf';
import { Kit } from '../src/arch/kit';

/** Smallest useful GLB: one red triangle, moved 2 m up by its node. */
function glb(): ArrayBuffer {
  const bin = new ArrayBuffer(80), f = new Float32Array(bin, 0, 18); f.set([0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1]); new Uint16Array(bin, 72, 3).set([0, 1, 2]);
  const json = { asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, translation: [0, 2, 0] }], materials: [{ pbrMetallicRoughness: { baseColorFactor: [1, 0, 0, 1], roughnessFactor: 0.25, metallicFactor: 0.5 } }], meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 1 }, indices: 2, material: 0 }] }], buffers: [{ byteLength: 80 }], bufferViews: [{ buffer: 0, byteLength: 36 }, { buffer: 0, byteOffset: 36, byteLength: 36 }, { buffer: 0, byteOffset: 72, byteLength: 6 }], accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] }, { bufferView: 1, componentType: 5126, count: 3, type: 'VEC3' }, { bufferView: 2, componentType: 5123, count: 3, type: 'SCALAR' }] };
  let t = JSON.stringify(json); while (t.length % 4) t += ' '; const out = new ArrayBuffer(12 + 8 + t.length + 8 + 80), d = new DataView(out); [0x46546c67, 2, out.byteLength, t.length, 0x4e4f534a].forEach((v, i) => d.setUint32(i * 4, v, true)); new Uint8Array(out, 20, t.length).set(new TextEncoder().encode(t)); d.setUint32(20 + t.length, 80, true); d.setUint32(24 + t.length, 0x004e4942, true); new Uint8Array(out, 28 + t.length).set(new Uint8Array(bin)); return out;
}
it('imports a GLB into the kit vertex layout', async () => {
  const { scene } = await new GLTFLoader().parseAsync(glb(), ''), parts = convert(scene); expect(parts).toHaveLength(1); const kit = new Kit(); for (const p of parts) kit.mesh(p, p.mat); const m = kit.finish();
  expect(m.bounds.min.y).toBeCloseTo(2); expect(m.bounds.max.y).toBeCloseTo(3); expect(m.opaque.getAttribute('color').getX(0)).toBeCloseTo(1); expect(m.opaque.getAttribute('color').getY(0)).toBeCloseTo(0); expect(m.opaque.getAttribute('aMat').getY(0)).toBeCloseTo(0.25); expect(m.opaque.index!.count).toBe(3);
});
