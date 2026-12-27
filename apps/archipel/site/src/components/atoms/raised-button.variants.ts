// @FollowsBlueprint atom-lookup-variants
export type RaisedButtonTone = 'go' | 'paper' | 'stop' | 'chosen';

export const RAISED_BUTTON_CLASS_BY_TONE: Readonly<Record<RaisedButtonTone, string>> = {
  go: 'raised-button face-main font-display text-action',
  paper: 'raised-button face-quiet font-display text-row',
  stop: 'raised-button face-destructive font-display text-row',
  chosen: 'raised-button face-chosen font-display text-row',
};
