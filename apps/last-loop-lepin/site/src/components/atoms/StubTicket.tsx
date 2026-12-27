interface StubTicketProps {
  readonly title: string;
  readonly stub: string;
  readonly testId?: string;
}

// @FollowsBlueprint atom-plain
export function StubTicket({ title, stub, testId }: StubTicketProps) {
  return (
    <div className="flex shrink-0 border-2 border-ink bg-card text-ink" data-testid={testId}>
      <div className="flex min-w-0 flex-1 items-center px-4 py-2.5 short:py-1.5">
        <span className="font-display text-[32px] short:text-[26px] font-black uppercase leading-[0.92]">
          {title}
        </span>
      </div>
      <div className="flex w-[92px] shrink-0 items-center justify-center border-l-2 border-dashed border-ink bg-sky">
        <span className="font-display text-[30px] font-black tabular-nums leading-none">
          {stub}
        </span>
      </div>
    </div>
  );
}
