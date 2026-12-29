import type { Material } from 'three';
export interface BeamlessMaterials { opaque: Material; glass: Material; signs: Material; beams: Material }
export type Quality = 'low' | 'medium' | 'high' | 'ultra';
export interface QualityProfile { pixelRatio: number; msaa: number; ao: boolean; reflection: number; shadow: number; lightTexel: number; lightEvery: number; rain: number; steam: number; people: number; detail: number; bloom: boolean }
export const QUALITY: Record<Quality, QualityProfile> = {
  low: { pixelRatio: 1, msaa: 0, ao: false, reflection: 0, shadow: 0, lightTexel: 1.25, lightEvery: 4, rain: 2200, steam: 5, people: 0, detail: 256, bloom: true },
  medium: { pixelRatio: 1.35, msaa: 2, ao: false, reflection: 0.4, shadow: 1024, lightTexel: 0.9, lightEvery: 3, rain: 5000, steam: 7, people: 0, detail: 512, bloom: true },
  high: { pixelRatio: 1.6, msaa: 4, ao: true, reflection: 0.5, shadow: 2048, lightTexel: 0.65, lightEvery: 2, rain: 11000, steam: 10, people: 1, detail: 512, bloom: true },
  ultra: { pixelRatio: 2, msaa: 4, ao: true, reflection: 0.75, shadow: 4096, lightTexel: 0.5, lightEvery: 1, rain: 16000, steam: 12, people: 1, detail: 1024, bloom: true },
};
