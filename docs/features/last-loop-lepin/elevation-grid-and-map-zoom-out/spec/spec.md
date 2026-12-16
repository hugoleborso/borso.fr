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

## Out of scope

The tab layout, the basemap choice and the runner markers stay as they are.
