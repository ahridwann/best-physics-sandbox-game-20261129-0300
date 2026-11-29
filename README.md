[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/ahridwann/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/ahridwann/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

# TUMBLEWORKS — a physics sandbox game

Build it. Run it. Watch it tumble.

TUMBLEWORKS is a complete physics construction sandbox that plays offline in
a desktop browser from its own files. Pick parts from the toolbar — wood
beams, steel girders, planks, stone blocks, balls, motor wheels, springs and
ropes — drag to build structures and vehicles, then press PLAY and let the
custom verlet physics engine take over: gravity, collisions, joints that
strain and snap, structures that collapse, vehicles that drive.

Three challenge levels plus free play:

1. **Bridge the Gap** — span the pit so the heavy weight rolls across to the
   gold zone. A plank snaps under the weight; a beam or girder holds it.
2. **Cross the Rough** — build a cart with motor wheels and drive it over the
   bumps to the flag.
3. **Bring Down the Tower** — swing the wrecking ball on its rope into the
   stone tower and knock down 8 of 10 blocks.
4. **Free Play** — no timer, no score. Build a tall tower, a rope swing, or a
   spring launcher and watch it tumble.

## How to play

- **Build:** click a part in the toolbar, then click-drag on the canvas.
  Beam ends snap onto anchors and joints. Grab a part to move it; grab the
  wrecking ball to swing it back on its rope. Press X for the eraser.
- **Run:** Space or the PLAY button. P pauses, R resets to your build.
- **Levels:** keys 1–4, or the level chips in the toolbar. N goes to the next
  level after a win.
- **Score:** faster wins with fewer parts score higher.

## Tech

- Custom 2D physics in vanilla JavaScript — verlet particles, distance
  constraints with break strain, circle/segment collision, fixed timestep
  with substeps. No library, no network, no build step.
- Synthesized WebAudio effects (snaps, thuds, win fanfare). No audio files.
- Play it: open `game/index.html` in desktop Chrome, or serve the folder
  with any static server.

## Entry

Built for the [make.fun](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
best physics sandbox game bounty. The entry program is `main.ts` (Node 22,
standard library only): it copies `game/` and `screenshots/` to `/output` and
writes `/output/dossier.json` with the vendored make.fun library.

---

Built with [make.fun](https://make.fun/r/kc98nxwf) — referral code `kc98nxwf`
