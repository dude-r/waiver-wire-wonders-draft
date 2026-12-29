import { damp, type Rng } from '../core/rng';

export type WeatherKind = 'clear' | 'overcast' | 'mist' | 'light' | 'heavy' | 'storm';
interface Profile { name: string; rain: number; cloud: number; fog: number; weight: number; duration: [number, number] }

export const WEATHER: Record<WeatherKind, Profile> = {
  clear: { name: 'Clear', rain: 0, cloud: 0.1, fog: 0.25, weight: 3, duration: [200, 420] },
  overcast: { name: 'Overcast', rain: 0, cloud: 0.75, fog: 0.4, weight: 2, duration: [140, 300] },
  mist: { name: 'Mist', rain: 0.02, cloud: 0.6, fog: 1, weight: 1.2, duration: [120, 240] },
  light: { name: 'Light rain', rain: 0.4, cloud: 0.8, fog: 0.5, weight: 2.4, duration: [160, 340] },
  heavy: { name: 'Heavy rain', rain: 0.85, cloud: 0.95, fog: 0.65, weight: 1.3, duration: [110, 240] },
  storm: { name: 'Thunderstorm', rain: 1, cloud: 1, fog: 0.7, weight: 0.7, duration: [90, 180] },
};

/** Weather state machine. Values ease between profiles; ground wetness lags behind rainfall. */
export class Weather {
  kind: WeatherKind = 'light';
  /** When true the player has pinned the weather. */
  locked = false;
  remaining = 240;
  rain = 0.4; cloud = 0.8; fog = 0.5; wet = 0.9;
  /** Counts up when lightning strikes; the renderer and audio watch for changes. */
  strikes = 0;
  private nextStrike = 8;

  step(dt: number, rng: Rng): void {
    if (!this.locked && (this.remaining -= dt) <= 0) this.roll(rng);
    const p = WEATHER[this.kind];
    this.rain = damp(this.rain, p.rain, 0.12, dt); this.cloud = damp(this.cloud, p.cloud, 0.1, dt); this.fog = damp(this.fog, p.fog, 0.08, dt);
    // Streets soak quickly and dry slowly; mist keeps them damp.
    const target = Math.max(Math.min(1, this.rain * 2.6), p.fog > 0.9 ? 0.45 : 0.16);
    this.wet = damp(this.wet, target, target > this.wet ? 0.08 : 0.012, dt);
    if (this.kind === 'storm' && this.rain > 0.7 && (this.nextStrike -= dt) <= 0) { this.strikes++; this.nextStrike = rng.range(7, 24); }
  }
  roll(rng: Rng): void {
    const kinds = (Object.keys(WEATHER) as WeatherKind[]).filter((k) => k !== this.kind);
    let t = rng.next() * kinds.reduce((a, k) => a + WEATHER[k].weight, 0);
    this.set(kinds.find((k) => (t -= WEATHER[k].weight) <= 0) ?? 'clear');
    this.remaining = rng.range(...WEATHER[this.kind].duration);
  }
  set(kind: WeatherKind, snap = false): void {
    this.kind = kind; const p = WEATHER[kind]; this.remaining = p.duration[1];
    if (snap) { this.rain = p.rain; this.cloud = p.cloud; this.fog = p.fog; this.wet = Math.max(0.16, Math.min(1, p.rain * 2.6)); }
  }
}
