#!/usr/bin/env bash
# Lint the files a commit stages with every rule, the type-aware ones and the
# unused-directive report included, without building a workspace's whole
# TypeScript program when nothing is wrong.
#
# A first look builds a program of the staged files, of what they import, and of
# every file that changes the types of the others without being imported. When it
# finds something, the plain oxlint of the push and of CI looks again and gives
# the answer, so this script never prints a finding of its own.
#
# tsgolint builds the program of the tsconfig.json nearest each file, all of
# pragma for one component. The first look reads a temporary copy of the tree,
# made of symbolic links, where each touched workspace's tsconfig.json lists only
# the files above. A file the real one leaves out, such as a CDK stack, is linted
# in an inferred program, as the whole-tree run in CI does.
#
# The first look does not know a type that only a dependency widens, and only
# through a source no staged file imports. An error that hangs on such a type is
# found by the push.
#
# usage: scripts/lint-staged-files.sh <path>...   (paths relative to the root)

set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
cd "$root"

typescript_files=()
for path in "$@"; do
  case "$path" in
    *.ts | *.tsx | *.mts | *.cts) typescript_files+=("$path") ;;
  esac
done

lint_with_whole_programs() {
  "$root/node_modules/.bin/oxlint" --type-aware -f unix "$@"
}

if [ "${#typescript_files[@]}" -eq 0 ]; then
  lint_with_whole_programs "$@"
  exit
fi

overlay="$(mktemp -d)"
cleanup() { rm -rf "$overlay"; }
trap cleanup EXIT
trap 'exit 130' INT TERM HUP

