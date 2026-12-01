[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/vienridehcm-art/makefun-survival-game-20261130/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/vienridehcm-art/makefun-survival-game-20261130/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

Built for [make.fun — best-survival-game-20261130-2200](https://make.fun/bounty/best-survival-game-20261130-2200). Referral: https://make.fun/r/vckb6aay

# Emberwood — Survive the Night

A top-down 2D survival game. You are the lone survivor of Emberwood clearing.
Chop wood, pick berries, raise a campfire — and live to see the dawn. The wolves
come out when the sun goes down. Survive 3 nights to win.

## How to play

- **Day:** gather. Chop trees for wood, break rocks for stone, pick berries to eat.
- **Build:** spend wood and stone on a campfire (heals you, holds wolves back),
  a shelter (rest here, hunger drains slower) or spike traps (block and wound wolves).
- **Night:** wolves hunt you. Fight them off with the axe, or stay inside the
  firelight — they will not cross it. At dawn they flee.
- **Hunger:** your food bar drains over time. Eat berries (Q) or meat (R).
  When it is empty, your health drains. Wolves drop meat when you beat them.
- **Fire:** a campfire burns down. Stand next to it and press E with wood in
  your pack to feed it.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrows | Move |
| Mouse | Aim the axe |
| Space / click | Swing the axe (chop, fight) |
| E | Gather / pick berries / feed the fire |
| Q | Eat a berry (+24 food) |
| R | Eat meat (+32 food) |
| B | Build menu |
| 1 / 2 / 3 | Campfire / Shelter / Spike trap, then click the ground |
| P / Esc | Pause |
| M | Mute |
| Space / click | Start, restart |

## Features

- Full day/night cycle with dusk and dawn, firelight and darkness
- Health and hunger, healing by the fire and in the shelter
- Gathering (trees, rocks, berry bushes that regrow), building (campfire,
  shelter, spike traps), wolves that hunt at night and flee at dawn
- Synthesised WebAudio sound effects (no audio files), with mute
- Title, pause, game-over and win screens; best result kept in local storage

## Run it

Serve `game/` statically (for example `node serve.ts`, then open
http://localhost:8080), or open `game/index.html` in a desktop browser.
The game makes no network requests and loads no files outside `game/`.

MIT licensed. Original game, art and sounds — no assets copied from anywhere.
