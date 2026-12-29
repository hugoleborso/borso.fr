# Covering tests

| Behaviour | Test file | Test title |
| --- | --- | --- |
| 1. one file for a correction | structural | No application holds these modules any more, `scripts/quality/check-repeated-modules.ts` refuses a copy, and `scripts/quality/check-shared-package-admission.ts` proves two applications import each |
| 2. each API names itself | `scripts/check-app-registration.test.ts` | refuses an API that kept the name of the app it was copied from |
| 3. the same event as before | `packages/shared/observability/wide-event.middleware.test.ts` | writes one event per request with its route, status, outcome and the fields its handlers added |
| 4. the parent of a nested request, and of no other | `packages/shared/observability/wide-event.adapter.test.ts` | names the request an event was opened inside as its parent, and no parent for any other |
| 5. an answer counted as a failed call | `packages/shared/observability/wide-event.adapter.test.ts` | counts an answer that says it failed as a failure, and still answers it |
| 6. a failed query of Talos | `apps/talos/api/src/agent/agent-changes-failure.test.ts` | the statement and the driver code to the logs and to Sentry, and nothing the batch says |
| 7. a copied file is refused | `scripts/quality/check-repeated-modules.test.ts` | refuses a staged file copied from another application, and names it |
| 7. the copies that exist are listed | `scripts/quality/check-repeated-modules.test.ts` | lists the copies that exist, and refuses none of them |
| 8. a browser error reaches Sentry | `packages/shared/observability/browser/error-reporting.sent-events.test.ts` | sends an error nobody caught, with the application it broke in |
| 8. a page load reaches Sentry | `packages/shared/observability/browser/error-reporting.sent-events.test.ts` | sends the page load, with the application it opened |
| 9. the token of a reset link stays | `packages/shared/observability/browser/error-reporting.sent-events.test.ts` | keeps the one-time token of a reset link out of everything it sends |
| 10. a silent site is refused | `scripts/check-app-registration.test.ts` | refuses a site that never starts its reporting |
