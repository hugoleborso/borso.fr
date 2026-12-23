import { beforeEach, describe, expect, it } from 'vitest';
import { Browser, readMe, readMember, readRefusal, signUpAs } from '../../../test/account-utils';
import { truncateAllTables } from '../../../test/database-utils';
import {
  createAppWithLocalPhotos,
  PHOTO_BYTES,
  signPhoto,
  uploadPhoto,
} from '../../../test/photo-utils';

const PARIS_MIDNIGHT_OF_FEBRUARY = '2027-02-01T00:00:00+01:00';

const app = createAppWithLocalPhotos();

async function signUp(pseudo: string) {
  return await signUpAs(pseudo, new Browser(app));
}

async function askPortrait(browser: Browser, objectKey: string): Promise<Response> {
  return await browser.request('PUT', '/api/me/photo', { objectKey });
}

async function askSign(browser: Browser, contentLength: number): Promise<Response> {
  return await browser.request('POST', '/api/photos/sign', { purpose: 'proof', contentLength });
}

beforeEach(async () => {
  await truncateAllTables();
});

// @FollowsBlueprint test-back-e2e
describe('asking where to upload a photo', () => {
  it('files the photo under its purpose and the member who asks', async () => {
    const { browser, member } = await signUp('Papa Poule');
    expect((await signPhoto(browser, 'proof')).objectKey).toContain(`proofs/${member.id}/`);
    expect((await signPhoto(browser, 'portrait')).objectKey).toContain(`portraits/${member.id}/`);
  });

  it('refuses a photo over 5 MiB, a visitor, and everyone after the end', async () => {
    const { browser } = await signUp('Papa Poule');
    expect((await askSign(browser, 5_242_881)).status).toBe(400);
    expect((await askSign(new Browser(app), 100)).status).toBe(401);
    await browser.moveClock(PARIS_MIDNIGHT_OF_FEBRUARY);
    const late = await askSign(browser, 100);
    expect(late.status).toBe(409);
    expect(await readRefusal(late)).toBe('competition-over');
  });
});

describe('choosing a portrait', () => {
  it('shows the portrait to every member and to no visitor', async () => {
    const { browser, member } = await signUp('Papa Poule');
    const other = await signUp('Mamie Gâteau');
    const objectKey = await uploadPhoto(app, browser, 'portrait');
    const saved = await askPortrait(browser, objectKey);
    expect(saved.status).toBe(200);
    expect(objectKey).toContain((await readMember(saved)).photoVersion);

    const answer = await other.browser.request('GET', `/api/members/${member.id}/photo`);
    expect(answer.status).toBe(302);
    expect(answer.headers.get('cache-control')).toBe('private, max-age=60');
    const photo = await app.request(answer.headers.get('location') ?? '');
    expect(photo.headers.get('content-type')).toBe('image/jpeg');
    expect(new Uint8Array(await photo.arrayBuffer())).toEqual(PHOTO_BYTES);

    const visitor = await new Browser(app).request('GET', `/api/members/${member.id}/photo`);
    expect(visitor.status).toBe(401);
    expect(visitor.headers.get('location')).toBeNull();
  });

  it('changes the portrait of the member who asks and of nobody else', async () => {
    const { browser } = await signUp('Papa Poule');
    const other = await signUp('Mamie Gâteau');
    await askPortrait(browser, await uploadPhoto(app, browser, 'portrait'));
    expect((await readMe(other.browser)).member?.photoVersion).toBeNull();
  });

  it('refuses the photo of another member and a proof used as a portrait', async () => {
    const { browser } = await signUp('Papa Poule');
    const other = await signUp('Mamie Gâteau');
    const foreignPortrait = await uploadPhoto(app, other.browser, 'portrait');
    const ownProof = await uploadPhoto(app, browser, 'proof');
    for (const objectKey of [foreignPortrait, ownProof]) {
      const response = await askPortrait(browser, objectKey);
      expect(response.status).toBe(403);
      expect(await readRefusal(response)).toBe('photo-not-owned');
    }
    expect((await readMe(browser)).member?.photoVersion).toBeNull();
  });

  it('refuses a photo that was signed and never uploaded', async () => {
    const { browser } = await signUp('Papa Poule');
    const response = await askPortrait(browser, (await signPhoto(browser, 'portrait')).objectKey);
    expect(response.status).toBe(404);
    expect(await readRefusal(response)).toBe('photo-not-found');
  });

  it('refuses a visitor, and everyone after the end', async () => {
    const { browser } = await signUp('Papa Poule');
    const objectKey = await uploadPhoto(app, browser, 'portrait');
    expect((await askPortrait(new Browser(app), objectKey)).status).toBe(401);
    await browser.moveClock(PARIS_MIDNIGHT_OF_FEBRUARY);
    expect(await readRefusal(await askPortrait(browser, objectKey))).toBe('competition-over');
  });

  it('says so when a member has no portrait, or does not exist', async () => {
    const { browser, member } = await signUp('Papa Poule');
    const without = await browser.request('GET', `/api/members/${member.id}/photo`);
    expect(without.status).toBe(404);
    expect(await readRefusal(without)).toBe('photo-not-found');
    const nobody = await browser.request('GET', '/api/members/nobody/photo');
    expect(await readRefusal(nobody)).toBe('member-not-found');
  });
});

describe('the photo store of a developer machine', () => {
  it('refuses an upload of another type or size than the signed one, and has no unknown photo', async () => {
    const { browser } = await signUp('Papa Poule');
    const { uploadUrl } = await signPhoto(browser, 'proof');
    const asPng = await app.request(uploadUrl, {
      method: 'PUT',
      headers: { 'content-type': 'image/png' },
      body: PHOTO_BYTES,
    });
    expect(asPng.status).toBe(403);
    expect((await app.request(uploadUrl)).status).toBe(404);
  });
});
