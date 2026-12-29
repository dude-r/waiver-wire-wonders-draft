import type { App } from '../app/app';
import type { Tool } from '../app/tools';
import { BUILDINGS, DECK_PRICE, DECOR, LAWN_PRICE, PATHS, STAIRS, getDef, isBuilding } from '../data/catalog';
import { DIMENSIONS } from '../data/dimensions';
import type { PlaceDef } from '../data/types';
import { Path } from '../world/world';
import { fmt, h, hourLabel, icon } from './dom';

export type CatalogTab = 'building' | 'path' | 'decor' | 'transport' | 'gateway' | 'landscape';
const swatch = (kind: string): HTMLElement => h('span', { class: `sw sw-${kind}` });

/** Horizontal strip above the toolbar, plus the bar that explains the tool in hand. */
export class Catalog {
  tab: CatalogTab | null = null; readonly strip = h('section', { class: 'catalog panel', hidden: true, 'aria-label': 'Catalog' }); readonly bar = h('section', { class: 'toolbarinfo panel', hidden: true, 'aria-live': 'polite' }); private thumbs = new Map<string, string>(); private want: { id: string; img: HTMLImageElement }[] = []; private scroller = h('div', { class: 'cards' }); private info = h('div', { class: 'cinfo' }); private sig = ''; private barKey = '';
  constructor(private app: App) { this.strip.append(this.info, this.scroller); this.scroller.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { this.scroller.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false }); }

  toggle(t: CatalogTab): void { if (this.tab === t) this.close(); else { this.app.useTool({ kind: 'none' }); this.app.inspector.close(); this.app.panels.close(); this.tab = t; this.sig = ''; this.draw(); } this.app.audio.play('open'); this.app.hud.update(0, true); }
  close(): void { this.tab = null; this.strip.hidden = true; this.want = []; }

  private card(o: { name: string; price?: string; lock?: string | null; media: HTMLElement; blurb: string; poor?: boolean; on: () => void; badge?: string }): HTMLElement {
    const show = (): void => { this.info.replaceChildren(h('b', null, o.name), h('span', null, o.lock ?? o.blurb)); }; const b = h('button', { type: 'button', class: `card${o.lock ? ' locked' : ''}${o.poor ? ' poor' : ''}`, 'aria-disabled': o.lock ? 'true' : undefined, 'aria-label': `${o.name}. ${o.lock ?? o.price ?? ''}`, onpointerenter: show, onfocus: show, onclick: () => { show(); if (o.lock) { this.app.audio.play('deny'); return; } o.on(); } }, h('span', { class: 'media' }, o.media, o.badge ? h('em', null, o.badge) : null), h('span', { class: 'nm' }, o.name), h('span', { class: 'pr num' }, o.lock ?? o.price ?? '')); return b;
  }
  private item(d: PlaceDef, tool: Tool, badge?: string): HTMLElement {
    const g = this.app.game, img = h('img', { alt: '', width: 160, height: 120, draggable: 'false' }), have = this.thumbs.get(d.id); if (have) img.src = have; else this.want.push({ id: d.id, img }); const b = isBuilding(d) ? d.business : undefined, extra = b ? ` Open ${b.hours[0] === 0 && b.hours[1] === 24 ? 'all hours' : `${hourLabel(b.hours[0])} to ${hourLabel(b.hours[1])}`}, seats ${b.capacity}, about ${b.transaction} a customer.` : '';
    return this.card({ name: d.name, price: badge ? 'Stored' : fmt(d.price), lock: badge ? null : g.lockReason(d), media: img, blurb: `${d.blurb}${extra}`, poor: !badge && !g.economy.canAfford(d.price), badge, on: () => this.app.useTool(tool) });
  }
  draw(): void {
    const t = this.tab, g = this.app.game; if (!t) return; const sig = `${t}|${g.progression.level}|${g.unlocked.size}|${g.storage.length}|${Math.floor(g.economy.credits / 200)}`; if (sig === this.sig) return; const keep = this.sig.startsWith(`${t}|`) ? this.scroller.scrollLeft : 0; this.sig = sig; this.want = []; const cards: HTMLElement[] = [], place = (d: PlaceDef): HTMLElement => this.item(d, { kind: 'place', def: d.id, storage: -1 }); let title = 'Buildings', note = 'Every building needs its entrance on a path.';
    if (t === 'building') { g.storage.forEach((s, i) => { const d = getDef(s.def); if (isBuilding(d)) cards.push(this.item(d, { kind: 'place', def: s.def, storage: i }, `L${s.level}`)); }); cards.push(...BUILDINGS.filter((b) => b.category === 'building').map(place)); }
    if (t === 'path') { title = 'Paths'; note = 'Drag across the ground to lay them.'; const kinds = ['slab', 'asphalt', 'plaza']; cards.push(...PATHS.map((p, i) => this.card({ name: p.name, price: `${p.price} a square`, media: swatch(kinds[i]!), blurb: p.blurb, on: () => this.app.useTool({ kind: 'pave', path: p.id }) })), this.walkCard(), place(STAIRS), this.card({ name: 'Remove paving', price: 'Free', media: h('span', { class: 'sw' }, icon('trash', 26)), blurb: 'Clears paths and lawn. No refund.', on: () => this.app.useTool({ kind: 'pave', path: Path.None }) })); }
    if (t === 'decor') { title = 'Decorations'; note = 'Lights and seating lift the mood of everyone passing.'; g.storage.forEach((s, i) => { const d = getDef(s.def); if (d.category === 'decor') cards.push(this.item(d, { kind: 'place', def: s.def, storage: i }, 'Kept')); }); cards.push(...DECOR.filter((d) => d.category === 'decor').map(place)); }
    if (t === 'landscape') { title = 'Landscaping'; note = 'Planting softens the concrete.'; cards.push(this.card({ name: 'Lawn', price: `${LAWN_PRICE} a square`, media: swatch('lawn'), blurb: 'Wet grass for park corners. Visitors walk around it.', on: () => this.app.useTool({ kind: 'pave', path: Path.Lawn }) })); g.storage.forEach((s, i) => { const d = getDef(s.def); if (d.category === 'landscape') cards.push(this.item(d, { kind: 'place', def: s.def, storage: i }, 'Kept')); }); cards.push(...DECOR.filter((d) => d.category === 'landscape').map(place)); }
    if (t === 'transport') { title = 'Transportation'; note = 'The elevated line already runs through the district and brings passengers to the terminal.'; cards.push(this.walkCard(), place(STAIRS), this.card({ name: 'Remove walkway', price: 'Free', media: h('span', { class: 'sw' }, icon('trash', 26)), blurb: 'Takes down walkway sections. No refund.', on: () => this.app.useTool({ kind: 'deck', on: false }) }), this.card({ name: 'Watch the train', price: 'Elevated line', media: h('span', { class: 'sw' }, icon('transit', 26)), blurb: 'Rides the camera along with the next train.', on: () => { this.close(); this.app.followTrain(); } })); }
    if (t === 'gateway') { title = 'Gateways'; note = 'A gateway opens a dimension and lets its people through.'; cards.push(...BUILDINGS.filter((b) => b.category === 'gateway').map(place), ...DIMENSIONS.filter((d) => !d.playable).map((d) => this.card({ name: d.name, lock: 'Not in this version', media: h('span', { class: 'sw sw-gate' }, icon('gate', 28)), blurb: d.subtitle, on: () => {} }))); }
    this.info.replaceChildren(h('b', null, title), h('span', null, note)); this.scroller.replaceChildren(...cards); this.scroller.scrollLeft = keep; this.strip.hidden = false;
  }
  private walkCard(): HTMLElement { return this.card({ name: 'Elevated walkway', price: `${DECK_PRICE} a square`, media: swatch('deck'), blurb: 'A lit bridge 5 metres up. Join it to the street with stairs at both ends.', on: () => this.app.useTool({ kind: 'deck', on: true }) }); }
  /** Renders at most one missing thumbnail per call, so opening the catalog never stalls. */
  tick(): void { const w = this.want.shift(); if (w) { let u = this.thumbs.get(w.id); if (!u) { u = this.app.engine.thumbnail(w.id, 160, 120); this.thumbs.set(w.id, u); } w.img.src = u; } }

  // ---- tool bar ---------------------------------------------------------------------------------------------------
  drawBar(): void {
    const T = this.app.tools, s = T.status; if (!T.active) { this.bar.hidden = true; this.barKey = ''; return; } const key = `${s.title}|${s.detail}|${s.tone}|${s.canConfirm}|${T.brush}|${this.app.input.touch}`; if (key === this.barKey) return; this.barKey = key; this.bar.hidden = false; this.bar.dataset['tone'] = s.tone; const touch = this.app.input.touch;
    this.bar.replaceChildren(h('div', { class: 'txt' }, h('b', null, s.title), h('span', { class: 'num' }, s.detail)), s.brush ? h('div', { class: 'seg', role: 'group', 'aria-label': 'Brush' }, ([1, 2, 3, 'area'] as const).map((b) => h('button', { type: 'button', 'aria-pressed': T.brush === b ? 'true' : 'false', onclick: () => { T.brush = b; this.barKey = ''; this.drawBar(); } }, b === 'area' ? 'Area' : `${b} wide`))) : '', s.rotates ? h('button', { type: 'button', class: 'ib', 'aria-label': 'Rotate', title: 'Rotate (R)', onclick: () => T.rotate() }, icon('turn')) : '', touch && s.canConfirm ? h('button', { type: 'button', class: 'ib go', 'aria-label': 'Confirm', onclick: () => T.commit() }, icon('check')) : '', h('button', { type: 'button', class: 'ib', 'aria-label': 'Close tool', title: 'Close (Esc)', onclick: () => this.app.useTool({ kind: 'none' }) }, icon('close')));
  }
}
