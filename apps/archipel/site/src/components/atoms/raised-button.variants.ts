// @FollowsBlueprint atom-lookup-variants
export type RaisedButtonTone = 'go' | 'paper';

export const RAISED_BUTTON_CLASS_BY_TONE: Readonly<Record<RaisedButtonTone, string>> = {
  go: 'pressable bg-go-raised border-go-edge text-go-ink shadow-panel font-display border-2 disabled:bg-go-raised-idle disabled:border-go-edge/45 disabled:shadow-none',
  paper:
    'pressable bg-parchment border-parchment-edge text-ink shadow-panel font-display border-[1.5px] disabled:opacity-60',
};
