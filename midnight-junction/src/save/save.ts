import { CELLS, PARCELS_X, PARCELS_Z } from '../core/constants';
import { clamp } from '../core/rng';
import { getDef, hasDef } from '../data/catalog';
import type { DimensionId } from '../data/types';
import type { Business, DayReport, PricePolicy, StaffPolicy } from '../sim/economy';
import type { Game, Mode } from '../sim/game';
import type { JournalEntry } from '../sim/happenings';
import type { Person } from '../sim/visitors';
import type { WeatherKind } from '../sim/weather';
import { WEATHER } from '../sim/weather';

export const SAVE_VERSION = 2;
export const SLOTS = ['auto', '1', '2', '3', '4'] as const;
export type Slot = (typeof SLOTS)[number];
export interface SaveMeta { name: string; mode: Mode; savedAt: number; day: number; time: string; level: number; credits: number; visitors: number; buildings: number }
type SavedBusiness = Pick<Business, 'id' | 'price' | 'staff' | 'condition' | 'rating' | 'revenueToday' | 'costToday' | 'customersToday' | 'turnedAway' | 'revenueTotal' | 'customersTotal' | 'history' | 'fame'>;
export interface SaveData {
  version: number; meta: SaveMeta;
  /** Run-length encoded paving, then deck cells and owned parcels. */
  path: number[]; deck: number[]; owned: number[];
  entities: [id: number, def: string, x: number, z: number, rot: number, level: number][];
  storage: { def: string; level: number }[];
  economy: { credits: number; unlimited: boolean; businesses: SavedBusiness[]; reports: DayReport[]; today: DayReport };
  clock: { day: number; hour: number; dayLength: number };
  weather: { kind: WeatherKind; locked: boolean; wet: number };
  progress: { level: number; xp: number; completed: string[]; collection: string[] };
  unlocked: DimensionId[]; stats: Game['stats']; bridgeUsed: boolean; reputation: number; farewell: number; time: number; rng: number;
  population: number; regulars: Person[]; journal: JournalEntry[];
  camera?: { x: number; z: number; yaw: number; pitch: number; dist: number };
}

/** Upgrades from older formats, applied in order. Version 1 had no journal and kept wetness implicit. */
const MIGRATIONS: Record<number, (d: Record<string, unknown>) => void> = {
  1: (d) => { d['journal'] ??= []; const w = d['weather'] as Record<string, unknown> | undefined; if (w) w['wet'] ??= 0.6; },
};

export function serialize(g: Game, name: string, camera?: SaveData['camera'], now = Date.now()): SaveData {
  const path: number[] = []; for (let i = 0; i < CELLS;) { const v = g.world.path[i]!; let n = 1; while (i + n < CELLS && g.world.path[i + n] === v) n++; path.push(v, n); i += n; } const deck: number[] = []; g.world.deck.forEach((v, i) => { if (v) deck.push(i); });
  return {
    version: SAVE_VERSION, meta: { name, mode: g.mode, savedAt: now, day: g.clock.day, time: g.clock.label, level: g.progression.level, credits: Math.round(g.economy.credits), visitors: g.visitors.list.length, buildings: g.economy.businesses.size },
    path, deck, owned: [...g.world.owned], entities: [...g.world.entities.values()].map((e) => [e.id, e.def, e.x, e.z, e.rot, e.level]), storage: g.storage.map((s) => ({ ...s })),
    economy: { credits: g.economy.credits, unlimited: g.economy.unlimited, reports: g.economy.reports.map((r) => ({ ...r })), today: { ...g.economy.today }, businesses: [...g.economy.businesses.values()].map((b) => ({ id: b.id, price: b.price, staff: b.staff, condition: b.condition, rating: b.rating, revenueToday: b.revenueToday, costToday: b.costToday, customersToday: b.customersToday, turnedAway: b.turnedAway, revenueTotal: b.revenueTotal, customersTotal: b.customersTotal, history: [...b.history], fame: { ...b.fame } })) },
    clock: { day: g.clock.day, hour: g.clock.hour, dayLength: g.clock.dayLength }, weather: { kind: g.weather.kind, locked: g.weather.locked, wet: g.weather.wet }, progress: { level: g.progression.level, xp: g.progression.xp, completed: [...g.progression.completed], collection: [...g.progression.collection] },
    unlocked: [...g.unlocked], stats: { ...g.stats }, bridgeUsed: g.bridgeUsed, reputation: g.reputation, farewell: g.visitors.farewell, time: g.time, rng: g.rng.state, population: g.visitors.list.length, regulars: g.visitors.regulars.slice(0, 60).map((p) => ({ ...p, tastes: { ...p.tastes }, favorites: [...p.favorites] })), journal: g.happenings.journal.map((j) => ({ ...j })), ...(camera ? { camera } : {}),
  };
}

