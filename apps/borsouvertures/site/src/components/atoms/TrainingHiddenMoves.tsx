interface TrainingHiddenMovesProps {
  label: string;
  moves: string;
}

// @FollowsBlueprint atom-plain
export function TrainingHiddenMoves({ label, moves }: TrainingHiddenMovesProps) {
  return (
    <p data-hidden-moves className="peer flex flex-col shrink-0 animate-say">
      <span className="text-base leading-5 font-bold text-accent">{label}</span>
      <span className="text-2xl leading-8 portrait:short:leading-7 font-mono font-bold text-balance">
        {moves}
      </span>
    </p>
  );
}
