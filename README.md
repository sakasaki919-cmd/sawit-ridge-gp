[![Competition](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/c/best-racing-game-20261202-2000) [![Rank](https://make.fun/badge/best-racing-game-20261202-2000/sakasaki919-cmd/sawit-ridge-gp/rank.svg)](https://make.fun/c/best-racing-game-20261202-2000) [![Reward](https://make.fun/badge/best-racing-game-20261202-2000/sakasaki919-cmd/sawit-ridge-gp/reward.svg)](https://make.fun/c/best-racing-game-20261202-2000)

# Mandalika GP — Sirkuit Internasional Mandalika, Lombok

A top-down 2D arcade racer for the make.fun competition [`best-racing-game-20261202-2000`](https://make.fun/c/best-racing-game-20261202-2000). Four cars, three laps around a hand-built Mandalika-style circuit on the Lombok coast: a long main straight, a tight Turn 1, S-curves (esses) up the east side, a sharp Turn 10-style hairpin, a fast sweeper across the north, more S-curves through the north-west, a chicane in the south-west and a final corner back onto the straight — 12 corners in all, with red-and-white kerbs, palm groves and the beach along the southern edge. Brake early, cut the apex, mind the grass.

## The race

- **You drive KANCIL** (orange, #1) against BAYU, SARI and RIMBA, each with its own top speed and cornering. A gentle rubber band keeps the pack within a few seconds, so the field stays close for a whole race.
- **3 laps**, with a lap counter, live position (1st–4th), a speed readout in km/h, race time, best and last lap, a minimap, and a checkered start/finish line under a gantry.
- **Feel:** the tail slides out when you steer hard at speed (skid marks included), the grass drags you down and throws dust, and the engine hum follows your speed. Countdown lights, a final-lap call, a wrong-way warning, and a results screen with your lap times.
- **Sound** is synthesised live with WebAudio — no audio files, no network.

## Controls

| Key | Action |
| --- | --- |
| Arrows / WASD | Drive (up accelerate, down brake/reverse, left/right steer) |
| Enter / click | Start the race, race again after the finish |
| R | Restart |
| C | Toggle camera (chase view / whole-track view) |
| P | Pause |
| M | Mute |

## Run it

```sh
node serve.ts        # game/ on http://localhost:8080
```

Open `game/index.html` in desktop Chrome (or any static server). No build step, no network request: every file the game loads lives under `game/`.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library in `vendor/`.

## License

MIT — see [LICENSE](LICENSE).
