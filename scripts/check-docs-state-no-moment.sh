#!/usr/bin/env bash
# A document never states a moment: that something has not run, was not tried,
# holds "for now" or stays "as today". Nobody comes back to the line the day it
# stops being true. Reads the lines a commit adds, or a branch adds over the
# base ref given. Quoted text and dated records (docs/dantotsus/, inventories,
# validation/, runs/) pass: they tell what was true that day.
#
# Earning the run: its scope matched 82 of 100 commits and one run takes 0.01 s,
# against 179 commits to these documents from 1 to 26 December 2026.
#
# See docs/dantotsus/the-runbook-that-said-it-had-never-run.md.
set -euo pipefail

cd "$(dirname "$0")/.."

MOMENT='(has|have|had) (never|not( yet)?) (been )?(run|tried|tested|used|executed)\b|\bnot (yet )?(tried|proven)\b|\b(not|never) (run|tested|used|executed) yet\b|\bno run (has|had|have)\b|\bas (it (is|does) )?today\b|\b(so far|for now|as of (today|now)|until now|may still change)\b|\bthe first (run|use|sweep) (will|settles)\b'
DOCUMENTS=(CLAUDE.md ':(glob).claude/**/*.md' ':(glob)apps/*/*.md' ':(glob)apps/**/INVARIANTS.md'
  ':(glob)docs/*.md' docs/architecture docs/adr docs/knowledge docs/operator-backlog docs/standards
  ':(glob)docs/features/**/spec/**' ':(glob)docs/features/**/plan/**'
  ':(exclude).claude/skills/impeccable')

range=(--cached)
[ "$#" -eq 0 ] || range=("$(git merge-base "$1" HEAD)" HEAD)

found="$(git diff --unified=0 --no-color --no-ext-diff "${range[@]}" -- "${DOCUMENTS[@]}" |
  awk '/^\+\+\+ /{ file = substr($0, 7); next } /^\+/{ print file ": " substr($0, 2) }' |
  sed -E 's/`[^`]*`//g; s/"[^"]*"//g; s/“[^”]*”//g' | grep -iE "$MOMENT" || true)"
[ -n "$found" ] || exit 0

printf '[docs-state-no-moment] a document states a moment, which goes stale:\n%s\n' "$found" >&2
printf '[docs-state-no-moment] Say what holds whatever the day, name the command that answers, or drop the line.\n' >&2
printf '[docs-state-no-moment] For "as today", write the behaviour or the sentence itself.\n' >&2
exit 1
