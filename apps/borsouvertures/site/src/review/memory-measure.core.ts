export type MemoryMeasure = 'retention' | 'weeks' | 'accuracy';

export const MEMORY_MEASURES = [
  'retention',
  'weeks',
  'accuracy',
] as const satisfies readonly MemoryMeasure[];

export const LABEL_KEY_BY_MEMORY_MEASURE = {
  retention: 'stats.recent-retention.title',
  weeks: 'stats.retention.title',
  accuracy: 'stats.accuracy.title',
} as const satisfies Record<MemoryMeasure, string>;

// @FollowsBlueprint core-decision
export function selectMemoryMeasure(value: string): MemoryMeasure {
  return MEMORY_MEASURES.find((measure) => measure === value) ?? 'retention';
}
