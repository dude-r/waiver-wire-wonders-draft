import { GATE_X, RAIL_CENTER } from '../core/constants';
import { getDef } from '../data/catalog';
import type { Pose3 } from '../render/camera';
import type { Game } from '../sim/game';
import { entityCenter, rotateLocal } from '../world/world';

const D = Math.PI / 180;
type Shot = { from: Pose3; to: Pose3; time: number };
const pose = (x: number, y: number, z: number, yaw: number, pitch: number, dist: number, fov = 26): Pose3 => ({ x, y, z, yaw: yaw * D, pitch: pitch * D, dist, fov });

/** A loop of slow camera moves composed from what the player has actually built. */
export function shots(g: Game): Shot[] {
  const out: Shot[] = [
    { from: pose(GATE_X, 0, 26, 38, 33, 190), to: pose(GATE_X - 6, 0, 22, 28, 29, 150), time: 16 },
    { from: pose(GATE_X, 5, -10, 4, 5, 64, 32), to: pose(GATE_X, 7, -14, -10, 8, 48, 32), time: 13 },
  ];
  const near = (e: { x: number; z: number }): number => Math.hypot(e.x * 4 - GATE_X, e.z * 4), list = [...g.world.entities.values()].filter((e) => ['building', 'gateway'].includes(getDef(e.def).category)).sort((a, b) => near(a) - near(b)).slice(0, 12); const pick = list.sort(() => g.rng.next() - 0.5).slice(0, 5);
  pick.forEach((e, i) => { const def = getDef(e.def), c = entityCenter(def, e.x, e.z, e.rot), f = rotateLocal(0, def.d * 2, e.rot), yaw = e.rot * 90, s = i % 2 ? 1 : -1, r = Math.max(def.w, def.d) * 4; out.push({ from: pose(c.x + f.x * 0.7, 2.5, c.z + f.z * 0.7, yaw + 34 * s, 13 + (i % 3) * 5, r * 2.1, 30), to: pose(c.x + f.x * 0.5, 4, c.z + f.z * 0.5, yaw + 8 * s, 11 + (i % 3) * 4, r * 1.7, 30), time: 11 }); });
  let deck = -1; g.world.deck.forEach((v, i) => { if (v && (deck < 0 || i % 7 === 3)) deck = i; }); if (deck >= 0) { const x = (deck % 80) * 4 + 2, z = Math.floor(deck / 80) * 4 + 2; out.push({ from: pose(x - 14, 5, z, 24, 17, 62, 30), to: pose(x + 14, 6, z, 44, 13, 52, 30), time: 13 }); }
  out.push({ from: pose(RAIL_CENTER, 10, 40, -48, 9, 74, 30), to: pose(RAIL_CENTER, 12, 16, -30, 12, 66, 30), time: 13 }, { from: pose(GATE_X + 10, 0, 40, -24, 55, 230), to: pose(GATE_X, 0, 30, 6, 48, 205), time: 14 });
  return out;
}
