import { TypeFlags } from 'typescript/unstable/sync';
import type {
  AnswerShapes,
  ClosedList,
  ComposedShape,
  WrittenValue,
  ShapeReference,
} from '../http/browser/answer-shape.core';

type Scalar = Exclude<ShapeReference, number | ClosedList>;

export interface TypeFacts {
  readonly flags: number;
  readonly partFlags: readonly number[];
  readonly isUnion: boolean;
  readonly isList: boolean;
  readonly isIndexed: boolean;
}

export type ComposedKind = 'choice' | 'fields' | 'list' | 'record';
export type TypeKind = Scalar | 'not-sent' | ComposedKind;

export interface DeclaredField {
  readonly name: string;
  readonly type: number;
  readonly isMarkedOptional: boolean;
}

export type DeclaredType =
  | { readonly kind: Exclude<TypeKind, ComposedKind> }
  | { readonly kind: 'written'; readonly written: WrittenValue }
  | { readonly kind: 'choice' | 'list'; readonly members: readonly number[] }
  | { readonly kind: 'record'; readonly value: number }
  | { readonly kind: 'fields'; readonly fields: readonly DeclaredField[] };

export type DeclaredTypes = ReadonlyMap<number, DeclaredType>;

export interface DeclaredAnswer {
  readonly route: string;
  readonly type: number;
}

const SCALARS: readonly (readonly [number, Scalar])[] = [
  [TypeFlags.StringLike, 'string'],
  [TypeFlags.NumberLike, 'number'],
  [TypeFlags.BooleanLike, 'boolean'],
  [TypeFlags.Null, 'null'],
];
const NOT_SENT = TypeFlags.Undefined | TypeFlags.Void | TypeFlags.Never;
const COMPOSED = TypeFlags.Object | TypeFlags.Intersection;
const JSON_FORMAT = 'json';
const FIRST_FAILURE_STATUS = 300;

function findScalar(flags: number): Scalar | undefined {
  return SCALARS.find(([scalarFlags]) => (flags & scalarFlags) !== 0)?.[1];
}

// @FollowsBlueprint core-decision
export function selectTypeKind(facts: TypeFacts): TypeKind {
  const scalar = [facts.flags, ...facts.partFlags].map(findScalar).find((found) => found);
  if (scalar !== undefined) return scalar;
  if (facts.isUnion) return 'choice';
  if ((facts.flags & NOT_SENT) !== 0) return 'not-sent';
  if ((facts.flags & COMPOSED) === 0) return 'any';
  if (facts.isList) return 'list';
  return facts.isIndexed ? 'record' : 'fields';
}

// @FollowsBlueprint core-decision
export function isAnswerChecked(
  formats: readonly unknown[],
  statuses: readonly unknown[],
): boolean {
  return (
    formats.includes(JSON_FORMAT) &&
    statuses.some((status) => typeof status === 'number' && status < FIRST_FAILURE_STATUS)
  );
}

type NestedType = Extract<
  DeclaredType,
  { readonly members: unknown } | { readonly value: unknown } | { readonly fields: unknown }
>;

function isNested(declared: DeclaredType): declared is NestedType {
  return 'members' in declared || 'value' in declared || 'fields' in declared;
}

type Target = Scalar | ClosedList | { readonly type: number };

function isClosedList(target: Target): target is ClosedList {
  return typeof target === 'object' && 'values' in target;
}

function isComposed(target: Target): target is { readonly type: number } {
  return typeof target === 'object' && 'type' in target;
}

function compareWritten(left: WrittenValue, right: WrittenValue): number {
  return String(left).localeCompare(String(right));
}

function joinClosedLists(targets: readonly Target[]): readonly Target[] {
  const values = [...new Set(targets.filter(isClosedList).flatMap((list) => list.values))];
  const others = targets.filter((target) => !isClosedList(target));
  return values.length === 0 ? others : [...others, { values: values.toSorted(compareWritten) }];
}

function listTargets(types: DeclaredTypes, members: readonly number[]): readonly Target[] {
  const sent = members.filter((member) => types.get(member)?.kind !== 'not-sent');
  const targets = joinClosedLists(sent.map((member) => selectTarget(types, member)));
  return targets.filter(
    (target, index) =>
      targets.findIndex((other) => JSON.stringify(other) === JSON.stringify(target)) === index,
  );
}

function hasOwnShape(types: DeclaredTypes, declared: NestedType): boolean {
  if (declared.kind !== 'choice') return true;
  const targets = listTargets(types, declared.members);
  return targets.length > 1 && !targets.includes('any');
}

function selectTarget(types: DeclaredTypes, type: number): Target {
  const declared = types.get(type);
  if (declared === undefined || declared.kind === 'not-sent') return 'any';
  if (declared.kind === 'choice') {
    if (hasOwnShape(types, declared)) return { type };
    const targets = listTargets(types, declared.members);
    const [only = 'any'] = targets;
    return targets.includes('any') ? 'any' : only;
  }
  if (declared.kind === 'written') return { values: [declared.written] };
  return isNested(declared) ? { type } : declared.kind;
}

function canBeLeftOut(types: DeclaredTypes, { type, isMarkedOptional }: DeclaredField): boolean {
  const declared = types.get(type);
  const members = declared?.kind === 'choice' ? declared.members : [type];
  return (
    isMarkedOptional ||
    members.some((member) => ['any', 'not-sent'].includes(types.get(member)?.kind ?? 'any'))
  );
}

function composeShape(
  types: DeclaredTypes,
  declared: NestedType,
  refer: (target: Target) => ShapeReference,
): ComposedShape {
  if ('value' in declared) return { record: refer(selectTarget(types, declared.value)) };
  if ('members' in declared) {
    const oneOf = listTargets(types, declared.members).map(refer);
    if (declared.kind === 'choice') return { oneOf };
    const [only, ...others] = oneOf;
    return { list: only === undefined || others.length > 0 ? 'any' : only };
  }
  const optional = declared.fields
    .filter((field) => canBeLeftOut(types, field))
    .map(({ name }) => name);
  const fields = Object.fromEntries(
    declared.fields.map((field) => [field.name, refer(selectTarget(types, field.type))]),
  );
  return optional.length === 0 ? { fields } : { fields, optional };
}

// @FollowsBlueprint core-decision
export function composeAnswerShapes(
  types: DeclaredTypes,
  answers: readonly DeclaredAnswer[],
): AnswerShapes {
  const composedTypes = [...types].flatMap(([type, declared]) =>
    isNested(declared) && hasOwnShape(types, declared) ? [{ type, declared }] : [],
  );
  const refer = (target: Target): ShapeReference =>
    isComposed(target) ? composedTypes.findIndex(({ type }) => type === target.type) : target;
  const routes = [...new Set(answers.map(({ route }) => route))]
    .toSorted((left, right) => left.localeCompare(right))
    .map((route) => {
      const answered = answers.filter((answer) => answer.route === route).map(({ type }) => type);
      return { route, oneOf: listTargets(types, answered).map(refer) };
    });
  const choices = routes.filter(({ oneOf }) => oneOf.length > 1);
  const referToChoice = (route: string) =>
    composedTypes.length + choices.findIndex((choice) => choice.route === route);
  return {
    composed: [
      ...composedTypes.map(({ declared }) => composeShape(types, declared, refer)),
      ...choices.map(({ oneOf }) => ({ oneOf })),
    ],
    routes: Object.fromEntries(
      routes.map(({ route, oneOf: [only = 'any', ...others] }) => [
        route,
        others.length === 0 ? only : referToChoice(route),
      ]),
    ),
  };
}
