// @FollowsBlueprint browser-edge-module
export function swallowTrailingClick(): void {
  const listening = new AbortController();
  const options = { capture: true, signal: listening.signal };
  const release = (): void => {
    listening.abort();
  };
  window.addEventListener(
    'click',
    (event) => {
      event.preventDefault();
      event.stopPropagation();
      release();
    },
    options,
  );
  window.addEventListener('pointerdown', release, options);
  window.addEventListener('keydown', release, options);
}
