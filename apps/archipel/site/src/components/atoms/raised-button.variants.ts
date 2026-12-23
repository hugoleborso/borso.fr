// @FollowsBlueprint atom-lookup-variants
export type RaisedButtonTone = 'go' | 'paper' | 'stop' | 'chosen';

export const RAISED_BUTTON_CLASS_BY_TONE: Readonly<Record<RaisedButtonTone, string>> = {
  go: 'brass-button face-go text-action font-semibold',
  paper: 'brass-button face-paper text-row font-semibold',
  stop: 'brass-button face-stop text-row font-semibold',
  chosen: 'brass-button face-brass text-row font-semibold',
};
