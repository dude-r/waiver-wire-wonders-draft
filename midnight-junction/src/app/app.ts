import { Audio } from '../audio/audio';
import { GATE_X } from '../core/constants';
import { getDef } from '../data/catalog';
import { Engine } from '../render/engine';
import { type Quality } from '../render/types';
import { SaveSlots, type SaveData, type Slot, openStore, offlineEarnings, pack, restore, serialize, unpack } from '../save/save';
import { type Settings, loadSettings, storeSettings } from '../settings';
import { Game, type Mode, type Notice } from '../sim/game';
import { buildShowcase } from '../sim/showcase';
import { MILESTONES } from '../sim/progression';
import { Catalog } from '../ui/catalog';
import { fmt, h } from '../ui/dom';
import { Hud } from '../ui/hud';
import { Inspector } from '../ui/inspector';
import { Menu } from '../ui/menu';
import { Panels } from '../ui/panels';
import { entityCenter } from '../world/world';
import { shots } from './cinema';
import { Input } from './input';
import { type OverlayId, overlayValues } from './overlays';
import { type Tool, Tools } from './tools';

const RAD = Math.PI / 180;
const TIERS: Quality[] = ['low', 'medium', 'high', 'ultra'];
export type Phase = 'menu' | 'play';

/** Owns the systems and moves between title screen, play and cinematic view. */
export class App {
  readonly game = new Game(); readonly engine: Engine; readonly audio = new Audio(); readonly slots: SaveSlots; readonly persistent: boolean; readonly settings: Settings; readonly tools: Tools; readonly input: Input; readonly hud: Hud; readonly catalog: Catalog; readonly inspector: Inspector; readonly panels: Panels; readonly menu: Menu;
  phase: Phase = 'menu'; overlay: OverlayId | null = null; riding = false; uiHidden = false; private store; private ui: HTMLElement; private toasts = h('div', { class: 'toasts', role: 'status' }); private veil = h('div', { class: 'veil' }); private saveT = 0; private overlayT = 0; private gov = { t: 0, n: 0, warm: 0, scale: 1 }; private name = 'Midnight Junction'; private last = 0;

  constructor(canvas: HTMLCanvasElement, root: HTMLElement) {
    const s = openStore(); this.store = s.store; this.persistent = s.persistent; this.slots = new SaveSlots(s.store); this.settings = loadSettings(s.store); this.stage(); this.engine = new Engine(canvas, this.game, this.settings.quality === 'auto' ? this.guessQuality() : this.settings.quality);
    this.tools = new Tools(this.game, this.engine); this.hud = new Hud(this); this.catalog = new Catalog(this); this.inspector = new Inspector(this); this.panels = new Panels(this); this.menu = new Menu(this); this.input = new Input(canvas, this.engine, this.tools, { tap: (x, y, t) => this.tap(x, y, t), key: (k, e) => this.key(k, e), activity: () => this.audio.start() });
    this.ui = h('div', { class: 'ui' }, this.hud.root, this.catalog.strip, this.catalog.bar, this.inspector.root); root.append(this.veil, this.ui, this.menu.root, this.panels.root, this.toasts); this.tools.onChange = () => { this.catalog.drawBar(); this.hud.update(0, true); }; this.tools.onResult = (w, why) => { if (w === 'deny') this.fail(why); else this.audio.play(w === 'store' ? 'place' : w); };
    root.addEventListener('pointerdown', () => this.audio.start(), { capture: true }); root.addEventListener('click', (e) => { if ((e.target as HTMLElement).closest('button') && !(e.target as HTMLElement).closest('.toolbar')) this.audio.play('tick'); });
    this.wire(); this.applySettings(false); this.resize(); window.addEventListener('resize', () => this.resize()); document.addEventListener('visibilitychange', () => { this.audio.suspend(document.hidden); if (document.hidden) this.autosave(); this.last = 0; }); window.addEventListener('pagehide', () => this.autosave()); this.toMenu(true);
  }
  private stage(): void { const g = this.game; g.reset('showcase'); buildShowcase(g); g.visitors.populate(g.visitors.maxPopulation); for (const m of MILESTONES) g.progression.completed.add(m.id); }
  private guessQuality(): Quality { const touch = matchMedia('(pointer: coarse)').matches; return touch ? (Math.min(screen.width, screen.height) < 700 ? 'low' : 'medium') : 'high'; }

