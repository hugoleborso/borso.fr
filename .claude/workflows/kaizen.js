export const meta = {
  name: 'kaizen',
  description: 'Take frictions to tested solutions, with a challenge after each station',
  whenToUse:
    "Frictions, defects or the operator's comments to analyse and solve. Pass { frictions: [{ id, what, source }], operatorWords, branch, workDir } as args, and { groups: [{ slug, title, shared, frictions, isWritten, refused, builtSha }] } to go on from an earlier run: a written piece in workDir is challenged, or taken back on what refused it. A piece already built carries its commit in builtSha, and goes straight to its test. Pass isBuiltApart to build every group at once from the branch, each for a pull request of its own. It ends on the pieces of the page he challenges, before any merge.",
  phases: [
    { title: 'Group', detail: 'one agent groups the frictions, another challenges the groups' },
    {
      title: 'Analyse',
      detail: 'one agent per group, for the causes and the solutions',
    },
    {
      title: 'Challenge',
      detail: 'one agent per group, and one more on a chain put right after it was refused',
    },
    { title: 'Implement', detail: 'one agent per group, which answers the challenge, then builds' },
    { title: 'Test', detail: 'one agent per group, and one repair when it refuses' },
  ],
};

const input = args || {};
const {
  frictions = [],
  operatorWords = [],
  branch = '',
  workDir = '',
  groups: earlier = [],
  isBuiltApart = false,
} = input;
if (frictions.length === 0 || branch === '' || workDir === '') {
  return { outcome: 'not-ready', reason: 'Pass frictions, branch and workDir.' };
}

const BUILDS = 2;
const STATIONS = '.claude/skills/dantotsu/stations.md';
const CHAIN = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7'];
const FACTS = ['F1', 'F2'];
const SOLUTION = ['S1', 'S2', 'S3', 'S4', 'S5', 'S6', 'S7'];
const TEST = ['T1', 'T2', 'T3', 'T4'];

const TEXT = { type: 'string' };
const LINES = { type: 'array', items: TEXT };
const record = (properties) => ({
  type: 'object',
  properties,
  required: Object.keys(properties),
});
const GROUPS = {
  type: 'array',
  items: record({ slug: TEXT, title: TEXT, shared: TEXT, frictions: LINES }),
};
const GROUPING = record({ groups: GROUPS, changes: LINES });
const BLOCKED = {
  type: 'array',
  items: record({ command: TEXT, output: TEXT }),
  description:
    'empty once your work is done. When nothing lets you finish it, each command you tried with what it printed, or its exit code when it printed nothing. A run with an empty field counts for nothing, and nothing else you write stops the piece',
};
const PIECE = record({ summary: TEXT, handedOver: GROUPS, failingRuns: BLOCKED });
const WORK = record({
  sha: TEXT,
  summary: TEXT,
  disagreements: { ...LINES, description: 'each remark kept unanswered, and why' },
  failingRuns: BLOCKED,
});
const gradesOf = (ids) => ({
  checkpoints: record(
    Object.fromEntries(
      ids.map((id) => [
        id,
        record({
          grade: { type: 'string', enum: ['holds', 'broken', 'not-judged'] },
          line: {
            type: 'string',
            description: 'in French, the line of the piece that holds or breaks it',
          },
          ask: {
            type: 'string',
            description: 'in French, when broken, the question its author must answer',
          },
        }),
      ]),
    ),
  ),
  failingRuns: {
    type: 'array',
    items: record({ checkpoint: { type: 'string', enum: ids }, command: TEXT, output: TEXT }),
    description:
      'each command you ran on the commit you judge, with what it printed or its exit code, that shows the defect still there or something that worked now broken. Empty when you ran none: what you find then goes with the piece, which goes on',
  },
});
const WHY = record({
  upper: TEXT,
  lower: TEXT,
  otherCause: { type: 'string', description: 'what else could have made the upper point happen' },
  ruledOutBy: { type: 'string', description: 'what you read or ran, empty when nothing does' },
});
const REVIEW = record({
  whys: { type: 'array', items: WHY },
  whyUnderTheRoot: TEXT,
  ...gradesOf([...CHAIN, ...FACTS, ...SOLUTION]),
  notes: LINES,
});

const NOT_BROKEN = { review: ['holds', 'not-judged'], test: ['holds'] };

const listShown = ({ failingRuns }) =>
  failingRuns.filter(({ command, output }) => command.trim() !== '' && output.trim() !== '');
const isStopped = (answer) => listShown(answer).length > 0;

