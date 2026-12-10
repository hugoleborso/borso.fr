export type AssistantGrantSection = 'hidden' | 'failed' | 'listed';

export interface AssistantGrantProgress {
  readonly isPending: boolean;
  readonly isError: boolean;
  readonly count: number;
}

// @FollowsBlueprint core-view-intent
export function selectAssistantGrantSection(
  progress: AssistantGrantProgress,
): AssistantGrantSection {
  if (progress.isError) return 'failed';
  return progress.isPending || progress.count === 0 ? 'hidden' : 'listed';
}
