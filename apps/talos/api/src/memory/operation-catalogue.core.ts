import { z } from 'zod';

const OPERATION_FIELD = 'op';
const OPTIONAL_MARK = '?';
const FIELD_SEPARATOR = ',';
const OPERATION_SEPARATOR = '; ';

interface OperationOption {
  readonly shape: Readonly<Record<string, z.ZodType>>;
}

interface OperationUnion {
  readonly options: readonly OperationOption[];
}

function readOperationName(option: OperationOption): string {
  const literal = option.shape[OPERATION_FIELD];
  return literal instanceof z.ZodLiteral ? String(literal.value) : '';
}

function describeField([name, field]: readonly [string, z.ZodType]): string {
  const isOptional = field.safeParse(undefined).success;
  return isOptional ? `${name}${OPTIONAL_MARK}` : name;
}

function describeOperation(option: OperationOption): string {
  const fields = Object.entries(option.shape)
    .filter(([name]) => name !== OPERATION_FIELD)
    .map(describeField);
  return `${readOperationName(option)}(${fields.join(FIELD_SEPARATOR)})`;
}

// @FollowsBlueprint core-projection
export function describeOperationCatalogue(union: OperationUnion): string {
  return union.options.map(describeOperation).join(OPERATION_SEPARATOR);
}
