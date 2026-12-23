# bromo-dust-grand-prix

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/mocherfantri/bromo-dust-grand-prix/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/mocherfantri/bromo-dust-grand-prix/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Bromo Dust Grand Prix** — an original kart racer set in a volcanic caldera
at dusk. Eight karts line up on the festival straight beneath bamboo gates
and paper lanterns, then fight through a sweeping east climb, a tight
crater-rim hairpin, an S-curve along the crater lake and a kinked descent
through pine forest. Golden dust, red-white kerbs, tyre walls — and seven
AI rivals (Bima, Laras, Raka, Sinta, Damar, Ayu, Galih) who drift corners,
shove for position, grab items and use them on you.

## How to play

Finish first over **1, 3 or 5 laps** (choose on the title screen). Drift
through corners and release for a mini-boost — hold the slide longer for a
stronger one. Drive through gold item crates to draw an item, weighted by
race position: leaders get defensive gear, the back of the pack gets the
big toys.

- **Dust Boost** — a surge of speed
- **Caldera Shield** — a bubble that blocks one hit
- **Ash Slick** — dropped behind you; whoever touches it spins out
- **Seeker Rocket** — homes in on the kart ahead
- **Starburst** — briefly fast and untouchable; contact spins rivals

Orange **boost pads** launch you down the straights. The ash runoff beside
the track is slow, the tyre wall is hard, and a gentle **steering assist**
(on by default, toggle with `T`) aims you along the circuit while you hold
the gas — manual steering always overrides it.

## Controls

| Input | Action |
| --- | --- |
| `W` / `↑` | Accelerate |
| `S` / `↓` | Brake / reverse |
| `A` `D` / `←` `→` | Steer |
| `Shift` + steer | Drift (release for mini-boost) |
| `Space` / `E` / mouse click | Use item |
| Mouse | Menu buttons |
| `Enter` | Start race |
| `P` / `Esc` | Pause |
| `R` | Restart race |
| `T` | Toggle steering assist |
| `H` | Help |
| `M` | Mute |

## Run it

Static files, no build step, no network. Either open `game/index.html` in a
desktop browser, or serve it locally:

```sh
node serve.ts          # http://localhost:8080
```

`main.ts` is the make.fun entry program: it copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
vendored library in `vendor/`. Sound is procedural WebAudio (engine,
gamelan-flavoured music loop, item and drift effects) and starts on your
first click or key press.

MIT licensed — see `LICENSE`.
