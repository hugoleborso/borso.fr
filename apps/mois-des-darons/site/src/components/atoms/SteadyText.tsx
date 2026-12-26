import { clsx } from 'clsx';

interface SteadyTextProps {
  readonly texts: readonly string[];
  readonly shown: number;
  readonly className: string;
}

// @FollowsBlueprint atom-plain
export function SteadyText({ texts, shown, className }: SteadyTextProps) {
  return (
    <>
      {texts.map((text, index) => (
        <span
          key={index}
          aria-hidden="true"
          className={clsx('invisible col-start-1 row-start-1', className)}
        >
          {text}
        </span>
      ))}
      <span className={clsx('col-start-1 row-start-1', className)}>{texts[shown]}</span>
    </>
  );
}
