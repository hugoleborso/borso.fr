---
summary: 'Leaflet 1.9.4 draws vector layers on one SVG sized to the view plus 10% and redraws it only at moveend, so a drag uncovers bare background past it. Put a tile layer under anything that must cover the map mid-drag. A tile container carries an inline opacity, so CSS opacity on it does nothing: use filter opacity().'
triggers:
  paths:
    - 'apps/last-loop-lepin/site/src/components/organisms/CourseMap.tsx'
    - 'apps/last-loop-lepin/site/src/components/organisms/basemap.utils.ts'
---

# Leaflet layers during a drag

On PR #511 the Topo basemap of the 3L course map had to show relief everywhere the map could go. Two fixes showed IGN tiles only once the view left the drawn contours, and both failed the same validator row: a held drag opened an empty band ([report 1411](../features/last-loop-lepin/elevation-grid-and-map-zoom-out/validation/visual-validation-2026-12-16-1411.md), [report 1422](../features/last-loop-lepin/elevation-grid-and-map-zoom-out/validation/visual-validation-2026-12-16-1422.md)). The third fix kept the IGN tiles under the drawn layer at all times and passed ([report 1438](../features/last-loop-lepin/elevation-grid-and-map-zoom-out/validation/visual-validation-2026-12-16-1438.md)).

## The vector renderer covers the view plus padding, and waits for moveend

In `leaflet@1.9.4/dist/leaflet-src.js` (read 2026-12-16):

- `Renderer` sets `padding: 0.1`. The SVG covers the view plus 10% on each side.
- It listens to `moveend: this._update`. During a drag the SVG slides with the map and is not redrawn.

So any polyline, polygon or rectangle, however far its data reaches, stops at that SVG's edge while a finger or mouse is held. A test on the view's bounds against the data's bounds cannot catch it, because the gap opens before the view leaves the data. The validator measured the band at about 60 px of drag on desktop.

## What covers the map mid-drag

A tile layer. Tiles load during a pan when the layer has `updateWhenIdle: false`. Its default is `Browser.mobile`, so on a phone tiles wait for the end of the move unless the option says otherwise. A larger `keepBuffer` (default 2) keeps more rows loaded around the view.

The pattern that passed: tile layers always on, and the drawn layer above them with an opaque backdrop over its own frame. Wherever the SVG does not reach, the tiles show.

## Ordering inside one custom pane

A tile container gets an inline `z-index` from the layer's `zIndex` option, and the pane's SVG has none. Both are absolutely positioned, so the tiles paint over the SVG unless CSS gives the SVG a higher `z-index` (`.leaflet-<pane>-pane > svg`).

## Opacity on tiles

`GridLayer._updateOpacity` writes `opacity` inline on the tile container, 1 by default. A stylesheet `opacity` on the container's class loses to it. Put the opacity in `filter`, as `filter: grayscale(1) ... opacity(0.6)`. The validator measured the IGN lines at 1.76:1 contrast while the CSS `opacity: 0.4` was ignored, and 1.24:1 once it moved into `filter`.
