import { clsx } from 'clsx';

interface CardHelpProps {
  readonly name: string | null;
  readonly sentence: string | null;
  readonly reason?: string | null;
}

// @FollowsBlueprint atom-plain
export function CardHelp({ name, sentence, reason }: CardHelpProps) {
  const canBeRefused = reason !== undefined;
  return (
    <div
      role="status"
      className={clsx('shrink-0 text-sm leading-5', canBeRefused ? 'min-h-21' : 'min-h-16')}
    >
      <p className="text-base leading-6 font-semibold">{name}</p>
      <p className="text-ink-soft text-pretty">{sentence}</p>
      <p className="text-no text-pretty">{reason}</p>
    </div>
  );
}