const num = (v: unknown, d: number, a = -Infinity, b = Infinity): number => (typeof v === 'number' && Number.isFinite(v) ? clamp(v, a, b) : d);
const list = <T>(v: unknown): T[] => (Array.isArray(v) ? (v as T[]) : []);

/** Structural check plus migration. Throws a readable message when the data cannot be used. */
export function validate(raw: unknown): SaveData {
  if (!raw || typeof raw !== 'object') throw new Error('This is not a Midnight Junction save'); const d = raw as Record<string, unknown>; const v = num(d['version'], 0);
  if (v < 1) throw new Error('This is not a Midnight Junction save'); if (v > SAVE_VERSION) throw new Error('This save comes from a newer version of the game');
  for (let k = v; k < SAVE_VERSION; k++) MIGRATIONS[k]?.(d); d['version'] = SAVE_VERSION;
  for (const k of ['meta', 'economy', 'clock', 'weather', 'progress'] as const) if (!d[k] || typeof d[k] !== 'object') throw new Error(`Save is missing its ${k} section`); for (const k of ['path', 'owned', 'entities'] as const) if (!Array.isArray(d[k])) throw new Error(`Save is missing its ${k} section`);
  return d as unknown as SaveData;
}

/** Load into a game. Unknown or overlapping structures are skipped and counted instead of failing the whole save. */
export function restore(g: Game, d: SaveData): { skipped: number } {
  const mode: Mode = d.meta.mode === 'sandbox' || d.meta.mode === 'showcase' ? d.meta.mode : 'career'; g.reset(mode); const w = g.world; let skipped = 0;
  for (let i = 0; i < PARCELS_X * PARCELS_Z; i++) w.owned[i] = d.owned[i] ? 1 : 0; if (![...w.owned].some(Boolean)) w.owned[2] = 1;
  const cells: { i: number; v: number }[] = []; let at = 0; for (let k = 0; k + 1 < d.path.length && at < CELLS; k += 2) { const v = num(d.path[k], 0, 0, 4), n = num(d.path[k + 1], 0, 0, CELLS); for (let j = 0; j < n && at < CELLS; j++) cells.push({ i: at++, v }); } if (cells.length) w.setPaths(cells);
  w.setDecks(list<number>(d.deck).filter((i) => Number.isInteger(i) && i >= 0 && i < CELLS).map((i) => ({ i, v: 1 })));
  for (const e of d.entities) { if (!Array.isArray(e)) { skipped++; continue; } const [id, def, x, z, rot, level] = e; if (typeof def !== 'string' || !hasDef(def) || !w.check(getDef(def), x, z, rot & 3).ok) { skipped++; continue; } g.economy.register(w.add(def, x, z, rot, num(level, 1, 1, 3), num(id, 0, 0))); }
  g.storage = list<{ def: string; level: number }>(d.storage).filter((s) => s && hasDef(s.def)).map((s) => ({ def: s.def, level: num(s.level, 1, 1, 3) }));
  const e = d.economy; g.economy.credits = num(e.credits, 25000); g.economy.unlimited = mode === 'sandbox'; g.economy.reports.push(...list<DayReport>(e.reports).slice(-14)); if (e.today) g.economy.today = { ...g.economy.today, ...e.today };
  for (const s of list<SavedBusiness>(e.businesses)) { const b = g.economy.businesses.get(s.id); if (!b) continue; b.price = ([0.8, 1, 1.25].includes(s.price) ? s.price : 1) as PricePolicy; b.staff = ([0.75, 1, 1.3].includes(s.staff) ? s.staff : 1) as StaffPolicy; b.condition = num(s.condition, 1, 0, 1); b.rating = num(s.rating, 3.2, 0, 5); b.revenueToday = num(s.revenueToday, 0); b.costToday = num(s.costToday, 0); b.customersToday = num(s.customersToday, 0); b.turnedAway = num(s.turnedAway, 0); b.revenueTotal = num(s.revenueTotal, 0); b.customersTotal = num(s.customersTotal, 0); b.history = list<number>(s.history).slice(-7); b.fame = { ...(s.fame ?? {}) }; }
  g.clock.day = num(d.clock.day, 1, 1); g.clock.hour = num(d.clock.hour, 19, 0, 23.999); g.clock.dayLength = num(d.clock.dayLength, 1800, 300, 7200); g.weather.set(d.weather.kind in WEATHER ? d.weather.kind : 'light', true); g.weather.locked = !!d.weather.locked; g.weather.wet = num(d.weather.wet, 0.6, 0, 1);
  g.progression.level = num(d.progress.level, 1, 1, 99); g.progression.xp = num(d.progress.xp, 0, 0); for (const m of list<string>(d.progress.completed)) g.progression.completed.add(m); for (const c of list<string>(d.progress.collection)) if (hasDef(c)) g.progression.collection.add(c);
  g.unlocked.clear(); g.unlocked.add('origin'); for (const u of list<DimensionId>(d.unlocked)) if (u === 'neo') g.unlocked.add(u); g.stats = { ...g.stats, ...d.stats }; g.bridgeUsed = !!d.bridgeUsed; g.reputation = num(d.reputation, 40, 0, 100); g.time = num(d.time, 0, 0); if (Number.isFinite(d.rng)) g.rng.state = d.rng;
  g.happenings.journal.push(...list<JournalEntry>(d.journal).slice(0, 24)); g.visitors.farewell = num(d.farewell, 0.6, 0, 1); g.visitors.regulars.push(...list<Person>(d.regulars).filter((p) => p && typeof p.name === 'string' && p.tastes)); g.visitors.syncGates(); g.visitors.populate(num(d.population, 0, 0, g.visitors.maxPopulation)); w.version++; w.events.emit('parcels', undefined); g.events.emit('money', undefined); return { skipped };
}

