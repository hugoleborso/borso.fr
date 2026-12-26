import { describe, expect, it } from 'vitest';
import {
  projectBoardMember,
  projectMember,
  projectTeam,
  type StoredMember,
} from './member-view.core';

const MEMBER: StoredMember = {
  id: 'member-1',
  name: 'Papa Poule',
  username: 'papa poule',
  goalPoints: 300,
  isAdmin: false,
  photoKey: null,
};

// @FollowsBlueprint test-pure-unit
describe('projectMember', () => {
  it('shows the pseudo as typed, the goal and no admin right', () => {
    expect(projectMember(MEMBER, 'grand daron')).toEqual({
      id: 'member-1',
      pseudo: 'Papa Poule',
      goalPoints: 300,
      isAdmin: false,
      photoVersion: null,
    });
  });

  it('names the version of the photo and never where it is stored', () => {
    const photoKey = 'portraits/member-1/0b9a3c52-6f0e-4d3e-9a57-0c1d2e3f4a5b.jpg';
    const view = projectMember({ ...MEMBER, photoKey }, null);
    expect(view.photoVersion).toBe('0b9a3c52-6f0e-4d3e-9a57-0c1d2e3f4a5b');
    expect(JSON.stringify(view)).not.toContain('portraits/');
  });

  it('makes an admin of a member another admin named', () => {
    expect(projectMember({ ...MEMBER, isAdmin: true }, null).isAdmin).toBe(true);
  });

  it('makes an admin of the member whose pseudo the deployment names', () => {
    expect(projectMember(MEMBER, 'papa poule').isAdmin).toBe(true);
  });

  it('makes an admin of nobody when the deployment names no one', () => {
    expect(projectMember(MEMBER, null).isAdmin).toBe(false);
  });
});

describe('projectBoardMember', () => {
  it('names a member and their goal, and neither their sign-in name nor their rights', () => {
    expect(projectBoardMember({ ...MEMBER, isAdmin: true })).toEqual({
      id: 'member-1',
      pseudo: 'Papa Poule',
      goalPoints: 300,
    });
  });
});

describe('projectTeam', () => {
  it('lists the members in French alphabetical order', () => {
    const team = projectTeam(
      [
        { ...MEMBER, name: 'Zoé' },
        { ...MEMBER, name: 'Élise' },
        { ...MEMBER, name: 'Fanfan' },
      ],
      null,
    );
    expect(team.map((member) => member.pseudo)).toEqual(['Élise', 'Fanfan', 'Zoé']);
  });

  it('tells the first admin from an admin another one named', () => {
    const team = projectTeam(
      [
        { ...MEMBER, name: 'Grand Daron', username: 'grand daron' },
        { ...MEMBER, isAdmin: true },
      ],
      'grand daron',
    );
    expect(team).toMatchObject([
      { pseudo: 'Grand Daron', isAdmin: true, isFirstAdmin: true },
      { pseudo: 'Papa Poule', isAdmin: true, isFirstAdmin: false },
    ]);
  });
});
