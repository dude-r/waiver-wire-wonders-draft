import { RAIL_CENTER, RAIL_Y } from '../core/constants';

/** Track centre line: along z = -34 through the station hall, a quarter curve, then south above the easement. */
const Z = -34, R = 26, X0 = -260, S1 = RAIL_CENTER - R - X0, S2 = S1 + (Math.PI / 2) * R;
export const TRACK_LENGTH = S2 + 420;
/** Distance along the track at which a train's nose stops inside the hall. */
export const STATION_S = 136 - X0;
export interface TrackPoint { x: number; y: number; z: number; heading: number }
export function trackAt(s: number): TrackPoint {
  if (s <= S1) return { x: X0 + s, y: RAIL_Y, z: Z, heading: Math.PI / 2 };
  if (s <= S2) { const a = (s - S1) / R; return { x: RAIL_CENTER - R + Math.sin(a) * R, y: RAIL_Y, z: Z + R - Math.cos(a) * R, heading: Math.PI / 2 - a }; }
  return { x: RAIL_CENTER, y: RAIL_Y, z: Z + R + (s - S2), heading: 0 };
}
