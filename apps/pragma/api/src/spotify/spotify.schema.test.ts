import { describe, expect, it } from 'vitest';
import { spotifyCallbackQuerySchema } from './spotify.schema';

const LONGEST_PARAMETER = 'x'.repeat(2_048);

describe('spotifyCallbackQuerySchema', () => {
  it('reads an approval as a code and a decline as an error, each with its state', () => {
    expect(spotifyCallbackQuerySchema.parse({ code: LONGEST_PARAMETER, state: 's' })).toStrictEqual(
      { code: LONGEST_PARAMETER, state: 's' },
    );
    expect(spotifyCallbackQuerySchema.parse({ error: 'access_denied', state: 's' })).toStrictEqual({
      error: 'access_denied',
      state: 's',
    });
  });

  it('refuses a return with no state, with neither code nor error, or with an empty or oversized code', () => {
    for (const query of [
      { code: 'c' },
      { error: 'access_denied' },
      { state: 's' },
      { code: '', state: 's' },
      { code: `${LONGEST_PARAMETER}x`, state: 's' },
    ]) {
      expect(spotifyCallbackQuerySchema.safeParse(query).success).toBe(false);
    }
  });
});
