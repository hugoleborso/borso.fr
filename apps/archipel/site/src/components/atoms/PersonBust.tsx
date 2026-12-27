interface PersonBustProps {
  readonly size: number;
}

// @FollowsBlueprint atom-plain
export function PersonBust({ size }: PersonBustProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" className="fill-current" aria-hidden="true">
      <circle cx="12" cy="7.5" r="5" />
      <path d="M2.5 22c0-11 19-11 19 0z" />
    </svg>
  );
}
