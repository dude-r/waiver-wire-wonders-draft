import { type Camera, Group, InstancedMesh, type Material, Matrix4, Mesh, Object3D } from 'three';
import { type BuiltModel, Kit, type LightDef, type SteamDef } from '../arch/kit';
import { STATION_S, TRACK_LENGTH, trackAt } from '../arch/rail';
import { lowBlock, railCar, roadLamp, terminal, tower, viaduct } from '../arch/scenery';
import { GRID_H, GRID_W, PARCEL, PARCELS_X, PARCELS_Z } from '../core/constants';
import { Rng, damp } from '../core/rng';
import type { World } from '../world/world';
import { BatchSet, type Placed } from './batches';
import type { WorldLight } from './lightfield';
import type { BeamlessMaterials } from './types';

const built = (fn: (k: Kit) => void, seed: number): BuiltModel => { const k = new Kit(seed); fn(k); return k.finish(); };
const T = new Object3D(); const place = (x: number, z: number, ry: number, s = 1): Matrix4 => { T.position.set(x, 0, z); T.rotation.set(0, ry, 0); T.scale.set(1, s, 1); T.updateMatrix(); return T.matrix.clone(); };
const CARS = 5, GAP = 18.6;

/** Fixed scenery: the terminal, railway, surrounding city and the derelict blocks on unowned land. */
export class Environs {
  readonly group = new Group(); private blocks: BatchSet; private city: BatchSet; private blockModels: BuiltModel[]; private steamFixed: SteamDef[] = []; private lightsFixed: LightDef[] = []; private parcelLights: LightDef[] = []; private parcelSteam: SteamDef[] = [];
  private cars: InstancedMesh[] = []; private noses: InstancedMesh[] = []; private m = new Matrix4();
  train = { s: STATION_S - 6, v: 0, dir: 1 as 1 | -1, wait: 9, stopped: true, served: true }; onTrain: ((what: 'depart' | 'arrive') => void) | null = null;

  constructor(solid: BeamlessMaterials, cut: BeamlessMaterials) {
    const add = (b: BuiltModel, mats: BeamlessMaterials): void => { const put = (g: BuiltModel['glass'], m: Material, layer: number, order: number, shadow: boolean): void => { if (!g) return; const o = new Mesh(g, m); o.layers.set(layer); o.renderOrder = order; o.castShadow = o.receiveShadow = shadow; o.matrixAutoUpdate = false; this.group.add(o); }; put(b.opaque, mats.opaque, 0, 0, true); put(b.glass, mats.glass, 0, 0, false); put(b.signs, mats.signs, 0, 4, false); put(b.beams, mats.beams, 1, 5, false); this.lightsFixed.push(...b.lights); this.steamFixed.push(...b.steam); };
    add(built(terminal, 11), solid); add(built(viaduct, 12), solid);
    this.blockModels = [0, 1, 2, 3, 4, 5].map((v) => built((k) => lowBlock(k, v), 40 + v)); this.blocks = new BatchSet(cut); this.city = new BatchSet(cut, false); this.group.add(this.blocks.group, this.city.group); this.ring();
    const car = built((k) => railCar(k, false), 5), nose = built((k) => railCar(k, true), 6); for (const [b, n, out] of [[car, CARS - 2, this.cars], [nose, 2, this.noses]] as const) for (const [g, mat] of [[b.opaque, solid.opaque], [b.glass, solid.glass]] as const) { if (!g) continue; const q = new InstancedMesh(g, mat, n); q.frustumCulled = false; q.castShadow = mat === solid.opaque; this.group.add(q); out.push(q); }
  }

