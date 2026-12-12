# When the Mountain Calls — ASCII Roguelike

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/mbahjito087-stack/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/mbahjito087-stack/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original ASCII roguelike in the browser, offline, no libraries and no
external assets — all art is hand-drawn ASCII by Mbah Jito.

A seeded mountain pass of nine connected regions (ice, storm, chasm,
darkness, river, pinewood). Each seed sets exactly one quest — recover
the Sun Relic, break the pass curse, or drive out the beast — with a
true clue naming where it waits. Gear found in the pass gates danger:
crampons grip the ice, a rope crosses chasms, a lantern lights the
Sunless Gallery and blinds foes, a warm cloak weathers the storm.
Ordinary encounters are a real choice: fight, flee, bribe with a
ration, use your gear, or shove the foe onto the terrain behind it.
Finish the quest and the pass changes — avalanche rubble seals two
passes, a storm spreads, wraiths rise — and you must still get home.
Death ends the run; the outcome screen reports seed, quest, turns,
gear and regions visited.

## Controls

- Move: WASD or arrow keys · Wait: `.`
- Encounter choices: keys `1`–`5`
- New seed: `R` (or open `game/index.html?seed=N`)
- Screenshot scenes: `?shot=start|play|return|end&seed=N`

## Layout

`game/` is the static game (`index.html` + `src/*.js`, one job per
file: random, world, quest, combat, render, input, main). `main.ts`
(Node 22) copies `game/` and `screenshots/` to `/output` and writes
`dossier.json` via `vendor/makefun-game.ts`.

---
Built for make.fun — ref=2behakk4
