// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import {
  forgetSessionMarker,
  forgetSessionMember,
  hasSessionMarker,
  readSessionMember,
  rememberSessionMarker,
  rememberSessionMember,
} from './session-marker.adapter';

describe('the session marker', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('is absent in a browser that has never signed in', () => {
    expect(hasSessionMarker()).toBe(false);
  });

  it('is present once signing in has been remembered', () => {
    rememberSessionMarker();
    expect(hasSessionMarker()).toBe(true);
  });

  it('is gone again once forgotten', () => {
    rememberSessionMarker();
    forgetSessionMarker();
    expect(hasSessionMarker()).toBe(false);
  });

  it('reads false rather than throwing when the stored value is not the one written', () => {
    localStorage.setItem('pragma.session-seen', 'yes');
    expect(hasSessionMarker()).toBe(false);
  });
});

describe('the member of the session', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('is unknown until it is remembered', () => {
    expect(readSessionMember()).toBeNull();
    rememberSessionMember('member-1');
    expect(readSessionMember()).toBe('member-1');
  });

  it('can be forgotten alone, while a sign-in is under way', () => {
    rememberSessionMarker();
    rememberSessionMember('member-1');
    forgetSessionMember();
    expect(readSessionMember()).toBeNull();
    expect(hasSessionMarker()).toBe(true);
  });

  it('is forgotten with the session', () => {
    rememberSessionMarker();
    rememberSessionMember('member-1');
    forgetSessionMarker();
    expect(readSessionMember()).toBeNull();
  });
});
