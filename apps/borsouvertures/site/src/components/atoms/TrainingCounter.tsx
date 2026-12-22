interface TrainingCounterProps {
  value: string;
}

// @FollowsBlueprint atom-plain
export function TrainingCounter({ value }: TrainingCounterProps) {
  return <p className="text-4xl font-heading font-heavy leading-none tabular-nums">{value}</p>;
}
