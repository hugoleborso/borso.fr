import { type JSX, type TextareaHTMLAttributes, useCallback } from 'react';
import { composeClassName } from './class-name.utils';
import { type InputVariantProps, inputVariants } from './input.variants';

export interface AutoGrowTextareaProps
  extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'size'>, InputVariantProps {}

function fitToContent(element: HTMLTextAreaElement): void {
  element.style.setProperty('height', 'auto');
  const borderHeight = element.offsetHeight - element.clientHeight;
  element.style.setProperty('height', `${String(element.scrollHeight + borderHeight)}px`);
}

function refitOnceShown(element: HTMLTextAreaElement): void {
  if (element.clientWidth > 0 || !('ResizeObserver' in globalThis)) return;
  const observer = new ResizeObserver(() => {
    if (element.clientWidth === 0) return;
    observer.disconnect();
    fitToContent(element);
  });
  observer.observe(element);
}

function fitToText(
  element: HTMLTextAreaElement | null,
  text: AutoGrowTextareaProps['value'],
): void {
  if (element === null) return;
  if (text === '') {
    element.style.removeProperty('height');
    return;
  }
  fitToContent(element);
  refitOnceShown(element);
  if (!('fonts' in element.ownerDocument)) return;
  void element.ownerDocument.fonts.ready.then(() => {
    fitToContent(element);
  });
}

// @FollowsBlueprint atom-variant
export function AutoGrowTextarea({
  className,
  size,
  onChange,
  value,
  ...rest
}: AutoGrowTextareaProps): JSX.Element {
  const fitField = useCallback(
    (element: HTMLTextAreaElement | null) => fitToText(element, value),
    [value],
  );
  return (
    <textarea
      data-scrolls="field"
      ref={fitField}
      value={value}
      onChange={(event) => {
        onChange?.(event);
        fitToContent(event.currentTarget);
      }}
      className={composeClassName(inputVariants({ size }), 'min-h-16.5 resize-none', className)}
      {...rest}
    />
  );
}
