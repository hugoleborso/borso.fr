import type { Repository } from './repository.types.ts';
import { declareUnreadable, defineGate, HOLDS, refuseAs, type Subject } from './runner.core.ts';

const VARIABLE = /VITE_[A-Z0-9_]*/gu;
const PREFIX_ALONE = 'VITE_';
const SET_VARIABLE = /^ *(VITE_[A-Z0-9_]+): (.*)$/gmu;
const ONE_APPLICATION = /matrix\.app == '([a-z0-9-]+)'/u;
const DELIBERATELY_UNSET: ReadonlyMap<string, string> = new Map();

interface ReadVariable extends Subject {
  readonly application: string;
  readonly variable: string;
}

function readSetVariables({ list, read }: Repository): Set<string> {
  const assignments = list(/^\.github\/workflows\//u).flatMap((workflow) => [
    ...read(workflow).matchAll(SET_VARIABLE),
  ]);
  return new Set(
    assignments.map(
      ([, variable = '', value = '']) => `${ONE_APPLICATION.exec(value)?.[1] ?? '*'} ${variable}`,
    ),
  );
}

export const gate = defineGate<ReadVariable>({
  judgedOn: 'tree',
  scope: /^. (?:apps\/[^/]+\/site\/|\.github\/workflows\/)/u,
  subjects: ({ list, read }) => {
    const readings = list(/^apps\/[^/]+\/site\/.*\.tsx?$/u).flatMap((at) =>
      [...read(at).matchAll(VARIABLE)].map(([variable]) => ({
        at,
        application: at.split('/')[1] ?? '',
        variable,
      })),
    );
    return [
      ...new Map(
        readings.map((reading) => [`${reading.application} ${reading.variable}`, reading]),
      ).values(),
    ];
  },
  judge: ({ application, variable }, repository) => {
    if (variable === PREFIX_ALONE) return declareUnreadable('a VITE_ name built at run time');
    if (DELIBERATELY_UNSET.has(variable)) return HOLDS;
    const isSet = readSetVariables(repository);
    if (isSet.has(`* ${variable}`) || isSet.has(`${application} ${variable}`)) return HOLDS;
    return refuseAs(
      `${variable} is read by ${application}'s site and no workflow sets it for ${application}, so the code behind it never runs there`,
    );
  },
  advice:
    'Vite writes `undefined` for a variable nothing sets and says nothing. Set it in .github/workflows/deploy.yml and preview.yml, or write it in DELIBERATELY_UNSET of scripts/gates/frontend-env-vars.gate.ts with the reason. See docs/dantotsus/a-feature-that-was-never-switched-on-in-any-stage.md.',
});
