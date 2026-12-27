---
date: 2026-12-27
introduced-at: implementation
detected-at: review
severity: low
related-pr: '#579'
fix-commits: [self]
eradication-level: 1
eradication-paths: [apps/mois-des-darons/site/src/components/molecules/DeletionButton.tsx, apps/mois-des-darons/site/src/lib/navigation.store.ts]
time-to-detect: days
tags: [mois-des-darons, react, url-state, tanstack-query, ux]
zone: apps/mois-des-darons/site/src/components/organisms/DeleteBoardButton.tsx
recurs: none (no entry covers a defect fixed in a copy and left in its original)
---

# The original that kept the defects of its copy

## User impact

Mois des darons, a board deleted on one device while it is open on another. Measured by this sweep in a browser at 375 x 812, on `11bd0aeae`.

| | Seen | Expected |
| --- | --- | --- |
| `Supprimer` pressed on a board already deleted | the address keeps `&tableau=<id>`, and the first Back changes nothing | one Back leaves the list |
| The list read again before any press | the same | the same |
| An admin publishes the board while the question is open | `Supprimer` goes pale with no word | it stays live and says « Un tableau publié ne se supprime pas. » |

No member reported it.

## Causal chain

- The deletion of a board had three defects.
  - PR #604 had removed the same three from the deletion of a task, as D2, D3 and D4 of its browser checks.
    - The deletion of a task was written from the deletion of a board: « the board deletion already in the code is the pattern to follow » (transcript, 23:16:07).
      - The copy took the disabled button along.

        ```tsx
        isDisabled={deletion.isPending || !canDelete} // ❌ dead, and silent, once the board is published
        ```

      - The fixes went to the copy alone. The pull request names no other place.
  - The screens drop an opened item its list no longer holds, and only a close by hand left the address.

## Root cause of occurrence

*Thought code already merged is a pattern to follow, actually it is only code nobody has tried that way yet.* (Method)

The boards were checked for a deletion on one device. Their spec has no case of two (`docs/features/mois-des-darons/custom-boards/spec/spec.md`).

## Detection failure causes

- **Validation of the boards:** no row deleted a board from somewhere else.
- **Validation of PR #604:** the validators read the change against the spec of the task, and neither is asked where the fixed code came from.

## Countermeasure

A board closes as a task does, by both paths, and the question stays live. Tried in the browser after the change: the address is `?ecran=tableaux` and one Back shows the home screen, twice out of two.

## Eradication

**Type:** structural impossibility (level 1) for this application. There is one component and one closing rule, so a fix cannot reach one screen and miss the other.

**Reference:** the commit adding this file.

- `DeletionButton` holds the bin, the question, the failure and the pending state. The task, the board and the component of a board use it. Its button is disabled while a deletion runs and for nothing else. `ConfirmSheet`, which let each caller choose, is deleted.
- `closeMissing` closes whatever is opened in the list of tasks or of boards once that list, read again, no longer holds it, a component open over the board included.
- The address names a version when a board opens, and never again. From then on the page holds the version shown, and moves only when the reader picks one, or when that version is gone. The version was worked out again at each reading of the list, so a draft published from another device changed under its author and took the open question with it (the browser check of this sweep, D1). Four first fixes kept two holders of the version, the address and the page, and each review found the next moment where they disagreed.
- Both deletions read « already gone » as deleted, through the one function that reads an answer.

**Proof it can fail:** the tests `says that a board is published when that happens while the question is open`, `closes a board already deleted from another device, as after a deletion` and `leaves the address of a board the list no longer holds once it is read again` fail on the code of `main`.

**Similar instances:** `grep -rn "closeInPlace\|openInPlace" apps/mois-des-darons/site/src/routes`. The feed opens a success, and a success is refused, never deleted, so its list always holds it.