  /** City beyond the playable grid: roads, lamps, then towers growing with distance. */
  private ring(): void {
    const R = new Rng(77), towers = [0, 1, 2, 3, 4, 5].map((v) => built((k) => tower(k, v), 60 + v)), lamp = built(roadLamp, 3), list: Placed[] = []; let id = 1; const W = GRID_W * 4, H = GRID_H * 4;
    const T1 = (x: number, z: number, v: number, s = 1): void => { list.push({ key: `t${v}`, model: towers[v]!, matrix: place(x, z, R.int(0, 3) * Math.PI / 2, s), id: id++ }); }, L = (x: number, z: number, v: number): void => { const m = place(x, z, R.int(0, 3) * Math.PI / 2); list.push({ key: `b${v}`, model: this.blockModels[v]!, matrix: m, id: id++ }); this.collect(this.blockModels[v]!, m, this.lightsFixed, this.steamFixed, 1); };
    for (let x = -100; x <= W + 110; x += 32) { L(x + R.range(-2, 2), H + 34, R.int(0, 5)); L(x + R.range(-2, 2), H + 66, R.int(0, 5)); T1(x, H + 104, R.pick([1, 3, 3])); }
    for (let z = -20; z <= H + 20; z += 32) { L(-34, z, R.int(0, 5)); T1(-68, z + R.range(-3, 3), R.pick([1, 3, 1])); T1(-106, z, R.pick([0, 1, 3, 4])); T1(-150, z + 9, R.int(0, 5)); T1(W + 36, z, R.pick([3, 1, 3])); T1(W + 74, z + R.range(-3, 3), R.pick([0, 1, 4])); T1(W + 114, z, R.int(0, 5)); T1(W + 158, z + 12, R.pick([2, 5, 0])); }
    for (let row = 0; row < 5; row++) for (let x = -190 + row * 14; x <= W + 210; x += 38) { const z = -72 - row * 42 + R.range(-4, 4); if (row === 0 && x > 130 && x < 190) continue; T1(x + R.range(-4, 4), z, row < 1 ? R.pick([0, 1, 4, 3]) : row < 3 ? R.int(0, 5) : R.pick([2, 5, 0, 4]), R.range(0.85, 1.25)); }
    const lampAt = (x: number, z: number, ry: number): void => { const m = place(x, z, ry); list.push({ key: 'lamp', model: lamp, matrix: m, id: id++ }); this.collect(lamp, m, this.lightsFixed, this.steamFixed, 1); };
    for (let x = 10; x < W; x += 30) { lampAt(x, H + 2.2, 0); lampAt(x + 15, H + 18.5, Math.PI); } for (let z = 12; z < H; z += 30) { lampAt(-2.2, z, -Math.PI / 2); lampAt(W + 2.2, z, Math.PI / 2); lampAt(-18.5, z + 15, Math.PI / 2); lampAt(W + 18.5, z + 15, -Math.PI / 2); } for (const x of [52, 74, 96, 118, 226, 248, 270, 292]) lampAt(x, -3.6, 0);
    this.city.sync(list);
  }
  private collect(b: BuiltModel, m: Matrix4, lights: LightDef[], steam: SteamDef[], k: number): void { const e = m.elements; for (const l of b.lights) lights.push({ ...l, x: e[0]! * l.x + e[8]! * l.z + e[12]!, z: e[2]! * l.x + e[10]! * l.z + e[14]!, power: l.power * k }); for (const s of b.steam) steam.push({ ...s, x: e[0]! * s.x + e[8]! * s.z + e[12]!, z: e[2]! * s.x + e[10]! * s.z + e[14]! }); }

  /** Rebuild derelict blocks for every parcel the player has not bought. */
  syncParcels(w: World): void {
    this.parcelLights = []; this.parcelSteam = []; const list: Placed[] = []; let id = 1;
    for (let p = 0; p < PARCELS_X * PARCELS_Z; p++) { if (w.owned[p]) continue; const R = new Rng(900 + p), px = (p % PARCELS_X) * PARCEL * 4, pz = Math.floor(p / PARCELS_X) * PARCEL * 4, rail = p % PARCELS_X === 3;
      for (const [gx, gz] of [[0, 0], [1, 0], [0, 1], [1, 1]] as const) { if (rail && gx === 0) continue; const x = px + (rail ? 40 : 16.5 + gx * 31), z = pz + 16.5 + gz * 31, v = R.int(0, 5), m = place(x, z, R.int(0, 3) * Math.PI / 2); list.push({ key: `b${v}`, model: this.blockModels[v]!, matrix: m, id: id++ }); this.collect(this.blockModels[v]!, m, this.parcelLights, this.parcelSteam, 0.8); }
      if (!rail) this.parcelLights.push({ x: px + 32, y: 5, z: pz + 32, color: 0xff9a48, power: 5, radius: 14, glow: 1 }); }
    this.blocks.sync(list);
  }
  get lights(): LightDef[] { return [...this.lightsFixed, ...this.parcelLights]; }
  get steam(): SteamDef[] { return [...this.steamFixed, ...this.parcelSteam]; }

