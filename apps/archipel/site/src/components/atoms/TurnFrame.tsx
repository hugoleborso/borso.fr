import { clsx } from 'clsx';

interface TurnFrameProps {
  readonly light: { readonly fill: string; readonly edge: string; readonly isOwn: boolean };
}

// @FollowsBlueprint atom-plain
export function TurnFrame({ light: { fill, edge, isOwn } }: TurnFrameProps) {
  return (
    <span
      aria-hidden="true"
      className={clsx(
        'animate-turn-arrive rounded-panel pointer-events-none absolute inset-0 z-1 border-6',
        isOwn ? 'turn-glow-inner' : 'turn-edge',
      )}
      style={{ borderColor: fill, color: edge }}
      data-turn-frame={isOwn ? 'own' : 'other'}
    />
  );
}
