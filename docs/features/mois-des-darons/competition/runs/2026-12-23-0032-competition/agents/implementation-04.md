---
status: done
summary: A member uploads a JPEG straight to the private bucket, picks it as their portrait, and every member sees it at an address that lasts five minutes, with a local folder answering the same calls on a developer machine.
artifacts:
  - apps/mois-des-darons/api/src/photos/
  - apps/mois-des-darons/api/src/me/
  - apps/mois-des-darons/api/src/members/
  - apps/mois-des-darons/api/src/main.dev.ts
  - apps/mois-des-darons/domain/input-bounds.core.ts
  - apps/mois-des-darons/test/photo-utils.ts
---

## For the next slices

- Slice 6 checks a proof with `assertPhotoCanBeUsed({ objectKey, purpose: 'proof', memberId })` and gets its address from `mintPhotoReadAddress(objectKey)`, both in `api/src/photos/photos.service.ts`. The body field takes `photoKeySchema`. The proof redirect answers `private, no-store`, as the plan says.
- `MemberView` holds `photoVersion`, null without a portrait. The site shows `/api/members/<id>/photo?v=<photoVersion>`, so a new portrait gets a new address. The key itself is only in the answer of `POST /api/photos/sign`.
- An upload is a `PUT` of the exact signed size with `content-type: image/jpeg`. Another size or type answers 403, on the local folder too. Slice 13 reads `INPUT_BOUNDS.photoBytes` for the 5 MiB.
- On a developer machine `uploadUrl` and the redirect are paths of the site, such as `/api/__local-photos/...`. In the cloud they are full S3 addresses. Slice 13 resolves `uploadUrl` against the page.
- `buildPortraitsRouter` is mounted on `/api/members` before the admin router slice 8 adds there. Keep that order, or its admin gate would cover the portraits.
- `test/photo-utils.ts` gives `createAppWithLocalPhotos` and `uploadPhoto`.

## Choices, for the pull request

- Asking for an upload address and changing a portrait are refused after 31 January, because the spec freezes every setting.
- A portrait redirect answers `private, max-age=60`, so a list does not ask again for each face. Its address lives 300 seconds.
- A replaced portrait, and a photo uploaded then never used, stay in the bucket. The API has no right to delete there.
- The local folder does not expire its addresses. It is in the temporary folder of the machine and no production code mounts it.

## Checks

Core tests 247 of 247, back-end tests 56 of 56 on Postgres, no surviving mutant in the new pure files and adapters. Lint, format and types pass. Sign, upload, save and read answered through the local site, and the photo came back as `image/jpeg`. S3 itself was not called: the signed headers were read on the generated address, and the first real upload is on the preview.
