# Mois des darons tells each request in one line

## Goal

When a member says something failed, one log line answers what they asked, on which task or success, and what
the app decided. The app was written before this repository required that of every app, so it recorded the
route and the status, and an error carried its message, which can quote what a member typed.

## Behaviours

1. Every service adds its business fields to the wide event of the request, by the rules of
   [`04-backend-architecture.md`](../../../../standards/04-backend-architecture.md#one-wide-event-per-unit-of-work).
   The id of the task, success, member or grant touched is there before the first check that can refuse.
2. A read adds how many rows it returned.
3. A refused request carries `refusal.reason`, and `unexplained` when the answer names none.
4. A failed request carries the class, the code and the stack frames of the error, never its message.
   A failed query carries its statement, never its parameters. Sentry receives a failed query with the same redaction.
5. A failure Better Auth catches itself is recorded on the event.
6. Each query or whole transaction, parameter read, photo check and push delivery adds its count, its duration and its failures.
7. No field holds a pseudo, a password, a task title, a refusal reason a member wrote, a photo key, a push
   address or the value of a vote. Votes are hidden until the task closes, so the event says that a vote was
   cast and how many there were before it, not what it was.
8. No answer of the API changes, except that a failure Better Auth catches now answers `unexpected-failure`
   with its status 500, where the body was empty.

## Decision taken

- The observability files are the ones of Archipel, with the app's own name. Rejected: a shared module, because
  each app keeps its own copy today and this pull request changes no app structure.

## Out of scope

Screens. The one site line that changes names the list that scrolls in the day calendar, for the lint rule.
