interface HeadlineTicketProps {
  readonly eyebrow: string;
  readonly headline: string;
  readonly stubLabel: string;
  readonly stubValue: string;
  readonly stubNote: string;
}

// @FollowsBlueprint atom-plain
export function HeadlineTicket({
  eyebrow,
  headline,
  stubLabel,
  stubValue,
  stubNote,
}: HeadlineTicketProps) {
  return (
    <div className="flex border-2 border-ink bg-card text-ink">
      <div className="flex min-w-0 flex-1 flex-col justify-center px-4 py-2.5">
        <span className="font-mono text-[11px] uppercase tracking-[2px]">{eyebrow}</span>
        <h2 className="m-0 truncate font-display text-[48px] font-black uppercase leading-[0.92]">
          {headline}
        </h2>
      </div>
      <div className="flex w-[100px] shrink-0 flex-col items-center justify-center gap-0.5 border-l-2 border-dashed border-ink bg-sky py-2">
        <span className="font-mono text-[11px] uppercase">{stubLabel}</span>
        <span className="font-display text-[32px] font-black uppercase leading-[0.92] tabular-nums">
          {stubValue}
        </span>
        <span className="font-mono text-[11px] tabular-nums">{stubNote}</span>
      </div>
    </div>
  );
}
