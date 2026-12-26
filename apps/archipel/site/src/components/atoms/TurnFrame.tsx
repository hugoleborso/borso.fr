interface TurnFrameProps {
  readonly fill: string;
}

// @FollowsBlueprint atom-plain
export function TurnFrame({ fill }: TurnFrameProps) {
  return (
    <span
      aria-hidden="true"
      className="animate-turn-arrive rounded-tile pointer-events-none absolute inset-1 z-1 short:inset-0.5 border-2"
      style={{ borderColor: fill }}
      data-turn-frame
    />
  );
}
