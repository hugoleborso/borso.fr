import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

function plantCommand(folder: string, name: string, body: string): void {
  writeFileSync(join(folder, name), `#!/usr/bin/env bash\n${body}\n`);
  chmodSync(join(folder, name), 0o755);
}

function run(script: string, args: readonly string[], folder: string) {
  return spawnSync(script, args, {
    encoding: 'utf8',
    env: { ...process.env, PATH: `${folder}:${process.env['PATH'] ?? ''}`, TMPDIR: folder },
  });
}

describe('scripts/dev-server.sh start', () => {
  it.runIf(existsSync('/proc/self/cwd'))(
    'stops the server whose checkout is gone, and forgets it',
    async () => {
      const folder = mkdtempSync(join(tmpdir(), 'dev-server-'));
      const checkout = join(folder, 'checkout');
      const state = join(folder, 'borso-dev-servers');
      mkdirSync(checkout);
      mkdirSync(state);
      plantCommand(folder, 'pnpm', 'echo "Local: http://localhost:1/"; exec sleep 60');
      const orphan = spawn('sleep', ['60'], { cwd: checkout, detached: true, stdio: 'ignore' });
      await once(orphan, 'spawn');
      const orphanFile = join(state, 'borso-fr.gone.pgid');
      writeFileSync(orphanFile, String(orphan.pid));
      rmSync(checkout, { recursive: true });
      const gone = once(orphan, 'exit');

      const started = run('scripts/dev-server.sh', ['start', 'borso-fr'], folder);
      run('scripts/dev-server.sh', ['stop', 'borso-fr'], folder);

      expect(started.stdout).toBe('http://localhost:1/\n');
      expect(await gone).toEqual([null, 'SIGTERM']);
      expect(existsSync(orphanFile)).toBe(false);
    },
  );
});

describe('scripts/phone.sh touch', () => {
  it('refuses a page as wide as a desktop, and prints the command that sets the phone size', () => {
    const folder = mkdtempSync(join(tmpdir(), 'phone-'));
    plantCommand(
      folder,
      'agent-browser',
      `case "$*" in
  *cdp-url) echo ws://127.0.0.1:1/devtools/browser/a ;;
  *'tab list'*) echo '{"data":{"tabs":[{"active":true,"targetId":"t"}]}}' ;;
  *eval*) echo 1280 ;;
esac`,
    );

    const touched = run('scripts/phone.sh', ['touch', 'body'], folder);

    expect(touched.status).toBe(1);
    expect(touched.stderr).toContain('set viewport 375 812');
  });
});

describe('scripts/iphone.sh', () => {
  it('prints the error GitHub recorded, and no notice, when a run leaves no pictures', () => {
    const folder = mkdtempSync(join(tmpdir(), 'iphone-'));
    const steps = join(folder, 'steps');
    writeFileSync(steps, 'open https://borso.fr');
    plantCommand(folder, 'sleep', 'exit 0');
    plantCommand(
      folder,
      'gh',
      `case "$*" in
  *dispatches*) ;;
  *workflow_dispatch*) echo '7 completed failure' ;;
  *artifacts*) ;;
  *jobs*) echo 12 ;;
  *check-runs/12/annotations*)
    echo '[{"annotation_level":"notice","message":"longer queue"},{"annotation_level":"failure","message":"no Mac"}]' |
      jq -r "\${@: -1}" ;;
esac`,
    );

    const driven = run('scripts/iphone.sh', [steps, join(folder, 'out')], folder);

    expect(driven.status).toBe(1);
    expect(driven.stderr).toBe('[iphone] the run left no pictures: no Mac\n');
  });
});
