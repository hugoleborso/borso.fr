interface DateTicketProps {
  readonly dates: string;
  readonly place: string;
  readonly countdown: string;
}

// @FollowsBlueprint atom-plain
export function DateTicket({ dates, place, countdown }: DateTicketProps) {
  return (
    <div className="flex border-2 border-ink bg-card text-ink" data-testid="race-days">
      <div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-2 px-3.5 py-2.5 short:py-1.5">
        <span className="font-display text-[26px] font-black uppercase leading-none lg:text-[40px]">
          {dates}
        </span>
        <span className="font-serif text-[13px] italic lg:text-[18px]">{place}</span>
      </div>
      <div className="flex shrink-0 items-baseline border-l-2 border-dashed border-ink bg-sky px-3.5 py-2.5 short:py-1.5">
        <span className="font-display text-[26px] font-black uppercase leading-none lg:text-[40px]">
          {countdown}
        </span>
      </div>
    </div>
  );
}