function listBroken({ checkpoints, failingRuns }, station) {
  const shown = listShown({ failingRuns });
  const shownBy = (id) => shown.filter(({ checkpoint }) => checkpoint === id);
  return Object.entries(checkpoints)
    .filter(([id, { grade }]) => !NOT_BROKEN[station].includes(grade) || shownBy(id).length > 0)
    .map(([checkpoint, { line, ask: question }]) => ({
      checkpoint,
      line,
      ask: question,
      failingRuns: shownBy(checkpoint),
    }));
}

const words = operatorWords.map((said) => `- « ${said} »`).join('\n') || '- nothing yet';
const COMMON = `What the operator said, his words win over everything else:
${words}

Keep each Bash call to one or two reads. Production is read only: SELECT, get, list and describe calls, never a write, a deploy or a load test against it.
The branch may already hold a first repair of a friction, and an entry in docs/dantotsus/ that the operator refused. Analyse the defect where it was born, before that repair, and keep, change or remove the repair on what you find.
These are the standards your work is held to. Read them whole, first: ${STATIONS}, .claude/skills/dantotsu/standard.md, .claude/skills/after-task-kaizen/page.md, and *How the skill applies here* in .claude/skills/humanizer/PROVENANCE.md, which says who reads the piece.`;
const startFrom = (commit) =>
  `Before you read or change anything, run \`git reset --hard ${commit}\` in your worktree.`;
const ONLY_WORK_DIR = `Write every file you keep inside ${workDir}. Commit nothing.`;

const GIVE_BACK = `Last of all, once every file you keep is in ${workDir}, stop each server and database you started, then give the disk back: run \`git clean -fd\` in your worktree, then \`git reset --hard <the commit it opened on>\`, which \`git reflog\` shows. Claude Code removes a worktree only when it stands where it opened, and thirty left behind fill the disk and stop every other agent.`;

const EACH_CHECK_ONCE =
  'Each check has one home: mutation and the whole suites belong to CI, so never run them here.';

async function ask(prompt, options) {
  try {
    return await agent(prompt, options);
  } catch (error) {
    log(`${options.label} died: ${String(error).slice(0, 300)}`);
    return null;
  }
}

const show = (value) => JSON.stringify(value, null, 1);
const byId = new Map(frictions.map((friction) => [friction.id, friction]));

function keepEachFrictionOnce(groups, ids) {
  const left = new Set(ids);
  const kept = groups
    .map((group) => ({ ...group, frictions: group.frictions.filter((id) => left.delete(id)) }))
    .filter((group) => group.frictions.length > 0);
  const forgotten = [...left].map((id) => ({
    slug: `friction-${id}`,
    title: byId.get(id).what,
    shared: 'no group took it',
    frictions: [id],
  }));
  return [...kept, ...forgotten];
}

async function group() {
  phase('Group');
  const brief = `${COMMON}\n${startFrom(branch)} ${ONLY_WORK_DIR} ${GIVE_BACK}\n\nThe frictions:\n${show(frictions)}\n\n`;
  const first = await ask(
    `${brief}Group them. A group holds what looks alike or comes from the same way of working, so that one analysis answers all of it. Open each source before you place a friction. Leave \`changes\` empty.`,
    { label: 'Group', phase: 'Group', schema: GROUPING, isolation: 'worktree' },
  );
  if (first === null) return null;
  const challenged = await ask(
    `${brief}Another agent made these groups:\n${show(first.groups)}\n\nChallenge them against the checkpoints of *Groups*: open the sources yourself, look for one way of working under two groups and for two under one. Return the groups as they must be, and one line per change in \`changes\`.`,
    { label: 'Challenge groups', phase: 'Group', schema: GROUPING, isolation: 'worktree' },
  );
  if (challenged === null) return null;
  log(`${challenged.groups.length} groups, ${challenged.changes.length} changed`);
  return keepEachFrictionOnce(challenged.groups, [...byId.keys()]);
}

const folders = new Set();
function openFolder(subject) {
  let slug = subject.slug;
  while (folders.has(slug)) slug = `${slug}-bis`;
  folders.add(slug);
  return { ...subject, slug, piece: `${workDir}/${slug}/kaizen.json` };
}

const describe = (subject, commit) =>
  `${COMMON}\n${startFrom(commit)}\n\nThe group « ${subject.title} », which shares: ${subject.shared}\n${show(subject.frictions.map((id) => byId.get(id)))}\n\n`;

const matchFriction = (id) => (text) => text === id || text.startsWith(`${id}:`);

