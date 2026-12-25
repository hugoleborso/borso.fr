import type { JSX, ReactNode } from 'react';
import { composeClassName } from '../atoms/class-name.utils';
import { useFailureSaid } from './failure-said.hook';

export interface FailureSentenceProps {
  readonly error: unknown;
  readonly id?: string;
  readonly className?: string;
  readonly children: ReactNode;
}

// @FollowsBlueprint molecule-presentational
export function FailureSentence(props: FailureSentenceProps): JSX.Element | null {
  const sentence = useFailureSaid(props.error);
  if (props.children === null) return null;
  return (
    <p
      ref={sentence}
      id={props.id}
      role="alert"
      className={composeClassName('m-0 text-meta text-danger', props.className)}
    >
      {props.children}
    </p>
  );
}
