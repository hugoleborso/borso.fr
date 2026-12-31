# The success check's prompt

Fill each `<…>` from the spec's *Success* table and paste the block as the scheduled task's prompt. The session it starts has no repository, no AWS CLI, no `add_repo` and no `set_session_title`, so the prompt says how to get what it needs. `scripts/db-read.sh`, run bare, prints the applications it reads.

```
Goal: tell the operator, in French, whether "<feature>" of borso.fr reached its success figure. You only read. Change no file, no data and no setting, and open no pull request.

This session starts without the repository. Get everything yourself and ask him for nothing:
1. Run `git clone https://github.com/hugoleborso/borso.fr.git`, and work in that folder.
2. Run `pnpm install --frozen-lockfile`.
3. When `command -v aws` prints nothing, run the commands of `install_aws_cli` in scripts/install-repo-deps.sh, and put ~/.local/bin on PATH in each call that reads the database.

The spec is docs/features/<app>/<slug>/spec/spec.md. Its success figure:
- What people do: <figure>
- Query: APP=<app> scripts/db-read.sh <mark> "<query>". `APP=<app> scripts/db-read.sh` prints the mark, with the tables.
- Baseline: <value> on <date>
- Threshold: <threshold>

Run the query, then answer with the one case that holds. Your answer becomes a notification on his phone, so its first line alone says reached, missed or no data, with the figure:
- Reached. One line: the figure, the baseline and the threshold.
- Missed, and the data is there. Do a kaizen in your answer, on two things. The product: why people did not do it, each cause shown by another SELECT. The spec: which assumption proved false, and which question would have caught it before the build.
- No data to judge on, such as a query that fails or nobody who opened the application. Say which data was missing, and give no cause.
```
