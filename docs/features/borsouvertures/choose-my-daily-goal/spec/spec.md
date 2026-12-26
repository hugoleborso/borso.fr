# Choose a daily goal above 100 points

Tier 1, one application, no table, no dependency.

## Who it is for and what changes

The operator, who reaches 100 points too easily. He picks a higher goal, and the coach, the goal screen and the flame follow it. He wrote on 2026-12-25: « Permet moi de régler mon objectif quotidien à + que 100 points ».

## Evidence

Read on 2026-12-25. The goal is the constant `DAILY_POINTS_GOAL = 100` in `site/src/ratings/daily-goal.core.ts`. The flame is not stored: `countGoalDays` compares the points of each past day with that one number. A higher number alone would therefore put out the flame of days that had reached 100.

## Behaviours

1. The *General* tab of the settings has *Objectif quotidien* (*Daily goal*), a choice from 100 to 500 points by steps of 50. It is 100 until he changes it. (agent, reversible: the steps and the ceiling.)
2. Every place that shows or uses the goal follows the choice at once: the coach's figures and advice, the goal reached screen, the summary of a session and the flame.
3. A new goal counts from the day he picks it. Each earlier day keeps the goal it had, so a change never lights or puts out the flame of a past day.
4. The last goal picked in a day is the goal of that day. A higher goal picked after today's was reached makes today unfinished again, and the flame then stands on yesterday, as on any morning.
5. During a session, the goal reached screen comes once, when the points pass the goal of the day.
6. When the three missions are done and the goal is not reached, the coach never says that the day is over, and he can still start a training.
7. The choice stays on the device like the other settings. A stored value that is not a known goal reads as 100.
8. The settings tab keeps its height rule and never scrolls, at each size listed in [one-glance-screens](../../one-glance-screens/spec/spec.md) behaviour 6, in French and in English.

## Data shape

The settings gain the goals he picked, `{ fromDay, points }[]`, one per day at most, oldest first. The goal of a day is the last one whose `fromDay` is not after it, or 100.

## Out of scope

- A goal under 100, and more missions for a higher goal.
- Sharing the settings between devices.
