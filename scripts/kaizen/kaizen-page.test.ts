import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const folder = mkdtempSync(join(tmpdir(), 'kaizen-page-'));
const commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const evidence = { says: 'le journal', log: 'run.log' };
const both = { before: evidence, after: evidence };
const point = {
  says: 'Le nom de `package.json`',
  code: { path: 'package.json', commit, from: 2, to: 2 },
  seen: 'a',
  expected: 'b',
  readWith: 'git',
};
const piece = {
  title: 'Écart',
  impact: {
    seen: { says: 'son image', picture: 'seen.png' },
    expected: evidence,
    gestures: ['Il ouvre.'],
    figures: [{ says: '1', measuredWith: 'git' }],
  },
  chain: [[{ ...point, isLineOfDefect: true }], [point]],
  trigger: { says: 'ouvrir', replay: 'pnpm' },
  root: { thought: 'a', actually: 'b', kind: 'Method', proof: 'c', source: 'd' },
  detection: [{ layer: 'CI', reason: 'a' }],
  options: ['a', 'b', 'c'].map((name) => ({ name, seenAt: 'ici', result: 'x' })),
  correction: { says: 'a', diff: 'a.diff', replayed: both },
  eradication: {
    says: 'a',
    gone: 'b',
    diff: 'a.diff',
    planted: null,
    siblings: { command: 'rg', found: [] },
    outOfOurHands: [],
  },
  visibleChanges: [],
  check: { measure: 'a', command: 'b', today: '1', expected: '0', afterDays: 1 },
};
writeFileSync(join(folder, 'seen.png'), 'png');
writeFileSync(join(folder, 'run.log'), 'one line\n');
writeFileSync(join(folder, 'a.diff'), '--- a/x.ts\n+++ b/x.ts\n@@ -1 +1 @@\n-old\n+new\n');

function write(name: string, content: object): string {
  const file = join(folder, name);
  writeFileSync(file, JSON.stringify(content));
  return file;
}

function run(...parameters: readonly string[]) {
  return spawnSync(process.execPath, ['scripts/kaizen/kaizen-page.ts', ...parameters], {
    encoding: 'utf8',
    env: { ...process.env, CLAUDE_CONFIG_DIR: folder },
  });
}

describe('the command that builds the page of a kaizen', () => {
  it('fills the shell of the repository with code cut from git', () => {
    const page = join(folder, 'index.html');
    const { status, stderr } = run('build', page, 'Kaizen', 'à relire', write('good.json', piece));
    expect(stderr).toBe('');
    expect(status).toBe(0);
    const html = readFileSync(page, 'utf8');
    expect(html).toContain('<b>package.json:2</b>');
    expect(html).toMatch(/<pre tabindex="0"><code>.*light-dark/u);
    expect(html).toMatch(/<span class="line cut">.*name/u);
    expect(html).toContain('<ins>new</ins>');
    expect(html).toContain('data:image/png;base64,cG5n');
    expect(html).not.toMatch(/TITLE|SUBJECT|>STATE<|CONCLUSION/u);
  });

  it('prints what the last challenge of the workflow left, with nothing to copy by hand', () => {
    const file = write('challenged.json', piece);
    const journals = join(folder, 'projects/borso/session/workflows');
    mkdirSync(journals, { recursive: true });
    const remarks = [{ checkpoint: 'C6', line: 'la racine', ask: 'Et le compilateur ?' }];
    writeFileSync(
      join(journals, 'wf_1.json'),
      JSON.stringify({ startTime: 1, result: { pieces: [{ piece: file, remarks }] } }),
    );
    const page = join(folder, 'challenged.html');
    expect(run('build', page, 'Kaizen', 'à relire', file).stderr).toBe('');
    expect(readFileSync(page, 'utf8')).toContain('C6 : Et le compilateur ?');
  });

  it('refuses a piece whose snippet git does not hold', () => {
    const code = { ...point.code, path: 'no-such-file.ts' };
    const chain = [[{ ...point, isLineOfDefect: true, code }], [point]];
    const { status, stderr } = run('check', write('bad.json', { ...piece, chain }));
    expect(status).toBe(1);
    expect(stderr).toContain('no-such-file.ts');
  });
});
