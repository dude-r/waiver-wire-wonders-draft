import { DEFAULT_VOLUMES, type Volumes } from './audio/audio';
import type { Quality } from './render/types';
import type { Store } from './save/save';

export interface Settings { quality: Quality | 'auto'; volumes: Volumes; permanentNight: boolean; reducedFlash: boolean; showFps: boolean; offlineHours: number; autosave: boolean; invertTilt: boolean }
export const DEFAULTS: Settings = { quality: 'auto', volumes: { ...DEFAULT_VOLUMES }, permanentNight: false, reducedFlash: false, showFps: false, offlineHours: 4, autosave: true, invertTilt: false };
export function loadSettings(s: Store): Settings { try { const d = JSON.parse(s.getItem('mj.settings') ?? '{}') as Partial<Settings>; const out: Settings = { ...DEFAULTS, ...d, volumes: { ...DEFAULT_VOLUMES, ...(d.volumes ?? {}) } }; for (const k of Object.keys(out.volumes) as (keyof Volumes)[]) if (!Number.isFinite(out.volumes[k])) out.volumes[k] = DEFAULT_VOLUMES[k]; return out; } catch { return { ...DEFAULTS, volumes: { ...DEFAULT_VOLUMES } }; } }
export const storeSettings = (s: Store, v: Settings): void => { try { s.setItem('mj.settings', JSON.stringify(v)); } catch { /* storage full or blocked: settings last for this visit */ } };
