import { selectLabel } from './label.utils';

const UPPERCASE = 'uppercase';

// @FollowsBlueprint ref-callback-browser-api
export function watchTextRoom(element: HTMLElement, onChange: () => void): () => void {
  const watcher = new ResizeObserver(onChange);
  watcher.observe(element);
  document.fonts.addEventListener('loadingdone', onChange);
  return () => {
    watcher.disconnect();
    document.fonts.removeEventListener('loadingdone', onChange);
  };
}

export function measureTextWidth(text: string, element: Element): number {
  const context = document.createElement('canvas').getContext('2d');
  if (context === null) return Infinity;
  const { fontWeight, fontSize, fontFamily, textTransform } = getComputedStyle(element);
  context.font = `${fontWeight} ${fontSize} ${fontFamily}`;
  const drawn = selectLabel(textTransform === UPPERCASE, text.toUpperCase(), text);
  return Math.ceil(context.measureText(drawn).width);
}
