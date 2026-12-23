# Archipel sends its account e-mails through the shared package

## Goal

Last Loop Lépin sends a password reset e-mail as Archipel does, and apps share
code only through `packages/shared/`. The code that sends an account e-mail
moves there, and Archipel's players see no difference.

The behaviour of the new flow is in
`docs/features/last-loop-lepin/forgotten-password/spec/spec.md`. This spec
covers what the move must keep on Archipel. It was written after the move, when
the pull request asked for it.

## Behaviours

1. The password reset e-mail of Archipel keeps its subject, its text, French
   then English, and its link, character for character.
2. They leave from the same sender, `Archipel <compte@archipel.borso.fr>`,
   which SES receives unchanged. Only a sender name outside ASCII is encoded.
3. A refused e-mail has the same effect on a reset request as before the move.
4. The wide event keeps its fields and their values: `account.email_kind`,
   `account.email_message_id` and `account.email_refused`.
5. The development server still records the e-mails, lists them, and refuses the
   next ones on demand.
6. The SES identity `archipel.borso.fr` and its DNS records stay as they are in
   the shared stack, under the same logical ids, so `shared-deploy` replaces
   none of them.

## Decisions taken

- The words of an e-mail stay in the app that sends it. The layout, the
  description of the outcome and the two ways to deliver are shared.

## After the merge of main

Pull request #563 removed the address confirmation of Archipel while this
branch was open (operator, 2026-12-23). The move follows it: no confirmation
e-mail exists any more, in Archipel or in the shared package.

## Out of scope

- Any change to Archipel's screens, routes or limits.
