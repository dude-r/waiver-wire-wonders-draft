import type { App } from '../app/app';
import { confirmButton, h } from './dom';

/** Title screen over the running showcase. */
export class Menu {
  readonly root = h('main', { class: 'menu', hidden: true });
  constructor(private app: App) {}
  show(): void {
    const a = this.app, last = a.slots.latest(), auto = a.slots.meta('auto'), item = (l: string, s: string, on: () => void): HTMLElement => h('button', { type: 'button', class: 'mi', onclick: on }, h('b', null, l), h('span', null, s)); const m = last ? a.slots.meta(last) : null; const fresh = (mode: 'career' | 'sandbox', l: string, s: string): HTMLElement => { const go = (): void => a.startNew(mode); if (!auto) return item(l, s, go); const b = confirmButton(l, 'This replaces your autosave. Press again', go, 'mi'); return h('div', { class: 'miw' }, b, h('span', null, s)); };
    this.root.replaceChildren(h('div', { class: 'mbox' }, h('h1', null, h('span', null, 'Midnight'), h('span', null, 'Junction')), h('nav', { 'aria-label': 'Main menu' }, m && m !== 'damaged' && last ? item('Continue', `${m.mode === 'sandbox' ? 'Sandbox' : 'Career'}, day ${m.day}, level ${m.level}`, () => a.load(last, true)) : null, fresh('career', 'New career', '25,000 credits and an empty plot by the gateway'), fresh('sandbox', 'Sandbox', 'Everything unlocked, money no object'), item('Showcase', 'Walk around a finished district', () => a.startShowcase()), h('div', { class: 'mrow' }, h('button', { type: 'button', onclick: () => a.panels.toggle('saves') }, 'Load'), h('button', { type: 'button', onclick: () => a.panels.toggle('settings') }, 'Settings'), h('button', { type: 'button', onclick: () => a.panels.toggle('controls') }, 'Controls'))))); this.root.hidden = false;
  }
  hide(): void { this.root.hidden = true; }
}
