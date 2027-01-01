interface CountFigureProps {
  label: string;
  value: string;
}

// @FollowsBlueprint atom-plain
export function CountFigure({ label, value }: CountFigureProps) {
  return (
    <div className="flex flex-col-reverse pt-2 with-offer:shorter:pt-0.5 border-t-2 border-rule">
      <div className="mt-1 with-offer:shorter:mt-0 text-sm font-bold uppercase tracking-[0.06em] text-ink-muted">
        {label}
      </div>
      <div className="text-5xl font-heading font-heavy leading-none tabular-nums">{value}</div>
    </div>
  );
}
