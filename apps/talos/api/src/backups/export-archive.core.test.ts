import { describe, expect, it } from 'vitest';
import {
  buildExportPageUrl,
  buildExportRequestHeaders,
  describeRefusedPage,
  exportFolder,
  exportManifestKey,
  exportPageKey,
  summariseExportPage,
} from './export-archive.core';

const FOLDER = 'exports/2026-10-18T020005Z/';

describe('the objects of one export', () => {
  it('files them under the UTC second the run started, so two runs never mix', () => {
    expect(exportFolder(new Date('2026-10-18T02:00:05.678Z'))).toBe(FOLDER);
  });

  it('numbers the pages so that they sort in the order they were read', () => {
    expect(exportPageKey(FOLDER, 1)).toBe(`${FOLDER}page-0001.json`);
    expect(exportPageKey(FOLDER, 120)).toBe(`${FOLDER}page-0120.json`);
  });

  it('names the manifest', () => {
    expect(exportManifestKey(FOLDER)).toBe(`${FOLDER}manifest.json`);
  });
});

describe('buildExportPageUrl', () => {
  it('asks for the first page without a cursor', () => {
    expect(buildExportPageUrl('https://talos.test/page', null)).toBe('https://talos.test/page');
  });

  it('carries the cursor of any later page, encoded', () => {
    const url = buildExportPageUrl('https://talos.test/page', '["memory_entity","a&b é"]');
    expect(new URL(url).searchParams.get('after')).toBe('["memory_entity","a&b é"]');
  });
});

describe('buildExportRequestHeaders', () => {
  it('presents the agent token as a bearer credential and asks for a compressed page', () => {
    expect(buildExportRequestHeaders('jeton')).toEqual({
      Authorization: 'Bearer jeton',
      Accept: 'application/json',
      'Accept-Encoding': 'gzip',
    });
  });
});

describe('describeRefusedPage', () => {
  it('names the page, the status and the start of the answer', () => {
    expect(describeRefusedPage(3, 500, `{"message":"boom"}${'x'.repeat(300)}`)).toBe(
      `export page 3 answered 500: {"message":"boom"}${'x'.repeat(182)}`,
    );
  });
});

describe('summariseExportPage', () => {
  it('counts the rows of every table of a page and reads its cursor', () => {
    const raw = JSON.stringify({
      exportedAt: '2026-10-18T02:00:04Z',
      tables: { memory_entity: [{ slug: 'a' }, { slug: 'b' }], memory_event: [{}] },
      next: '["memory_event","x"]',
    });
    expect(summariseExportPage(raw)).toEqual({
      exportedAt: '2026-10-18T02:00:04Z',
      rowCount: 3,
      next: '["memory_event","x"]',
    });
  });

  it('refuses a body that is not JSON', () => {
    expect(summariseExportPage('<html>')).toBeNull();
  });

  it.each([
    { error: 'jeton invalide' },
    { exportedAt: 'x', tables: { a: 1 }, next: null },
    { exportedAt: 'x', tables: {} },
    { exportedAt: '', tables: {}, next: null },
  ])('refuses JSON without the shape of a page: %o', (body) => {
    expect(summariseExportPage(JSON.stringify(body))).toBeNull();
  });
});
