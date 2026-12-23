import { type JSX, type ReactNode, useState } from 'react';
import { composeClassName } from '../atoms/class-name.utils';
import { Select, type SelectProps } from '../atoms/Select';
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
  readonly tone?: SelectProps['tone'];
  readonly className?: string;
}

// @FollowsBlueprint molecule-local-state
export function OneLineChoice({
  label,
  options,
  value,
  onChange,
  children,
  tone,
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
        <Select label={label} value={value} options={options} onSelect={onChange} tone={tone} />
      ) : null}
    </div>
  );
}
