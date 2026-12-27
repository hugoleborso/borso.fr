interface CardBacksProps {
  readonly size: number;
}

// @FollowsBlueprint atom-plain
export function CardBacks({ size }: CardBacksProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      className="shrink-0 fill-current"
      aria-hidden="true"
    >
      <rect x="3" y="6" width="11" height="15" rx="2" transform="rotate(-10 8 14)" />
      <rect x="10" y="4" width="11" height="15" rx="2" opacity="0.6" transform="rotate(8 15 12)" />
    </svg>
  );
}
