# Tumbleworks — Beam & Ball Sandbox

![Bounty](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)
![Rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/hanzzuan/makefun-physics-sandbox-20261129/rank.svg)
![Reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/hanzzuan/makefun-physics-sandbox-20261129/reward.svg)

An original 2D physics sandbox for the
[best physics sandbox game bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300).
Build towers, bridges and wobbly carts out of beams, blocks, balls and
wheels with a tiny verlet physics engine written from scratch, then let
gravity have its say: swing the wrecking ball, run the shake test, and
see what is still standing when the dust settles.

## How to play

- **Tools (toolbar or keys):** `1` Beam, `2` Block, `3` Ball, `4` Wheel,
  `5` Wrecking ball, `6` Pin, `7` Eraser. `B` cycles tools.
- **Mouse:** click-drag to place a beam between two points, or to drop a
  block, ball or wheel. Drag any loose part to pull it around. Click a
  joint with the Pin tool to pin or unpin it.
- **Space:** play / pause the physics. **R:** reset the yard.
  **Delete:** remove the part under the cursor. **S:** shake test.
  **W:** spawn a wrecking ball. **M:** mute.
- **Goal:** build a tower on the marked pad, then press **S**. Every
  block still standing on the pad after the shake scores 10 points.
  Knock the red target tower down with the wrecking ball for 5 points
  a block. Beat your best score, then build something taller.

## The yard

The yard is a flat patch of ground with a striped build pad in the
middle and a red target tower waiting on the right. Beams are stiff
sticks between two joints; blocks are four joints braced with cross
sticks; balls roll; wheels are balls with spokes that roll and bounce.
Nothing is glued down unless you pin it — unpinned joints fall, swing
and tumble exactly the way the little engine says they should.

## Run it

No build step, no network — plain static files:

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080
```

Screenshot scenes (real renders of this game) can be opened with
`?scene=title`, `?scene=build`, `?scene=collapse` or `?scene=result`.

## Layout

- `game/index.html` + `game/style.css` — page shell and toolbar
- `game/src/main.js` — game loop, screens, scoring and shake test
- `game/src/physics.js` — the verlet engine: points, sticks, circles
- `game/src/world.js` — the yard, the target tower and scene presets
- `game/src/render.js` — canvas drawing, HUD and toolbar highlights
- `game/src/input.js` — keyboard and mouse
- `game/src/sound.js` — synthesized WebAudio thuds and chimes
- `game/src/shots.js` — deterministic demo scenes for screenshots
- `main.ts` — the hand-in program (copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json`)

Screenshots in `screenshots/` are real renders of this game running in a
desktop browser.
