// input.js — mouse and keyboard play.
// One job: turn pointer/key events into world actions.
//
// Build mode: click empty space to place the selected part; grab a part to
// move it; grab the wrecking ball to swing it back on its rope; Erase
// removes the part under the cursor. Space plays/pauses, R resets.

import { PARTS, SNAP_RADIUS, GRID } from './config.js';
import { toolbarHit } from './render.js';
import { snap } from './util.js';

export function attachInput(canvas, world, ui, hooks) {
  const state = { down: false, movePart: null, moveOff: null, pendulum: null };

  function canvasPos(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (canvas.width / r.width), y: (e.clientY - r.top) * (canvas.height / r.height) };
  }

  function nearestJoint(x, y, maxD) {
    let best = null;
    let bestD = maxD;
    for (const p of world.phys.particles) {
      if (!p.joint && p.invMass !== 0) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) { bestD = d; best = p; }
    }
    return best;
  }

  function partAt(x, y) {
    let best = null;
    let bestD = 26;
    for (const part of world.parts) {
      for (const p of part.particles) {
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestD) { bestD = d; best = part; }
      }
    }
    return best;
  }

  function pendulumOf(ballPart) {
    // A weight welded to a rope: find the rope and its anchor.
    if (ballPart.kind !== 'weight') return null;
    const ball = ballPart.particles[0];
    for (const l of world.phys.links) {
      const other = l.a === ball ? l.b : l.b === ball ? l.a : null;
      if (!other) continue;
      const rope = world.parts.find((pt) => pt.kind === 'rope' && pt.particles.includes(other));
      if (!rope) continue;
      const anchor = world.anchors.find((a) => rope.particles.some((rp) => world.phys.links.some((j) => (j.a === rp && j.b === a) || (j.b === rp && j.a === a))));
      if (anchor) return { ball: ballPart, rope, anchor };
    }
    return null;
  }

  function dragPendulum(pend, mx, my) {
    const { anchor, rope, ball } = pend;
    const len = Math.hypot(ball.particles[0].x - anchor.x, ball.particles[0].y - anchor.y);
    let ang = Math.atan2(my - anchor.y, mx - anchor.x);
    // Keep the ball above the ground and inside the canvas.
    ang = Math.max(-Math.PI * 0.92, Math.min(Math.PI * 0.32, ang));
    const bx = anchor.x + Math.cos(ang) * len;
    const by = anchor.y + Math.sin(ang) * len;
    const n = rope.particles.length;
    rope.particles.forEach((rp, i) => {
      const t = i / (n - 1);
      rp.x = anchor.x + (bx - anchor.x) * t;
      rp.y = anchor.y + (by - anchor.y) * t;
      rp.px = rp.x; rp.py = rp.y;
    });
    const bp = ball.particles[0];
    bp.x = bx; bp.y = by; bp.px = bx; bp.py = by;
  }

  canvas.addEventListener('mousedown', (e) => {
    const { x, y } = canvasPos(e);
    if (ui.screen === 'title') { hooks.start(); return; }
    const hit = toolbarHit(x, y);
    if (hit) {
      if (hit.type === 'part') {
        ui.selected = hit.id;
        const def = PARTS.find((p) => p.id === hit.id);
        ui.hint = def ? `${def.label} — ${def.hint}` : '';
        hooks.sound('click');
      } else if (hit.type === 'play') {
        hooks.togglePlay();
      } else if (hit.type === 'reset') {
        hooks.reset();
      } else if (hit.type === 'level') {
        hooks.setLevel(hit.index);
      }
      return;
    }
    if (world.mode !== 'build') return;
    state.down = true;
    const grabbed = partAt(x, y);
    if (grabbed && ui.selected !== 'erase') {
      const pend = pendulumOf(grabbed);
      if (pend) { state.pendulum = pend; dragPendulum(pend, x, y); return; }
      // Moving a part welded to a static anchor is not allowed.
      const welded = world.phys.links.some((l) =>
        grabbed.particles.includes(l.a) && l.b.invMass === 0 ||
        grabbed.particles.includes(l.b) && l.a.invMass === 0);
      if (!welded) {
        state.movePart = grabbed;
        const p0 = grabbed.particles[0];
        state.moveOff = { dx: p0.x - x, dy: p0.y - y };
      }
      return;
    }
    const def = PARTS.find((p) => p.id === ui.selected);
    if (!def) return;
    if (def.id === 'erase') {
      if (grabbed) { world.removePartById(grabbed.id); hooks.sound('click'); }
      return;
    }
    const j = nearestJoint(x, y, SNAP_RADIUS);
    const sx = j ? j.x : snap(x, GRID);
    const sy = j ? j.y : snap(y, GRID);
    if (def.kind === 'beam' || def.kind === 'spring' || def.kind === 'rope') {
      ui.drag = { kind: def.kind, mat: def.mat, x1: sx, y1: sy, x2: sx, y2: sy };
    } else {
      world.addPart(def.kind, def.mat, sx, sy);
      hooks.sound('click');
    }
  });

  canvas.addEventListener('mousemove', (e) => {
    const { x, y } = canvasPos(e);
    if (state.pendulum) { dragPendulum(state.pendulum, x, y); return; }
    if (state.movePart) {
      const p0 = state.movePart.particles[0];
      const dx = snap(x + state.moveOff.dx, GRID) - p0.x;
      const dy = snap(y + state.moveOff.dy, GRID) - p0.y;
      for (const p of state.movePart.particles) {
        p.x += dx; p.y += dy; p.px = p.x; p.py = p.y;
      }
      return;
    }
    if (ui.drag) {
      const j = nearestJoint(x, y, SNAP_RADIUS);
      ui.drag.x2 = j ? j.x : snap(x, GRID);
      ui.drag.y2 = j ? j.y : snap(y, GRID);
    }
  });

  canvas.addEventListener('mouseup', () => {
    state.down = false;
    state.movePart = null;
    state.pendulum = null;
    if (ui.drag) {
      const d = ui.drag;
      ui.drag = null;
      if (Math.hypot(d.x2 - d.x1, d.y2 - d.y1) > 20) {
        world.addPart(d.kind, d.mat, d.x1, d.y1, d.x2, d.y2);
        hooks.sound('click');
      }
    }
  });

  window.addEventListener('keydown', (e) => {
    if (ui.screen === 'title') { if (e.key === 'Enter' || e.key === ' ') hooks.start(); return; }
    if (e.key === ' ') { e.preventDefault(); hooks.togglePlay(); }
    else if (e.key === 'r' || e.key === 'R') hooks.reset();
    else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') hooks.togglePlay();
    else if (e.key === 'n' || e.key === 'N') hooks.nextLevel();
    else if (e.key >= '1' && e.key <= '4') hooks.setLevel(Number(e.key) - 1);
    else if (e.key === 'x' || e.key === 'X') { ui.selected = 'erase'; }
  });
}
