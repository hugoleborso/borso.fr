#!/usr/bin/env bash
# Pre-commit gate: an application's one stylesheet holds tokens, and nothing
# that reaches an element the JSX could have styled.
#
# docs/standards/08-styling.md puts component styles inline as Tailwind
# utilities, allows one CSS file per application, and says that file holds an
# `@theme` block and nothing else. A global `.classname { … }` rule there is
# banned by name, because it is the cascade coming back: the class is invisible
# in the JSX that renders it, its specificity fights every utility on the same
# element, and deleting the component leaves the rule behind.
#
# It also counts the files, because a second one is how an application drifts
# back to global class names, and refuses a `--name` its site reads and nothing
# declares: the browser drops that declaration without an error.
#
# ESLint cannot do this one. The repository configures no CSS parser, and
# adding one to lint four files would be a language, a plugin and a second
# config for a check that is a selector test.
#
# WHAT IS ALLOWED
#
#   @import, @theme, @keyframes, @font-face, @property   at-rules whose body
#                                                        declares tokens or
#                                                        frames, never a page
#                                                        element
#   @media, @supports, @container                        transparent: whatever
#                                                        they wrap is checked
#                                                        as if unwrapped
#   @layer <name> { … }                                  element selectors,
#                                                        `:root`, `*`, and
#                                                        `#root`
#   :root { … } at the top level                         the token overrides a
#                                                        media query needs,
#                                                        which cannot be
#                                                        written inside @theme
#
# WHAT IS REJECTED
#
#   a class selector, anywhere                           the standard bans it
#                                                        by name
#   an id selector other than `#root`                     same reach, higher
#                                                        specificity
#   an element rule outside `@layer`                     unlayered CSS outranks
#                                                        every utility Tailwind
#                                                        emits, whatever the
#                                                        selector, so `body { … }`
#                                                        at the top level beats
#                                                        the classes on the
#                                                        element it targets.
#                                                        Wrapping it in
#                                                        `@layer base` puts it
#                                                        back under them.
#
# `#root` is allowed because the mount node is declared in `index.html` and no
# component renders it, so there is no JSX to carry a utility.
#
# One more rejection is about a token's value, not a selector:
#
#   a `var(--name)` inside a static `@theme` block,      Tailwind declares the
#   when no `@theme` or `:root` rule declares `--name`   token on `:root`, so
#                                                        the `var()` resolves
#                                                        there, where a
#                                                        per-element property
#                                                        does not exist, and
#                                                        its fallback wins on
#                                                        every element.
#                                                        `@theme inline`
#                                                        writes the `var()`
#                                                        into the utility, where
#                                                        it resolves per element.
#
# It bit in PR #76 (every warp streak ran at 400 ms) and again in PR #278 (the
# opening screen's per-key delays collapsed to 0) while a knowledge entry said
# it could not be checked. A property no root rule declares can only be meant
# per element. See docs/knowledge/tailwind-v4-theme-and-preflight-traps.md.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

failed=0

# Tracked files only, minus the ones deleted in the working tree but not yet
# staged, for two reasons:
# `coverage/` and `.stryker-tmp/` are gitignored and full of CSS, and a
# half-finished migration would otherwise report a file that is already gone.
list_application_stylesheets() {
  local tracked removed
  tracked="$(git ls-files -- ':(glob)apps/*/site/**' | { /usr/bin/grep -E '\.css$' || true; })"
  removed="$(git ls-files --deleted -- ':(glob)apps/*/site/**' |
    { /usr/bin/grep -E '\.css$' || true; })"
  /usr/bin/comm -23 <(printf '%s\n' "$tracked" | sort) <(printf '%s\n' "$removed" | sort) |
    { /usr/bin/grep -E '\.css$' || true; }
}

