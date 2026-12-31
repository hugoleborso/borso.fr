export type WrittenValue = string | number | boolean;

export interface ClosedList {
  readonly values: readonly WrittenValue[];
}

export type ShapeReference = 'any' | 'boolean' | 'null' | 'number' | 'string' | ClosedList | number;

export type ComposedShape =
  | { readonly list: ShapeReference }
  | { readonly record: ShapeReference }
  | { readonly oneOf: readonly ShapeReference[] }
  | {
      readonly fields: Readonly<Record<string, ShapeReference>>;
      readonly optional?: readonly string[];
    };

export interface AnswerShapes {
  readonly composed: readonly ComposedShape[];
  readonly routes: Readonly<Record<string, ShapeReference>>;
}

const PARAMETER_MARK = ':';
const WHOLE_PATH_PARAMETER_END = '{.+}';
const SEGMENT_SEPARATOR = '/';

function isObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasShapedFields(
  shapes: AnswerShapes,
  { fields, optional }: Extract<ComposedShape, { readonly fields: unknown }>,
  value: Readonly<Record<string, unknown>>,
): boolean {
  return Object.entries(fields).every(([field, reference]) =>
    Object.hasOwn(value, field)
      ? isShapedAs(shapes, reference, value[field])
      : optional?.includes(field) === true,
  );
}

function isComposedAs(shapes: AnswerShapes, shape: ComposedShape, value: unknown): boolean {
  if ('oneOf' in shape)
    return shape.oneOf.some((reference) => isShapedAs(shapes, reference, value));
  if ('list' in shape)
    return Array.isArray(value) && value.every((item) => isShapedAs(shapes, shape.list, item));
  if (!isObject(value)) return false;
  if ('fields' in shape) return hasShapedFields(shapes, shape, value);
  return Object.values(value).every((item) => isShapedAs(shapes, shape.record, item));
}

// @FollowsBlueprint core-decision
export function isShapedAs(
  shapes: AnswerShapes,
  reference: ShapeReference,
  value: unknown,
): boolean {
  if (reference === 'any') return true;
  if (reference === 'null') return value === null;
  if (typeof reference === 'string') return typeof value === reference;
  if (typeof reference === 'object') return reference.values.some((written) => written === value);
  const shape = shapes.composed[reference];
  return shape === undefined || isComposedAs(shapes, shape, value);
}

const READ_ROUTE = 'GET ';
const METHOD_END = ' ';

function isRouteUnder(route: string, paths: readonly string[]): boolean {
  const pattern = route.slice(route.indexOf(METHOD_END) + 1);
  return paths.some((path) => pattern === path || pattern.startsWith(`${path}/`));
}

// @FollowsBlueprint core-decision
export function isReadAnswerUnder(
  shapes: AnswerShapes,
  paths: readonly string[],
  value: unknown,
): boolean {
  return Object.entries(shapes.routes).some(
    ([route, reference]) =>
      route.startsWith(READ_ROUTE) &&
      isRouteUnder(route, paths) &&
      isShapedAs(shapes, reference, value),
  );
}

type Rename = (reference: ShapeReference) => ShapeReference;

function renameReferences(shape: ComposedShape, rename: Rename): ComposedShape {
  if ('oneOf' in shape) return { oneOf: shape.oneOf.map(rename) };
  if ('list' in shape) return { list: rename(shape.list) };
  if ('record' in shape) return { record: rename(shape.record) };
  const fields = Object.entries(shape.fields).map(
    ([field, reference]) => [field, rename(reference)] as const,
  );
  return { ...shape, fields: Object.fromEntries(fields) };
}

function describeAnswer({ composed }: AnswerShapes, answer: ShapeReference): string {
  const reached: number[] = [];
  const rename: Rename = (reference) => {
    if (typeof reference !== 'number') return reference;
    if (!reached.includes(reference)) reached.push(reference);
    return reached.indexOf(reference);
  };
  const described: unknown[] = [rename(answer)];
  for (const reference of reached) {
    const shape = composed[reference];
    described.push(shape === undefined ? null : renameReferences(shape, rename));
  }
  return JSON.stringify(described);
}

export type DescribedAnswers = Readonly<Record<string, string>>;

// @FollowsBlueprint core-projection
export function describeAnswersUnder(
  shapes: AnswerShapes,
  paths: readonly string[],
): DescribedAnswers {
  return Object.fromEntries(
    Object.entries(shapes.routes)
      .filter(([route]) => isRouteUnder(route, paths))
      .map(([route, reference]) => [route, describeAnswer(shapes, reference)]),
  );
}

function isRouteOf(route: string, path: readonly string[]): boolean {
  const pattern = route.split(SEGMENT_SEPARATOR);
  const hasWholePathParameter = route.endsWith(WHOLE_PATH_PARAMETER_END);
  return (
    (hasWholePathParameter ? pattern.length <= path.length : pattern.length === path.length) &&
    pattern.every((segment, index) => segment.startsWith(PARAMETER_MARK) || segment === path[index])
  );
}

function countParameters(route: string): number {
  return route.split(PARAMETER_MARK).length;
}

export interface AnsweredRoute {
  readonly route: string;
  readonly shape: ShapeReference;
}

// @FollowsBlueprint core-decision
export function selectAnsweredRoute(
  { routes }: AnswerShapes,
  method: string,
  url: string,
): AnsweredRoute | null {
  const { pathname } = new URL(url, 'http://site');
  const path = `${method.toUpperCase()} ${pathname}`.split(SEGMENT_SEPARATOR);
  const [closest] = Object.entries(routes)
    .map(([route, shape]) => ({ route, shape }))
    .filter(({ route }) => isRouteOf(route, path))
    .toSorted((left, right) => countParameters(left.route) - countParameters(right.route));
  return closest ?? null;
}