  cull(cam: Camera): void { this.blocks.cull(cam); this.city.cull(cam); }
  updateTrain(dt: number): void {
    const t = this.train, len = (CARS - 1) * GAP; if (t.wait > 0) { t.wait -= dt; t.v = 0; if (t.wait <= 0) { t.stopped = false; this.onTrain?.('depart'); } } else {
      const stopAt = STATION_S - 6, ahead = (stopAt - t.s) * t.dir; let target = 21; if (!t.served && ahead > -1) { target = Math.min(21, Math.sqrt(Math.max(0, 2 * 1.7 * ahead))); if (ahead < 0.35 || (target < 0.4 && ahead < 1)) { t.s = stopAt; t.v = 0; t.wait = 13; t.served = true; t.stopped = true; this.onTrain?.('arrive'); } } t.v = target < t.v ? target : damp(t.v, target, 0.22, dt); if (!t.stopped) t.s += Math.max(0.25, t.v) * t.dir * dt;
      if (t.dir > 0 && t.s > TRACK_LENGTH + len) { t.dir = -1; t.wait = 16; t.served = false; } else if (t.dir < 0 && t.s < -len) { t.dir = 1; t.wait = 16; t.served = false; t.s = 0; } }
    let ci = 0, ni = 0; for (let i = 0; i < CARS; i++) { const s = t.s - i * GAP, a = trackAt(s + 6), b = trackAt(s - 6), end = i === 0 || i === CARS - 1, h = Math.atan2(a.x - b.x, a.z - b.z) + (i === CARS - 1 ? Math.PI : 0); T.position.set((a.x + b.x) / 2, a.y - 0.62, (a.z + b.z) / 2); T.rotation.set(0, h, 0); T.scale.set(1, 1, 1); T.updateMatrix(); this.m.copy(T.matrix); if (end) { for (const m of this.noses) m.setMatrixAt(ni, this.m); ni++; } else { for (const m of this.cars) m.setMatrixAt(ci, this.m); ci++; } }
    for (const m of [...this.cars, ...this.noses]) m.instanceMatrix.needsUpdate = true;
  }
  /** Light carried by the train, so façades brighten as it passes. */
  trainLights(): WorldLight[] {
    const out: WorldLight[] = [], t = this.train; if (t.stopped && t.s === STATION_S - 6) return out; for (let i = 0; i < CARS; i++) { const p = trackAt(t.s - i * GAP); if (p.z > 210 || p.x < -20) continue; const c = Math.cos(p.heading), s = Math.sin(p.heading); for (const q of [-1, 1]) out.push({ x: p.x + c * q * 3.4, y: p.y + 1.6, z: p.z - s * q * 3.4, color: 0xffd9a0, power: 11, radius: 15, glow: 0 }); }
    const front = trackAt(t.dir > 0 ? t.s + 16 : t.s - (CARS - 1) * GAP - 16); if (front.z < 210 && front.x > -20) out.push({ x: front.x, y: front.y + 1.2, z: front.z, color: 0xfff0d0, power: 20, radius: 18, glow: 0 }); return out;
  }
  get trainPos(): { x: number; z: number; v: number } { const p = trackAt(this.train.s - 2 * GAP); return { x: p.x, z: p.z, v: this.train.v }; }
}
