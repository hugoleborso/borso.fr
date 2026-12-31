import { join } from 'node:path';
import {
  API,
  type Checker,
  type Symbol as CompilerSymbol,
  SymbolFlags,
  type Type,
  type TypeReference,
} from 'typescript/unstable/sync';
import type { AnswerShapes, WrittenValue } from '../http/browser/answer-shape.core';
import {
  composeAnswerShapes,
  type DeclaredAnswer,
  type DeclaredType,
  isAnswerChecked,
  selectTypeKind,
} from '#declared-answer';

const ROUTER_FILE = 'api/src/app.ts';
const PROJECT_FILE = 'tsconfig.json';
const SCHEMA_ARGUMENT = 1;
const METHOD_PREFIX = '$';

function getPresent<Value>(value: Value | undefined, asked: string): Value {
  if (value === undefined) throw new Error(`answer shapes: the compiler gave no ${asked}`);
  return value;
}

function isReference(type: Type): type is TypeReference {
  return type.isTypeReference();
}

class RouterReader {
  readonly types = new Map<number, DeclaredType>();
  private readonly checker: Checker;

  constructor(checker: Checker) {
    this.checker = checker;
  }

  typeOf(symbol: CompilerSymbol): Type {
    return getPresent(this.checker.getTypeOfSymbol(symbol), `type of ${symbol.name}`);
  }

  typeOfField(type: Type, field: string): Type {
    return this.typeOf(getPresent(this.checker.getPropertyOfType(type, field), field));
  }

  argumentsOf(type: Type): readonly Type[] {
    const hasArguments = isReference(type);
    return hasArguments ? this.checker.getTypeArguments(type) : [];
  }

  membersOf(type: Type): readonly Type[] {
    const isUnion = type.isUnionType();
    return isUnion ? type.getTypes() : [type];
  }

  writtenValueOf(type: Type): WrittenValue | undefined {
    const isLiteral = type.isLiteralType();
    if (!isLiteral || typeof type.value === 'bigint') return undefined;
    return type.value;
  }

  literalsOf(type: Type): readonly unknown[] {
    return this.membersOf(type).flatMap((member) => {
      const isWritten = member.isLiteralType();
      return isWritten ? [member.value] : [];
    });
  }

  readAll(answers: readonly Type[]): void {
    const waiting = [...answers];
    for (const type of waiting) {
      const isKnown = this.types.has(type.id);
      if (isKnown) continue;
      const { declared, reached } = this.read(type);
      this.types.set(type.id, declared);
      waiting.push(...reached);
    }
  }

  private read(type: Type): { declared: DeclaredType; reached: readonly Type[] } {
    const [entry] = this.checker.getIndexInfosOfType(type);
    const written = this.writtenValueOf(type);
    if (written !== undefined) return { declared: { kind: 'written', written }, reached: [] };
    const isJoined = type.isIntersectionType();
    const kind = selectTypeKind({
      flags: type.flags,
      partFlags: isJoined ? type.getTypes().map(({ flags }) => flags) : [],
      isUnion: type.isUnionType(),
      isList: this.checker.isArrayLikeType(type),
      isIndexed: entry !== undefined,
    });
    const isChoice = kind === 'choice';
    if (isChoice) return this.readMembers(kind, this.membersOf(type));
    const isList = kind === 'list';
    if (isList) return this.readMembers(kind, this.argumentsOf(type));
    const isRecord = kind === 'record';
    if (isRecord) return this.readRecord(getPresent(entry, 'values of a record').valueType);
    const isFields = kind === 'fields';
    if (isFields) return this.readFields(type);
    return { declared: { kind }, reached: [] };
  }

  private readRecord(value: Type) {
    return { declared: { kind: 'record' as const, value: value.id }, reached: [value] };
  }

  private readMembers(kind: 'choice' | 'list', members: readonly Type[]) {
    return { declared: { kind, members: members.map(({ id }) => id) }, reached: members };
  }

  private readFields(type: Type) {
    const fields = this.checker.getPropertiesOfType(type).map((property) => ({
      name: property.name,
      isMarkedOptional: (property.flags & SymbolFlags.Optional) !== 0,
      read: this.typeOf(property),
    }));
    return {
      declared: {
        kind: 'fields' as const,
        fields: fields.map(({ read, ...field }) => ({ ...field, type: read.id })),
      },
      reached: fields.map(({ read }) => read),
    };
  }
}

function openRouter(checker: Checker, module: CompilerSymbol, routerType: string): Type {
  const router = checker.getExportsOfModule(module).find(({ name }) => name === routerType);
  return checker.getDeclaredTypeOfSymbol(getPresent(router, routerType));
}

function* walkEndpoints(checker: Checker, reader: RouterReader, schema: Type) {
  for (const part of reader.membersOf(schema)) {
    for (const path of checker.getPropertiesOfType(part)) {
      for (const method of checker.getPropertiesOfType(reader.typeOf(path))) {
        const route = `${method.name.replace(METHOD_PREFIX, '').toUpperCase()} ${path.name}`;
        for (const endpoint of reader.membersOf(reader.typeOf(method))) yield { route, endpoint };
      }
    }
  }
}

function listAnswers(checker: Checker, reader: RouterReader, schema: Type) {
  const answers: { readonly route: string; readonly output: Type }[] = [];
  for (const { route, endpoint } of walkEndpoints(checker, reader, schema)) {
    const isChecked = isAnswerChecked(
      reader.literalsOf(reader.typeOfField(endpoint, 'outputFormat')),
      reader.literalsOf(reader.typeOfField(endpoint, 'status')),
    );
    if (isChecked) answers.push({ route, output: reader.typeOfField(endpoint, 'output') });
  }
  return answers;
}

// @FollowsBlueprint adapter-external-service
export function buildAnswerShapes(appDirectory: string, routerType: string): AnswerShapes {
  const compiler = new API();
  try {
    const snapshot = compiler.updateSnapshot({ openProjects: [join(appDirectory, PROJECT_FILE)] });
    const { checker, program } = getPresent(snapshot.getProjects()[0], PROJECT_FILE);
    const file = getPresent(program.getSourceFile(join(appDirectory, ROUTER_FILE)), ROUTER_FILE);
    const module = getPresent(checker.getSymbolAtLocation(file), 'module');
    const reader = new RouterReader(checker);
    const router = openRouter(checker, module, routerType);
    const schema = getPresent(reader.argumentsOf(router)[SCHEMA_ARGUMENT], 'routes');
    const answers = listAnswers(checker, reader, schema);
    if (answers.length === 0) throw new Error(`answer shapes: ${routerType} answers no route`);
    reader.readAll(answers.map(({ output }) => output));
    const declared = answers.map<DeclaredAnswer>(({ route, output }) => ({
      route,
      type: output.id,
    }));
    return composeAnswerShapes(reader.types, declared);
  } finally {
    compiler.close();
  }
}

export function readAnswerShapes(appDirectory: string, routerType = 'AppRouter') {
  return {
    name: 'borso-answer-shapes',
    apply: 'build' as const,
    config: () => ({
      define: { __ANSWER_SHAPES__: JSON.stringify(buildAnswerShapes(appDirectory, routerType)) },
    }),
  };
}
