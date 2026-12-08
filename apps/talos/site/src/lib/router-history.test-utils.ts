const FIRST_ENTRY_KEY = 'default';

export function openTabAt(paths: readonly [string, ...string[]]): void {
  const [firstPath, ...laterPaths] = paths;
  window.history.replaceState({ usr: null, key: FIRST_ENTRY_KEY, idx: 0 }, '', firstPath);
  laterPaths.forEach((path, offset) => {
    window.history.pushState({ usr: null, key: `entry-${offset + 1}`, idx: offset + 1 }, '', path);
  });
}
