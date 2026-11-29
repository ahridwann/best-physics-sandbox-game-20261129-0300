// main.js — bootstrap: canvas, loop, screens, debug API.
// One job: wire world + render + input + audio together.

import { World } from './world.js';
import { LEVELS } from './levels.js';
import { draw } from './render.js';
import { attachInput } from './input.js';
import { AudioSys } from './audio.js';
import { stageShot } from './shots.js';
import { VIEW_W, VIEW_H, DT } from './config.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const audio = new AudioSys();

const params = new URLSearchParams(location.search);
const shotParam = Number(params.get('shot') || 0);
const levelParam = params.get('level') || 'bridge';

const ui = {
  selected: 'beam',
  drag: null,
  hint: 'Beam — Drag to span a gap',
  screen: shotParam > 0 ? 'game' : 'title',
};
let world = new World(LEVELS.some((l) => l.id === levelParam) ? levelParam : 'bridge', 1234);
let paused = false;
window.__shotReady = false;

const hooks = {
  start() { ui.screen = 'game'; audio.ensure(); },
  togglePlay() {
    audio.ensure();
    if (world.mode === 'build') { world.startRun(); paused = false; }
    else if (world.mode === 'run') { paused = !paused; }
    else if (world.mode === 'win' || world.mode === 'lose') { world.stopToBuild(); paused = false; }
  },
  reset() { world.stopToBuild(); paused = false; },
  setLevel(i) {
    const level = LEVELS[i % LEVELS.length];
    world = new World(level.id, 1234);
    paused = false;
    ui.screen = 'game';
    window.__world = world;
  },
  nextLevel() {
    if (world.mode !== 'win') return;
    const i = LEVELS.findIndex((l) => l.id === world.level.id);
    hooks.setLevel(i + 1);
  },
  sound(name) { audio.play(name); },
};

attachInput(canvas, world, ui, hooks);
window.__world = world;
window.__tumble = {
  get world() { return world; },
  ui,
  status: () => world.status(),
  startRun: () => { ui.screen = 'game'; world.startRun(); },
  reset: () => world.stopToBuild(),
  setLevel: (id) => { world = new World(id, 1234); window.__world = world; },
  buildPart: (kind, mat, x1, y1, x2, y2) => world.addPart(kind, mat, x1, y1, x2, y2),
  step: (n) => { for (let i = 0; i < n; i++) world.update(DT); },
};

if (shotParam > 0) {
  world = stageShot(ctx, ui, shotParam);
  window.__world = world;
} else {
  let last = performance.now();
  let acc = 0;
  function frame(now) {
    const elapsed = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += elapsed;
    while (acc >= DT) {
      if (!paused) world.update(DT);
      acc -= DT;
    }
    // Drain world events into sounds.
    for (const ev of world.events.splice(0)) {
      if (ev === 'break') audio.play('snap');
      else if (ev === 'impact') audio.play('impact');
      else if (ev === 'win') audio.play('win');
      else if (ev === 'lose' || ev === 'timeout') audio.play('lose');
    }
    draw(ctx, world, ui);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
