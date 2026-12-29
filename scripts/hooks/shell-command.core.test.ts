import { describe, expect, it } from 'vitest';
import {
  listCommandSpans,
  listShellCalls,
  stripHeredocBodies,
  stripStringBodies,
} from './shell-command.core.ts';

// @FollowsBlueprint test-pure-unit
function listSimpleCommands(command: string): { name: string; args: string[] }[] {
  return listShellCalls(command).map(({ name, words }) => ({
    name,
    args: words.map(({ value }) => value),
  }));
}

describe('listSimpleCommands', () => {
  it('lists every command of a chain, a pipeline and a substitution', () => {
    expect(listSimpleCommands('cd a && git push origin x | tail -3; echo $(pkill node)')).toEqual([
      { name: 'cd', args: ['a'] },
      { name: 'git', args: ['push', 'origin', 'x'] },
      { name: 'tail', args: ['-3'] },
      { name: 'echo', args: ['$(pkill node)'] },
      { name: 'pkill', args: ['node'] },
    ]);
  });

  it('reads a quoted mention as an argument, never as a command', () => {
    expect(listSimpleCommands('echo "git reset --hard"')).toEqual([
      { name: 'echo', args: ['git reset --hard'] },
    ]);
  });

  it('reads no command inside a heredoc body', () => {
    expect(listSimpleCommands("cat > notes.md <<'EOF'\ngit reset --hard\nEOF\n")).toEqual([
      { name: 'cat', args: [] },
    ]);
  });

  it('keeps an assignment argument as written', () => {
    expect(listSimpleCommands('env FOO=bar node x.ts')).toEqual([
      { name: 'env', args: ['FOO=bar', 'node', 'x.ts'] },
      { name: 'node', args: ['x.ts'] },
    ]);
  });

  it('keeps an assignment an export declares, as written', () => {
    expect(listSimpleCommands('export FOO="a b"')).toEqual([
      { name: 'export', args: ['FOO="a b"'] },
    ]);
  });

  it('skips a bare assignment, which runs no command', () => {
    expect(listSimpleCommands('FOO=bar')).toEqual([]);
  });

  it('also lists the command a timeout, env, nice or nohup runs, after its options, assignments and numbers', () => {
    expect(
      listSimpleCommands(
        'timeout -k 5 590 pnpm run test:e2e -- a.ts; env -i A=1 nice -n 5 nohup git push',
      ),
    ).toEqual([
      {
        name: 'timeout',
        args: ['-k', '5', '590', 'pnpm', 'run', 'test:e2e', '--', 'a.ts'],
      },
      { name: 'pnpm', args: ['run', 'test:e2e', '--', 'a.ts'] },
      {
        name: 'env',
        args: ['-i', 'A=1', 'nice', '-n', '5', 'nohup', 'git', 'push'],
      },
      { name: 'nice', args: ['-n', '5', 'nohup', 'git', 'push'] },
      { name: 'nohup', args: ['git', 'push'] },
      { name: 'git', args: ['push'] },
    ]);
  });

  it('lists a wrapper that names no command on its own', () => {
    expect(listSimpleCommands('timeout --help; env; echo git')).toEqual([
      { name: 'timeout', args: ['--help'] },
      { name: 'env', args: [] },
      { name: 'echo', args: ['git'] },
    ]);
  });
});

function listOutputs(command: string) {
  return listShellCalls(command).map(({ output }) => output);
}

