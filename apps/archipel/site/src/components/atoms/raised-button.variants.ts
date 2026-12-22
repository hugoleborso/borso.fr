// @FollowsBlueprint atom-lookup-variants
export type RaisedButtonTone = 'go' | 'paper' | 'stop';

export const RAISED_BUTTON_CLASS_BY_TONE: Readonly<Record<RaisedButtonTone, string>> = {
  go: 'pressable bg-go-raised border-go-edge text-go-ink shadow-panel font-display text-action border-2 disabled:bg-go-raised-idle disabled:border-go-edge/45 disabled:shadow-none',
  paper:
    'pressable bg-parchment border-parchment-edge text-ink shadow-panel font-display text-row border-[1.5px] disabled:bg-parchment-sunk disabled:border-parchment-edge/45 disabled:text-ink-soft disabled:shadow-none',
  stop: 'pressable bg-no border-no-edge text-on-dark shadow-panel font-display text-row border-[1.5px] disabled:shadow-none',
};
