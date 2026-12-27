// @FollowsBlueprint atom-lookup-variants
export type CardColour =
  | 'wood'
  | 'brick'
  | 'wheat'
  | 'wool'
  | 'ore'
  | 'paper'
  | 'cloth'
  | 'coin'
  | 'development'
  | 'progress'
  | 'back';

const COMMODITY_CARD_CLASS = 'bg-panel ring-1 ring-faint ring-inset';

export const EMPTY_CARD_CLASS = 'bg-pale text-ink-soft-on-panel';

export const CARD_FACE_CLASS: Readonly<Record<CardColour, string>> = {
  wood: 'bg-card-wood text-on-dark',
  brick: 'bg-card-brick text-on-dark',
  wheat: 'bg-card-wheat text-ink-on-panel',
  wool: 'bg-card-wool text-ink-on-panel',
  ore: 'bg-card-ore text-on-dark',
  paper: `${COMMODITY_CARD_CLASS} text-card-paper`,
  cloth: `${COMMODITY_CARD_CLASS} text-card-cloth`,
  coin: `${COMMODITY_CARD_CLASS} text-card-coin`,
  development: 'bg-card-development text-on-dark',
  progress: 'bg-card-progress text-on-dark',
  back: 'bg-card-back text-on-dark',
};
