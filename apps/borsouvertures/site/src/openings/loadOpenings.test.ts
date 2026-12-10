import { afterEach, describe, expect, it, vi } from 'vitest';
import bundledOpeningsJson from './openings.json';
import { loadOpenings } from './loadOpenings';
import { parseOpenings } from './parseOpenings.utils';

const source = vi.hoisted(() => ({ fetchOpeningsDocument: vi.fn() }));

vi.mock('./openings-source.adapter', () => source);

const bundledOpenings = parseOpenings(bundledOpeningsJson);

describe('loadOpenings', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('serves the downloaded openings when the download is well formed', async () => {
    const downloaded = bundledOpeningsJson.slice(0, 1);
    source.fetchOpeningsDocument.mockResolvedValue(downloaded);

    expect(await loadOpenings()).toEqual({ ok: true, openings: parseOpenings(downloaded) });
  });

  it('falls back to the bundled openings when there is no download', async () => {
    source.fetchOpeningsDocument.mockResolvedValue(null);

    expect(await loadOpenings()).toEqual({ ok: true, openings: bundledOpenings });
  });

  it('falls back to the bundled openings when the download holds none', async () => {
    source.fetchOpeningsDocument.mockResolvedValue([]);

    expect(await loadOpenings()).toEqual({ ok: true, openings: bundledOpenings });
  });

  it('falls back to the bundled openings when the download is malformed, and says so once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    source.fetchOpeningsDocument.mockResolvedValue([{ id: 1 }]);

    expect(await loadOpenings()).toEqual({ ok: true, openings: bundledOpenings });
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
