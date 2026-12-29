import { smooth } from '../core/rng';

/** In-game time. One day lasts `dayLength` real seconds at 1x speed (30 minutes by default). */
export class Clock {
  day = 1;
  /** Hour of day, 0..24. */
  hour = 19.4;
  dayLength = 1800;
  /** Visual-only override. The simulation keeps running on real hours. */
  permanentNight = false;

  /** Advances time and returns how many in-game hours passed. */
  step(dt: number): { hours: number; newDay: boolean } {
    const hours = (dt / this.dayLength) * 24;
    this.hour += hours;
    const newDay = this.hour >= 24;
    if (newDay) { this.hour -= 24; this.day++; }
    return { hours, newDay };
  }
  /** 0 in daylight, 1 at night, with smooth dusk and dawn. */
  static nightAt(h: number): number { return h > 12 ? smooth(17.6, 20.2, h) : 1 - smooth(5, 7.4, h); }
  get night(): number { return Clock.nightAt(this.hour); }
  get visualHour(): number { return this.permanentNight ? 23.2 : this.hour; }
  get label(): string {
    const m = Math.floor(this.hour * 60);
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  }
  get phase(): string {
    const h = this.hour;
    return h < 4 ? 'Midnight' : h < 5.5 ? 'Predawn' : h < 7.5 ? 'Early morning' : h < 12 ? 'Morning' : h < 16.5 ? 'Afternoon' : h < 18 ? 'Golden hour' : h < 19.5 ? 'Sunset' : h < 23 ? 'Evening' : 'Midnight';
  }
}
export const isOpen = (hours: [number, number], h: number): boolean => hours[0] < hours[1] ? h >= hours[0] && h < hours[1] : h >= hours[0] || h < hours[1];