describe('listShellCalls', () => {
  it('forgets a variable set for one command alone', () => {
    const calls = listShellCalls('D=/tmp ls; gh $D');
    expect(calls.at(-1)?.words).toEqual([{ value: '$D', isExpanded: true }]);
  });

  it('counts from the root when nobody says where the command starts', () => {
    expect(listShellCalls('ls; cd a && ls').map(({ directory }) => directory)).toEqual([
      '/',
      '/a',
      '/a',
    ]);
  });

  it('knows the folder each command runs in', () => {
    const command =
      'ls; cd wt && timeout 5 gh pr create; (cd /tmp; pwd); A=$(cd /a && id); cd -P sub; cd; cd $X; cd -; echo';

    expect(
      listShellCalls(command, '/start').map(({ name, directory }) => `${name} ${directory}`),
    ).toEqual([
      'ls /start',
      'cd /start/wt',
      'timeout /start/wt',
      'gh /start/wt',
      'cd /tmp',
      'pwd /tmp',
      'cd /a',
      'id /a',
      'cd /start/wt/sub',
      'cd /start/wt/sub',
      'cd /start/wt/sub',
      'cd /start/wt/sub',
      'echo /start/wt/sub',
    ]);
  });

  it.each([
    ['a pipe', 'cd /wt | cat; pwd'],
    ['a command left running', 'cd /wt & pwd'],
    ['a process substitution', 'cat <(cd /wt; ls); pwd'],
    ['a folder of the home, which it cannot read', 'cd ~/wt && pwd'],
  ])('stays where it was after a move in %s', (_, command) => {
    expect(listShellCalls(command, '/start').at(-1)).toMatchObject({
      name: 'pwd',
      directory: '/start',
    });
  });

  it('marks each word the shell would rewrite before the command sees it', () => {
    const [call] = listShellCalls(
      `gh plain 'single' "double" $'ansi' "a $(b)" $VAR "$(c)" body="x" *.md`,
    );

    expect(call?.words.map(({ isExpanded }) => isExpanded)).toEqual([
      false,
      false,
      false,
      false,
      true,
      true,
      true,
      false,
      true,
    ]);
  });

  it('reads a variable the same command assigned a literal value, as the shell would', () => {
    const calls = listShellCalls(
      `D='/tmp/a b' 2>/dev/null && B="$D/body.md"; gh x $D \${D}/c "$B" \${D%/*} '$D' $U; D=$(pwd); gh y $D; T=(a); gh z $T`,
    );

    expect(calls.filter(({ name }) => name === 'gh').map(({ words }) => words)).toEqual([
      [
        { value: 'x', isExpanded: false },
        { value: '/tmp/a b', isExpanded: false },
        { value: '/tmp/a b/c', isExpanded: false },
        { value: '/tmp/a b/body.md', isExpanded: false },
        { value: '${D%/*}', isExpanded: true },
        { value: '$D', isExpanded: false },
        { value: '$U', isExpanded: true },
      ],
      [
        { value: 'y', isExpanded: false },
        { value: '$D', isExpanded: true },
      ],
      [
        { value: 'z', isExpanded: false },
        { value: '$T', isExpanded: true },
      ],
    ]);
  });

  it('marks an assignment argument, whose value is kept as written', () => {
    expect(listShellCalls('export FOO="a b"')[0]?.words).toEqual([
      { value: 'FOO="a b"', isExpanded: true },
    ]);
  });

  it('hands each command the body of its own heredoc, and no input otherwise', () => {
    expect(
      listShellCalls("gh api x --input - <<'EOF'\n{}\nEOF\necho done").map(({ stdin }) => stdin),
    ).toEqual(['{}\n', null]);
  });

  it('names the file a command overwrites, through a wrapper too, and no other redirect', () => {
    expect(listOutputs("D=/s; cat > $D/b.md <<'EOF'\nx\nEOF\nenv A=1 cat >b.md")).toEqual([
      { value: '/s/b.md', isExpanded: false },
      { value: 'b.md', isExpanded: false },
      { value: 'b.md', isExpanded: false },
    ]);
    expect(listOutputs('cat >> b.md; cat < b.md; cat 2>&1; cat 2> b.md; cat >; echo')).toEqual([
      null,
      null,
      null,
      null,
      null,
      null,
    ]);
  });
});

