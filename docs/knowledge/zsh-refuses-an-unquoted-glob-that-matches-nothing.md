---
summary: 'On the operator''s Mac the shell is zsh, which refuses a command whose unquoted glob matches no file; quote it, as in `--include=''*.ts''`.'
triggers:
  output:
    - 'no matches found: '
---

# zsh refuses an unquoted glob that matches nothing

`grep -rn foo . --include=*.ts` runs in bash, which passes the pattern on when
no file matches it. zsh answers `no matches found: --include=*.ts` and grep
never runs, so the empty output is not an empty result.

Three agents of PR #567 and its sweep met it. Quote the pattern.
