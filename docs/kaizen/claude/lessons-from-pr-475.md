# Friction log of claude/lessons-from-pr-475

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-09 13:40] `hook:open-pr` refused a pull request body: the body field is a shell expansion, $S/kaizen-475-body.md, which this hook reads before the shell expands it; pass a literal value, or write it to a file in an earlier call and pass the file's literal path (where: Bash S=/tmp/claude-0/s/324253298357/scratchpad && sed -i 's/added 10, removed 11/added 11, removed 11/' $S/kaizen-475-body.md && gh api repos/hugoleborso/borso.fr/pulls/477 -X PATCH -F body=@$S/kaizen-475-)
