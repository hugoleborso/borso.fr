interface CountFigureProps {
  label: string;
  value: string;
}

// @FollowsBlueprint atom-plain
export function CountFigure({ label, value }: CountFigureProps) {
  return (
    <div className="flex flex-col-reverse pt-2 border-t-2 border-rule">
      <div className="mt-1 text-sm font-bold uppercase tracking-[0.06em] text-ink-muted">
        {label}
      </div>
      <div className="text-5xl font-heading font-heavy leading-none tracking-heading tabular-nums">
        {value}
      </div>
    </div>
  );
}