function readHandedOver(subject, handedOver) {
  const others = handedOver.map((other) => {
    const named = subject.frictions.filter((id) => other.frictions.some(matchFriction(id)));
    return { ...other, frictions: named.length > 0 ? named : subject.frictions };
  });
  const given = new Set(handedOver.flatMap((other) => other.frictions));
  const own = subject.frictions.filter((id) => !given.has(id));
  return { subject: own.length === 0 ? subject : { ...subject, frictions: own }, others };
}

const DIED = 'no answer';
const setAside = (stopped) =>
  stopped === null
    ? { reason: DIED, failingRuns: [] }
    : { reason: listShown(stopped)[0].output, failingRuns: listShown(stopped) };

function challenge(subject, commit, label) {
  return ask(
    `${describe(subject, commit)}${ONLY_WORK_DIR} ${GIVE_BACK}\n\nYou did not write ${subject.piece}. Read it with its pictures and its diffs, and grade each checkpoint of *Causal chain*, *Facts* and *Correction and eradication*.
Your work is the causal chain. Fill \`whys\` with every pair of points: ask « pourquoi ? » from the upper one, look in the code and the history for another cause that would explain it as well, and say what rules it out. Then ask why once more under the root, and write what you found in \`whyUnderTheRoot\`. No grade stops the piece: each broken point goes to the one who builds. So look for the cause that asks for another solution, and write that solution in its \`ask\`. A detail of a figure, a time or a source is a fact: correct it. When a cause you found asks for another solution, grade the S ones not-judged. Once the solution is built, a cause it misses shows by a run: plant the defect that cause predicts on this commit, and give the command with what it printed in \`failingRuns\`. Otherwise judge the solutions as an experienced tech lead: look yourself for a better countermeasure, and check that the one chosen removes the root that was found.
It answers these frictions: ${subject.frictions.join(', ')}. Write your review in ${workDir}/${subject.slug}, as review-<the first number not taken>.md.`,
    {
      label,
      phase: 'Challenge',
      schema: REVIEW,
      isolation: 'worktree',
      agentType: 'dantotsu-reviewer',
    },
  );
}

async function analyse(opened) {
  let subject = opened;
  const about = () => `${describe(subject, branch)}${ONLY_WORK_DIR} ${GIVE_BACK}\n\n`;
  let studies = [];
  const settle = async (result) => [
    { subject, refused: [], ...result },
    ...(await Promise.all(studies)).flat(),
  ];
  if (!subject.isWritten) {
    const piece = await ask(
      `${about()}Find its root cause, then its solutions. An analysis comes first: go and see the traces, the logs, the database, the version that was live, and replay the gestures with scripts/dev-server.sh. Read the code at the version that failed, the commit that wrote it, its spec and its session. Only once the chain stands, build each option as a prototype in your worktree, run it on the defect, and keep its diff as a file.
Write the piece at ${subject.piece}, in French, in the shape scripts/kaizen/kaizen-page.core.ts declares, with its pictures and diffs beside it. \`pnpm exec tsx scripts/kaizen/kaizen-page.ts check ${subject.piece}\` must accept it: it cuts each snippet from git itself.
When some of these frictions turn out to have another cause, analyse one cause and return the others in \`handedOver\`, each \`frictions\` line starting with the id of its friction. Another agent takes them. When no path you have reaches a fact, return each path tried in \`failingRuns\`.`,
      {
        label: `Analyse ${subject.slug}`,
        phase: 'Analyse',
        schema: PIECE,
        isolation: 'worktree',
      },
    );
    if (piece === null || isStopped(piece)) return settle(setAside(piece));
    const handed = readHandedOver(subject, piece.handedOver);
    subject = handed.subject;
    studies = handed.others.map((other) => analyse(openFolder(other)));
  }
  if (subject.refused?.length > 0 || subject.builtSha !== undefined) {
    return settle({ refused: subject.refused ?? [] });
  }
  const review = await challenge(subject, branch, `Challenge ${subject.slug}`);
  if (review === null) return settle(setAside(review));
  const refused = listBroken(review, 'review');
  log(`${subject.slug}: ${refused.map((one) => one.checkpoint).join(' ') || 'accepted'}`);
  return settle({ refused });
}

