import { TraceMetadata } from './types';

/** The trace's growth z-score and what it measures; reads old traces that only had weight_for_height_z. */
export function growthZ(meta?: TraceMetadata | null): { z: number | null; label: string } {
  if (!meta) return { z: null, label: 'Growth z' };
  if (meta.growth_indicator === 'bmi_for_age') return { z: meta.growth_z ?? null, label: 'BMI-for-age z' };
  if (meta.growth_indicator === 'weight_for_height') return { z: meta.growth_z ?? null, label: 'Weight-for-height z' };
  if (typeof meta.weight_for_height_z === 'number') return { z: meta.weight_for_height_z, label: 'Weight-for-height z' };
  return { z: null, label: 'Growth z' };
}
