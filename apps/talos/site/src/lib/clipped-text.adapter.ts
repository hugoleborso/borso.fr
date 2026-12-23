export const CLIPPED_ATTRIBUTE = 'data-clipped';

const ROUNDING_TOLERANCE_PX = 1;

function markWhetherClipped(element: HTMLElement): void {
  element.toggleAttribute(
    CLIPPED_ATTRIBUTE,
    element.scrollHeight > element.clientHeight + ROUNDING_TOLERANCE_PX,
  );
}

// @FollowsBlueprint ref-callback-browser-api
export function trackClippedText(element: HTMLElement | null): (() => void) | undefined {
  if (element === null) return undefined;
  markWhetherClipped(element);
  if (!('ResizeObserver' in globalThis)) return undefined;
  const observer = new ResizeObserver(() => markWhetherClipped(element));
  observer.observe(element);
  for (const child of element.children) observer.observe(child);
  return () => observer.disconnect();
}
