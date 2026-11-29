// shots.js — deterministic screenshot staging for ?shot=1..4.
// One job: put a level into a photogenic state and paint it twice, then
// signal readiness. Uses only the public world API, so a shot is exactly
// what a player could reach.

import { World } from './world.js';
import { draw } from './render.js';
import { DT } from './config.js';

function runSteps(world, seconds) {
  const n = Math.round(seconds / DT);
  for (let i = 0; i < n; i++) world.update(DT);
}

/** Stage shot n and paint it. Returns the world (for the debug API). */
export function stageShot(ctx, ui, n) {
  let world;
  if (n === 1) {
    // Cover: the wrecking ball mid-swing, tower blocks flying.
    world = new World('tower', 1234);
    world.level.autopilot(world);
    world.startRun();
    runSteps(world, 1.55);
  } else if (n === 2) {
    // Build mode: a half-built cart, toolbar in use.
    world = new World('vehicle', 1234);
    const beam = world.addPart('beam', 'wood', 150, 560, 330, 560);
    const w1 = world.addPart('wheel', 'rubber', 175, 574);
    world.addAxle(w1, beam.particles[0]);
    ui.selected = 'wheel';
    ui.hint = 'Wheel — Motor wheel, drives right';
  } else if (n === 3) {
    // The girder bridge holding, weight mid-crossing.
    world = new World('bridge', 1234);
    world.level.autopilot(world);
    world.startRun();
    runSteps(world, 4);
  } else {
    // Victory screen over the fallen tower.
    world = new World('tower', 1234);
    world.level.autopilot(world);
    world.startRun();
    runSteps(world, 8.2);
    if (world.mode !== 'win') runSteps(world, 2);
  }
  ui.screen = 'game';
  draw(ctx, world, ui);
  draw(ctx, world, ui); // paint twice, as the plan requires
  window.__shotReady = true;
  return world;
}
