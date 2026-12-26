import clsx from 'clsx';

interface HeadlineTicketProps {
  readonly headline: string;
  readonly stubLabel: string;
  readonly stubValue: string;
  readonly stubNote: string;
  readonly isTight: boolean;
}

export function HeadlineTicket({
  headline,
  stubLabel,
  stubValue,
  stubNote,
  isTight,
}: HeadlineTicketProps) {
  const paddingClass = isTight ? 'short:py-0' : 'short:py-[3px]';
  return (
    <div className="flex shrink-0 border-2 border-ink bg-card text-ink">
      <div className={clsx('flex min-w-0 flex-1 flex-col justify-center px-3 py-1', paddingClass)}>
        <h2 className="m-0 font-display text-[32px] short:text-[22px] font-black uppercase leading-[0.92] short:leading-none">
          {headline}
        </h2>
      </div>
      <div
        className={clsx(
          'flex shrink-0 items-baseline justify-center gap-2 border-l-2 border-dashed border-ink bg-sky px-3 py-1 short:items-center',
          paddingClass,
        )}
      >
        <span className="font-mono text-[11px] uppercase">{stubLabel}</span>
        <span className="font-display text-[28px] short:text-[22px] font-black uppercase leading-[0.92] short:leading-none tabular-nums">
          {stubValue}
        </span>
        <span className="font-mono text-[11px] tabular-nums">{stubNote}</span>
      </div>
    </div>
  );
}
