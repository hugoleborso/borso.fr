interface DashedYearRowProps {
  readonly year: number;
  readonly label: string;
}

// @FollowsBlueprint atom-plain
export function DashedYearRow({ year, label }: DashedYearRowProps) {
  return (
    <p className="m-0 flex items-center self-start justify-between border-2 border-dashed border-ink px-4 py-3.5">
      <span className="font-display text-[40px] font-black leading-none text-ink-3">{year}</span>
      <span className="font-mono text-[12px] uppercase">{label}</span>
    </p>
  );
}
