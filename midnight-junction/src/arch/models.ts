import { type BuiltModel, Kit } from './kit';
import { getDef } from '../data/catalog';

/** Lazily built, shared procedural models keyed by definition and upgrade level. */
const cache = new Map<string, BuiltModel>();
export function getModel(defId: string, level = 1): BuiltModel {
  const key = `${defId}:${level}`;
  let m = cache.get(key);
  if (!m) {
    const kit = new Kit([...defId].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0);
    getDef(defId).build(kit, level);
    cache.set(key, (m = kit.finish()));
  }
  return m;
}
