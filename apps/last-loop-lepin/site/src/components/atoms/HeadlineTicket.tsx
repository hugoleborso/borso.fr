interface HeadlineTicketProps {
  readonly headline: string;
  readonly stubLabel: string;
  readonly stubValue: string;
  readonly stubNote: string;
}

export function HeadlineTicket({ headline, stubLabel, stubValue, stubNote }: HeadlineTicketProps) {
  return (
    <div className="flex shrink-0 border-2 border-ink bg-card text-ink">
      <div className="flex min-w-0 flex-1 flex-col justify-center px-3 py-1">
        <h2 className="m-0 truncate font-display text-[32px] font-black uppercase leading-[0.92]">
          {headline}
        </h2>
      </div>
      <div className="flex shrink-0 items-baseline justify-center gap-2 border-l-2 border-dashed border-ink bg-sky px-3 py-1">
        <span className="font-mono text-[11px] uppercase">{stubLabel}</span>
        <span className="font-display text-[28px] font-black uppercase leading-[0.92] tabular-nums">
          {stubValue}
        </span>
        <span className="font-mono text-[11px] tabular-nums">{stubNote}</span>
      </div>
    </div>
  );
}
