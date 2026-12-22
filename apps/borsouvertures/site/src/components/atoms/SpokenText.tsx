interface SpokenTextProps {
  text: string;
  spoken: string | null;
}

// @FollowsBlueprint atom-plain
export function SpokenText({ text, spoken }: SpokenTextProps) {
  if (spoken === null) return text;
  return (
    <>
      <span aria-hidden="true">{text}</span>
      <span className="sr-only">{spoken}</span>
    </>
  );
}
