import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import { WORLD_H, WORLD_W } from '../core/constants';
import { clamp, damp, lerp } from '../core/rng';

export interface Pose3 { x: number; y: number; z: number; yaw: number; pitch: number; dist: number; fov?: number }
interface Shot { from: Pose3; to: Pose3; time: number }
const RAD = Math.PI / 180;
const wrap = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const ease = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10);

/** Damped orbit camera. Input sets goals; the view eases toward them, which gives panning its glide. */
export class CameraRig {
  readonly camera = new PerspectiveCamera(26, 1, 1, 1800); readonly focus = new Vector3(160, 0, 24);
  goal: Pose3 = { x: 160, y: 0, z: 24, yaw: 36 * RAD, pitch: 35 * RAD, dist: 170 }; private cur: Pose3 = { ...this.goal }; private vx = 0; private vz = 0; private held = false;
  follow: (() => { x: number; y: number; z: number } | null) | null = null; private shots: Shot[] = []; private shotT = 0; private shotI = 0; cinematic = false; shake = 0; private w = 1; private h = 1; insetX = 0; insetY = 0;

  constructor() { this.camera.layers.enable(1); }
  get dist(): number { return this.cur.dist; }
  get yaw(): number { return this.cur.yaw; }
  get pose(): Pose3 { return { ...this.goal }; }
  resize(w: number, h: number): void { this.w = w; this.h = h; this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }
  private get fov(): number { return this.w < this.h ? 38 : 26; }

  // ---- input ------------------------------------------------------------------------------------------------------
  hold(on: boolean): void { this.held = on; if (on) { this.vx = this.vz = 0; } }
  /** Drag by screen pixels so the grabbed point stays under the pointer. */
  pan(dx: number, dy: number, dt: number): void {
    if (this.cinematic) return; this.follow = null; const m = (2 * this.cur.dist * Math.tan(this.fov * RAD / 2)) / this.h, x = -dx * m, y = (-dy * m) / Math.max(0.35, Math.sin(this.cur.pitch)), c = Math.cos(this.cur.yaw), s = Math.sin(this.cur.yaw); const wx = c * x - s * y, wz = s * x + c * y; this.goal.x += wx; this.goal.z += wz; this.cur.x += wx; this.cur.z += wz; if (dt > 0) { const k = 1 / Math.max(dt, 0.008); this.vx = lerp(this.vx, wx * k, 0.35); this.vz = lerp(this.vz, wz * k, 0.35); } this.bound();
  }
  /** Keyboard and edge glide, in screen axes. */
  drift(ax: number, ay: number, dt: number): void { if (this.cinematic || (!ax && !ay)) return; this.follow = null; const k = this.cur.dist * 0.75 * dt, c = Math.cos(this.cur.yaw), s = Math.sin(this.cur.yaw); this.goal.x += (c * ax - s * ay) * k; this.goal.z += (s * ax + c * ay) * k; this.bound(); }
  zoom(f: number, at?: { x: number; z: number }): void { if (this.cinematic) return; const d0 = this.goal.dist; this.goal.dist = clamp(d0 * f, 14, 330); const k = 1 - this.goal.dist / d0; if (at && !this.follow) { this.goal.x += (at.x - this.goal.x) * k; this.goal.z += (at.z - this.goal.z) * k; this.bound(); } }
  rotate(a: number): void { if (!this.cinematic) this.goal.yaw += a; }
  tilt(a: number): void { if (!this.cinematic) this.goal.pitch = clamp(this.goal.pitch + a, 11 * RAD, 82 * RAD); }
  look(p: Partial<Pose3>, snap = false): void { Object.assign(this.goal, p); if (p.yaw !== undefined) this.goal.yaw = this.cur.yaw + wrap(p.yaw - this.cur.yaw); this.bound(); if (snap) { this.cur = { ...this.goal }; } this.vx = this.vz = 0; }
  private bound(): void { const g = this.goal, m = 14; g.x = clamp(g.x, -m, WORLD_W + m); g.z = clamp(g.z, -26, WORLD_H + m); }

  // ---- cinematic --------------------------------------------------------------------------------------------------
  play(shots: Shot[]): void { this.shots = shots; this.shotI = 0; this.shotT = 0; this.cinematic = true; this.follow = null; }
  stop(): void { if (!this.cinematic) return; this.cinematic = false; this.shots = []; this.goal = { ...this.cur, y: 0, dist: clamp(this.cur.dist, 40, 220), pitch: clamp(this.cur.pitch, 24 * RAD, 60 * RAD) }; this.goal.fov = undefined; }
  /** 0..1 blackout used between cinematic cuts. */
  fade = 0;

  update(dt: number): void {
    const g = this.goal, c = this.cur;
    if (this.cinematic && this.shots.length) {
      const s = this.shots[this.shotI]!; this.shotT += dt; const t = clamp(this.shotT / s.time, 0, 1), k = lerp(t, ease(t), 0.6); for (const f of ['x', 'y', 'z', 'pitch', 'dist'] as const) c[f] = lerp(s.from[f], s.to[f], k); c.yaw = s.from.yaw + (s.to.yaw - s.from.yaw) * k; c.fov = lerp(s.from.fov ?? 26, s.to.fov ?? 26, k); this.fade = this.shots.length > 1 ? Math.max(1 - this.shotT / 0.9, 1 - (s.time - this.shotT) / 0.9, 0) : 0; if (this.shotT >= s.time) { this.shotT = 0; this.shotI = (this.shotI + 1) % this.shots.length; }
    } else {
      this.fade = 0; const f = this.follow?.(); if (this.follow && !f) this.follow = null; if (f) { g.x = f.x; g.z = f.z; g.y = f.y + 1.1; } else { g.y = 0; if (!this.held) { g.x += this.vx * dt; g.z += this.vz * dt; const q = Math.exp(-4.2 * dt); this.vx *= q; this.vz *= q; this.bound(); } }
      const r = f ? 5 : 11; c.x = damp(c.x, g.x, r, dt); c.z = damp(c.z, g.z, r, dt); c.y = damp(c.y, g.y, 5, dt); c.dist = Math.exp(damp(Math.log(c.dist), Math.log(g.dist), 8, dt)); c.pitch = damp(c.pitch, g.pitch, 8, dt); c.yaw = damp(c.yaw, g.yaw, 7, dt); c.fov = damp(c.fov ?? this.fov, this.fov, 4, dt);
    }
    // Close views flatten toward street level so storefronts read; the player's own tilt is added on top.
    const near = this.cinematic ? 0 : clamp((60 - c.dist) / 46, 0, 1), pitch = clamp(c.pitch - near * 11 * RAD, 7 * RAD, 84 * RAD), cp = Math.cos(pitch), cam = this.camera; this.focus.set(c.x, c.y + near * 1.4, c.z);
    cam.position.set(c.x - Math.sin(c.yaw) * cp * c.dist, this.focus.y + Math.sin(pitch) * c.dist, c.z + Math.cos(c.yaw) * cp * c.dist); if (this.shake > 0.001) { cam.position.x += (Math.random() - 0.5) * this.shake; cam.position.y += (Math.random() - 0.5) * this.shake; this.shake *= Math.exp(-3 * dt); }
    cam.up.set(0, 1, 0); cam.lookAt(this.focus); const fov = c.fov ?? this.fov; if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; } cam.near = Math.max(0.5, c.dist * 0.04); cam.far = c.dist + 1100;
    if (this.insetX || this.insetY) cam.setViewOffset(this.w, this.h, this.insetX, this.insetY, this.w, this.h); else if (cam.view?.enabled) cam.clearViewOffset(); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  static deg = MathUtils.degToRad;
}
