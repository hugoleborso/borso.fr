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

export const CARD_FACE_CLASS: Readonly<Record<CardColour, string>> = {
  wood: 'bg-card-wood',
  brick: 'bg-card-brick',
  wheat: 'bg-card-wheat',
  wool: 'bg-card-wool',
  ore: 'bg-card-ore',
  paper: 'bg-card-paper',
  cloth: 'bg-card-cloth',
  coin: 'bg-card-coin',
  development: 'bg-card-development',
  progress: 'bg-card-progress',
  back: 'bg-card-back',
};
