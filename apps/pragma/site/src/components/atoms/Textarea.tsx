import type { JSX, TextareaHTMLAttributes } from 'react';
import { composeClassName } from './class-name.utils';
import { inputVariants } from './input.variants';

// @FollowsBlueprint atom-plain
export function Textarea({
  className,
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement>): JSX.Element {
  return (
    <textarea
      data-scrolls="field"
      className={composeClassName(inputVariants(), 'block resize-none', className)}
      {...rest}
    />
  );
}
