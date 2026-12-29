import type { Engine } from '../render/engine';
import type { Tools } from './tools';

interface P { x: number; y: number; sx: number; sy: number; moved: boolean; button: number; type: string; t: number }
export interface InputHooks { tap: (x: number, y: number, touch: boolean) => void; key: (k: string, e: KeyboardEvent) => void; activity: () => void }

/** Mouse, touch and keyboard for the 3D view. Gestures: one finger pans or draws, two fingers pinch, twist and tilt. */
export class Input {
  private ptr = new Map<number, P>(); private keys = new Set<string>(); private last = performance.now(); private pinch: { d: number; a: number; x: number; y: number } | null = null; enabled = true; touch = false;

  constructor(private el: HTMLElement, private e: Engine, private tools: Tools, private on: InputHooks) {
    el.addEventListener('pointerdown', (ev) => this.down(ev)); el.addEventListener('pointermove', (ev) => this.move(ev)); el.addEventListener('pointerup', (ev) => this.up(ev)); el.addEventListener('pointercancel', (ev) => this.drop(ev)); el.addEventListener('contextmenu', (ev) => ev.preventDefault());
    el.addEventListener('wheel', (ev) => { ev.preventDefault(); if (!this.enabled) return; on.activity(); const k = ev.deltaMode === 1 ? 18 : 1, d = Math.max(-160, Math.min(160, ev.deltaY * k)); if (ev.ctrlKey) e.rig.zoom(Math.exp(d * 0.008), e.groundAt(ev.clientX, ev.clientY) ?? undefined); else if (ev.shiftKey) e.rig.rotate(d * 0.002); else e.rig.zoom(Math.exp(d * 0.0014), e.groundAt(ev.clientX, ev.clientY) ?? undefined); }, { passive: false });
    for (const n of ['gesturestart', 'gesturechange']) el.addEventListener(n, (ev) => ev.preventDefault(), { passive: false });
    window.addEventListener('keydown', (ev) => { const t = ev.target as HTMLElement; if (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && (t as HTMLInputElement).type !== 'range') return; const k = ev.key.toLowerCase(); if (!ev.ctrlKey && !ev.metaKey) this.keys.add(k); on.activity(); on.key(k, ev); });
    window.addEventListener('keyup', (ev) => this.keys.delete(ev.key.toLowerCase())); window.addEventListener('blur', () => { this.keys.clear(); this.ptr.clear(); this.pinch = null; e.rig.hold(false); });
  }
  private down(ev: PointerEvent): void {
    this.on.activity(); if (!this.enabled) { this.on.tap(ev.clientX, ev.clientY, ev.pointerType === 'touch'); return; } this.touch = ev.pointerType !== 'mouse'; try { this.el.setPointerCapture(ev.pointerId); } catch { /* synthetic pointers cannot be captured */ } this.ptr.set(ev.pointerId, { x: ev.clientX, y: ev.clientY, sx: ev.clientX, sy: ev.clientY, moved: false, button: ev.button, type: ev.pointerType, t: performance.now() }); this.last = performance.now(); (document.activeElement as HTMLElement | null)?.blur?.();
    if (this.ptr.size === 2) { if (this.tools.drawing) this.tools.cancel(); for (const p of this.ptr.values()) p.moved = true; this.pinch = this.measure(); this.e.rig.hold(true); return; }
    if (ev.button === 0 && this.tools.draws) { const p = this.e.groundAt(ev.clientX, ev.clientY); if (p) this.tools.begin(p); } else this.e.rig.hold(true);
  }
  private measure(): { d: number; a: number; x: number; y: number } { const [a, b] = [...this.ptr.values()] as [P, P]; return { d: Math.hypot(a.x - b.x, a.y - b.y), a: Math.atan2(b.y - a.y, b.x - a.x), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
  private move(ev: PointerEvent): void {
    if (!this.enabled) { this.on.activity(); return; } const p = this.ptr.get(ev.pointerId); if (!p) { if (this.tools.active && ev.pointerType === 'mouse') this.tools.hover(this.e.groundAt(ev.clientX, ev.clientY)); return; }
    const dx = ev.clientX - p.x, dy = ev.clientY - p.y, now = performance.now(), dt = Math.max(0.004, (now - this.last) / 1000); p.x = ev.clientX; p.y = ev.clientY; if (Math.hypot(p.x - p.sx, p.y - p.sy) > (p.type === 'touch' ? 9 : 4)) p.moved = true;
    if (this.ptr.size >= 2 && this.pinch) { const m = this.measure(), q = this.pinch, r = this.e.rig; this.pinch = m; if (q.d > 10 && m.d > 10) r.zoom(q.d / m.d, this.e.groundAt(m.x, m.y) ?? undefined); let da = m.a - q.a; da = Math.atan2(Math.sin(da), Math.cos(da)); r.rotate(-da); r.pan(m.x - q.x, m.y - q.y, dt); this.last = now; return; }
    if (this.tools.drawing) { this.tools.hover(this.e.groundAt(ev.clientX, ev.clientY)); return; } if (!p.moved) return; this.last = now;
    if (p.button === 2 || (p.button === 1 && ev.shiftKey)) { this.e.rig.rotate(dx * 0.005); this.e.rig.tilt(dy * 0.004); } else this.e.rig.pan(dx, dy, dt);
  }
  private up(ev: PointerEvent): void {
    const p = this.ptr.get(ev.pointerId); this.ptr.delete(ev.pointerId); if (!p) return; if (this.ptr.size < 2) this.pinch = null; if (this.ptr.size === 0) this.e.rig.hold(false); else { for (const q of this.ptr.values()) { q.sx = q.x; q.sy = q.y; } return; }
    if (this.tools.drawing) { this.tools.end(); return; } if (p.moved || performance.now() - p.t > 700) return; if (p.button === 2) { if (this.tools.active) this.tools.cancel(); return; } if (p.button === 0) this.on.tap(ev.clientX, ev.clientY, p.type === 'touch');
  }
  private drop(ev: PointerEvent): void { this.ptr.delete(ev.pointerId); this.pinch = null; if (this.tools.drawing) this.tools.cancel(); if (!this.ptr.size) this.e.rig.hold(false); }
  /** Held keys glide the camera. */
  frame(dt: number): void { if (!this.enabled || !this.keys.size) return; const k = this.keys, h = (...n: string[]): number => (n.some((q) => k.has(q)) ? 1 : 0), r = this.e.rig; r.drift(h('d', 'arrowright') - h('a', 'arrowleft'), h('s', 'arrowdown') - h('w', 'arrowup'), dt); r.rotate((h('e') - h('q')) * 1.5 * dt); r.tilt((h('pageup') - h('pagedown')) * 0.7 * dt); const z = h('=', '+') - h('-', '_'); if (z) r.zoom(Math.exp(-z * 1.4 * dt)); }
}
