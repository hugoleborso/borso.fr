import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

interface SourceFile {
  name: string;
  mutate: boolean;
  content: string;
}
interface Instrumentation {
  files: readonly SourceFile[];
  mutants: readonly { fileName: string; id: string }[];
}
interface InstrumenterPackage {
  Instrumenter: new (logger: object) => {
    instrument(files: readonly SourceFile[], options: object): Promise<Instrumentation>;
  };
}

const FIRST_NUMBER_V8_STORES_IN_A_DICTIONARY = 1100;
const STATEMENTS_OF_THE_REST_OF_THE_APPLICATION = 5000;
const RUNS_OF_EACH_SIDE = 5;
const MOST_TIMES_SLOWER = 2;
const TIMEOUT_MILLISECONDS = 60_000;

const REST_OF_THE_APPLICATION: SourceFile = {
  name: 'rest-of-the-application.js',
  mutate: true,
  content: 'if (globalThis.neverSet) globalThis.total = 1;\n'.repeat(
    STATEMENTS_OF_THE_REST_OF_THE_APPLICATION,
  ),
};
const PIXEL_SCAN: SourceFile = {
  name: 'pixel-scan.js',
  mutate: true,
  content: `
    function isBlankPixel(pixels, offset) {
      const [red = 0, green = 0, blue = 0, alpha = 255] = pixels.subarray(offset, offset + 4);
      if (alpha === 0) return true;
      return Math.min(red, green, blue) >= 245;
    }
    globalThis.scan = (pixels, width, height) => {
      let right = -1;
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          if (!isBlankPixel(pixels, (y * width + x) * 4)) right = Math.max(right, x);
        }
      }
      return right;
    };`,
};
const MEASURED_SCAN = `
  const pixels = new Uint8ClampedArray(500 * 400 * 4).fill(255);
  globalThis.__stryker__ = { currentTestId: 'pixel-scan.test.js#scans' };
  const start = process.cpuUsage();
  globalThis.scan(pixels, 500, 400);
  console.log(process.cpuUsage(start).user);`;

async function importInstrumenter(): Promise<InstrumenterPackage> {
  const fromCore = createRequire(createRequire(import.meta.url).resolve('@stryker-mutator/core'));
  return import(pathToFileURL(fromCore.resolve('@stryker-mutator/instrumenter')).href);
}

async function instrumentPixelScan(filesBefore: readonly SourceFile[]) {
  const { Instrumenter } = await importInstrumenter();
  const quiet = { debug: vi.fn(), info: vi.fn(), isDebugEnabled: () => false };
  const { files, mutants } = await new Instrumenter(quiet).instrument(
    [...filesBefore, PIXEL_SCAN],
    { ignorers: [], excludedMutations: [], plugins: null },
  );
  return {
    code: `${files.at(-1)?.content}`,
    firstNumber: Number(mutants.find(({ fileName }) => fileName === PIXEL_SCAN.name)?.id),
  };
}

describe('the counter Stryker puts in each mutated file', () => {
  const folder = mkdtempSync(join(tmpdir(), 'stryker-hit-counter-'));
  let alone: Awaited<ReturnType<typeof instrumentPixelScan>>;
  let amongEveryFile: typeof alone;

  function measureCpuMicroseconds(code: string): number {
    const script = join(folder, 'scan.cjs');
    writeFileSync(script, `${code}\n${MEASURED_SCAN}`);
    return Number(execFileSync(process.execPath, [script], { encoding: 'utf8' }));
  }

  beforeAll(async () => {
    alone = await instrumentPixelScan([]);
    amongEveryFile = await instrumentPixelScan([REST_OF_THE_APPLICATION]);
  }, TIMEOUT_MILLISECONDS);
  afterAll(() => rmSync(folder, { recursive: true }));

  it(
    'charges a scan whose mutants carry the high numbers of main as one with those of a pull request',
    () => {
      expect(alone.firstNumber).toBe(0);
      expect(amongEveryFile.firstNumber).toBeGreaterThan(FIRST_NUMBER_V8_STORES_IN_A_DICTIONARY);

      const runs = Array.from({ length: RUNS_OF_EACH_SIDE }, () => ({
        low: measureCpuMicroseconds(alone.code),
        high: measureCpuMicroseconds(amongEveryFile.code),
      }));
      const low = Math.min(...runs.map((run) => run.low));
      const high = Math.min(...runs.map((run) => run.high));

      expect(low).toBeGreaterThan(0);
      expect(high / low).toBeLessThan(MOST_TIMES_SLOWER);
    },
    TIMEOUT_MILLISECONDS,
  );
});
