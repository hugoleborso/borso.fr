interface OpponentLabelProps {
  name: string;
  rating: number;
}

// @FollowsBlueprint atom-plain
export function OpponentLabel({ name, rating }: OpponentLabelProps) {
  return (
    <span className="flex gap-1 min-w-0">
      <span className="truncate">{name}</span> <span className="shrink-0">({rating})</span>
    </span>
  );
}
