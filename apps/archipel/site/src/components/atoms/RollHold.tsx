interface RollHoldProps {
  readonly onRest: () => void;
}

// @FollowsBlueprint atom-plain
export function RollHold({ onRest }: RollHoldProps) {
  return (
    <span
      aria-hidden="true"
      className="animate-roll-hold pointer-events-none absolute size-px opacity-0"
      onAnimationEnd={onRest}
      data-roll-hold
    />
  );
}
