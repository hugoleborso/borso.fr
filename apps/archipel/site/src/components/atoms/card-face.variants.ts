// @FollowsBlueprint atom-lookup-variants
export type CardColour = 'wood' | 'brick' | 'wheat' | 'wool' | 'ore' | 'development' | 'back';

export const CARD_FACE_CLASS: Readonly<Record<CardColour, string>> = {
  wood: 'bg-card-wood',
  brick: 'bg-card-brick',
  wheat: 'bg-card-wheat',
  wool: 'bg-card-wool',
  ore: 'bg-card-ore',
  development: 'bg-card-development',
  back: 'bg-card-back',
};
