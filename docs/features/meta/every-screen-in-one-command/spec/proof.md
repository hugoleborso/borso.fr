# Proof: three defects of PR #595, put back

Each defect below failed a visual pass of PR #595
([report](../../screens-fit-safari/validation/visual-validation-2026-12-26-0654.md)).
Its fix was undone in the site, the command ran, and the fix came back. What the
command printed is copied whole.

## Row 02c, a song title taller than the list

The title of the order screen lost its line limit and its small size.

```text
no whole row: ol "01Afterglow Maximilien-Alexandre Grandch", rows of 49 px or more, 206 px to show them
    /setlists/:setlistId/order at 375x553, extreme data
    also 390x650, 412x720 | banner, offline
```

## Row D1, "M'entraîner" under the banner

What follows the banner was pulled up under it.

```text
covered: text "M'entraîner", 3 of 3 points, by div "Session expirée.Se connecter"
    train at 375x553, usual data, banner
    also 390x650, 320x568, 667x375 | offline
```

## Row D2, the accent of "À venir" cut by the top of the window

The header of the home lost its room at the top under the install banner.

```text
cut: text "À venir", 4 px past the top of the screen
    /app at 375x553, usual data, banner
    also 320x568 | extreme
```

The visual validation then put back the original cut, one row of pixels smaller,
and the command accepted it. The tolerance at the edge of the screen went from
1.5 px to 0.5 px, and a test holds an accent half a pixel out.

The command still accepted it, because it measured the text in another font than
the one drawn. It now builds the font from its parts, and names the original cut.

```text
cut: text "À venir", 1 px past the top of the screen
    /app at 375x553, no data, banner
    also 320x568 | extreme, usual
```

The first run named nothing here, because the walk of Pragma raised a banner that
never showed. The command now fails when a banner shows on no screen.
