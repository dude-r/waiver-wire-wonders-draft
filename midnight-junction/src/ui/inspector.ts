import type { App } from '../app/app';
import { getDef, isBuilding } from '../data/catalog';
import { dimName } from '../data/thoughts';
import type { DimensionId } from '../data/types';
import type { PricePolicy, StaffPolicy } from '../sim/economy';
import { isOpen } from '../sim/clock';
import { ACT_LABEL, Act, type Visitor } from '../sim/visitors';
import { confirmButton, fmt, h, hourLabel, icon, segmented, signed } from './dom';

const row = (l: string, v: string | Node, cls = ''): HTMLElement => h('div', { class: `row ${cls}` }, h('span', null, l), h('b', { class: 'num' }, v));
const meter = (l: string, v: number): HTMLElement => h('div', { class: 'meter' }, h('span', null, l), h('i', null, h('u', { style: `width:${Math.round(Math.max(0, Math.min(1, v)) * 100)}%` })));

/** Compact panel for the selected building, decoration or visitor. Static controls are built once; figures refresh in place. */
export class Inspector {
  readonly root = h('aside', { class: 'inspector panel', hidden: true, 'aria-label': 'Selection' }); target: { kind: 'entity'; id: number } | { kind: 'visitor'; id: number } | null = null; private live = h('div', { class: 'live' }); private t = 0;
  constructor(private app: App) {}
  close(): void { if (!this.target) return; this.target = null; this.root.hidden = true; this.app.tools.select(0); if (this.app.engine.rig.follow && !this.app.riding) this.app.engine.rig.follow = null; }
  private head(title: string, sub: string): HTMLElement { return h('header', null, h('div', null, h('h2', null, title), h('p', null, sub)), h('button', { type: 'button', class: 'ib', 'aria-label': 'Close', onclick: () => this.close() }, icon('close', 18))); }

  entity(id: number): void {
    const a = this.app, g = a.game, e = g.world.entities.get(id); if (!e) return; const def = getDef(e.def), b = g.economy.businesses.get(id); a.catalog.close(); a.panels.close(); this.target = { kind: 'entity', id }; a.tools.select(id); const act = (ic: string, l: string, on: () => void): HTMLElement => h('button', { type: 'button', class: 'act', onclick: on }, icon(ic, 18), h('span', null, l)); const kids: (Node | string)[] = [this.head(def.name, `${def.dimension === 'neo' ? 'Neo Tokyo' : 'The Origin'}${b ? `, level ${b.level}` : ''}`)];
    if (!b) kids.push(h('p', { class: 'quote' }, def.blurb)); this.live = h('div', { class: 'live' }); kids.push(this.live);
    if (b) {
      kids.push(h('div', { class: 'field' }, h('span', null, 'Prices'), segmented<PricePolicy>('Prices', [[0.8, 'Low'], [1, 'Fair'], [1.25, 'High']], b.price, (v) => { b.price = v; a.audio.play('tick'); this.refresh(); })), h('div', { class: 'field' }, h('span', null, 'Staffing'), segmented<StaffPolicy>('Staffing', [[0.75, 'Lean'], [1, 'Normal'], [1.3, 'Full']], b.staff, (v) => { b.staff = v; a.audio.play('tick'); this.refresh(); })));
      if (b.level < 3) { const names = isBuilding(def) ? def.upgradeNames : undefined; kids.push(h('button', { type: 'button', class: 'btn wide', onclick: () => { const r = g.upgrade(id); if (r.ok) { a.audio.play('build'); this.entity(id); } else a.fail(r.reason); } }, h('span', null, `Upgrade: ${names?.[b.level - 1] ?? 'next level'}`), h('b', { class: 'num' }, fmt(g.upgradeCost(b))))); }
    }
    if (def.category !== 'gateway') kids.push(h('div', { class: 'acts' }, act('move', 'Move', () => { this.close(); a.useTool({ kind: 'move', id }); }), act('box', 'Store', () => { if (g.store(id)) { a.audio.play('place'); a.toast('info', `${def.name} stored`, 'Find it at the front of the catalog'); this.close(); } }), confirmButton('Demolish', `Return ${fmt(def.price * 0.6)}`, () => { g.demolish(id); a.audio.play('demolish'); this.close(); }, 'act text')));
    this.root.replaceChildren(...kids); this.root.hidden = false; this.refresh();
  }
  visitor(v: Visitor): void {
    const a = this.app; a.catalog.close(); a.panels.close(); a.tools.select(0); this.target = { kind: 'visitor', id: v.id }; this.live = h('div', { class: 'live' }); const f = h('button', { type: 'button', class: 'btn wide', 'aria-pressed': 'false', onclick: () => { const on = !a.engine.rig.follow; if (on) a.followVisitor(v.id); else a.engine.rig.follow = null; f.setAttribute('aria-pressed', String(on)); f.textContent = on ? 'Stop following' : 'Follow'; } }, 'Follow'); this.root.replaceChildren(this.head(v.person.name, `From ${dimName[v.person.home]}${v.person.visits > 1 ? `, visit ${v.person.visits}` : ', first visit'}`), this.live, f); this.root.hidden = false; this.refresh();
  }

