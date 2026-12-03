import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const GATE = resolve(import.meta.dirname, 'preflight-cloudfront-aliases.sh');
const OWN_DISTRIBUTION = 'EOWN';
const OTHER_DISTRIBUTION = 'EOTHER';

const directories: string[] = [];

interface LiveAccount {
  readonly distributions: string;
  readonly stackDistributions: string;
}

function synthesizedStack(aliases: readonly string[]): string {
  return JSON.stringify({
    Resources: {
      Distribution: {
        Type: 'AWS::CloudFront::Distribution',
        Properties: { DistributionConfig: { Aliases: aliases } },
      },
    },
  });
}

function writeStubAws(binDirectory: string, account: LiveAccount): void {
  const stub = join(binDirectory, 'aws');
  writeFileSync(
    stub,
    [
      '#!/usr/bin/env bash',
      'case "$2" in',
      `  list-distributions) printf '%b' '${account.distributions}' ;;`,
      `  describe-stack-resources) printf '%b' '${account.stackDistributions}' ;;`,
      'esac',
      '',
    ].join('\n'),
  );
  chmodSync(stub, 0o755);
}

function runGate(aliases: readonly string[], account: LiveAccount): number {
  const directory = mkdtempSync(join(tmpdir(), 'cf-aliases-gate-'));
  directories.push(directory);
  const binDirectory = join(directory, 'bin');
  const synthDirectory = join(directory, 'cdk.out');
  mkdirSync(binDirectory);
  mkdirSync(synthDirectory);
  writeStubAws(binDirectory, account);
  writeFileSync(join(synthDirectory, 'demo-prod.template.json'), synthesizedStack(aliases));
  try {
    execFileSync(GATE, [synthDirectory], {
      stdio: 'pipe',
      env: { ...process.env, PATH: `${binDirectory}:${process.env.PATH ?? ''}` },
    });
    return 0;
  } catch (error) {
    if (error instanceof Error && 'status' in error && typeof error.status === 'number') {
      return error.status;
    }
    throw error;
  }
}

afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true });
});

describe('preflight-cloudfront-aliases.sh', () => {
  it('refuses an alias another stack distribution already holds', () => {
    const status = runGate(['demo.borso.fr'], {
      distributions: `${OTHER_DISTRIBUTION}\\tdemo.borso.fr\\n`,
      stackDistributions: '',
    });
    expect(status).toBe(1);
  });

  it('lets a redeploy keep the aliases its own distribution holds', () => {
    const status = runGate(['demo.fr', 'demo.borso.fr'], {
      distributions: `${OWN_DISTRIBUTION}\\tdemo.borso.fr\\n${OTHER_DISTRIBUTION}\\tother.borso.fr\\n`,
      stackDistributions: `${OWN_DISTRIBUTION}\\n`,
    });
    expect(status).toBe(0);
  });

  it('passes aliases no distribution holds yet', () => {
    const status = runGate(['demo.fr'], {
      distributions: `${OTHER_DISTRIBUTION}\\tother.borso.fr\\n`,
      stackDistributions: '',
    });
    expect(status).toBe(0);
  });
});