  private wire(): void {
    const E = this.game.events; E.on('notice', (n: Notice) => { this.toast(n.tone, n.title, n.text); this.audio.play(n.tone === 'level' ? 'level' : n.tone === 'goal' ? 'goal' : 'tick'); }); E.on('discovery', (j) => { if (this.phase === 'play') this.toast('info', j.text, undefined, () => this.goTo(j.x, j.z, 75)); });
    E.on('day', (r) => { if (this.phase === 'play') this.toast(r.net < 0 ? 'warn' : 'info', `Day ${r.day} closed at ${r.net < 0 ? '−' : '+'}${fmt(Math.abs(r.net))}`, `${fmt(r.visitors)} arrivals`, () => this.panels.show('finance')); }); E.on('sale', (s) => { const f = this.engine.rig.focus; if (this.engine.rig.dist < 90 && Math.hypot(s.x - f.x, s.z - f.z) < 40) this.audio.play('coin'); });
    E.on('gateway', (e) => { this.audio.play('gateway'); const d = getDef(e.def), c = entityCenter(d, e.x, e.z, e.rot), y = e.rot * 90 * RAD; this.engine.rig.look({ x: c.x, z: c.z, dist: 74, yaw: y + 0.5, pitch: 20 * RAD }); this.toast('level', `${d.name} is waking up`, 'Neo Tokyo buildings and visitors are now available'); }); E.on('surge', () => this.audio.play('surge')); this.engine.environs.onTrain = (w) => { this.audio.play('train'); if (w === 'arrive') this.game.visitors.board(4); };
  }

  // ---- modes ------------------------------------------------------------------------------------------------------
  private fade(run: () => void): void { this.veil.classList.add('on'); setTimeout(() => { run(); this.last = 0; setTimeout(() => this.veil.classList.remove('on'), 120); }, 380); }
  private enter(): void { this.phase = 'play'; document.body.dataset['phase'] = 'play'; this.menu.hide(); this.panels.close(); this.toasts.replaceChildren(); this.engine.rig.stop(); this.input.enabled = true; this.uiHidden = false; this.setOverlay(null); this.syncUi(); this.saveT = 0; this.engine.rig.follow = null; this.riding = false; }
  private home(dist = 150): void { const p = innerWidth < innerHeight; this.engine.rig.look({ x: GATE_X, z: p ? 20 : 24, yaw: 36 * RAD, pitch: 35 * RAD, dist }, true); }
  toMenu(first = false): void {
    const go = (): void => { if (!first) { this.autosave(); this.closeAll(); this.stage(); this.game.events.emit('reset', undefined); } this.phase = 'menu'; document.body.dataset['phase'] = 'menu'; this.game.clock.hour = 21.4; this.game.clock.dayLength = 1800; this.game.weather.set('light', true); this.input.enabled = false; this.toasts.replaceChildren(); this.engine.rig.play(this.titleShots()); this.syncUi(); this.menu.show(); }; if (first) go(); else this.fade(go);
  }
  private titleShots(): Parameters<Engine['rig']['play']>[0] { const a = shots(this.game)[0]!; const wide = innerWidth > innerHeight, off = wide ? -26 : 0, m = (p: typeof a.from, d: number): typeof a.from => ({ ...p, x: p.x + off, dist: wide ? p.dist * d : p.dist * d * 1.15, fov: wide ? 26 : 38 }); const A = m(a.from, 0.92), B = m(a.to, 0.98); return [{ from: A, to: B, time: 46 }, { from: B, to: A, time: 46 }]; }
  startNew(mode: Mode): void { this.fade(() => { this.closeAll(); this.game.reset(mode); this.game.events.emit('reset', undefined); this.enter(); this.home(mode === 'sandbox' ? 190 : 140); if (mode === 'career') this.toast('info', 'The gateway is open', 'Lay a path from the steps, then give people somewhere to go'); }); }
  startShowcase(): void { this.fade(() => { this.closeAll(); if (this.game.mode !== 'showcase') { this.stage(); this.game.events.emit('reset', undefined); } this.enter(); this.home(175); this.toast('info', 'Showcase district', 'Tap anything to inspect it. Changes here are not saved'); }); }
  private closeAll(): void { this.useTool({ kind: 'none' }); this.catalog.close(); this.inspector.close(); this.panels.close(); this.engine.rig.follow = null; }

