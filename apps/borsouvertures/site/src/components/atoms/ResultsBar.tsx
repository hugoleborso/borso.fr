interface ResultsBarProps {
  label: string;
  wins: number;
  draws: number;
  losses: number;
}

const PART_CLASS = 'min-w-1.5 basis-0 rounded-xs';

const CLASS_BY_RESULT = {
  won: PART_CLASS + ' bg-recalled',
  drawn: PART_CLASS + ' bg-(image:--image-drawn)',
  lost: PART_CLASS + ' border-2 border-missed',
};

// @FollowsBlueprint atom-plain
export function ResultsBar({ label, wins, draws, losses }: ResultsBarProps) {
  const parts = [
    { result: 'won', count: wins },
    { result: 'drawn', count: draws },
    { result: 'lost', count: losses },
  ] as const;
  return (
    <div role="img" aria-label={label} className="flex flex-1 gap-0.5 h-3.5 min-w-0">
      {parts
        .filter(({ count }) => count > 0)
        .map(({ result, count }) => (
          <span key={result} className={CLASS_BY_RESULT[result]} style={{ flexGrow: count }} />
        ))}
    </div>
  );
}
