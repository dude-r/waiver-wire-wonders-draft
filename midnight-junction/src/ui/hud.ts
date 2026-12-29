import type { App } from '../app/app';
import { OVERLAYS, type OverlayId } from '../app/overlays';
import { xpFor } from '../sim/progression';
import { WEATHER, type WeatherKind } from '../sim/weather';
import type { CatalogTab } from './catalog';
import { fmt, h, icon, signed } from './dom';

const iconButton = (name: string, label: string, on: () => void, o: { key?: string; cls?: string; size?: number } = {}): HTMLButtonElement => h('button', { type: 'button', class: `ib ${o.cls ?? ''}`, 'aria-label': label, title: o.key ? `${label} (${o.key})` : label, onclick: on }, icon(name, o.size ?? 20));
const TABS: [CatalogTab, string, string][] = [['building', 'building', 'Buildings'], ['path', 'path', 'Paths'], ['decor', 'decor', 'Decorations'], ['transport', 'transit', 'Transportation'], ['gateway', 'gate', 'Gateways'], ['landscape', 'tree', 'Landscaping']];

/** Corners and toolbar. Text nodes are only written when their value changes. */
export class Hud {
  readonly root: HTMLElement; private t = 0; private cache = new Map<Node, string>();
  private credits = h('b', { class: 'num' }); private rate = h('small', { class: 'num' }); private level = h('b', { class: 'num' }); private xp = h('i', null); private rep = h('b', { class: 'num' }); private goal = h('button', { type: 'button', class: 'goal', onclick: () => this.app.panels.toggle('milestones') });
  private clock = h('b', { class: 'num' }); private phase = h('small', null); private wx = h('span', { class: 'wx' }); private wxKind = ''; private speed: HTMLButtonElement[] = []; private tabs = new Map<string, HTMLButtonElement>(); private legend = h('div', { class: 'legend panel', hidden: true }); private people = h('small', { class: 'num' }); private overlayBtn: HTMLButtonElement; private fps = h('small', { class: 'fps num', hidden: true });
  private toolbar: HTMLElement; private undoBtn: HTMLButtonElement; private cinemaHint = h('div', { class: 'cinehint', hidden: true });

  constructor(private app: App) {
    const a = app, money = h('button', { type: 'button', class: 'stat', title: 'Finances', onclick: () => a.panels.toggle('finance') }, h('span', { class: 'lab' }, 'Credits'), this.credits, this.rate), lvl = h('button', { type: 'button', class: 'stat', title: 'Milestones', onclick: () => a.panels.toggle('milestones') }, h('span', { class: 'lab' }, 'Level'), this.level, h('span', { class: 'xp' }, this.xp)), rep = h('button', { type: 'button', class: 'stat', title: 'District journal', onclick: () => a.panels.toggle('journal') }, h('span', { class: 'lab' }, 'Reputation'), this.rep, this.people);
    const sp: [number, string, string, string][] = [[0, 'pause', 'Pause', 'Space'], [1, 'play', 'Normal speed', '1'], [2, 'fast', 'Double speed', '2'], [4, 'faster', 'Four times speed', '3']]; this.speed = sp.map(([v, ic, l, k]) => iconButton(ic, l, () => a.setSpeed(v), { key: k, cls: 'sm', size: 16 }));
    for (const [id, ic, l] of TABS) { const b = iconButton(ic, l, () => a.catalog.toggle(id), { size: 22 }); b.append(h('span', { class: 'tip' }, l)); this.tabs.set(id, b); } const dem = iconButton('demolish', 'Demolition', () => a.useTool(a.tools.tool.kind === 'demolish' ? { kind: 'none' } : { kind: 'demolish' }), { key: 'X', size: 22 }); dem.append(h('span', { class: 'tip' }, 'Demolition')); this.tabs.set('demolish', dem); const land = iconButton('land', 'Buy land', () => a.useTool(a.tools.tool.kind === 'land' ? { kind: 'none' } : { kind: 'land' }), { size: 22 }); land.append(h('span', { class: 'tip' }, 'Buy land')); this.tabs.set('land', land); this.undoBtn = iconButton('undo', 'Undo', () => a.undo(), { key: 'Ctrl+Z', size: 20 }); this.undoBtn.append(h('span', { class: 'tip' }, 'Undo'));
    this.toolbar = h('nav', { class: 'toolbar panel', 'aria-label': 'Construction' }, [...this.tabs.values()], h('span', { class: 'sep' }), this.undoBtn);
    this.overlayBtn = iconButton('layers', 'Map overlays', () => this.toggleOverlayMenu(), { key: 'O' });
    this.root = h('div', { class: 'hud' }, h('header', { class: 'tl' }, h('div', { class: 'stats' }, money, lvl, rep), this.goal), h('div', { class: 'tr' }, h('div', { class: 'time' }, this.wx, h('span', { class: 'tcol' }, this.clock, this.phase)), h('div', { class: 'speeds', role: 'group', 'aria-label': 'Speed' }, this.speed), this.fps), this.toolbar,
      h('div', { class: 'br' }, h('div', { class: 'camgrp' }, iconButton('rotl', 'Rotate left', () => a.engine.rig.rotate(-Math.PI / 4), { key: 'Q' }), iconButton('rotr', 'Rotate right', () => a.engine.rig.rotate(Math.PI / 4), { key: 'E' }), iconButton('plus', 'Zoom in', () => a.engine.rig.zoom(0.66), { key: '+' }), iconButton('minus', 'Zoom out', () => a.engine.rig.zoom(1.5), { key: '-' })), h('div', null, iconButton('film', 'Cinematic mode', () => a.cinematic(true), { key: 'C' }), this.overlayBtn, iconButton('sliders', 'Settings', () => a.panels.toggle('settings')))), this.legend, this.cinemaHint);
  }
  private set(n: HTMLElement, v: string): void { if (this.cache.get(n) !== v) { this.cache.set(n, v); n.textContent = v; } }