/** Credits earned while away: a quarter of recent average profit, capped by hours. Never a loss. */
export function offlineEarnings(d: SaveData, now: number, capHours: number): { credits: number; hours: number } {
  const hours = clamp((now - num(d.meta.savedAt, now)) / 3.6e6, 0, capHours); if (d.meta.mode !== 'career' || capHours <= 0 || hours < 0.05) return { credits: 0, hours: 0 }; const recent = list<DayReport>(d.economy.reports).slice(-3); if (!recent.length) return { credits: 0, hours };
  const perDay = recent.reduce((a, r) => a + num(r.net, 0), 0) / recent.length, days = (hours * 3600) / num(d.clock.dayLength, 1800, 300); return { credits: Math.max(0, Math.round(perDay * days * 0.25)), hours };
}

const fnv = (s: string): string => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return (h >>> 0).toString(16).padStart(8, '0'); };
export const pack = (d: SaveData): string => { const s = JSON.stringify(d); return `MJ${SAVE_VERSION}.${fnv(s)}.${s}`; };
export function unpack(text: string): SaveData { const m = /^MJ\d+\.([0-9a-f]{8})\.([\s\S]+)$/.exec(text.trim()); if (!m) throw new Error('This is not a Midnight Junction save'); if (fnv(m[2]!) !== m[1]) throw new Error('Save data is damaged: its checksum does not match'); let raw: unknown; try { raw = JSON.parse(m[2]!); } catch { throw new Error('Save data is damaged and could not be read'); } return validate(raw); }

export interface Store { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }
/** Browser storage when allowed, otherwise memory so the game still runs in locked-down frames. */
export function openStore(): { store: Store; persistent: boolean } {
  try { const s = window.localStorage; s.setItem('mj.test', '1'); s.removeItem('mj.test'); return { store: s, persistent: true }; } catch { const m = new Map<string, string>(); return { store: { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) }, persistent: false }; }
}

/** Slot storage. The previous good copy of each slot is kept, and used if the current one is damaged. */
export class SaveSlots {
  constructor(private store: Store) {}
  write(slot: Slot, d: SaveData): void { const k = `mj.slot.${slot}`, old = this.store.getItem(k), text = pack(d); if (old) { try { unpack(old); this.store.setItem(`${k}.bak`, old); } catch { /* never overwrite a good backup with a damaged save */ } } try { this.store.setItem(k, text); } catch { this.store.removeItem(`${k}.bak`); this.store.setItem(k, text); } }
  read(slot: Slot): { data: SaveData; recovered: boolean } | null {
    const k = `mj.slot.${slot}`, a = this.store.getItem(k), b = this.store.getItem(`${k}.bak`); if (!a && !b) return null; if (a) { try { return { data: unpack(a), recovered: false }; } catch (e) { if (!b) throw e; } } return { data: unpack(b!), recovered: true };
  }
  meta(slot: Slot): SaveMeta | 'damaged' | null { try { return this.read(slot)?.data.meta ?? null; } catch { return 'damaged'; } }
  remove(slot: Slot): void { this.store.removeItem(`mj.slot.${slot}`); this.store.removeItem(`mj.slot.${slot}.bak`); }
  latest(): Slot | null { let best: Slot | null = null, t = 0; for (const s of SLOTS) { const m = this.meta(s); if (m && m !== 'damaged' && m.savedAt > t) { t = m.savedAt; best = s; } } return best; }
}
