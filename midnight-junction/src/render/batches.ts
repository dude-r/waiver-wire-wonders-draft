import { type Camera, type BufferGeometry, DynamicDrawUsage, Frustum, Group, InstancedMesh, type Material, Matrix4, Sphere } from 'three';
import type { BuiltModel } from '../arch/kit';
import { type BeamlessMaterials } from './types';

export interface Placed { key: string; model: BuiltModel; matrix: Matrix4; id: number }
interface Item { id: number; matrix: Matrix4; sphere: Sphere }
interface Batch { meshes: InstancedMesh[]; cap: number; items: Item[]; local: Sphere; shown: string; dirty: boolean }

/** Kept beyond the view edge so shadows and reflections of nearby structures do not pop. */
const MARGIN = 26;

/** Groups identical models into instanced draws, one per material family, and culls every instance on its own. */
export class BatchSet {
  readonly group = new Group(); private map = new Map<string, Batch>(); private slots = new Map<number, { b: Batch; it: Item }>(); private fr = new Frustum(); private vp = new Matrix4(); visible = 0;
  constructor(private mats: BeamlessMaterials, private shadows = true) {}

  sync(items: Placed[]): void {
    const by = new Map<string, Placed[]>(); for (const p of items) { const l = by.get(p.key); if (l) l.push(p); else by.set(p.key, [p]); } this.slots.clear();
    for (const [key, b] of [...this.map]) if (!by.has(key)) { this.drop(b); this.map.delete(key); }
    for (const [key, list] of by) {
      let b = this.map.get(key); if (!b || b.cap < list.length) { if (b) this.drop(b); b = this.make(list[0]!.model, Math.max(list.length, Math.ceil(list.length * 1.5))); this.map.set(key, b); }
      const B = b; B.items = list.map((p) => { const it: Item = { id: p.id, matrix: p.matrix.clone(), sphere: B.local.clone().applyMatrix4(p.matrix) }; this.slots.set(p.id, { b: B, it }); return it; }); B.dirty = true;
    }
  }
  private make(model: BuiltModel, cap: number): Batch {
    const add = (g: BufferGeometry | null, mat: Material, layer: number, order: number, cast: boolean): InstancedMesh | null => { if (!g?.index) return null; const m = new InstancedMesh(g, mat, cap); m.instanceMatrix.setUsage(DynamicDrawUsage); m.layers.set(layer); m.renderOrder = order; m.castShadow = cast && this.shadows; m.receiveShadow = cast; m.frustumCulled = false; m.count = 0; this.group.add(m); return m; };
    return { cap, items: [], local: model.bounds.getBoundingSphere(new Sphere()), shown: '', dirty: true, meshes: [add(model.opaque, this.mats.opaque, 0, 0, true), add(model.glass, this.mats.glass, 0, 0, false), add(model.signs, this.mats.signs, 0, 4, false), add(model.beams, this.mats.beams, 1, 5, false)].filter((m): m is InstancedMesh => !!m) };
  }
  /** Rewrites instance buffers only for batches whose visible members changed. */
  cull(cam: Camera): void {
    this.fr.setFromProjectionMatrix(this.vp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const s = new Sphere(); this.visible = 0;
    for (const b of this.map.values()) {
      const show = b.items.filter((it) => { s.copy(it.sphere); s.radius += MARGIN; return this.fr.intersectsSphere(s); }), key = show.map((it) => it.id).join(); this.visible += show.length; if (key === b.shown && !b.dirty) continue; b.shown = key; b.dirty = false;
      for (const m of b.meshes) { show.forEach((it, i) => m.setMatrixAt(i, it.matrix)); m.count = show.length; m.visible = show.length > 0; m.instanceMatrix.needsUpdate = true; }
    }
  }
  /** Reposition one instance, used while a structure rises from its foundations. */
  move(id: number, m: Matrix4): void { const s = this.slots.get(id); if (!s) return; s.it.matrix.copy(m); s.b.dirty = true; }
  private drop(b: Batch): void { for (const m of b.meshes) { this.group.remove(m); m.dispose(); } }
  dispose(): void { for (const b of this.map.values()) this.drop(b); this.map.clear(); this.slots.clear(); }
}