# The folder holding the tsconfig.json tsgolint would pick for a path: its
# workspace under apps/ or infra/, or the root for the repository's tooling.
nearest_project() {
  local folder="$1"
  while [[ "$folder" == */* ]]; do
    folder="${folder%/*}"
    if [ -f "$folder/tsconfig.json" ]; then
      printf '%s' "$folder"
      return
    fi
  done
  printf '.'
}

shopt -s dotglob nullglob

# Turn a folder of the overlay that is a link into a real folder whose entries
# are links, so one file inside it can be replaced. One `ln` for all of them:
# a process per entry cost a third of a second on a two-core machine. The
# folders above it open first, or the write goes through a link to the real one.
open_folder() {
  local target="$overlay/$1"
  if [[ "$1" == */* ]]; then open_folder "${1%/*}"; fi
  [ -L "$target" ] || return 0
  rm "$target"
  mkdir "$target"
  ln -s "$root/$1"/* "$target"/
}

entries=()
for entry in "$root"/*; do
  case "$entry" in
    "$root/.git" | "$root/.oxlintrc.json") ;;
    *) entries+=("$entry") ;;
  esac
done
ln -s "${entries[@]}" "$overlay"/
cp "$root/.oxlintrc.json" "$overlay/.oxlintrc.json"

# The files among those read from stdin that change the types of the others
# without being imported: a declaration file, a source with no import or export,
# which declares globals, and a source that declares a global or widens a module.
# Many tests repeat one such block, and each would bring in all it imports. Two
# equal blocks of one program declare the same thing, so one file stands for all.
list_wideners() {
  local paths
  paths="$(cat)"
  grep '\.d\.[cm]\?ts$' <<<"$paths" || true
  paths="$(grep -v '\.d\.[cm]\?ts$' <<<"$paths" || true)"
  xargs -r -d '\n' grep -LE '^(import|export)\b' <<<"$paths" || true
  { xargs -r -d '\n' grep -lE '^declare (global|module)\b' <<<"$paths" || true; } |
    xargs -r -d '\n' awk '
      /^declare (global|module)/ { block = ""; isInside = 1 }
      isInside { block = block $0 "\n" }
      isInside && /^}/ { isInside = 0; if (!seen[block]++) print FILENAME }
    '
}

declare -A listed_by_project=()
for path in "$@"; do
  [ -f "$path" ] || continue
  project="$(nearest_project "$path")"
  listed_by_project[$project]+="$path"$'\n'
done

for project in "${!listed_by_project[@]}"; do
  configuration="$(cd "$project" && "$root/node_modules/.bin/tsc" -p tsconfig.json --showConfig)"
  entries=''
  while IFS= read -r path; do
    [ -n "$path" ] || continue
    relative="${path#"$project"/}"
    if [[ "$configuration" == *"\"./$relative\""* ]]; then
      entries+="\"./$relative\","
    fi
  done <<<"${listed_by_project[$project]}"
  while IFS= read -r widener; do
    [[ "$entries" == *"\"$widener\","* ]] || entries+="\"$widener\","
  done < <(cd "$project" && grep -oE '"\./[^"*]+\.[cm]?tsx?"' <<<"$configuration" | tr -d '"' | list_wideners)
  if [ "$project" != "." ]; then
    open_folder "$project"
  fi
  rm "$overlay/$project/tsconfig.json"
  printf '{"extends":"%s/tsconfig.json","include":[],"files":[%s]}\n' \
    "$root/$project" "${entries%,}" >"$overlay/$project/tsconfig.json"
done

# One oxlint run with every rule spends its time in two halves one after the
# other: the JavaScript plugins in node, then tsgolint. Measured on the
# fixture commit's three files under two cores on 2026-10-27, 2.3 s of wall
# time in one run against 1.7 s in two side by side, for the same CPU. So the
# configuration is split in two, every rule in exactly one half: the rules of
# the JavaScript plugins, and every native rule with the type-aware ones.
#
# tsgolint, the Go half, runs on two threads. On four it spent a third more
# CPU for no less wall time, because the other half and the commit's other
# checks want the cores too; on one, a commit touching four workspaces took
# 6 to 6.7 s, since it builds their programs one after the other, against
# 4.6 s on two. Measured on 2026-10-27 on a four-core machine other agents
# were also using.
#
# Each half reports a directive naming a rule of the other half as unused. So an
# unused directive counts only where both halves report one on the same line.
cd "$overlay"
node --input-type=module -e '
  import { readFileSync, writeFileSync } from "node:fs";
  const configuration = JSON.parse(readFileSync(".oxlintrc.json", "utf8"));
  const pluginNames = new Set(configuration.jsPlugins.map((plugin) => plugin.name));
  const pluginOf = (rule) => rule.split("/").slice(0, rule.startsWith("@") ? 2 : 1).join("/");
  const isPluginRule = (rule) => rule.includes("/") && pluginNames.has(pluginOf(rule));
  const keepRules = (rules, wantsPluginRules) =>
    Object.fromEntries(Object.entries(rules ?? {}).filter(([rule]) => isPluginRule(rule) === wantsPluginRules));
  const without = (object, key) => Object.fromEntries(Object.entries(object).filter(([name]) => name !== key));
  const half = (wantsPluginRules, droppedKey) => ({
    ...without(configuration, droppedKey),
    rules: keepRules(configuration.rules, wantsPluginRules),
    overrides: configuration.overrides.map((override) => ({
      ...without(override, droppedKey),
      rules: keepRules(override.rules, wantsPluginRules),
    })),
  });
  const pluginsHalf = half(true, "plugins");
  writeFileSync(
    ".oxlintrc.plugins.json",
    JSON.stringify({ ...pluginsHalf, plugins: [], options: { ...pluginsHalf.options, typeAware: false } }),
  );
  writeFileSync(".oxlintrc.native.json", JSON.stringify(half(false, "jsPlugins")));
'

node_modules/.bin/oxlint -c .oxlintrc.plugins.json -f unix "$@" >plugins.out 2>&1 &
plugins_run=$!
GOMAXPROCS=2 node_modules/.bin/oxlint -c .oxlintrc.native.json --type-aware -f unix "$@" \
  >native.out 2>&1 ||
  native_status=$?
wait "$plugins_run" || plugins_status=$?

diagnostic='^[^ ]+:[0-9]+:[0-9]+: '
unused='^[^ ]+:[0-9]+:[0-9]+: Unused (eslint|oxlint)-disable'

# Whether a half failed for a reason other than directives of the other half: a
# finding, or a crash, which prints no diagnostic.
found_something() {
  local output="$1" half_status="$2"
  [ "$half_status" -ne 0 ] || return 1
  grep -Eq "$diagnostic" "$output" || return 0
  [ -n "$(grep -E "$diagnostic" "$output" | grep -Ev "$unused")" ]
}

list_unused_directives() { grep -E "$unused" "$1" | cut -d: -f1,2 | sort -u; }

if found_something plugins.out "${plugins_status:-0}" ||
  found_something native.out "${native_status:-0}" ||
  [ -n "$(comm -12 <(list_unused_directives plugins.out) <(list_unused_directives native.out))" ]; then
  cd "$root"
  lint_with_whole_programs "$@"
fi
