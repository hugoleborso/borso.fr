---
status: open
found-in: 'branch claude/mois-du-daron-ab72e8, pull request not open yet'
right: 'AWS write on SSM, `ssm:PutParameter` on `/mois-des-darons/first-admin-pseudo`'
---

# Name the first admin of Mois des darons

Only an admin votes on a task or names another admin, and production starts with
none. The API reads the pseudo of the first admin from one SSM parameter, so the
pseudo stays out of this public repository. Until the parameter exists, the app
runs without an admin: proposals close with no points and are discarded.

Create the account first. Anyone can sign up, so a parameter written before the
account exists would make an admin of whoever takes that pseudo.

1. After the first deploy, the operator creates his account on
   `https://mois-des-darons.borso.fr`.
2. Write its pseudo in the parameter, in place of `PSEUDO`:

```sh
aws ssm put-parameter --region eu-west-3 --type String \
  --name /mois-des-darons/first-admin-pseudo --value 'PSEUDO'
```

No deploy is needed. The API reads the parameter at run time.

Never write the pseudo in this file, a commit or a pull request.

## Done when

`aws ssm get-parameter --region eu-west-3 --name /mois-des-darons/first-admin-pseudo`
answers the pseudo, and that account sees the `Équipe` toggle under `Moi`.
