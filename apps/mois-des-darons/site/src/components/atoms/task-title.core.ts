const LETTERS_OF_A_LONG_TITLE = 40;

export type TaskTitleFit = 'short' | 'long';

// @FollowsBlueprint core-decision
export function selectTaskTitleFit(title: string): TaskTitleFit {
  return title.length > LETTERS_OF_A_LONG_TITLE ? 'long' : 'short';
}
