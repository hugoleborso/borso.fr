# The stage draws only the gear the list holds

## Goal

On a concert's gear page, deleting a gear item also removes its object from the 3D stage.

## Problem

A band member deleted the guitar music stand from the gear list and it stayed on the stage.
The stage draws every object of its model, whatever the list holds.
Measured on production on 2026-12-17: the one staged concert has 67 placed gear items, and `guitar-music-stand` is the only stage object with no item.

## Behaviour

1. The stage draws a stage object that is not fixed only while a gear item of the concert stands for it.
   Deleting that item hides the object, and adding it back shows it again, without a reload.
2. A fixed stage object (a wall socket, the stage lights) stays drawn whatever the list holds, because it belongs to the venue.
3. A hidden object cannot be tapped. A cable is a stage object with its own gear item, so it hides when its own item is deleted, not when the item it runs to is.
4. Today this hides the guitar music stand on the production concert and nothing else.

## Acceptance

- A core test finds a non-fixed object drawn only when an item stands for it, and a fixed object always drawn.
- A core test finds the scenery lists the stage objects of the items it is given.
- In the browser, on a seeded concert, deleting the item of a stage object removes that object from the canvas.

## Out of scope

Changing which objects the 3D model holds. The gear list itself.
