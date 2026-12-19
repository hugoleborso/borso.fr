---
status: open
found-in: 'claude/better-auth-migration'
right: 'AWS write as Borso-Admin (SSM Parameter Store, eu-west-3)'
---

# Delete talos's unused session-hmac parameter once the old tables are gone

talos signed its old `talos_session` cookie with the SSM SecureString `/talos/session-hmac` (last modified 2026-10-05, read with `aws ssm get-parameter` on 2026-12-19). After the Better Auth switch, talos signs sessions with the key in `auth_signing_secret` and reads the parameter nowhere: `grep -rn "session-hmac" apps/talos` finds no reader.

Keep it until the pull request that drops the old credential tables has merged. Until then, reverting the switch brings back the old code, which needs this parameter.

1. Check that the drop pull request prepared on 2026-12-25 has merged, and that `grep -rn "session-hmac" apps/talos` on main still finds nothing.
2. A `Borso-Admin` session runs `aws ssm delete-parameter --name /talos/session-hmac --region eu-west-3`.

## Done when

- `aws ssm get-parameter --name /talos/session-hmac --region eu-west-3` answers `ParameterNotFound`.
