import { GameIcon } from '@site/components/atoms/GameIcon';

// @FollowsBlueprint molecule-presentational
export function TurnMark() {
  return (
    <span
      className="bg-gold text-gold-ink ring-gold-ink inline-flex size-4 shrink-0 items-center justify-center rounded-full ring-1"
      data-turn-mark
    >
      <GameIcon concept="marker.turn" size={10} className="fill-current" />
    </span>
  );
}
