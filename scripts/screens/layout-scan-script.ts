import { type LayoutDefect, scanLayout } from './layout-scan.ts';

const KEEP_FUNCTION_NAMES = 'globalThis.__name ??= (named) => named;';

export const LAYOUT_SCAN = `(async (shouldFit) => { ${KEEP_FUNCTION_NAMES} return (${scanLayout.toString()})(shouldFit); })`;

export function describeMisfits(misfits: readonly LayoutDefect[]): readonly string[] {
  return misfits.map(
    ({ kind, element, measure, by }) =>
      `  ${kind}: ${element}, ${measure}${by === undefined ? '' : `, by ${by}`}`,
  );
}
