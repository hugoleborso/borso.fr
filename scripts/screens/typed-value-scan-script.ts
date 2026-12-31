import { KEEP_FUNCTION_NAMES } from './layout-scan-script';
import { scanTypedValues } from './typed-value-scan';

export const TYPED_VALUE_SCAN = `(async () => { ${KEEP_FUNCTION_NAMES} return (${scanTypedValues.toString()})(); })()`;
