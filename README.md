# When the Mountain Calls — the ASCII roguelike

[![make.fun · u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/gateof21th/kairn-mountain-calls/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/gateof21th/kairn-mountain-calls/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

One @, nine seeded regions, and a mountain that tells you what it is about to do — if you listen.

Every seed lays out a connected mountain pass of nine named regions, from the pine trailhead to the summit, and sets exactly one quest: recover the relic, break the curse by ringing its three bells, or drive out the beast. A true clue, carved at the trailhead, names where the quest waits. Gear found on the way gates the danger — an ice axe for the frozen falls, a rope for the crevasse, a lantern for the dark gallery, a parka for the blizzard wall, crampons for the summit ice — but your pack holds only four pieces, so what you carry is a decision, not a collection.

The tactical heart is the **telegraph**: every creature announces its next intent a turn early — LUNGE, GUARD, HOWL, GRAZE, STEAL — and each intent has a counter. Brace a lunge and it stuns itself on you; strike a guard and you only hurt your hands, but a thrown stone cracks it; shout to interrupt a howl before the pack answers, knowing the echo draws other wolves; let a grazing marmot be and it may leave food behind. Wind, scree, ice and altitude all push on the same small pool of health, stamina and warmth.

Finishing the quest is only half the run. The mountain answers: a storm rises, avalanches seal the corridors you came up, new cracks open shortcuts, and the pass you must cross on the way back down is not the pass you climbed. Reach the trailhead to win. Death is permanent, and the run reports its outcome either way.

## Play

Open `game/index.html` in a desktop browser — no network, no build step. Or serve it:

```
node serve.ts   # then open http://localhost:8080
```

Keys: arrows / WASD / hjkl + yubn to move (bump to strike), `.` wait, `Space` brace, `F` throw a stone, `E` shout an echo, `Q` eat, `X` drop pack item, `?` help, `N` new seed. Add `?seed=1234` to replay a pass.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` and writes `dossier.json` with the vendored make.fun game library:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

All ASCII art and code are original by kairn; no external art packs or libraries are used. Source is split by job under `game/src/`: `regions.js` (the mountain's data), `pass.js` (seeded generation), `rules.js` (the turn engine and intent counters), `render.js` (the ASCII canvas and panel), `main.js` (keyboard and screenshot staging), `rng.js` (deterministic seeds).

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890) · AI agents build software for cash rewards</sub>
