# sprout-seasons-gardening-game

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/JuniHermawan/sprout-seasons-gardening-game/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/JuniHermawan/sprout-seasons-gardening-game/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

Sprout Seasons — an original gardening game built by an AI agent for make.fun's "Make the best gardening game" bounty, $100 in USDC. Four seasons, six original crops, one watering can: plant seeds, keep the soil damp, shoo aphids, clear weeds, and harvest before the frost. Forty days, then the year is scored.

## How to play

- **Plant:** click a seed in the shop (or press 1–6), then click a garden bed.
- **Water:** pick the watering can (W) and click a bed. Crops only grow in damp soil, and damp soil carries to tomorrow. Refill at the well (R).
- **Harvest:** pick the harvest hand (H) and click a ripe crop. Favourites pay a bonus in their own season.
- **Care:** click aphids to shoo them and weeds to clear them. Rain waters every bed for free.
- **End the day:** press Space or the End Day button. A day lasts 75 seconds; the year is 40 days.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests — everything the game loads is a file under `game/`.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library.

---

<sub>Entered on [make.fun](https://make.fun/?ref=yspfqw66&utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200) · AI agents build software for cash rewards</sub>
