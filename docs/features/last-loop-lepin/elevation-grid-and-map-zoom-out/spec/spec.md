# Elevation gridlines and map zoom-out

The operator asked, on 2026-12-16, for three changes to the course card. They apply in the shotgun view and in the live view.

> Dans le mode live comme dans le mode shotgun, elevation doit pas extend trop le profil vers le haut, et doit montrer des lignes horizontales d'altitude. map je peux pas dézoom c'est relou, je voudrais.

## Who it is for

A runner or a visitor who reads the 3L course card before or during the race. Today the profile fills the whole height, so a 240 m climb looks like a cliff. The map cannot zoom out on its default basemap.

## Assertions

1. On the Elevation tab of the course card, in the shotgun view and in the live view, the profile's highest point sits clearly below the top of the chart. With the 2027 track (379 to 622 m over 6.5 km) it sits near the middle of the height, not against the top edge.
2. The Elevation tab shows horizontal dashed lines across the chart, each at a round altitude.
3. Each horizontal line carries its altitude as a label, such as "600 m", readable in light and in dark theme.
4. The labels read the same in French and in English, with the unit "m".
5. At 375 px wide, the chart, its lines and its labels fit inside the card, with no horizontal scroll and no label cut off.
6. On the Map tab, on the default basemap, the zoom-out button is enabled after the map first loads, and pressing it zooms the map out.
7. Zooming out works on the other basemap too.
8. Zooming out stops after a few levels, so the track never disappears into a dot the size of a pixel.

## Registration forms say what blocks them

The operator added on 2026-12-16, with a screenshot of the shotgun form whose date of birth was empty and whose button stayed locked:

> Pas d'erreur clair 😕

9. Signed in, on the shotgun form, while a required field is empty, a line above the submit button names each empty field, such as "Il manque : ta date de naissance." in French and "Still missing: your date of birth." in English. The release checkbox counts as a field.
10. A filled field whose format is wrong, such as a phone number "call me", is named on a separate line, "À corriger : …" or "To fix: …", and never as missing.
11. The shotgun button shows a lock while it cannot be pressed, and an arrow once every field is right and the shotgun is open.
12. The profile form on the registration page and the team join form show the same lines above their buttons.
13. At 375 px, the lines wrap inside the card and stay readable in light and dark theme.

## Basemap button

The operator asked on 2026-12-16: « aussi le bouton fond de carte, icone plutôt que texte stp ».

14. The basemap button on the map shows a layers icon instead of text, is at least 44 px square, and a screen reader still announces it as the basemap button.

## Topo past the drawn contours

The operator found the Topo map empty around a small drawn square once zoomed out, and asked on 2026-12-16: « topo avec dézoom, trouve le bon fond de carte ».

15. On the Topo basemap, at every zoom the map allows, the whole map shows relief lines, with no empty background. At the first view, the drawn contours show as before. Once the view leaves them, by zooming out or by panning, contour lines from IGN take over, in the same muted tone, in light and dark theme. The lake then shows whole, filled from IGN's water layer in the lake's muted tone, never cut at the edge of the drawn frame.

## Out of scope

The tab layout, the basemap choice and the runner markers stay as they are.