describe('stripStringBodies, so a regex over a command line misses what is only quoted', () => {
  it('drops a body whose operator ends the line', () => {
    expect(stripStringBodies("cat > notes.md <<'EOF'\ngit reset --hard\nEOF\n")).toBe(
      'cat > notes.md \n',
    );
  });

  it('drops a body whose operator line goes on, and keeps the rest of that line', () => {
    const command =
      "git commit -F - <<'EOF' 2>&1 | tail -1\npnpm run test:e2e -- x\nEOF\necho done\n";

    expect(stripStringBodies(command)).toBe('git commit -F -  2>&1 | tail -1\necho done\n');
  });

  it('keeps the operator line break when the closing line ends the input', () => {
    expect(stripStringBodies('cat <<EOF\ngit push\nEOF')).toBe('cat \n');
  });

  it('drops the rest of the input after a heredoc that never closes', () => {
    expect(stripStringBodies('cat <<EOF\ngit push')).toBe('cat \n');
  });

  it('keeps what follows a body that ends without a line break', () => {
    expect(stripStringBodies('x=$(cat <<EOF\nhi\nEOF)\necho')).toBe('x=$(cat \nEOF)\necho');
  });

  it('drops both bodies of two heredocs on one line, the second starting where the first ends', () => {
    expect(stripStringBodies('cat <<A <<B\na\nA\nb\nB\n')).toBe('cat  \n');
  });

  it('drops a quoted body written after a heredoc operator, before the heredoc body', () => {
    expect(stripStringBodies('cat <<EOF "abc"\nbody\nEOF\n')).toBe('cat  ""\n');
  });

  it('keeps a command that has no heredoc', () => {
    expect(stripStringBodies('git status --short\n')).toBe('git status --short\n');
  });

  it('drops the body of a quoted argument and keeps its quotes', () => {
    expect(stripStringBodies('echo "never write git push | tail" | cat')).toBe('echo "" | cat');
  });

  it('keeps a quoted body that is one address and nothing else', () => {
    const command = `curl -s "https://pragma-pr-298.preview.borso.fr/api/me" -H 'accept: text/html'`;

    expect(stripStringBodies(command)).toBe(
      `curl -s "https://pragma-pr-298.preview.borso.fr/api/me" -H ''`,
    );
  });

  it('drops a quoted sentence that mentions an address', () => {
    expect(stripStringBodies("git commit -m 'see https://example.com/api/ for more'")).toBe(
      "git commit -m ''",
    );
  });

  it('keeps a quote that never closes as written', () => {
    expect(stripStringBodies('foo "unterminated')).toBe('foo "unterminated');
    expect(stripStringBodies('echo "a" "b')).toBe('echo "" "b');
    expect(stripStringBodies('foo "')).toBe('foo "');
  });

  it('drops a quoted body once, even when it nests a substitution with quotes', () => {
    expect(stripStringBodies('echo "a $(echo \'b\') c"')).toBe('echo ""');
  });
});

describe('stripHeredocBodies, for a hook that reads quoted flag values', () => {
  it('drops a heredoc body and keeps every quoted argument', () => {
    expect(stripHeredocBodies("gh pr create --body \"x\" <<'EOF'\nbody\nEOF\necho 'y'\n")).toBe(
      'gh pr create --body "x" \necho \'y\'\n',
    );
  });
});

describe('listCommandSpans, for a hook that quotes one command fixed in place', () => {
  it('gives each named command its raw words and the span that holds its redirects', () => {
    const command = 'X=1; ( git -C "$W" checkout -- a 2>&1 | tail )';
    expect(listCommandSpans(command)).toEqual([
      { start: 7, end: 37, words: ['git', '-C', '"$W"', 'checkout', '--', 'a'] },
      { start: 40, end: 44, words: ['tail'] },
    ]);
    expect(command.slice(7, 37)).toBe('git -C "$W" checkout -- a 2>&1');
  });
});
