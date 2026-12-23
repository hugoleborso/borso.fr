import { type JSX, type ReactNode, useState } from 'react';
import { composeClassName } from '../atoms/class-name.utils';
import { inputVariants } from '../atoms/input.variants';
import { useIsContentCut } from './cut-content.hook';
import { isCutSideways } from './cut-content.utils';

export interface OneLineChoiceOption {
  readonly value: string;
  readonly label: string;
}

export interface OneLineChoiceProps {
  readonly label: string;
  readonly options: readonly OneLineChoiceOption[];
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly children: ReactNode;
  readonly className?: string;
}

// @FollowsBlueprint molecule-local-state
export function OneLineChoice({
  label,
  options,
  value,
  onChange,
  children,
  className,
}: OneLineChoiceProps): JSX.Element {
  const [line, setLine] = useState<HTMLElement | null>(null);
  const isCut = useIsContentCut(line, isCutSideways);
  return (
    <div className={composeClassName('min-w-0 shrink-0', className)}>
      <div
        ref={setLine}
        inert={isCut}
        className={composeClassName('overflow-hidden', isCut ? 'invisible h-0' : null)}
      >
        <div className="w-max min-w-full">{children}</div>
      </div>
      {isCut ? (
        <select
          aria-label={label}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className={inputVariants({ size: 'md' })}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      ) : null}
    </div>
  );
}
