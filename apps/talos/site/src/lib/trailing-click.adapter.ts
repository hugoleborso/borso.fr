// @FollowsBlueprint browser-edge-module
export function swallowTrailingClick(): void {
  const listening = new AbortController();
  const options = { capture: true, signal: listening.signal };
  const swallow = (event: MouseEvent): void => {
    event.preventDefault();
    event.stopPropagation();
    listening.abort();
  };
  window.addEventListener('click', swallow, options);
  window.addEventListener('pointerdown', () => listening.abort(), options);
  window.addEventListener('keydown', () => listening.abort(), options);
}