  hint(text: string): void { this.cinemaHint.textContent = text; this.cinemaHint.hidden = !text; }
  toggleOverlayMenu(): void {
    const a = this.app; if (!this.legend.hidden) { a.setOverlay(null); this.legend.hidden = true; this.overlayBtn.setAttribute('aria-pressed', 'false'); return; } this.legend.hidden = false; this.overlayBtn.setAttribute('aria-pressed', 'true'); a.setOverlay(a.overlay ?? 'traffic'); this.drawLegend();
  }
  private drawLegend(): void { const a = this.app, cur = OVERLAYS.find((o) => o.id === a.overlay)!; this.legend.replaceChildren(h('div', { class: 'olist' }, OVERLAYS.map((o) => h('button', { type: 'button', 'aria-pressed': o.id === cur.id ? 'true' : 'false', onclick: () => { a.setOverlay(o.id as OverlayId); this.drawLegend(); } }, o.name))), h('div', { class: 'ramp' }), h('div', { class: 'ends' }, h('span', null, cur.low), h('span', null, cur.high)), h('p', null, cur.note)); }

  update(dt: number, force = false): void {
    if ((this.t += dt) < 0.2 && !force) return; this.t = 0; const a = this.app, g = a.game, P = g.progression;
    this.set(this.credits, g.economy.unlimited ? 'Unlimited' : fmt(g.economy.credits)); this.credits.classList.toggle('neg', !g.economy.unlimited && g.economy.credits < 0); this.set(this.rate, `${signed(g.economy.incomeRate)} a minute`); this.set(this.level, String(P.level)); this.xp.style.width = `${Math.min(100, (P.xp / xpFor(P.level)) * 100)}%`; this.set(this.rep, String(Math.round(g.reputation))); this.set(this.people, `${fmt(g.visitors.list.length)} visitors`);
    this.set(this.clock, g.clock.label); this.set(this.phase, `Day ${g.clock.day}, ${WEATHER[g.weather.kind].name.toLowerCase()}`); if (this.wxKind !== g.weather.kind) { this.wxKind = g.weather.kind; this.wx.replaceChildren(icon(g.weather.kind as WeatherKind, 22)); }
    this.speed.forEach((b, i) => { const v = [0, 1, 2, 4][i]!; b.setAttribute('aria-pressed', (g.paused ? v === 0 : v === g.speed) ? 'true' : 'false'); }); const m = g.mode === 'career' ? P.current : undefined, pr = m?.progress?.(g); this.set(this.goal, m ? `${m.hint}${pr ? `  ${fmt(Math.min(pr[0], pr[1]))}/${fmt(pr[1])}` : ''}` : ''); this.goal.hidden = !m;
    for (const [id, b] of this.tabs) b.setAttribute('aria-pressed', a.catalog.tab === id || a.tools.tool.kind === id ? 'true' : 'false'); this.undoBtn.disabled = !g.undoLabel; this.undoBtn.title = g.undoLabel ? `Undo: ${g.undoLabel} (Ctrl+Z)` : 'Nothing to undo';
    this.fps.hidden = !a.settings.showFps; if (!this.fps.hidden) { const s = a.engine.stats; this.set(this.fps, `${Math.round(s.fps)} fps, ${s.calls} calls, ${(s.triangles / 1e6).toFixed(1)}M tris, ${a.engine.quality}`); }
  }
}