async function build({ subject, refused }, head) {
  let start = head;
  const wasChainRefused = refused.some(({ checkpoint }) => CHAIN.includes(checkpoint));
  let judged = [];
  let broken = [];
  let disagreements = [];
  for (let round = 1; round <= BUILDS; round += 1) {
    const brief =
      round > 1
        ? `What stands on this commit was refused. Run the commands of each point that carries some, then repair its cause. Put the others right on the way:\n${show(judged)}`
        : `Its challenger refused these checkpoints. Go and see again, then correct the piece, once:\n${show(refused)}${wasChainRefused ? '\nAnother agent challenges your causal chain again once you are done.' : ''}\nWhen you went to see and still disagree, keep your version and write the remark and your answer in \`disagreements\`, in what you return and in the piece: the operator settles it on the page. Then implement its solution, correction and eradication, from the diff of its prototype.`;
    const isBuiltEarlier = round === 1 && subject.builtSha !== undefined;
    const built = isBuiltEarlier
      ? { sha: subject.builtSha, disagreements: [], failingRuns: [] }
      : await ask(
          `${describe(subject, start)}The piece is ${subject.piece}. ${brief}
Follow docs/standards/ and write the dantotsu it asks for, from docs/dantotsus/_template.md. Commit in your worktree, push nothing, and return your last commit in \`sha\`. Keep what the commits before yours do.
${EACH_CHECK_ONCE} Yours are the tests of the files you change, their types and their lint. Run each once, after your last edit, and again only on a file you changed since.`,
          {
            label: `Implement ${subject.slug} ${round}`,
            phase: 'Implement',
            schema: WORK,
            isolation: 'worktree',
          },
        );
    if (built === null || isStopped(built)) return { ...setAside(built), broken, disagreements };
    start = built.sha;
    disagreements = [...disagreements, ...built.disagreements];
    const [verdict, secondReview] = await Promise.all([
      ask(
        `${COMMON}\n${startFrom(start)} Commit nothing. ${GIVE_BACK}\n\nYou built none of this. Test and challenge the solution of ${subject.piece} on commit ${start}, against the checkpoints of *Test*. Replay its gestures on the version its chain shows failing and on ${start}, plant the defect again in another file and in another application, and look for the way through it. ${EACH_CHECK_ONCE} Yours is the replay, so trust the tests its author ran. What the challenge refused before the code was written:\n${show(refused)}
A checkpoint sends the code back only by a command you ran on ${start}, in \`failingRuns\`. A missing picture or a wrong word is yours to put right in the piece. What you find broken without a run is printed on the page.
Put the pictures and the final diffs beside the piece, name them in it, and check it with \`pnpm exec tsx scripts/kaizen/kaizen-page.ts check ${subject.piece}\`.`,
        {
          label: `Test ${subject.slug} ${round}`,
          phase: 'Test',
          schema: record(gradesOf(TEST)),
          isolation: 'worktree',
        },
      ),
      wasChainRefused
        ? challenge(subject, start, `Challenge ${subject.slug} again ${round}`)
        : undefined,
    ]);
    if (verdict === null || secondReview === null) {
      return { ...setAside(null), broken, disagreements };
    }
    judged = [
      ...listBroken(verdict, 'test'),
      ...(secondReview ? listBroken(secondReview, 'review') : []),
    ];
    broken = judged.filter(isStopped);
    log(
      `${subject.slug}, test ${round}: ${broken.map((one) => one.checkpoint).join(' ') || start}`,
    );
    if (broken.length === 0) return { sha: start, disagreements, remarks: judged };
  }
  const failingRuns = broken.flatMap((one) => one.failingRuns);
  return { reason: 'refused twice', failingRuns, broken, disagreements };
}

const groups = earlier.length > 0 ? earlier : await group();
if (groups === null) return { outcome: 'stopped', station: 'Group', reason: DIED };

phase('Analyse');
const line = { head: branch, lastBuild: Promise.resolve() };
const ready = [];
const stuck = [];

async function buildFrom(study, head) {
  const { subject } = study;
  const result = study.reason === undefined ? await build(study, head) : study;
  if (result.sha === undefined) {
    stuck.push({ ...result, subject });
    log(`${subject.slug} set aside: ${result.reason}`);
    return head;
  }
  const { sha, disagreements, remarks } = result;
  ready.push({ piece: subject.piece, sha, disagreements, remarks });
  return sha;
}

function buildInTurn(study) {
  if (isBuiltApart) return buildFrom(study, branch);
  line.lastBuild = line.lastBuild.then(async () => {
    line.head = await buildFrom(study, line.head);
  });
  return line.lastBuild;
}

await Promise.all(
  groups.map(async (subject) => {
    const studies = await analyse(openFolder(subject));
    await Promise.all(studies.map(buildInTurn));
  }),
);

if (ready.length === 0) {
  return { outcome: 'stopped', station: 'Every group', reason: 'no solution is left', stuck };
}
return {
  outcome: 'ready-for-the-operator',
  sha: isBuiltApart ? '' : line.head,
  pieces: ready,
  stuck,
};
