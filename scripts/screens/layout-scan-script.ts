import { scanLayout } from './layout-scan';

const KEEP_FUNCTION_NAMES = 'globalThis.__name ??= (named) => named;';

export const LAYOUT_SCAN = `(async (shouldFit) => { ${KEEP_FUNCTION_NAMES} return (${scanLayout.toString()})(shouldFit); })`;