  update(dt: number): void { if (this.target && (this.t += dt) > 0.4) { this.t = 0; this.refresh(); } }
  refresh(): void {
    const g = this.app.game, T = this.target; if (!T) return;
    if (T.kind === 'visitor') {
      const v = g.visitors.get(T.id); if (!v) { this.live.replaceChildren(h('p', { class: 'quote' }, 'Gone home through the gateway.')); this.app.engine.rig.follow = null; return; } const goal = g.visitors.goalName(v.goal), doing = v.act === Act.Walking && goal ? `Walking to ${goal}` : v.act === Act.Queueing || v.act === Act.Inside || v.act === Act.Entering ? `${ACT_LABEL[v.act]}${goal ? `, ${goal}` : ''}` : ACT_LABEL[v.act];
      this.live.replaceChildren(...[v.thought ? h('p', { class: 'quote' }, v.thought) : null, row('Now', doing), meter('Mood', v.happy), meter('Energy', v.energy), meter('Hunger', v.hunger), row('Spent', `${fmt(v.spent)} of ${fmt(v.spent + v.money)}`), v.group ? row('With', `${v.group.members.length - 1} ${v.group.members.length === 2 ? 'friend' : 'friends'}`) : null, v.log.length ? row('Visited', v.log.slice(-4).join(', '), 'wrap') : null].filter((n): n is HTMLElement => !!n)); return;
    }
    const e = g.world.entities.get(T.id); if (!e) { this.close(); return; } const b = g.economy.businesses.get(T.id), def = getDef(e.def); if (!b) { this.live.replaceChildren(...('beauty' in def ? [row('Charm', `+${def.beauty}`), def.hangout ? row('Room for', `${def.hangout} people`) : ''] : [row('Entrance', g.world.isConnected(e) ? 'Open to the street' : 'Needs a path', g.world.isConnected(e) ? '' : 'warn')])); return; }
    const linked = g.world.isConnected(e), open = isOpen(b.stats.hours, g.clock.hour), net = g.economy.net(b), H = b.history, top = Math.max(1, ...H.map(Math.abs)); const fans = (Object.entries(b.fame) as [DimensionId, number][]).filter(([d]) => g.unlocked.has(d)).sort((p, q) => q[1] - p[1])[0];
    this.live.replaceChildren(...[linked ? null : h('p', { class: 'warnline' }, icon('warn', 16), 'No path reaches the entrance, so nobody can come in.'), row('Status', open ? `Open until ${b.stats.hours[1] === 24 ? 'late, all hours' : hourLabel(b.stats.hours[1])}` : `Opens ${hourLabel(b.stats.hours[0])}`), row('Rating', `${b.rating.toFixed(1)} of 5`), row('Inside', `${b.inside} of ${g.economy.capacity(b)}${b.queue.length ? `, ${b.queue.length} in line` : ''}`), row('Customers today', `${fmt(b.customersToday)}${b.turnedAway ? `, ${fmt(b.turnedAway)} turned away` : ''}`), row('Taken today', fmt(b.revenueToday)), row('Costs today', fmt(b.costToday)), row('Result', signed(net), net < 0 ? 'neg' : 'pos'), fans && fans[1] > 0.35 ? row('Loved by', dimName[fans[0]]) : null, H.length > 1 ? h('div', { class: 'spark', title: 'Result per day' }, H.map((x) => h('i', { class: x < 0 ? 'neg' : '', style: `height:${Math.max(6, (Math.abs(x) / top) * 100)}%` }))) : null].filter((n): n is HTMLElement => !!n));
  }
}
