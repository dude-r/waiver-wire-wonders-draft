import { type BuiltModel, Kit } from './kit';
import type { ImportedPart } from './gltf';
import { getDef } from '../data/catalog';

/** GLB geometry by path, filled by `loadAssets` before the first model is asked for. */
export const imported = new Map<string, ImportedPart[]>();

/** Lazily built, shared procedural models keyed by definition and upgrade level. */
const cache = new Map<string, BuiltModel>();
export function getModel(defId: string, level = 1): BuiltModel {
  const key = `${defId}:${level}`;
  let m = cache.get(key);
  if (!m) {
    const kit = new Kit([...defId].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0);
    const def = getDef(defId), parts = def.model ? imported.get(def.model) : undefined;
    if (parts) { for (const p of parts) kit.mesh(p, p.mat); def.dress?.(kit, level); } else def.build(kit, level);
    cache.set(key, (m = kit.finish()));
  }
  return m;
}
