# Every screen fits in Safari on a small phone

## Goal

Someone who opens a link to any application in Safari, on the smallest supported phone, sees the whole screen without scrolling. The operator asked for it for Mois des darons on 2026-12-24 and for every application on 2026-12-25. The change is the smallest one that gets there.

The room taken for that window is 375 by 540 pixels. It is an assumption, because no iPhone runs here and no source found gives the exact height.

## Behaviours

1. At 375 by 540, no page, sheet, dialog or form scrolls, down or sideways. One list of the same elements and a long text opened on purpose in its viewer still may, as the standard says.
2. A list that scrolls shows at least two whole rows at 375 by 540, or all its rows when it has fewer.
3. Nothing visible or doable at 375 by 667 disappears at 375 by 540, and nothing is cut or covered. Decoration, spacing and the size of titles give the room.
4. Every button and link stays at least 44 pixels high, or keeps the size it has at 375 by 667 when that is smaller. No text is under 11 pixels.
5. A screen looks the same as before at 375 by 667 and at 1280 by 720, unless a row below says otherwise.
6. The concert ticket of Pragma's public landing is unchanged.

## Measured before, and what gives the room

## Out of scope

- A phone held sideways, and a phone with its keyboard open.
- Mois des darons, which has fitted since 2026-12-24.
