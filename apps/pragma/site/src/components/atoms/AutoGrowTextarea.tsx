import { type JSX, type TextareaHTMLAttributes, useCallback } from 'react';
import { composeClassName } from './class-name.utils';
import { type InputVariantProps, inputVariants } from './input.variants';

export interface AutoGrowTextareaProps
  extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'size'>, InputVariantProps {
  readonly isOneLineAtFirst?: boolean;
}

const HEIGHT_OF_ITS_ROWS = 'auto';
const HEIGHT_OF_ITS_TEXT = '0';

function fitToContent(element: HTMLTextAreaElement, isOneLineAtFirst: boolean): void {
  element.style.setProperty('height', isOneLineAtFirst ? HEIGHT_OF_ITS_TEXT : HEIGHT_OF_ITS_ROWS);
  const borderHeight = element.offsetHeight - element.clientHeight;
  element.style.setProperty('height', `${String(element.scrollHeight + borderHeight)}px`);
}

function refitOnceShown(element: HTMLTextAreaElement, isOneLineAtFirst: boolean): void {
  if (element.clientWidth > 0 || !('ResizeObserver' in globalThis)) return;
  const observer = new ResizeObserver(() => {
    if (element.clientWidth === 0) return;
    observer.disconnect();
    fitToContent(element, isOneLineAtFirst);
  });
  observer.observe(element);
}

function fitToText(
  element: HTMLTextAreaElement | null,
  text: AutoGrowTextareaProps['value'],
  isOneLineAtFirst: boolean,
): void {
  if (element === null) return;
  if (text === '') {
    element.style.removeProperty('height');
    return;
  }
  fitToContent(element, isOneLineAtFirst);
  refitOnceShown(element, isOneLineAtFirst);
  if (!('fonts' in element.ownerDocument)) return;
  void element.ownerDocument.fonts.ready.then(() => {
    fitToContent(element, isOneLineAtFirst);
  });
}

// @FollowsBlueprint atom-variant
export function AutoGrowTextarea({
  className,
  size,
  onChange,
  value,
  isOneLineAtFirst = false,
  ...rest
}: AutoGrowTextareaProps): JSX.Element {
  const fitField = useCallback(
    (element: HTMLTextAreaElement | null) => fitToText(element, value, isOneLineAtFirst),
    [value, isOneLineAtFirst],
  );
  return (
    <textarea
      ref={fitField}
      value={value}
      onChange={(event) => {
        onChange?.(event);
        fitToContent(event.currentTarget, isOneLineAtFirst);
      }}
      className={composeClassName(
        inputVariants({ size }),
        // eslint-disable-next-line borso/no-vertical-scroll-container -- a text field that grows with its text, then scrolls inside itself once its sheet is full
        'min-h-16.5 resize-none overflow-y-auto',
        isOneLineAtFirst && 'h-11 min-h-11',
        className,
      )}
      {...rest}
    />
  );
}