  // ---- saves ------------------------------------------------------------------------------------------------------
  private snapshot(): SaveData { const p = this.engine.rig.pose; return serialize(this.game, this.name, { x: p.x, z: p.z, yaw: p.yaw, pitch: p.pitch, dist: p.dist }); }
  save(slot: Slot, quiet = false): boolean { try { this.slots.write(slot, this.snapshot()); if (!quiet) { this.audio.play('save'); this.toast('info', slot === 'auto' ? 'Autosaved' : `Saved to slot ${slot}`); } return true; } catch { this.toast('warn', 'Could not save', 'Browser storage is full or blocked. Export the save instead'); return false; } }
  autosave(): void { if (this.phase === 'play' && this.game.mode !== 'showcase' && this.settings.autosave) this.save('auto', true); }
  private open(d: SaveData, away: boolean): void {
    this.fade(() => { this.closeAll(); let skipped = 0; try { skipped = restore(this.game, d).skipped; } catch { this.toast('warn', 'That save could not be opened'); return; } this.game.events.emit('reset', undefined); this.enter(); const c = d.camera; if (c && [c.x, c.z, c.yaw, c.pitch, c.dist].every(Number.isFinite)) this.engine.rig.look(c, true); else this.home(); if (skipped) this.toast('warn', `${skipped} items could not be restored`); const o = away ? offlineEarnings(d, Date.now(), this.settings.offlineHours) : { credits: 0, hours: 0 }; if (o.credits > 0) { this.game.economy.credits += o.credits; this.toast('goal', `${fmt(o.credits)} credits while you were away`, `${o.hours.toFixed(1)} hours of quiet trade`); } });
  }
  load(slot: Slot, away = true): void { try { const r = this.slots.read(slot); if (!r) return; this.open(r.data, away); if (r.recovered) setTimeout(() => this.toast('warn', 'The latest save was damaged', 'Restored the previous good copy'), 900); } catch (e) { this.toast('warn', 'That save could not be opened', (e as Error).message); } }
  exportSave(): string { return pack(this.snapshot()); }
  importSave(text: string): string { if (!text.trim()) return 'Paste a save first.'; try { this.open(unpack(text), false); return ''; } catch (e) { return (e as Error).message; } }

