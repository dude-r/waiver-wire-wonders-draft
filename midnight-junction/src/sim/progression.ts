import type { Game } from './game';
import { BUILDINGS } from '../data/catalog';

export interface Milestone { id: string; name: string; hint: string; xp: number; credits: number; done: (g: Game) => boolean; progress?: (g: Game) => [number, number] }

/** Ordered goals. The HUD shows the first unfinished one, which doubles as a gentle tutorial. */
export const MILESTONES: Milestone[] = [
  { id: 'path', name: 'First street', hint: 'Lay a path out from the gateway forecourt', xp: 40, credits: 200, done: (g) => g.stats.paved >= 8, progress: (g) => [g.stats.paved, 8] },
  { id: 'open', name: 'Open for business', hint: 'Place a building with its entrance on the path', xp: 60, credits: 300, done: (g) => g.connectedBusinesses() >= 1 },
  { id: 'serve25', name: 'Regular trade', hint: 'Serve 25 customers', xp: 80, credits: 500, done: (g) => g.stats.served >= 25, progress: (g) => [g.stats.served, 25] },
  { id: 'light', name: 'After dark', hint: 'Place 5 lights, trees or benches', xp: 60, credits: 300, done: (g) => g.stats.decor >= 5, progress: (g) => [g.stats.decor, 5] },
  { id: 'three', name: 'A small quarter', hint: 'Run 3 connected businesses', xp: 120, credits: 800, done: (g) => g.connectedBusinesses() >= 3, progress: (g) => [g.connectedBusinesses(), 3] },
  { id: 'pop60', name: 'Foot traffic', hint: 'Have 60 visitors in the district at once', xp: 150, credits: 1000, done: (g) => g.visitors.list.length >= 60, progress: (g) => [g.visitors.list.length, 60] },
  { id: 'land', name: 'New ground', hint: 'Buy a neighbouring parcel', xp: 180, credits: 1000, done: (g) => g.stats.parcels >= 1 },
  { id: 'upgrade', name: 'Second look', hint: 'Upgrade any building', xp: 150, credits: 800, done: (g) => g.stats.upgrades >= 1 },
  { id: 'bridge', name: 'Above the street', hint: 'Build a walkway reached by stairs at both ends', xp: 160, credits: 1000, done: (g) => g.bridgeUsed },
  { id: 'gate2', name: 'Second dawn', hint: 'Open the Neo Tokyo Gateway', xp: 500, credits: 4000, done: (g) => g.unlocked.has('neo') },
  { id: 'mix', name: 'Crossed worlds', hint: 'Make one business famous with both dimensions', xp: 300, credits: 2500, done: (g) => [...g.economy.businesses.values()].some((b) => (b.fame.origin ?? 0) > 0.55 && (b.fame.neo ?? 0) > 0.55) },
  { id: 'serve1000', name: 'Thousandth cover', hint: 'Serve 1,000 customers', xp: 400, credits: 4000, done: (g) => g.stats.served >= 1000, progress: (g) => [g.stats.served, 1000] },
  { id: 'pop250', name: 'Crowded house', hint: 'Have 250 visitors at once', xp: 600, credits: 6000, done: (g) => g.visitors.list.length >= 250, progress: (g) => [g.visitors.list.length, 250] },
  { id: 'rep85', name: 'Talk of the multiverse', hint: 'Reach a reputation of 85', xp: 800, credits: 8000, done: (g) => g.reputation >= 85, progress: (g) => [Math.round(g.reputation), 85] },
];

/** XP needed to finish a level. */
export const xpFor = (level: number): number => Math.round(160 * level ** 1.45);

export class Progression {
  level = 1; xp = 0; readonly completed = new Set<string>();
  /** Building definitions the player has ever placed. */
  readonly collection = new Set<string>();
  private t = 0;

  gain(g: Game, n: number): void {
    this.xp += n;
    while (this.xp >= xpFor(this.level)) {
      this.xp -= xpFor(this.level); this.level++;
      const names = BUILDINGS.filter((b) => b.unlockLevel === this.level && (b.dimension === 'origin' || b.category === 'gateway')).map((b) => b.name);
      g.events.emit('notice', { tone: 'level', title: `Level ${this.level}`, text: names.length ? `New in the catalog: ${names.join(', ')}` : 'Your district is growing' });
    }
  }
  get current(): Milestone | undefined { return MILESTONES.find((m) => !this.completed.has(m.id)); }
  step(g: Game, dt: number): void {
    if ((this.t += dt) < 0.5) return; this.t = 0;
    for (const m of MILESTONES) if (!this.completed.has(m.id) && m.done(g)) {
      this.completed.add(m.id); g.economy.refund(m.credits); this.gain(g, m.xp); g.events.emit('notice', { tone: 'goal', title: m.name, text: `Milestone reached. ${m.credits.toLocaleString('en-US')} credits awarded` });
    }
  }
}
