# Lessons from PR #562

## Goal

Remove the causes [the inventory](../inventory.md) found, with the code each one needs.

## Data shape

`packages/shared/observability/` holds `describeThrownValue`, `buildFailureFields`, `redactFailedQuery` and `redactDatabaseSpan`, moved from Last Loop Lépin with their tests. Each application keeps its own wide event and its own Sentry start.

## Behaviour

1. A failed database query puts none of its parameters in the wide event of any API. `error.message` holds the driver's facts and the statement, and `error.stack` keeps its frames.
2. Sentry receives that same description from every API that has a database, and no parameter.
3. Talos still sends Sentry an event with no request, user, breadcrumb or extra field.
4. A database span of Archipel, Banana Rush, Borsouvertures, Pragma and Skull King no longer carries `sentry.status.message`, as Last Loop Lépin's does not.
5. An error that is no failed query is described as before, in every API.
6. On Archipel's account screen, a sign-out stays a sign-out when a read of the account begun before it answers after it.
7. `screens-shown` lets a push end when the only screens it removed were removed by `main`. It still blocks a screen the branch removed and `main` holds.
8. `worktree-agent-starts-on-branch` accepts a brief that carries the reset onto the session's branch between backticks and the sentence "Run each git command alone on its line", whatever the rest says. It still refuses a brief that lacks either one.

## Out of scope

The other parts the wide-event modules of the applications have in common.
