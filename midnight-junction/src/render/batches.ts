import { type BufferGeometry, DynamicDrawUsage, Group, InstancedMesh, type Material, Matrix4 } from 'three';
import type { BuiltModel } from '../arch/kit';
import { type BeamlessMaterials } from './types';

export interface Placed { key: string; model: BuiltModel; matrix: Matrix4; id: number }
interface Batch { meshes: InstancedMesh[]; cap: number; ids: number[] }

/** Groups identical models into instanced draws, one per material family. */
export class BatchSet {
  readonly group = new Group(); private map = new Map<string, Batch>(); private slots = new Map<number, { b: Batch; i: number }>();
  constructor(private mats: BeamlessMaterials, private shadows = true) {}

  sync(items: Placed[]): void {
    const by = new Map<string, Placed[]>(); for (const p of items) { const l = by.get(p.key); if (l) l.push(p); else by.set(p.key, [p]); } this.slots.clear();
    for (const [key, b] of [...this.map]) if (!by.has(key)) { for (const m of b.meshes) { this.group.remove(m); m.dispose(); } this.map.delete(key); }
    for (const [key, list] of by) {
      let b = this.map.get(key); if (!b || b.cap < list.length) { if (b) for (const m of b.meshes) { this.group.remove(m); m.dispose(); } b = this.make(list[0]!.model, Math.max(list.length, Math.ceil(list.length * 1.5))); this.map.set(key, b); }
      b.ids = list.map((p) => p.id); list.forEach((p, i) => { for (const m of b.meshes) m.setMatrixAt(i, p.matrix); this.slots.set(p.id, { b, i }); }); for (const m of b.meshes) { m.count = list.length; m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); }
    }
  }
  private make(model: BuiltModel, cap: number): Batch {
    const add = (g: BufferGeometry | null, mat: Material, layer: number, order: number, cast: boolean): InstancedMesh | null => { if (!g?.index) return null; const m = new InstancedMesh(g, mat, cap); m.instanceMatrix.setUsage(DynamicDrawUsage); m.layers.set(layer); m.renderOrder = order; m.castShadow = cast && this.shadows; m.receiveShadow = cast; this.group.add(m); return m; };
    return { cap, ids: [], meshes: [add(model.opaque, this.mats.opaque, 0, 0, true), add(model.glass, this.mats.glass, 0, 0, false), add(model.signs, this.mats.signs, 0, 4, false), add(model.beams, this.mats.beams, 1, 5, false)].filter((m): m is InstancedMesh => !!m) };
  }
  /** Reposition one instance, used while a structure rises from its foundations. */
  move(id: number, m: Matrix4): void { const s = this.slots.get(id); if (!s) return; for (const q of s.b.meshes) { q.setMatrixAt(s.i, m); q.instanceMatrix.needsUpdate = true; } }
  dispose(): void { for (const b of this.map.values()) for (const m of b.meshes) { this.group.remove(m); m.dispose(); } this.map.clear(); this.slots.clear(); }
}
