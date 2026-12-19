export interface MarkerClaim {
  readonly filePath: string;
  readonly blueprintId: string;
  readonly subject: string;
}

type ClaimsByFile = Readonly<Record<string, Readonly<Record<string, string>>>>;

export interface DetachedClaim {
  readonly filePath: string;
  readonly blueprintId: string;
  readonly subject: string;
  readonly insertedSubject: string;
}

type DeclarationLookup = (filePath: string, subject: string) => boolean;

function byKey([left]: readonly [string, unknown], [right]: readonly [string, unknown]): number {
  // Stryker disable next-line EqualityOperator: equivalent mutant, both sides come from the keys of one Map and are therefore never equal
  return left < right ? -1 : 1;
}

export function groupClaimsByFile(claims: readonly MarkerClaim[]): ClaimsByFile {
  const byFilePath = new Map<string, Map<string, string>>();
  for (const claim of claims) {
    const alreadySeen = byFilePath.get(claim.filePath);
    const subjects = alreadySeen ?? new Map<string, string>();
    subjects.set(claim.subject, claim.blueprintId);
    byFilePath.set(claim.filePath, subjects);
  }

  const grouped: Record<string, Record<string, string>> = {};
  for (const [filePath, subjects] of [...byFilePath.entries()].toSorted(byKey)) {
    grouped[filePath] = Object.fromEntries([...subjects.entries()].toSorted(byKey));
  }
  return grouped;
}

function subjectsClaiming(
  subjects: Readonly<Record<string, string>>,
  blueprintId: string,
): string[] {
  return Object.keys(subjects).filter((subject) => subjects[subject] === blueprintId);
}

function listFileDetachedClaims(
  filePath: string,
  subjectsAtBase: Readonly<Record<string, string>>,
  subjectsNow: Readonly<Record<string, string>>,
  isDeclaredNow: DeclarationLookup,
  wasDeclaredAtBase: DeclarationLookup,
): DetachedClaim[] {
  const blueprintIds = new Set(Object.values(subjectsAtBase));
  return [...blueprintIds].flatMap((blueprintId) => {
    const claimedAtBase = subjectsClaiming(subjectsAtBase, blueprintId);
    const claimedNow = subjectsClaiming(subjectsNow, blueprintId);
    const lost = claimedAtBase.filter(
      (subject) => !claimedNow.includes(subject) && isDeclaredNow(filePath, subject),
    );
    const gained = claimedNow.filter((subject) => !claimedAtBase.includes(subject));
    const inserted = gained.filter((subject) => !wasDeclaredAtBase(filePath, subject));
    const movedOntoExisting = gained.length - inserted.length;
    return lost.slice(movedOntoExisting).flatMap((subject, index) => {
      const insertedSubject = inserted[index];
      return insertedSubject === undefined
        ? []
        : [{ filePath, blueprintId, subject, insertedSubject }];
    });
  });
}

export function listDetachedClaims(
  atBase: readonly MarkerClaim[],
  current: readonly MarkerClaim[],
  isDeclaredNow: DeclarationLookup,
  wasDeclaredAtBase: DeclarationLookup,
): DetachedClaim[] {
  const claimedAtBase = groupClaimsByFile(atBase);
  const claimedNow = groupClaimsByFile(current);
  return Object.entries(claimedAtBase).flatMap(([filePath, subjectsAtBase]) =>
    listFileDetachedClaims(
      filePath,
      subjectsAtBase,
      claimedNow[filePath] ?? {},
      isDeclaredNow,
      wasDeclaredAtBase,
    ),
  );
}

export function describeDetachedClaim(claim: DetachedClaim): string {
  return (
    `${claim.filePath}: the \`@FollowsBlueprint ${claim.blueprintId}\` marker that named ` +
    `\`${claim.subject}\` at the base revision now names \`${claim.insertedSubject}\`, a ` +
    `declaration inserted under it, and \`${claim.subject}\` is still declared without one. ` +
    'A marker binds to the declaration right below it. Move the marker back above ' +
    `\`${claim.subject}\`, and give \`${claim.insertedSubject}\` its own marker if it follows a blueprint.`
  );
}
