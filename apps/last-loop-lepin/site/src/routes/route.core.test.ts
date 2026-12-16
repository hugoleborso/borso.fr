import { describe, expect, it } from 'vitest';
import {
  composeEditionRunnerPath,
  composeRunnerPath,
  composeTeamJoinPath,
  parseRoute,
} from './route.core';

// @FollowsBlueprint test-pure-unit
describe('parseRoute', () => {
  it('reads the root as the spectator screen', () => {
    expect(parseRoute('/')).toEqual({
      name: 'spectator',
      runnerSlug: '',
      editionSlug: '',
      teamCode: '',
    });
  });

  it('reads the explicit spectator path', () => {
    expect(parseRoute('/spectator').name).toBe('spectator');
  });

  it('reads the admin path', () => {
    expect(parseRoute('/admin').name).toBe('admin');
  });

  it('reads an archived race path and carries the edition slug', () => {
    expect(parseRoute('/archives/lepin-2026')).toEqual({
      name: 'archived-race',
      runnerSlug: '',
      editionSlug: 'lepin-2026',
      teamCode: '',
    });
  });

  it('falls through to not found for an archived race path with a slug it cannot be', () => {
    expect(parseRoute('/archives/Lepin 2026').name).toBe('not-found');
    expect(parseRoute('/archives/').name).toBe('not-found');
  });

  it('reads the archives path', () => {
    expect(parseRoute('/archives').name).toBe('archives');
  });

  it('reads the account path', () => {
    expect(parseRoute('/compte').name).toBe('account');
  });

  it('reads the registration paths', () => {
    expect(parseRoute('/shotgun').name).toBe('shotgun');
    expect(parseRoute('/paiement').name).toBe('payment');
    expect(parseRoute('/confirmation').name).toBe('confirmation');
    expect(parseRoute('/recu').name).toBe('receipt');
    expect(parseRoute('/equipe').name).toBe('team');
    expect(parseRoute('/reglement').name).toBe('waiver');
  });

  it('reads the privacy policy path', () => {
    expect(parseRoute('/confidentialite').name).toBe('privacy');
  });

  it('reads a team join link and carries the full team code', () => {
    expect(parseRoute('/e/7K2Q')).toEqual({
      name: 'team-join',
      runnerSlug: '',
      editionSlug: '',
      teamCode: '3L-7K2Q',
    });
    expect(parseRoute('/e/7k2q').teamCode).toBe('3L-7K2Q');
  });

  it('falls through to not found for a join link with a code it cannot be', () => {
    expect(parseRoute('/e/7K2O')).toEqual({
      name: 'not-found',
      runnerSlug: '',
      editionSlug: '',
      teamCode: '',
    });
    expect(parseRoute('/e/7K2QQ').name).toBe('not-found');
  });

  it('reads a runner path and carries the slug', () => {
    expect(parseRoute('/r/alice-martin')).toEqual({
      name: 'runner',
      runnerSlug: 'alice-martin',
      editionSlug: '',
      teamCode: '',
    });
  });

  it('reads a runner path of a given edition and carries both slugs', () => {
    expect(parseRoute('/r/lepin-2026/alice-martin')).toEqual({
      name: 'runner',
      runnerSlug: 'alice-martin',
      editionSlug: 'lepin-2026',
      teamCode: '',
    });
  });

  it('falls through to not found for a runner path with an edition it cannot be', () => {
    expect(parseRoute('/r/Lepin 2026/alice').name).toBe('not-found');
  });

  it('falls through to not found for a runner path with too many segments', () => {
    expect(parseRoute('/r/lepin-2026/alice/extra').name).toBe('not-found');
  });

  it('falls through to not found for an unknown path', () => {
    expect(parseRoute('/nowhere')).toEqual({
      name: 'not-found',
      runnerSlug: '',
      editionSlug: '',
      teamCode: '',
    });
  });

  it('falls through to not found for a runner slug with unexpected characters', () => {
    expect(parseRoute('/r/Alice Martin')).toEqual({
      name: 'not-found',
      runnerSlug: '',
      editionSlug: '',
      teamCode: '',
    });
  });
});

describe('composeRunnerPath', () => {
  it('builds the path of a runner profile', () => {
    expect(composeRunnerPath('alice')).toBe('/r/alice');
  });

  it('escapes a slug that carries a reserved character', () => {
    expect(composeRunnerPath('a/b')).toBe('/r/a%2Fb');
  });
});

describe('composeEditionRunnerPath', () => {
  it('builds the path of a runner profile in a given edition', () => {
    expect(composeEditionRunnerPath('lepin-2026', 'alice')).toBe('/r/lepin-2026/alice');
  });

  it('reads back as the same runner and edition', () => {
    expect(parseRoute(composeEditionRunnerPath('lepin-2026', 'alice'))).toMatchObject({
      runnerSlug: 'alice',
      editionSlug: 'lepin-2026',
    });
  });
});

describe('composeTeamJoinPath', () => {
  it('builds the short join link from the team code', () => {
    expect(composeTeamJoinPath('3L-7K2Q')).toBe('/e/7K2Q');
  });
});
