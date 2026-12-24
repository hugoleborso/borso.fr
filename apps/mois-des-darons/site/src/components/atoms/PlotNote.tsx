interface PlotNoteProps {
  readonly children: string;
}

// @FollowsBlueprint atom-plain
export function PlotNote({ children }: PlotNoteProps) {
  return (
    <p className="absolute inset-0 flex items-center justify-center text-center text-sm leading-tight font-medium text-balance text-ink-mute lg:text-base">
      {children}
    </p>
  );
}