  // ---- actions ----------------------------------------------------------------------------------------------------
  useTool(t: Tool): void { if (t.kind !== 'none') { this.catalog.close(); this.inspector.close(); this.panels.close(); } if (t.kind === 'none' && !this.tools.active) return; this.tools.use(t); }
  undo(): void { const l = this.game.undo(); if (l) { this.audio.play('place'); this.toast('info', `Undone: ${l}`); this.inspector.close(); this.tools.refresh(); } }
  setSpeed(v: number): void { const g = this.game; if (v === 0) g.paused = !g.paused; else { g.paused = false; g.speed = v; } this.hud.update(0, true); }
  fail(why?: string): void { this.audio.play('deny'); this.toast('warn', why ?? 'That does not work here'); }
  goTo(x: number, z: number, dist = 80): void { this.riding = false; this.engine.rig.follow = null; this.engine.rig.look({ x, z, dist }); }
  goToEntity(id: number): void { const e = this.game.world.entities.get(id); if (!e) return; const c = entityCenter(getDef(e.def), e.x, e.z, e.rot); this.goTo(c.x, c.z, 80); this.inspector.entity(id); }
  followVisitor(id: number): void { this.riding = false; const r = this.engine.rig; r.follow = () => { const v = this.game.visitors.get(id); if (!v) return null; const k = this.game.alpha; return { x: v.px + (v.x - v.px) * k, y: v.y, z: v.pz + (v.z - v.pz) * k }; }; if (r.dist > 48) r.look({ dist: 34 }); }
  followTrain(): void { this.riding = true; this.engine.rig.follow = () => { const p = this.engine.environs.trainPos; return { x: p.x, y: 8, z: p.z }; }; this.engine.rig.look({ dist: 90, pitch: 24 * RAD }); this.toast('info', 'Riding along with the train', 'Drag to let go'); }
  setOverlay(o: OverlayId | null): void { this.overlay = o; this.overlayT = 9; if (!o) this.engine.ground.setOverlay(null); }
  cinematic(on: boolean): void { const r = this.engine.rig; if (on === r.cinematic || this.phase !== 'play') return; if (on) { this.closeAll(); this.setOverlay(null); r.play(shots(this.game)); this.input.enabled = false; this.hud.hint('Tap or press Esc to return'); setTimeout(() => this.hud.hint(''), 3200); } else { r.stop(); this.input.enabled = true; this.hud.hint(''); } this.syncUi(); }
  private syncUi(): void { const c = this.engine.rig.cinematic; document.body.dataset['cine'] = c ? '1' : ''; this.ui.dataset['hidden'] = c || this.uiHidden || this.phase !== 'play' ? '1' : ''; this.toasts.style.visibility = c || this.uiHidden ? 'hidden' : ''; }
  applySettings(store = true): void { const S = this.settings, e = this.engine; e.permanentNight = S.permanentNight; e.reducedFlash = S.reducedFlash; this.audio.set(S.volumes); if (S.quality !== 'auto') { this.gov.scale = 1; e.resolutionScale = 1; e.setQuality(S.quality); this.resize(); } else if (store) { this.gov = { t: 0, n: 0, warm: 0, scale: this.gov.scale }; } if (store) storeSettings(this.store, S); }
  resize(): void { this.engine.resize(innerWidth, innerHeight); }
  toast(tone: Notice['tone'], title: string, text?: string, on?: () => void): void { if (this.phase !== 'play' && tone !== 'warn') return; const el = h(on ? 'button' : 'div', { class: `toast panel ${tone}`, onclick: () => { on?.(); el.remove(); } }, h('b', null, title), text ? h('span', null, text) : null); this.toasts.append(el); while (this.toasts.children.length > 2) this.toasts.firstElementChild!.remove(); setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, tone === 'warn' ? 3800 : 6000); }

  private tap(x: number, y: number, touch: boolean): void {
    if (this.engine.rig.cinematic) { this.cinematic(false); return; } if (this.phase !== 'play') return; if (this.uiHidden) { this.uiHidden = false; this.syncUi(); return; } const T = this.tools, p = this.engine.groundAt(x, y); if (T.active) { if (T.draws || !p) return; T.hover(p); if (!touch) T.commit(); return; }
    const v = this.engine.rig.dist < 170 ? this.engine.pickVisitor(x, y, touch ? 26 : 14) : null; if (v) { this.inspector.visitor(v); this.audio.play('tick'); return; } const e = this.engine.pickEntity(x, y); if (e) { this.inspector.entity(e.id); this.audio.play('tick'); return; } this.inspector.close(); this.catalog.close(); this.panels.close();
  }
  private key(k: string, e: KeyboardEvent): void {
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); if (this.phase === 'play') this.undo(); return; } if (e.ctrlKey || e.metaKey || e.altKey) return; if (this.engine.rig.cinematic && this.phase === 'play') { if (k === 'escape' || k === 'c') this.cinematic(false); return; } if (this.phase !== 'play') { if (k === 'escape') this.panels.close(); return; }
    if (e.target instanceof HTMLButtonElement && (k === ' ' || k === 'enter')) return;
    switch (k) { case 'escape': if (this.uiHidden) { this.uiHidden = false; this.syncUi(); } else if (this.tools.active) this.tools.cancel(); else if (this.catalog.tab) this.catalog.close(); else if (this.panels.open) this.panels.close(); else if (this.inspector.target) this.inspector.close(); else this.panels.show('settings'); break; case ' ': e.preventDefault(); this.setSpeed(0); break; case '1': this.setSpeed(1); break; case '2': this.setSpeed(2); break; case '3': this.setSpeed(4); break; case 'r': this.tools.rotate(e.shiftKey ? -1 : 1); break; case 'x': this.useTool(this.tools.tool.kind === 'demolish' ? { kind: 'none' } : { kind: 'demolish' }); break; case 'o': this.hud.toggleOverlayMenu(); break; case 'c': this.cinematic(true); break; case 'h': this.uiHidden = !this.uiHidden; this.syncUi(); break; case 'f': { const T = this.inspector.target; if (T?.kind === 'visitor') this.followVisitor(T.id); break; } case 'enter': if (this.tools.active) this.tools.commit(); break; case 'b': this.catalog.toggle('building'); break; case 'p': this.catalog.toggle('path'); break; default: }
  }

  // ---- frame ------------------------------------------------------------------------------------------------------
  /** Lowers resolution, then tier, when Auto is on and the device cannot keep up. Never raises it mid-session. */
  private govern(raw: number): void {
    const G = this.gov; if (this.settings.quality !== 'auto' || document.hidden || raw > 1.5) return; if ((G.warm += raw) < 3) return; G.t += raw; G.n++; if (G.t < 3 || G.n < 4) return; const fps = G.n / G.t; G.t = G.n = 0; const i = TIERS.indexOf(this.engine.quality), touch = matchMedia('(pointer: coarse)').matches, floor = touch ? 27 : 45; if (fps >= floor) return;
    if (G.scale > 0.75 && fps > floor * 0.6) G.scale -= 0.15; else if (i > 0) { this.engine.setQuality(TIERS[i - 1]!); G.scale = 1; } else if (G.scale > 0.55) G.scale -= 0.15; else return; this.engine.resolutionScale = G.scale; this.resize(); G.warm = 0;
  }
  frame(now: number): void {
    const raw = this.last ? (now - this.last) / 1000 : 0.016; this.last = now; const dt = Math.min(0.1, Math.max(0.001, raw)); this.govern(raw); this.advance(dt);
  }
  /** One frame of everything, also used directly by the automated tests. */
  advance(dt: number): void {
    const g = this.game, r = this.engine.rig; this.input.frame(dt); g.update(dt); if (this.riding && !r.follow) this.riding = false; const sim = g.paused ? 0 : dt * g.speed; if (this.overlay && (this.overlayT += dt) > 0.6) { this.overlayT = 0; this.engine.ground.setOverlay(overlayValues(g, this.overlay)); } this.engine.atmosphere.workLight = this.tools.active || this.catalog.tab ? 1 : 0; this.engine.render(dt, sim); this.veil.style.setProperty('--cut', String(r.cinematic && this.phase === 'play' ? r.fade : 0));
    if (this.phase === 'play') { this.hud.update(dt); this.inspector.update(dt); this.panels.update(dt); if (this.catalog.tab) { this.catalog.draw(); this.catalog.tick(); } if ((this.saveT += dt) > 60) { this.saveT = 0; this.autosave(); } } const tr = this.engine.environs; this.audio.update(g, { x: r.focus.x, z: r.focus.z, dist: r.dist, train: { x: tr.trainPos.x, z: tr.trainPos.z, v: tr.train.v } }, dt);
  }
}