# Reports one line per offending rule: `<line>|<selector>|<reason>`.
#
# The scan is a character walk rather than a line grep, because a selector and
# its brace are on the same line only by convention, an at-rule's body has to be
# skipped or checked depending on which at-rule it is, and a `{` inside a string
# — the data URI in borso-fr's `@theme` is one — would put a line-based reader
# permanently one level deep.
read_offending_rules() {
  /usr/bin/awk '
    { text = text $0 "\n" }

    function strip_comments(source,   result, index_, character, pair, in_comment) {
      result = ""; in_comment = 0
      for (index_ = 1; index_ <= length(source); index_++) {
        character = substr(source, index_, 1)
        pair = substr(source, index_, 2)
        if (!in_comment && pair == "/*") { in_comment = 1; index_++; continue }
        if (in_comment && pair == "*/") { in_comment = 0; index_++; continue }
        if (in_comment) { result = result (character == "\n" ? "\n" : " "); continue }
        result = result character
      }
      return result
    }

    function at_rule_kind(prelude,   name) {
      name = prelude
      sub(/[ \t\n(].*$/, "", name)
      if (name == "@media" || name == "@supports" || name == "@container") return "transparent"
      if (name == "@layer") return "layer"
      return "opaque"
    }

    function is_inside_opaque(   depth_) {
      for (depth_ = 1; depth_ <= depth; depth_++) if (kind[depth_] == "opaque") return 1
      return 0
    }

    function is_inside_layer(   depth_) {
      for (depth_ = 1; depth_ <= depth; depth_++) if (kind[depth_] == "layer") return 1
      return 0
    }

    # A library that renders its own DOM cannot be styled with a utility class,
    # because there is no JSX element to put the class on. Leaflet is the case
    # this exists for. The exception is written where it applies and names the
    # library and the reason, so a reviewer reads the claim with the code, the
    # same shape as an `eslint-disable-next-line <rule> -- <reason>`:
    #
    #   /* @third-party-dom leaflet: renders tiles into DOM it owns */
    #   .course-map .leaflet-tile { … }
    #   /* @end-third-party-dom */
    #
    # It exempts class selectors only. An unlayered element rule inside the
    # region still reports, because that one is about the cascade rather than
    # about who owns the DOM.
    function build_exempt_ranges(   count, index_, lines, open_line) {
      count = split(text, lines, "\n"); exempt_count = 0; open_line = 0
      for (index_ = 1; index_ <= count; index_++) {
        if (lines[index_] ~ /@third-party-dom[ \t]+[A-Za-z0-9_-]+[ \t]*:/) { open_line = index_; continue }
        if (lines[index_] ~ /@end-third-party-dom/ && open_line > 0) {
          exempt_count++
          exempt_start[exempt_count] = open_line
          exempt_end[exempt_count] = index_
          open_line = 0
        }
      }
    }

    function is_exempt(line,   index_) {
      for (index_ = 1; index_ <= exempt_count; index_++) {
        if (line >= exempt_start[index_] && line <= exempt_end[index_]) return 1
      }
      return 0
    }

    function innermost_head() {
      return depth > 0 ? head[depth] : ""
    }

    # Records what one declaration declares or reads, for the token check.
    function read_declaration(declaration, line,   rest, name) {
      if (innermost_head() ~ /^@theme/ || innermost_head() ~ /(^|[ ,]):root($|[ ,])/) {
        rest = declaration
        while (match(rest, /--[A-Za-z0-9_-]+[ \t\n]*:/)) {
          name = substr(rest, RSTART, RLENGTH)
          sub(/[ \t\n]*:$/, "", name)
          declared[name] = 1
          rest = substr(rest, RSTART + RLENGTH)
        }
      }
      if (innermost_head() ~ /^@theme/ && innermost_head() !~ /(^|[ \t])inline([ \t]|$)/) {
        rest = declaration
        while (match(rest, /var\([ \t\n]*--[A-Za-z0-9_-]+/)) {
          name = substr(rest, RSTART, RLENGTH)
          sub(/^var\([ \t\n]*/, "", name)
          reference_count++
          reference_name[reference_count] = name
          reference_line[reference_count] = line
          rest = substr(rest, RSTART + RLENGTH)
        }
      }
    }

    function report_per_element_references(   index_, name) {
      for (index_ = 1; index_ <= reference_count; index_++) {
        name = reference_name[index_]
        if (!(name in declared)) {
          report(reference_line[index_], "var(" name ")", "per-element var() in a static @theme")
        }
      }
    }

    function report(line, selector, reason) {
      if (reason == "class selector" && is_exempt(line)) return
      printf "%d|%s|%s\n", line, selector, reason
    }

    function check_selectors(prelude, line,   parts, count, index_, selector, layered) {
      layered = is_inside_layer()
      count = split(prelude, parts, ",")
      for (index_ = 1; index_ <= count; index_++) {
        selector = parts[index_]
        gsub(/^[ \t\n]+|[ \t\n]+$/, "", selector)
        gsub(/[ \t\n]+/, " ", selector)
        if (selector == "") continue
        if (selector ~ /\.[A-Za-z_-]/) { report(line, selector, "class selector"); continue }
        if (selector ~ /#/ && selector !~ /^#root$/) {
          report(line, selector, "id selector"); continue
        }
        if (!layered && selector != ":root") { report(line, selector, "unlayered rule") }
      }
    }

    END {
      build_exempt_ranges()
      source = strip_comments(text)
      depth = 0; prelude = ""; line = 1; prelude_line = 1
      for (index_ = 1; index_ <= length(source); index_++) {
        character = substr(source, index_, 1)
        if (character == "\n") { line++; prelude = prelude " "; continue }
        if (character == "\"" || character == "'"'"'") {
          quote = character
          for (index_++; index_ <= length(source); index_++) {
            character = substr(source, index_, 1)
            if (character == "\n") line++
            if (character == quote) break
          }
          continue
        }
        if (character == ";") { read_declaration(prelude, prelude_line); prelude = ""; continue }
        if (character == "}") {
          read_declaration(prelude, prelude_line)
          if (depth > 0) depth--
          prelude = ""
          continue
        }
        if (character != "{") {
          if (prelude ~ /^[ \t]*$/ && character !~ /[ \t]/) prelude_line = line
          prelude = prelude character
          continue
        }
        gsub(/^[ \t\n]+|[ \t\n]+$/, "", prelude)
        if (substr(prelude, 1, 1) == "@") {
          depth++; kind[depth] = at_rule_kind(prelude)
        } else {
          if (!is_inside_opaque()) check_selectors(prelude, prelude_line)
          depth++; kind[depth] = "opaque"
        }
        head[depth] = prelude
        prelude = ""
      }
      report_per_element_references()
    }
  ' "$1"
}

while read -r stylesheet; do
  [ -n "$stylesheet" ] || continue
  offences="$(read_offending_rules "$stylesheet")"
  [ -n "$offences" ] || continue

  printf '\033[31m[stylesheet-contents] FAIL\033[0m %s\n' "$stylesheet"
  while IFS='|' read -r rule_line selector reason; do
    printf '  %s:%s  %s  (%s)\n' "$stylesheet" "$rule_line" "$selector" "$reason"
  done <<<"$offences"
  failed=1
done <<<"$(list_application_stylesheets)"

# `font-feature-settings` is applied after every `font-variant-*` property, so a
# base rule turning `tnum` off beat each `tabular-nums` class in borsouvertures
# whatever its layer, and no gate noticed (PR #321, `polish-01`). Tailwind's `font-variant-numeric` utilities say the
# same thing per element and lose to nothing.
while read -r stylesheet; do
  [ -n "$stylesheet" ] || continue
  while IFS=: read -r rule_line _; do
    printf '\033[31m[stylesheet-contents] FAIL\033[0m %s:%s  font-feature-settings overrides every font-variant utility on the page, whatever the layer. Use the utility (tabular-nums, lining-nums, ...) on the element.\n' \
      "$stylesheet" "$rule_line"
    failed=1
  done < <(/usr/bin/grep -n 'font-feature-settings' "$stylesheet" || true)
done <<<"$(list_application_stylesheets)"

# A text of 20 px or more is a share of the screen, as
# packages/shared/styles/type-scale.css writes it: in a token, and in a class
# wherever the site writes it, a map or a page of markup included. The concert
# ticket of Pragma keeps its sizes (operator, 2026-12-26). A size kept for a
# narrow phone shrinks such a text twice, so none is accepted under the two
# variants the sites use, narrow: and max-[…]:.
large_px='([2-9][0-9]|[0-9]{3,})(\.[0-9]+)?px'
large_rem='(1\.(2[5-9]|[3-9])[0-9]*|([2-9]|[0-9]{2,})(\.[0-9]+)?)rem'
large_em='(1\.(2[5-9]|[3-9])[0-9]*|([2-9]|[0-9]{2,})(\.[0-9]+)?)em'
size_names="$(git ls-files -z -- ':(glob)apps/*/site/**/*.css' | xargs -0 /usr/bin/grep -ohE -- '--text-[a-z0-9]+(-[a-z0-9]+)*:' | sed -E 's/^--text-(.*):$/\1/' | sort -u | paste -sd'|' - || true)"
size="type-|\[font-size|text-([[(](length:|[0-9.]|min\(|max\(|clamp\(|calc\()|(xs|sm|base|lg|[2-9]?xl${size_names:+|$size_names})([^a-z0-9-]|\$))"
narrow_step="(narrow|max-\[([12][0-9.]+r?em|[23][0-9.]+px)\]):([^[:space:]\"'\`]*:)?!?($size)"
while IFS= read -r offence; do
  [ -n "$offence" ] || continue
  printf '\033[31m[stylesheet-contents] FAIL\033[0m %s  is a large text that keeps its size on every screen, or has a size of its own on a narrow phone. Write type-<whole px>, or min(<size>, <px / 3.75>vw).\n' "$offence"
  failed=1
done < <(
  git ls-files -z -- ':(glob)apps/*/site/**/*.css' ':(glob)apps/*/site/**/*.ts' ':(glob)apps/*/site/**/*.tsx' ':(glob)apps/*/site/**/*.html' |
    xargs -0 /usr/bin/grep -noHE -- "(--text-[a-z0-9-]+: *($large_px|$large_rem);|(text-\[(length:)?|\[font-size:)(calc\()?($large_px|$large_rem)\)?\]|(text-\[(length:)?|font-size: *)clamp\(($large_px|$large_rem|$large_em)|font-size: *($large_px|$large_rem|$large_em)([^0-9a-z)]|$)|$narrow_step)" 2>/dev/null |
    /usr/bin/grep -vE -- '--text-ticket-|--line-height|--letter-spacing' || true
)

while read -r application; do
  [ -n "$application" ] || continue
  printf '\033[31m[stylesheet-contents] FAIL\033[0m %s ships more than one stylesheet\n' "$application"
  failed=1
done <<<"$(list_application_stylesheets | cut -d/ -f1,2 | uniq -d)"

for source_folder in apps/*/site/src; do
  undeclared="$(comm -23 \
    <(/usr/bin/grep -rhoE --include='*.ts' --include='*.tsx' --include='*.css' '\(([a-z-]+:)?--[a-z0-9-]+,?' "$source_folder" |
      sed -nE 's/^\(([a-z-]+:)?(--.*[a-z0-9])$/\2/p' | sort -u) \
    <(/usr/bin/grep -rhoE "(--[a-z0-9-]+['\"]?\]?:|setProperty\('--[a-z0-9-]+)" "$source_folder" |
      /usr/bin/grep -oE -- '--[a-z0-9-]+' | sort -u))"
  [ -n "$undeclared" ] || continue
  printf '\033[31m[stylesheet-contents] FAIL\033[0m %s reads a property nothing declares: %s\n' "$source_folder" "$undeclared"
  failed=1
done

if [ "$failed" -ne 0 ]; then
  printf '\nAn application keeps one CSS file, holding `@import "tailwindcss"`, its\n'
  printf '`@theme` block, its `@keyframes`, and the base rules it cannot write as\n'
  printf 'utilities. A class selector belongs on the JSX element as a Tailwind\n'
  printf 'utility, and a base element rule belongs inside `@layer base`, where the\n'
  printf 'utilities still outrank it. See docs/standards/08-styling.md.\n'
  printf 'A token whose value differs per element goes in `@theme inline`, where\n'
  printf 'its `var()` resolves on the element rather than on `:root`.\n'
  exit 1
fi

printf '[check-stylesheet-contents] every application stylesheet holds tokens and layered base rules only\n'
