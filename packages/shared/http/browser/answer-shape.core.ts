export type ShapeReference = 'any' | 'boolean' | 'null' | 'number' | 'string' | number;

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
const QUERY_MARK = /[?#]/;

function isObject(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasShapedFields(
  shapes: AnswerShapes,
  { fields, optional = [] }: Extract<ComposedShape, { readonly fields: unknown }>,
  value: Readonly<Record<string, unknown>>,
): boolean {
  return Object.entries(fields).every(([field, reference]) =>
    Object.hasOwn(value, field)
      ? isShapedAs(shapes, reference, value[field])
      : optional.includes(field),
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
  const shape = shapes.composed[reference];
  return shape === undefined || isComposedAs(shapes, shape, value);
}

const READ_ROUTE = 'GET ';

// @FollowsBlueprint core-decision
export function isReadAnswerUnder(
  shapes: AnswerShapes,
  paths: readonly string[],
  value: unknown,
): boolean {
  return Object.entries(shapes.routes).some(
    ([route, reference]) =>
      paths.some(
        (path) => route === `${READ_ROUTE}${path}` || route.startsWith(`${READ_ROUTE}${path}/`),
      ) && isShapedAs(shapes, reference, value),
  );
}

function isRouteOf(pattern: readonly string[], path: readonly string[]): boolean {
  const hasWholePathParameter = pattern.at(-1)?.endsWith(WHOLE_PATH_PARAMETER_END) === true;
  return (
    (hasWholePathParameter ? pattern.length <= path.length : pattern.length === path.length) &&
    pattern.every((segment, index) => segment.startsWith(PARAMETER_MARK) || segment === path[index])
  );
}

function countParameters(route: string): number {
  return route.split(PARAMETER_MARK).length;
}

// @FollowsBlueprint core-decision
export function selectAnsweredRoute(
  { routes }: AnswerShapes,
  method: string,
  url: string,
): string | null {
  const { pathname } = new URL(url.split(QUERY_MARK)[0] ?? url, 'http://site');
  const path = `${method.toUpperCase()} ${pathname}`.split(SEGMENT_SEPARATOR);
  const [closest] = Object.keys(routes)
    .filter((route) => isRouteOf(route.split(SEGMENT_SEPARATOR), path))
    .toSorted((left, right) => countParameters(left) - countParameters(right));
  return closest ?? null;
}
